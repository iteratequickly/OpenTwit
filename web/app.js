const $ = id => document.getElementById(id);
// Swap every <i data-lucide> for its SVG, including those inside <template>.
lucide.createIcons({
  inTemplates: true
});

const messages = new Map();
let symbol = "";
let oldest = null;
let requestVersion = 0;
let activeThread = null;
let newSince = null; // newest post already seen when this ticker was opened
let streamNewest = 0; // newest post loaded from the stream
const isNew = message => newSince != null && Number(message.id) > newSince;

const rootOf = message => Number(
  message.conversation?.parent_message_id || message.id
);
const clone = id => $(id).content.firstElementChild.cloneNode(true);
const byId = (a, b) => Number(a.id) - Number(b.id);

function plainText(value) {
  const doc = new DOMParser().parseFromString(String(value ?? ""), "text/html");
  return doc.documentElement.textContent || "";
}

function appendFormattedText(target, value) {
  const parts = plainText(value).split(/([$@][A-Za-z][\w.]*)/g);
  parts.forEach((part, index) => {
    if (index % 2) {
      const text = part.replace(/\.+$/, "");
      const name = text.slice(1).toUpperCase();
      const link = text[0] === "$" && name !== symbol && name.length <= 15;
      const tag = element(link ? "button" : "span", "tag", text);
      if (link) {
        tag.type = "button";
        tag.title = `Open ${name}`;
        tag.addEventListener("click", event => {
          event.stopPropagation(); // don't also open the thread
          for (const id of ["popup", "profile"]) if ($(id).open) $(id).close();
          openTicker(name);
        });
      }
      target.append(tag, part.slice(text.length));
    } else {
      target.append(document.createTextNode(part));
    }
  });
}

function makeComment(message, children, ancestors = new Set()) {
  const card = clone("comment-template");
  const find = selector => card.querySelector(selector);
  const mood = message.entities?.sentiment?.basic || "";
  const nested = children.get(Number(message.id)) || [];
  const id = Number(message.id);

  if (ancestors.has(id)) {
    find(".body").textContent = "[Reply cycle omitted]";
    return card;
  }
  const nextAncestors = new Set(ancestors);
  nextAncestors.add(id);

  if (mood === "Bullish" || mood === "Bearish") card.classList.add(mood);

  const avatar = find(".avatar");
  avatar.src = message.user?.avatar_url_ssl || message.user?.avatar_url || "";
  avatar.alt = message.user?.username ?
    `${message.user.username}'s avatar` :
    "User avatar";
  avatar.onerror = () => {
    avatar.replaceWith(lucide.createElement(lucide.UserRound, {
      class: "avatar",
      "aria-hidden": "true"
    }));
  };

  find(".user").textContent = message.user?.username || "Unknown user";
  const date = new Date(message.created_at);
  find(".time").textContent = Number.isNaN(date.getTime()) ?
    "" :
    date.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });

  if (mood) {
    const icon = mood === "Bullish" ? lucide.TrendingUp : lucide.TrendingDown;
    find(".mood").replaceChildren(
      lucide.createElement(icon, {
        "aria-hidden": "true"
      }), ` ${mood}`
    );
  }
  find(".mood").hidden = !mood;
  appendFormattedText(find(".body"), message.body);
  if (message.user?.username) {
    for (const node of [find(".user"), find(".avatar")]) {
      node.addEventListener("click", event => {
        event.preventDefault(); // don't collapse the comment
        event.stopPropagation(); // or open the thread
        openProfile(message.user);
      });
    }
  }
  if (isNew(message)) find(".user").after(element("span", "tag new-label", "New"));

  const attached = message.entities?.chart;
  const chartUrl = attached?.thumb;
  if (chartUrl) {
    const chart = find(".chart");
    const button = find(".chart-button");
    chart.src = chartUrl;
    button.hidden = false;
    chart.onerror = () => {
      button.hidden = true;
    };
    button.addEventListener("click", event => {
      event.stopPropagation(); // don't also open the thread
      enlarge(attached.large || attached.original || chartUrl, chartUrl);
    });
  }

  find(".reply-count").textContent =
    message.conversation?.replies ?? nested.length;
  find(".like-count").textContent = message.likes?.total ?? 0;
  find(".replies").append(
    ...nested.map(child => makeComment(child, children, nextAncestors))
  );
  return card;
}

const membersOf = rootId => [...messages.values()]
  .filter(message => rootOf(message) === Number(rootId));

