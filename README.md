<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/logo.png" alt="OpenTwit logo" width="100">
</p>

<h1 align="center">OpenTwit</h1>

<p align="center">
  <strong>Your tickers. The conversation. One window.</strong>
</p>

<p align="center">
  Follow the conversation around your favourite stocks from your desktop.
  <br>
  <strong>No account. No analytics. Just the conversation.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT"></a>
  <a href="https://github.com/iteratequickly/OpenTwit/releases"><img src="https://img.shields.io/github/downloads/iteratequickly/OpenTwit/total.svg?label=Downloads" alt="Downloads"></a>
  <a href="https://github.com/iteratequickly/OpenTwit/releases"><img src="https://img.shields.io/github/v/release/iteratequickly/OpenTwit" alt="GitHub release"></a>
  <a href="https://www.python.org/downloads/"><img src="https://img.shields.io/badge/Python-3.10%2B-blue" alt="Python 3.10+"></a>
  <a href="#-getting-started"><img src="https://img.shields.io/badge/Platform-Desktop-green" alt="Platform: Desktop"></a>
</p>

<p align="center">
  <a href="#-features">Features</a> ·
  <a href="#-a-closer-look">A closer look</a> ·
  <a href="#-getting-started">Getting started</a> ·
  <a href="#-good-to-know">Good to know</a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/watchlist.png" alt="OpenTwit watchlist showing ticker prices and new-post counts" width="760">
</p>

<p align="center">
  <sub>Images of the interface are illustrations with made-up data.</sub>
</p>


## What is OpenTwit?

OpenTwit is a lightweight desktop window for following public Stocktwits conversations without creating an account.

I built it because I wanted a simple way to keep up with what people were saying about the stocks I follow, without signing up, juggling tabs or dealing with unnecessary clutter.

Your watchlist, prices, posts, news and discussions all live in one place.

## ✨ Features

| | Feature | What it does |
|:--:|---|---|
| 👤 | **No sign-up** | Browse public posts and replies without an account or registration prompts. |
| 📋 | **A watchlist at a glance** | See prices and new-post counts, and sort by either. |
| 🆕 | **New-post tracking** | Posts and replies published since your last visit are labelled. |
| 💬 | **Threaded conversations** | Follow replies in context, and filter by Bullish or Bearish. |
| 📈 | **Price charts** | View 1h, 4h and 1d charts beside the discussion. |
| 📰 | **Latest news** | Read Yahoo Finance headlines on the ticker page. |
| 🔗 | **Ticker links** | Select a `$TICKER` in a post to open its stream. |
| 🔍 | **Public profiles** | See who's posting and browse their recent activity. |
| 🗂️ | **Your watchlist, your way** | Drag to reorder, import, export or remove all. |

## 📸 A closer look

### 📈 Everything about a ticker

Open a ticker to see its price chart, Stocktwits posts and related news without switching apps.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/ticker.png" alt="Ticker page with a price chart, Posts and News tabs and two posts" width="680">
</p>

### 🆕 Know what's new

The watchlist counts posts since you last opened each ticker. On the ticker page, those posts are marked **New**.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/newposts.png" alt="Posts published after your last visit are marked new" width="680">
</p>

### 📰 Keep up with the news

Switch from **Posts** to **News** for Yahoo Finance headlines.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/news.png" alt="News tab listing example headlines" width="680">
</p>

### 💬 Follow the conversation

Select a post to open its thread, where replies sit underneath the messages they answer.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/threads.png" alt="Opening post with nested replies" width="480">
</p>

You can filter threads by the **Bullish** or **Bearish** sentiment of the opening post. Counts cover loaded posts only.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/sentiment.png" alt="All, Bullish and Bearish filter buttons" width="480">
</p>

### 👤 See who's behind the posts

Select a username or profile picture to open a public profile with account details and recent posts.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/profile.png" alt="Profile card with picture, counts and a recent post" width="480">
</p>

### 🔒 Your watchlist stays yours

Your watchlist is stored in `watchlist.json`, beside the application.

- **Reorder:** set **Sort by** to **My order**, then drag a ticker, or focus it and press Shift with an arrow key.
- **Export** and **Import:** save a copy, or add the tickers from one without overwriting your own.
- **Remove all:** delete your tickers and the file, after confirmation.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/storage.png" alt="Local watchlist storage with import and export" width="580">
</p>

## 🚀 Getting started

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/quickstart.png" alt="Four-step OpenTwit quick start guide" width="760">
</p>

### 🧰 Requirements

- Python 3.10 or newer (recommended)
- An internet connection
- A desktop browser

### 📦 Installation

**1. Clone the repository**

```bash
git clone https://github.com/iteratequickly/OpenTwit.git
cd OpenTwit
```

**2. Create a virtual environment**

```bash
python -m venv .venv
```

**3. Activate the environment**

macOS / Linux:

```bash
source .venv/bin/activate
```

Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

**4. Install dependencies**

```bash
python -m pip install -r requirements.txt
```

**5. Launch OpenTwit**

```bash
python app.py
```

**6. Add your first ticker**

Enter a symbol such as `AAPL` and select **Add ticker**.

### 🛠️ Build an executable (optional)

```bash
python -m pip install pyinstaller "setuptools<81"
python -m eel app.py web --onefile --noconsole
```

The result is in the `dist` folder. Keep it somewhere you can write to, because `watchlist.json` is saved beside it.

## 💡 Good to know

| Topic | Details |
|---|---|
| 🖥️ **Platform** | Designed for desktop use. |
| 🌐 **Data sources** | Public content from Stocktwits and Yahoo Finance. |
| 🔌 **Unofficial access** | Neither service guarantees access. APIs and restrictions can change, and some threads may load partially. |
| 🕵️ **Privacy** | No accounts or stored credentials. |
| 🚦 **HTTP 403 / 429 errors** | Usually access restrictions or rate limiting. Wait before retrying and keep your watchlist shorter. |
| 🔄 **Missing prices or news** | Try pressing **Refresh**. |
| 🪟 **Window won't open** | Check your browser installation and reinstall the Python requirements. |
| 🧪 **Testing** | There is no automated test suite. Recent features have not been independently verified against the live services. |

## 🔧 How it works

The desktop interface talks to `app.py`, which retrieves information from Stocktwits and Yahoo Finance and passes it back to the window.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/dataflow.png" alt="Data flow between the window, app.py, Stocktwits and Yahoo Finance" width="760">
</p>

### 🔐 Privacy by design

There is no OpenTwit account, analytics or credential storage. Requests go directly to the services that hold the content, and fonts and images load from their hosts.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/privacy.png" alt="What information leaves your computer" width="640">
</p>

## ⚖️ Licence and Terms

### 📜 Terms of Service
OpenTwit accesses publicly available content from third-party services. Users are responsible for complying with the applicable Terms of Service, usage restrictions and rate limits of those services. Automated, bulk or repetitive requests may be restricted.

### 🚨 Disclaimer
This software is provided "as-is", without warranty of any kind. OpenTwit is an independent project and is not affiliated with, endorsed by or officially associated with Stocktwits or Yahoo. The authors accept no responsibility for service interruptions, inaccurate or incomplete data, account restrictions, access limitations or any loss arising from the use of this software.

Nothing displayed by OpenTwit constitutes financial advice or a recommendation to buy or sell any security or asset.

### 📄 Licence
This project is licensed under the **MIT Licence**. See the [LICENSE](LICENSE) file for details.

Icons are from [Lucide](https://lucide.dev) (ISC licence).
