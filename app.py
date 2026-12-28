"""Stocktwits thread viewer.

Install: python -m pip install eel curl_cffi
Run:     python app.py
"""

from __future__ import annotations

import json
import os
import re
import sys
import xml.etree.ElementTree as ElementTree
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from html import unescape
from pathlib import Path
from typing import Any, Iterator
from zoneinfo import ZoneInfo

import eel
import gevent
from curl_cffi import requests

API = "https://api.stocktwits.com/api/2/"
REQUEST_TIMEOUT = 15
TICKER_RE = re.compile(r"^[A-Za-z0-9._-]{1,15}$")
# Undocumented endpoint reported by community implementations. Its response
# includes a parent `message` and a `children.messages` reply collection.
# Stocktwits can change or restrict this endpoint without notice.
THREAD_PATHS = (
    "messages/{}/conversation.json",
    "messages/conversation/{}.json",
    "conversations/show/{}.json",
    "messages/show/{}.json",
)
THREAD_REPLY_LIMIT = 21
USERNAME_RE = re.compile(r"^[A-Za-z0-9_][A-Za-z0-9_.-]{0,39}$")
NEWS_URL = "https://feeds.finance.yahoo.com/rss/2.0/headline"
# A packaged exe unpacks __file__ to a temporary folder, so save beside the exe instead.
APP_DIR = Path(sys.executable if getattr(sys, "frozen", False) else __file__).resolve().parent
WATCHLIST_FILE = APP_DIR / "watchlist.json"
# Shared so connections are reused; it keeps one curl handle per thread.
SESSION = requests.Session(impersonate="chrome")


def api_get(path: str, **params: Any) -> dict[str, Any]:
    """Fetch and validate a Stocktwits API response."""
    # Run in a worker thread so a slow response doesn't freeze Eel's event loop.
    response = gevent.get_hub().threadpool.apply(
        SESSION.get, (API + path,), {"params": params, "timeout": REQUEST_TIMEOUT}
    )
    if response.status_code != 200:
        detail = ""
        try:
            payload = response.json()
            detail = payload.get("response", {}).get("error", "")
        except Exception:
            pass
        raise RuntimeError(
            f"Stocktwits returned HTTP {response.status_code}"
            + (f": {detail}" if detail else "")
        )
    try:
        payload = response.json()
    except ValueError as exc:
        raise RuntimeError("Stocktwits returned an invalid response.") from exc
    if not isinstance(payload, dict):
        raise RuntimeError("Stocktwits returned an unexpected response.")
    return payload


def iter_messages(node: Any) -> Iterator[dict[str, Any]]:
    """Find message-shaped dictionaries in nested API response data."""
    if isinstance(node, dict):
        if {"id", "body", "user"}.issubset(node):
            yield node
            return
        for child in node.values():
            yield from iter_messages(child)
    elif isinstance(node, list):
        for child in node:
            yield from iter_messages(child)


PROFILE_KEYS = (
    "title",
    "exchange",
    "sector",
    "industry",
    "instrument_class",
    "watchlist_count",
    "logo_url",
)


def company_profile(payload: dict[str, Any], symbol: str) -> dict[str, Any]:
    """Pick out the company details sent with a symbol stream, if any."""
    candidates = [payload.get("symbol")]
    for message in payload.get("messages") or []:
        if isinstance(message, dict):
            candidates.extend(message.get("symbols") or [])
    profile: dict[str, Any] = {}
    for info in candidates:
        if isinstance(info, dict) and str(info.get("symbol", "")).upper() == symbol:
            for key in PROFILE_KEYS:
                if info.get(key) not in (None, ""):
                    profile.setdefault(key, info[key])
    return profile


QUOTE_URL = "https://query1.finance.yahoo.com/v8/finance/chart/"


def yahoo_symbol(symbol: str) -> str:
    """Translate a Stocktwits ticker (BTC.X, BRK.B) to Yahoo's spelling."""
    if symbol.endswith(".X"):
        return symbol[:-2] + "-USD"
    if symbol.endswith((".CA", ".TSX")):
        return symbol.rsplit(".", 1)[0] + ".TO"
    return symbol.replace(".", "-")


@eel.expose
def get_quote(symbol: str) -> dict[str, Any]:
    """Latest price and change from the previous close (Yahoo Finance)."""
    symbol = str(symbol or "").upper()
    if not TICKER_RE.fullmatch(symbol):
        return {"error": "Invalid ticker."}
    try:
        response = gevent.get_hub().threadpool.apply(
            SESSION.get,
            (QUOTE_URL + yahoo_symbol(symbol),),
            {"params": {"range": "1d", "interval": "1d"}, "timeout": REQUEST_TIMEOUT},
        )
        if response.status_code != 200:
            return {"error": f"Price service returned HTTP {response.status_code}"}
        meta = response.json()["chart"]["result"][0]["meta"]
        price = float(meta["regularMarketPrice"])
        previous = float(meta.get("previousClose") or meta.get("chartPreviousClose") or 0)
        return {
            "price": price,
            "percent": (price - previous) / previous * 100 if previous else None,
            "currency": meta.get("currency") or "USD",
        }
    except Exception as exc:
        return {"error": str(exc) or "Price unavailable."}