function thread(rootId, members = membersOf(rootId)) {
  members.sort(byId);

  const ids = new Set(members.map(message => Number(message.id)));
  const children = new Map();
  const roots = [];

  for (const message of members) {
    const id = Number(message.id);
    let parent = Number(message.conversation?.in_reply_to_message_id || 0);

    if (!ids.has(parent)) {
      parent = id !== Number(rootId) && ids.has(Number(rootId)) ?
        Number(rootId) :
        0;
    }
    if (parent && parent !== id) {
      if (!children.has(parent)) children.set(parent, []);
      children.get(parent).push(message);
    } else {
      roots.push(message);
    }
  }

  const card = clone("thread-template");
  card.querySelector(".comments").append(
    ...roots.map(message => makeComment(message, children))
  );
  return card;
}

function render() {
  // Group once, rather than rescanning every message for each thread.
  const groups = new Map();
  for (const message of messages.values()) {
    const root = rootOf(message);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(message);
  }
  const newest = list => list.reduce((max, m) => Math.max(max, Number(m.id)), 0);
  const sorted = [...groups].sort((a, b) => newest(b[1]) - newest(a[1]));

  $("threads").replaceChildren(...sorted.map(([rootId, members]) => threadCard(rootId, members)));
  tally();
}

function threadCard(rootId, members) {
  const card = thread(rootId, members);
  card.dataset.root = rootId;
  card.setAttribute("role", "button");
  // Replies are hidden in the list, so say when some of them are new.
  const replies = members.filter(m => Number(m.id) !== Number(rootId) && isNew(m)).length;
  if (replies) {
    card.append(element("span", "tag new-label", `${replies} new ${replies === 1 ? "reply" : "replies"}`));
  }
  card.setAttribute("aria-label", replies ? `Open discussion, ${replies} new replies` : "Open discussion");
  card.addEventListener("click", () => openThread(rootId));
  card.addEventListener("keydown", event => {
    if (event.target === card && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openThread(rootId);
    }
  });
  return card;
}

const filters = document.querySelectorAll(".tally button");

// Counts threads by the sentiment of their opening post.
function tally() {
  for (const button of filters) {
    const mood = button.dataset.filter;
    button.querySelector("b").textContent = $("threads").querySelectorAll(
      mood ? `.thread > .comments > .${mood}` : ".thread"
    ).length;
  }
}

function setFilter(mood) {
  $("threads").dataset.filter = mood;
  for (const button of filters) {
    button.setAttribute("aria-pressed", String(button.dataset.filter === mood));
  }
}

for (const button of filters) {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
}

async function openThread(rootId) {
  activeThread = Number(rootId);
  $("popup-thread").replaceChildren(thread(rootId));
  $("popup-status").textContent = "Loading replies…";
  $("popup").showModal();

  try {
    const result = await eel.get_thread(rootId)();
    if (activeThread !== Number(rootId)) return;

    for (const message of result.messages || []) {
      if (rootOf(message) === Number(rootId)) {
        messages.set(Number(message.id), message);
      }
    }

    $("popup-thread").replaceChildren(thread(rootId));
    const members = [...messages.values()]
      .filter(message => rootOf(message) === Number(rootId));
    const expected = Math.max(
      0, ...members.map(message => Number(message.conversation?.replies || 0))
    );
    const received = members.filter(message => Number(message.id) !== Number(rootId)).length;

    $("popup-status").textContent = received < expected ?
      `Showing ${received} of ${expected} replies.${result.error ? ` ${result.error}` : " Some replies were not returned by Stocktwits."}` :
      received ?
      "" :
      (result.error || "No replies found.");
  } catch (error) {
    if (activeThread === Number(rootId)) {
      $("popup-status").textContent = `Couldn’t load replies: ${error.message || error}`;
    }
  }
}

$("close").addEventListener("click", () => $("popup").close());
$("popup").addEventListener("click", event => {
  if (event.target === $("popup")) $("popup").close();
});
$("popup").addEventListener("close", () => {
  // Rebuild only the card that was open, so focus and position stay put.
  const old = $("threads").querySelector(`[data-root="${activeThread}"]`);
  if (old) {
    const card = threadCard(activeThread, membersOf(activeThread));
    const focused = old.contains(document.activeElement);
    old.replaceWith(card);
    if (focused) card.focus({ preventScroll: true });
    tally();
  }
  activeThread = null;
});

async function load(older = false, fresh = false) {
  const version = ++requestVersion;
  $("status").textContent = older ? "Loading older posts…" : `Loading ${symbol}…`;
  $("search-button").disabled = true;
  $("more").disabled = true;

  try {
    const result = await fetchStream(symbol, older ? oldest : null);
    if (version !== requestVersion) return;

    if (result.error) {
      $("status").textContent = `Couldn’t load ${symbol}: ${result.error}`;
      return;
    }

    // On refresh, keep older posts if the new page reaches what is already loaded.
    const joined = fresh && (result.messages || []).some(m => Number(m.id) <= streamNewest);
    if (fresh && !joined) messages.clear(); // replace only once new data has arrived
    for (const message of result.messages || []) {
      if (message?.id != null) messages.set(Number(message.id), message);
    }
    if (!joined) {
      oldest = result.cursor?.max ?? null;
      $("more").hidden = !result.cursor?.more || !oldest;
    }
    if (!older) {
      streamNewest = newestId(result.messages || []);
      markSeen(symbol, result.messages || []);
    }
    $("status").textContent = messages.size ?
      `${messages.size} posts loaded for ${symbol}.` :
      `No posts found for ${symbol}.`;
    render();
  } catch (error) {
    if (version === requestVersion) {
      $("status").textContent = `Couldn’t load ${symbol}: ${error.message || error}`;
    }
  } finally {
    if (version === requestVersion) {
      $("search-button").disabled = false;
      $("more").disabled = false;
    }
  }
}

$("search").addEventListener("submit", async event => {
  event.preventDefault();
  if (adding || fileError) return;
  const input = $("symbol").value.trim().replace(/^\$/, "").toUpperCase();
  if (!/^[A-Z0-9._-]{1,15}$/.test(input)) {
    goHome();
    notice = "Enter a valid ticker, such as AAPL or BTC.X.";
    $("symbol").value = input;
    renderWatchlist();
    $("symbol").focus();
    return;
  }
  await addTicker(input);
});

// Company details by symbol, filled in as streams arrive.
const profiles = new Map();

// Latest price by symbol. Fetched alongside posts, never holding them up.
const quotes = new Map();

async function loadQuote(name) {
  try {
    const result = await eel.get_quote(name)();
    quotes.set(name, result.error ? null : result);
  } catch {
    quotes.set(name, null);
  }
  if (name === symbol) showQuote(name);
  if (!$("home").hidden) renderWatchlist();
}

function quoteNode(name) {
  const quote = quotes.get(name);
  if (!quote) {
    return element("span", "quote", quotes.has(name) ? "Price unavailable" : "Loading price…");
  }
  const digits = quote.price < 1 ? 4 : 2;
  const price = quote.price.toLocaleString([], {
    style: "currency",
    currency: quote.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: digits
  });
  const node = element("span", "quote", element("strong", "", price));
  if (quote.percent != null) {
    const change = Number(quote.percent.toFixed(2));
    const trend = change > 0 ? "up" : change < 0 ? "down" : "";
    node.append(element("em", trend, `${change > 0 ? "▲ +" : change < 0 ? "▼ " : ""}${change.toFixed(2)}%`));
  }
  return node;
}

const showQuote = name => $("company-quote").replaceChildren(quoteNode(name));

let chartResize = null;
let chartRequest = 0;
let timeframe = "1h";

$("timeframes").addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  timeframe = button.dataset.timeframe;
  for (const other of $("timeframes").children) {
    other.setAttribute("aria-pressed", String(other === button));
  }
  showChart();
});

async function showChart() {
  const request = ++chartRequest;
  const holder = $("chart-area");
  chartResize?.disconnect();
  holder.replaceChildren(element("p", "chart-note", "Loading chart…"));
  const result = await eel.get_history(symbol, timeframe)();
  if (request !== chartRequest) return; // another ticker was opened
  if (result.error) {
    holder.replaceChildren(element("p", "chart-note", `Couldn’t load the chart. ${result.error}`));
    return;
  }
  const canvas = element("div", "chart-canvas");
  const note = `${timeframe} closes, exchange time, from ${result.source}`;
  holder.replaceChildren(element("p", "chart-note", note), canvas);

  chartResize = new ResizeObserver(() => drawChart(canvas, result.points, result.currency));
  chartResize.observe(canvas);
}

function svg(tag, attributes, text = "") {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.textContent = text;
  return node;
}

// Daily points are "YYYY-MM-DD"; the others are seconds, already in exchange time.
const chartDate = (time, withClock) =>
  new Date(typeof time === "string" ? `${time}T00:00:00Z` : time * 1000).toLocaleString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    ...(withClock && typeof time === "number" ? { hour: "numeric", minute: "2-digit" } : {})
  });