# Yahoo interval and range behind each chart timeframe.
YAHOO_TIMEFRAMES = {"1h": ("60m", "1mo"), "4h": ("60m", "6mo"), "1d": ("1d", "1y")}


def fetch_json(url: str, params: dict[str, str]) -> Any:
    response = gevent.get_hub().threadpool.apply(
        SESSION.get, (url,), {"params": params, "timeout": REQUEST_TIMEOUT}
    )
    if response.status_code != 200:
        raise RuntimeError(f"The price service returned HTTP {response.status_code}")
    return response.json()


def yahoo_points(symbol: str, timeframe: str) -> tuple[list[dict[str, Any]], str]:
    interval, span = YAHOO_TIMEFRAMES[timeframe]
    data = fetch_json(
        QUOTE_URL + yahoo_symbol(symbol), {"interval": interval, "range": span}
    )["chart"]["result"][0]
    meta = data["meta"]
    currency = meta.get("currency") or "USD"
    try:
        zone = ZoneInfo(meta["exchangeTimezoneName"])
    except Exception:
        zone = timezone(timedelta(seconds=meta.get("gmtoffset") or 0))
    bars = []
    for stamp, close in zip(data["timestamp"], data["indicators"]["quote"][0]["close"]):
        if close is None:
            continue
        local = datetime.fromtimestamp(stamp, zone)
        time = int(local.replace(tzinfo=timezone.utc).timestamp())
        bars.append((local.date(), time, float(close)))
    if timeframe == "1d":
        days = {d.isoformat(): v for d, _, v in bars}  # one point per date
        return [{"time": d, "value": v} for d, v in days.items()], currency
    size = 4 if timeframe == "4h" else 1
    groups: dict[tuple, dict[str, Any]] = {}
    seen: dict[Any, int] = {}
    for day, time, close in bars:
        index = seen.get(day, 0)
        seen[day] = index + 1
        point = groups.setdefault((day, index // size), {"time": time})
        point["value"] = close
    return list(groups.values()), currency


@eel.expose
def get_history(symbol: str, timeframe: str = "1h") -> dict[str, Any]:
    """Closing prices for the chart at the chosen timeframe."""
    symbol = str(symbol or "").upper()
    if not TICKER_RE.fullmatch(symbol):
        return {"error": "Invalid ticker."}
    try:
        if timeframe not in YAHOO_TIMEFRAMES:
            return {"error": "Unknown timeframe."}
        points, currency = yahoo_points(symbol, timeframe)
        if not points:
            return {"error": "No price history for this ticker."}
        return {"points": points, "currency": currency, "source": "Yahoo Finance"}
    except Exception as exc:
        return {"error": str(exc) or "Price history unavailable."}


@eel.expose
def get_stream(symbol: str, older_than: int | str | None = None) -> dict[str, Any]:
    symbol = str(symbol or "").strip().removeprefix("$").upper()
    if not TICKER_RE.fullmatch(symbol):
        return {"error": "Enter a valid ticker, such as AAPL or BTC.X."}

    params: dict[str, Any] = {}
    if older_than not in (None, ""):
        try:
            cursor = int(older_than)
            if cursor <= 0:
                raise ValueError
            params["max"] = cursor
        except (TypeError, ValueError):
            return {"error": "The pagination cursor is invalid."}

    try:
        payload = api_get(f"streams/symbol/{symbol}.json", **params)
        messages = payload.get("messages", [])
        if not isinstance(messages, list):
            raise RuntimeError("Stocktwits returned an unexpected message list.")
        cursor = payload.get("cursor") or {}
        return {
            "messages": messages,
            "cursor": cursor,
            "profile": company_profile(payload, symbol),
        }
    except Exception as exc:
        return {"error": str(exc) or "Unable to load Stocktwits messages."}


@eel.expose
def get_thread(root_id: int | str) -> dict[str, Any]:
    """Fetch a message conversation and merge replies returned by fallbacks."""
    try:
        root_id = int(root_id)
        if root_id <= 0:
            raise ValueError
    except (TypeError, ValueError):
        return {
            "messages": [],
            "reply_count": 0,
            "received_replies": 0,
            "source": None,
            "error": "Invalid thread ID.",
        }

    found: dict[int, dict[str, Any]] = {}
    errors: list[str] = []
    source: str | None = None
    expected_replies = 0
    count_known = False

    for index, path_template in enumerate(THREAD_PATHS):
        try:
            path = path_template.format(root_id)
            params = {"limit": THREAD_REPLY_LIMIT} if index == 0 else {}
            payload = api_get(path, **params)

            parent = payload.get("message")
            if isinstance(parent, dict):
                try:
                    replies = parent.get("conversation", {}).get("replies")
                    if replies is not None:
                        expected_replies = max(expected_replies, int(replies))
                        count_known = True
                except (TypeError, ValueError):
                    pass

            before = len(found)
            for message in iter_messages(payload):
                try:
                    found[int(message["id"])] = message
                except (TypeError, ValueError, KeyError):
                    continue

            if len(found) > before and source is None:
                source = path

            received = sum(1 for message_id in found if message_id != root_id)
            if count_known and received >= expected_replies:
                break
        except Exception as exc:
            errors.append(str(exc))

    received_replies = sum(1 for message_id in found if message_id != root_id)
    error = None
    if not found:
        error = errors[-1] if errors else "No thread data was returned."
    elif expected_replies and received_replies < expected_replies:
        error = (
            f"Stocktwits reports {expected_replies} replies, but returned "
            f"{received_replies}. The endpoint may cap results or omit replies."
        )

    return {
        "messages": list(found.values()),
        "reply_count": expected_replies,
        "received_replies": received_replies,
        "source": source,
        "error": error,
    }


@eel.expose
def get_news(symbol: str) -> dict[str, Any]:
    """Headlines for a ticker from Yahoo Finance's RSS feed, newest first."""
    symbol = str(symbol or "").upper()
    if not TICKER_RE.fullmatch(symbol):
        return {"error": "Invalid ticker."}
    try:
        response = gevent.get_hub().threadpool.apply(
            SESSION.get,
            (NEWS_URL,),
            {
                "params": {"s": yahoo_symbol(symbol), "region": "US", "lang": "en-US"},
                "timeout": REQUEST_TIMEOUT,
            },
        )
        if response.status_code != 200:
            return {"error": f"The news service returned HTTP {response.status_code}"}
        items = []
        for node in ElementTree.fromstring(response.content).iter("item"):
            title = (node.findtext("title") or "").strip()
            link = (node.findtext("link") or "").strip()
            if not title or not link.startswith(("https://", "http://")):
                continue
            try:
                time = int(parsedate_to_datetime(node.findtext("pubDate")).timestamp())
            except (TypeError, ValueError):
                time = 0
            summary = re.sub(r"<[^>]+>", "", node.findtext("description") or "")
            items.append(
                {
                    "title": unescape(title),
                    "link": link,
                    "time": time,
                    "summary": unescape(summary).strip(),
                }
            )
        items.sort(key=lambda item: item["time"], reverse=True)
        return {"items": items}
    except Exception as exc:
        return {"error": str(exc) or "News unavailable."}


@eel.expose
def get_user(username: str) -> dict[str, Any]:
    """A poster's public profile and latest posts."""
    username = str(username or "")
    if not USERNAME_RE.fullmatch(username):
        return {"error": "Invalid username."}
    try:
        payload = api_get(f"streams/user/{username}.json")
        return {
            "user": payload.get("user") or {},
            "messages": payload.get("messages") or [],
        }
    except Exception as exc:
        return {"error": str(exc) or "Unable to load this profile."}


@eel.expose
def get_watchlist() -> dict[str, Any]:
    """Read the watchlist. "items" is None if the file does not exist yet."""
    try:
        data = json.loads(WATCHLIST_FILE.read_text(encoding="utf-8-sig"))
        if not isinstance(data, list) or not all(
            isinstance(item, dict) and TICKER_RE.fullmatch(str(item.get("symbol", "")))
            for item in data
        ):
            raise ValueError("unexpected format")
        return {"items": data}
    except FileNotFoundError:
        return {"items": None}
    except (OSError, ValueError) as exc:
        return {"error": f"Couldn’t read {WATCHLIST_FILE.name}: {exc}"}


@eel.expose
def delete_watchlist() -> dict[str, Any]:
    """Delete the watchlist file, if there is one."""
    try:
        WATCHLIST_FILE.unlink(missing_ok=True)
        return {}
    except OSError as exc:
        return {"error": f"Couldn’t delete {WATCHLIST_FILE.name}: {exc}"}


@eel.expose
def save_watchlist(items: list[dict[str, Any]]) -> dict[str, Any]:
    """Write the whole watchlist, replacing the file in one step."""
    temp = WATCHLIST_FILE.with_suffix(".tmp")
    try:
        temp.write_text(json.dumps(items, indent=2), encoding="utf-8")
        os.replace(temp, WATCHLIST_FILE)
        return {}
    except OSError as exc:
        return {"error": f"Couldn’t save {WATCHLIST_FILE.name}: {exc}"}


# Look next to this file, not in whatever folder Python was started from.
eel.init(str(Path(__file__).resolve().with_name("web")))
try:
    eel.start("index.html", size=(1440, 960), cmdline_args=["--start-maximized"])
except EnvironmentError:
    eel.start("index.html", mode="default")