function drawChart(holder, points, currency) {
  const width = holder.clientWidth;
  const height = holder.clientHeight;
  if (!width || !height) return;
  const right = width - 64; // room for prices
  const bottom = height - 28; // room for dates
  const values = points.map(point => point.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = (high - low) * 0.08 || high * 0.01 || 1;
  const x = i => points.length > 1 ? i / (points.length - 1) * right : right / 2;
  const y = value => 8 + (high + pad - value) / (high - low + 2 * pad) * (bottom - 8);
  const price = value => value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: value < 1 ? 4 : 2
  });
  const chart = svg("svg", {
    viewBox: `0 0 ${width} ${height}`, width, height,
    role: "img", "aria-label": `Closing prices, latest ${price(values.at(-1))}`
  });

  for (let step = 0; step <= 4; step++) {
    const value = low + (high - low) * step / 4;
    chart.append(
      svg("line", { x1: 0, x2: right, y1: y(value), y2: y(value), class: "grid" }),
      svg("text", { x: right + 8, y: y(value) + 4 }, price(value)));
  }
  const line = values.map((value, i) => `${i ? "L" : "M"}${x(i)},${y(value)}`).join("");
  chart.append(
    svg("path", { d: `${line}L${x(values.length - 1)},${bottom}L${x(0)},${bottom}Z`, class: "fill" }),
    svg("path", { d: line, class: "line" }),
    svg("path", { d: `M0,${bottom}H${right}V0`, class: "axis" }));
  for (const [share, anchor] of [[0, "start"], [0.5, "middle"], [1, "end"]]) {
    const i = Math.round(share * (points.length - 1));
    chart.append(svg("text", { x: share * right, y: height - 8, "text-anchor": anchor },
      chartDate(points[i].time, false)));
  }

  const cursor = svg("line", { y1: 0, y2: bottom, class: "cursor", visibility: "hidden" });
  const dot = svg("circle", { r: 5, visibility: "hidden" });
  const readout = svg("text", { x: 8, y: 16, class: "readout" });
  chart.append(cursor, dot, readout);
  chart.addEventListener("pointermove", event => {
    const share = (event.clientX - chart.getBoundingClientRect().left) / right;
    const i = Math.round(Math.min(1, Math.max(0, share)) * (points.length - 1));
    cursor.setAttribute("x1", x(i));
    cursor.setAttribute("x2", x(i));
    dot.setAttribute("cx", x(i));
    dot.setAttribute("cy", y(values[i]));
    // SVG collapses repeated spaces, so the gap is set with dx.
    readout.textContent = chartDate(points[i].time, true);
    readout.append(svg("tspan", { dx: 16 }, values[i].toLocaleString("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: values[i] < 1 ? 4 : 2
    })));
    for (const node of [cursor, dot]) node.setAttribute("visibility", "visible");
  });
  chart.addEventListener("pointerleave", () => {
    readout.textContent = "";
    for (const node of [cursor, dot]) node.setAttribute("visibility", "hidden");
  });
  holder.replaceChildren(chart);
}

async function fetchStream(name, older) {
  if (!older) loadQuote(name);
  const result = await eel.get_stream(name, older)();
  if (result.profile) {
    profiles.set(name, {
      ...profiles.get(name),
      ...result.profile
    });
    if (name === symbol) showCompany(name);
  }
  return result;
}

const icon = (node, extra = {}) =>
  lucide.createElement(node, {
    "aria-hidden": "true",
    ...extra
  });

function element(tag, className, ...content) {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...content);
  return node;
}

function logoFor(name) {
  const image = element("img", "logo");
  image.alt = "";
  image.loading = "lazy";
  image.onerror = () => image.replaceWith(icon(lucide.Building2, {
    class: "logo"
  }));
  image.src = profiles.get(name)?.logo_url ||
    `https://logos.stocktwits-cdn.com/${encodeURIComponent(name)}.png`;
  return image;
}

// "ElectronicTechnology" -> "Electronic Technology"
const words = value => String(value).replace(/([a-z])([A-Z])/g, "$1 $2");

function facts(name) {
  const info = profiles.get(name) || {};
  const watchers = Number(info.watchlist_count);
  return [
    ["Exchange", info.exchange],
    ["Type", info.instrument_class && words(info.instrument_class)],
    ["Sector", info.sector && words(info.sector)],
    ["Industry", info.industry && words(info.industry)],
    ["Watchers", watchers ? watchers.toLocaleString() : ""]
  ].filter(([, value]) => value);
}

function showCompany(name) {
  $("company-logo").replaceChildren(logoFor(name));
  $("company-name").textContent = profiles.get(name)?.title || "";
  $("company-facts").replaceChildren(...facts(name).map(([label, value]) =>
    element("div", "", element("dt", "", label), element("dd", "", value))));
}

function openTicker(name) {
  symbol = name;
  newSince = watchlist.find(item => item.symbol === name)?.seen ?? null;
  streamNewest = 0;
  show("ticker");
  $("ticker-title").textContent = symbol;
  showCompany(symbol);
  showQuote(symbol);
  showChart();
  oldest = null;
  messages.clear();
  requestVersion++;
  $("threads").replaceChildren();
  setFilter("");
  showTab("posts");
  tally();
  $("more").hidden = true;
  load();
}

let adding = ""; // ticker being checked
let notice = ""; // message shown on the main page

// Check the ticker exists before putting it on the list.
async function addTicker(name) {
  goHome();
  await readWatchlist();
  if (watchlist.some(item => item.symbol === name)) {
    notice = `${name} is already on your list.`;
    renderWatchlist();
    return;
  }
  adding = name;
  renderWatchlist();
  try {
    const result = await fetchStream(name, null);
    if (result.error) throw new Error(result.error);
    const item = {
      symbol: name,
      seen: newestId(result.messages || [])
    };
    await update(list => {
      if (!list.some(other => other.symbol === name)) list.push(item);
    });
    stats.set(name, makeStat(item, result));
  } catch (error) {
    notice = `Couldn’t add ${name}: ${error.message || error}`;
    $("symbol").value = name;
  }
  adding = "";
  $("search-button").disabled = false;
  renderWatchlist();
}

$("more").addEventListener("click", () => {
  if (oldest) load(true);
});

function enlarge(url, fallback) {
  const image = $("lightbox-image");
  image.onerror = () => {
    image.onerror = null;
    image.src = fallback;
  };
  image.src = url;
  $("lightbox").showModal();
}
$("lightbox-close").addEventListener("click", () => $("lightbox").close());
$("lightbox").addEventListener("click", event => {
  if (event.target !== $("lightbox-image")) $("lightbox").close();
});

// Watchlist, saved to watchlist.json by app.py: [{ symbol, seen }]
let watchlist = [];
let fileError = ""; // set if the file can't be read, so it isn't overwritten
const stats = new Map(); // symbol -> { text, latest, fresh, checked }
let homeVersion = 0;

// The file is the source of truth: it is re-read before it is shown or changed.
async function readWatchlist() {
  const result = await eel.get_watchlist()();
  fileError = result.error || "";
  if (fileError) return;
  watchlist = result.items ?? []; // the file is created when a ticker is added
}

// Changes run one at a time, each applied to a fresh read of the file.
let queue = Promise.resolve();

function update(change) {
  queue = queue.then(async () => {
    await readWatchlist();
    if (fileError) return;
    change(watchlist);
    await save();
  }).catch(error => {
    notice = `Couldn’t update the watchlist: ${error.message || error}`;
  });
  return queue;
}

async function save() {
  if (fileError) return;
  const result = await eel.save_watchlist(watchlist)();
  if (result.error) {
    notice = result.error;
    renderWatchlist();
  }
}

const newestId = list => Math.max(0, ...list.map(m => Number(m.id) || 0));

function markSeen(name, posts) {
  stats.delete(name);
  return update(list => {
    let item = list.find(entry => entry.symbol === name);
    if (item) item.seen = newestId(posts); // don't add tickers opened from a post
  });
}

// Tickers without a value yet go last.
function sortedWatchlist() {
  const by = $("sort").value;
  if (!by) return watchlist;
  const value = item => (by === "new" ?
    stats.get(item.symbol)?.count : quotes.get(item.symbol)?.percent) ?? -Infinity;
  return [...watchlist].sort((a, b) => value(b) - value(a) || 0);
}

$("sort").addEventListener("change", () => renderWatchlist());

// Saves the order the list is showing on screen.
async function saveOrder() {
  const order = [...$("watchlist").children].map(li => li.dataset.symbol);
  const rank = item => (order.indexOf(item.symbol) + 1) || Infinity;
  const byOrder = list => list.sort((a, b) => rank(a) - rank(b) || 0);
  byOrder(watchlist);
  await update(byOrder);
  renderWatchlist();
}

$("watchlist").addEventListener("dragstart", event => {
  const item = event.target.closest?.("li");
  if (!item?.draggable) return;
  dragged = item;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", item.dataset.symbol);
  item.classList.add("dragging");
});

$("watchlist").addEventListener("dragover", event => {
  if (!dragged) return;
  event.preventDefault();
  const over = event.target.closest("li");
  if (!over || over === dragged) return;
  const items = [...$("watchlist").children];
  if (items.indexOf(dragged) < items.indexOf(over)) over.after(dragged);
  else over.before(dragged);
});

$("watchlist").addEventListener("drop", event => event.preventDefault());

$("watchlist").addEventListener("dragend", event => {
  if (!dragged) return;
  dragged.classList.remove("dragging");
  dragged = null;
  if (event.dataTransfer.dropEffect === "none") renderWatchlist(); // cancelled
  else saveOrder();
});

// Keyboard: Shift + arrow keys move the focused ticker.
$("watchlist").addEventListener("keydown", async event => {
  const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
  const item = event.target.closest("li");
  if (!step || !event.shiftKey || !item?.draggable) return;
  event.preventDefault();
  const next = step < 0 ? item.previousElementSibling : item.nextElementSibling;
  if (!next) return;
  if (step < 0) next.before(item);
  else next.after(item);
  const name = item.dataset.symbol;
  await saveOrder();
  $("watchlist").querySelector(`li[data-symbol="${CSS.escape(name)}"] .ticker`)?.focus();
});

let dragged = null; // the list item being dragged

function renderWatchlist() {
  if (dragged) return; // redrawing would drop the item being dragged
  $("watchlist").replaceChildren(...sortedWatchlist().map(item => {
    const stat = stats.get(item.symbol) || {
      text: "…",
      latest: "Checking"
    };
    const row = document.createElement("li");
    row.dataset.symbol = item.symbol;
    row.draggable = !$("sort").value; // a sorted view has its own order
    const open = document.createElement("button");
    open.type = "button";
    open.className = "ticker" + (stat.fresh ? " fresh" : "");
    const info = profiles.get(item.symbol) || {};
    const about = facts(item.symbol)
      .filter(([label]) => label !== "Type")
      .map(([label, value]) => label === "Watchers" ? `${value} watchers` : value);
    open.append(
      logoFor(item.symbol),
      element("strong", "", item.symbol),
      element("span", "name", info.title || ""),
      quoteNode(item.symbol),
      element("span", "", about.join(", ")),
      element("span", "latest", icon(lucide.Clock), " ", stat.latest),
      element("b", "", stat.text)
    );
    open.addEventListener("click", () => openTicker(item.symbol));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove";
    remove.setAttribute("aria-label", `Remove ${item.symbol}`);
    remove.append(lucide.createElement(lucide.X, {
      "aria-hidden": "true"
    }));
    remove.addEventListener("click", async () => {
      await update(list => {
        const index = list.findIndex(entry => entry.symbol === item.symbol);
        if (index >= 0) list.splice(index, 1);
      });
      renderWatchlist();
    });
    row.append(open, remove);
    return row;
  }));
  $("home-status").textContent = adding ?
    `Adding ${adding}…` :
    fileError || notice || (watchlist.length ? "" : "Your watchlist is empty. Enter a ticker above to add it.");
}

$("export").addEventListener("click", async () => {
  await readWatchlist();
  if (fileError) return renderWatchlist();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(watchlist, null, 2)], { type: "application/json" }));
  link.download = "watchlist.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

$("remove-all").addEventListener("click", async () => {
  await readWatchlist();
  const count = watchlist.length;
  if (fileError) return renderWatchlist();
  const what = count === 1 ? "1 ticker" : `all ${count} tickers`;
  if (count && !confirm(`Remove ${what} and delete watchlist.json? Export first if you want a copy.`)) return;
  notice = "";
  // Queued, so a change already in progress can't write the file back afterwards.
  queue = queue.then(async () => {
    const result = await eel.delete_watchlist()();
    if (result.error) {
      notice = result.error;
      return;
    }
    watchlist = [];
    stats.clear();
  }).catch(error => {
    notice = `Couldn’t delete the watchlist: ${error.message || error}`;
  });
  await queue;
  renderWatchlist();
});

$("import").addEventListener("click", () => $("import-file").click());

// Importing adds tickers to the list; it never removes or overwrites any.
$("import-file").addEventListener("change", async () => {
  const file = $("import-file").files[0];
  if (!file) return;
  try {
    const data = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
    if (!Array.isArray(data) ||
      !data.every(item => /^[A-Z0-9._-]{1,15}$/i.test(item?.symbol))) {
      throw new Error("it isn’t a watchlist file.");
    }
    let added = 0;
    await update(list => {
      for (const item of data) {
        const name = String(item.symbol).toUpperCase();
        if (list.some(other => other.symbol === name)) continue;
        list.push(Number.isFinite(item.seen) ? { symbol: name, seen: item.seen } : { symbol: name });
        added++;
      }
    });
    notice = `Imported ${added} new ${added === 1 ? "ticker" : "tickers"}.`;
  } catch (error) {
    notice = `Couldn’t import ${file.name}: ${error.message}`;
  }
  $("import-file").value = ""; // so the same file can be picked again
  renderWatchlist();
  refreshStats();
});

function makeStat(item, result) {
  const list = result.messages || [];
  // First check of a ticker sets the starting point.
  if (item.seen == null) {
    item.seen = newestId(list);
    update(saved => {
      const entry = saved.find(other => other.symbol === item.symbol);
      if (entry) entry.seen ??= item.seen;
    });
  }
  const count = list.filter(m => Number(m.id) > item.seen).length;
  const more = count > 0 && count === list.length && result.cursor?.more;
  const date = new Date(list[0]?.created_at);
  return {
    count,
    text: `${count}${more ? "+" : ""} new`,
    fresh: count > 0,
    latest: Number.isNaN(date.getTime()) ? "No posts" : `Latest ${date.toLocaleString([], {
      month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
    })}`,
    checked: Date.now()
  };
}

// A few requests at a time, to stay gentle on rate limits. Unless forced, at most once a minute per ticker.
async function refreshStats(force = false) {
  const version = ++homeVersion;
  const due = watchlist.filter(item =>
    force || Date.now() - (stats.get(item.symbol)?.checked || 0) >= 60000);
  const stale = () => version !== homeVersion || $("home").hidden;

  async function worker() {
    while (due.length && !stale()) {
      const item = due.shift();
      let stat;
      try {
        const result = await fetchStream(item.symbol, null);
        if (result.error) throw new Error(result.error);
        stat = makeStat(item, result);
      } catch {
        stat = {
          text: "?",
          latest: "Couldn’t check",
          checked: Date.now()
        };
      }
      stats.set(item.symbol, stat);
      if (!stale()) renderWatchlist();
    }
  }
  await Promise.all([worker(), worker(), worker()]);
}

let newsRequest = 0;

async function loadNews() {
  const request = ++newsRequest;
  const name = symbol;
  const note = text => element("p", "chart-note", text);
  $("news").replaceChildren(note("Loading news…"));
  let result;
  try {
    result = await eel.get_news(name)();
  } catch (error) {
    result = { error: error.message || String(error) };
  }
  if (request !== newsRequest) return; // a later request replaced this one
  if (result.error) {
    $("news").replaceChildren(note(`Couldn’t load news. ${result.error}`));
    return;
  }
  if (!result.items.length) {
    $("news").replaceChildren(note(`No news found for ${name}.`));
    return;
  }
  $("news").replaceChildren(note("From Yahoo Finance"), ...result.items.map(item => {
    const link = element("a", "", item.title);
    link.href = item.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const date = item.time ? new Date(item.time * 1000).toLocaleString([], {
      month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
    }) : "";
    return element("article", "story", element("h2", "", link),
      element("span", "time", date), element("p", "", item.summary));
  }));
}

function showTab(tab) {
  newsRequest++; // drop any news still in flight
  $("posts-panel").hidden = tab !== "posts";
  $("news").hidden = tab !== "news";
  for (const button of $("tabs").children) {
    button.setAttribute("aria-pressed", String(button.dataset.tab === tab));
  }
  if (tab === "news") loadNews();
}

$("tabs").addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button) showTab(button.dataset.tab);
});

let profileRequest = 0;

function profileView(user, posts, status) {
  const joined = new Date(user.join_date);
  const stats = [
    ["Followers", user.followers?.toLocaleString()],
    ["Following", user.following?.toLocaleString()],
    ["Posts", user.ideas?.toLocaleString()],
    ["Likes given", user.like_count?.toLocaleString()],
    ["Watching", user.watchlist_stocks_count?.toLocaleString()],
    ["Joined", Number.isNaN(joined.getTime()) ? "" :
      joined.toLocaleDateString([], { month: "short", year: "numeric", timeZone: "UTC" })]
  ].filter(([, value]) => value);
  const about = [user.name, user.official ? "Official account" : "", user.location].filter(Boolean);
  const unknown = () => icon(lucide.UserRound, { class: "profile-photo" });
  let photo = unknown();
  const source = user.avatar_url_ssl || user.avatar_url;
  if (source) {
    photo = element("img", "profile-photo");
    photo.alt = `${user.username}'s picture`;
    photo.onerror = () => photo.replaceWith(unknown());
    photo.src = source;
  }
  $("profile-body").replaceChildren(
    element("div", "profile-card", photo,
      element("div", "", element("strong", "", user.name || user.username),
        element("span", "time", [`@${user.username}`, ...about.slice(user.name ? 1 : 0)].join(", ")))),
    element("p", "", user.bio ? plainText(user.bio) : ""),
    element("dl", "", ...stats.map(([label, value]) =>
      element("div", "", element("dt", "", label), element("dd", "", value)))),
    element("p", "chart-note", status),
    ...posts.map(message => {
      const body = element("p", "");
      appendFormattedText(body, message.body);
      const date = new Date(message.created_at);
      return element("article", "story", element("span", "time",
        Number.isNaN(date.getTime()) ? "" : date.toLocaleString()), body);
    }));
}

async function openProfile(user) {
  const request = ++profileRequest;
  $("profile-name").textContent = user.username;
  profileView(user, [], "Loading profile…");
  if (!$("profile").open) $("profile").showModal();
  let result;
  try {
    result = await eel.get_user(user.username)();
  } catch (error) {
    result = { error: error.message || String(error) };
  }
  if (request !== profileRequest) return;
  if (result.error) {
    profileView(user, [], `Couldn’t load the full profile. ${result.error}`);
    return;
  }
  profileView({ ...user, ...result.user }, result.messages,
    result.messages.length ? "Recent posts" : "No recent posts.");
}

$("profile-close").addEventListener("click", () => $("profile").close());
$("profile").addEventListener("click", event => {
  if (event.target === $("profile")) $("profile").close();
});

function show(view) {
  $("home").hidden = view !== "home";
  $("ticker-view").hidden = view !== "ticker";
  $("about-view").hidden = view !== "about";
  $("refresh").hidden = view === "about"; // nothing to reload there
  if (view === "about") $("about-link").setAttribute("aria-current", "page");
  else $("about-link").removeAttribute("aria-current");
  window.scrollTo(0, 0);
}

function goHome() {
  notice = "";
  requestVersion++; // ignore any ticker load still in flight
  $("search-button").disabled = Boolean(adding);
  $("symbol").value = "";
  show("home");
  renderWatchlist();
  readWatchlist().then(() => {
    renderWatchlist();
    refreshStats();
  });
}

$("refresh").addEventListener("click", async () => {
  const button = $("refresh");
  button.disabled = true;
  try {
    if ($("home").hidden) await Promise.all([load(false, true), showChart(), $("news").hidden ? null : loadNews()]);
    else {
      await readWatchlist(); // picks up edits made to the file
      stats.clear();
      renderWatchlist();
      await refreshStats(true);
    }
  } finally {
    button.disabled = false;
  }
});

$("back").addEventListener("click", goHome);
$("about-back").addEventListener("click", goHome);
$("about-link").addEventListener("click", () => {
  requestVersion++; // ignore any ticker load still in flight
  $("search-button").disabled = Boolean(adding);
  show("about");
});
document.querySelector(".brand").addEventListener("click", event => {
  event.preventDefault();
  goHome();
});
setInterval(() => {
  if (!$("home").hidden) refreshStats();
}, 5 * 60000);
// Show a spinner beside any status message that is still in progress.
for (const id of ["status", "home-status", "popup-status"]) {
  const node = $(id);
  const mark = () => {
    if (!node.textContent.endsWith("…") || node.querySelector("svg")) return;
    node.prepend(lucide.createElement(lucide.LoaderCircle, {
      class: "spin",
      "aria-hidden": "true"
    }));
  };
  new MutationObserver(mark).observe(node, {
    childList: true
  });
  mark();
}
// The tab icon is the same Lucide mark as the header.
const logo = lucide.createElement(lucide.MessagesSquare, {
  xmlns: "http://www.w3.org/2000/svg",
  stroke: "#111",
  style: "background:#ffe70a"
});
$("favicon").href = `data:image/svg+xml,${encodeURIComponent(logo.outerHTML)}`;
show("home");
goHome();