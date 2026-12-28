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
  <a href="#-features">Features</a> ·
  <a href="#-screenshots">Screenshots</a> ·
  <a href="#-getting-started">Getting started</a> ·
  <a href="#-good-to-know">Good to know</a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/watchlist.png" alt="OpenTwit watchlist showing ticker prices and new-post counts" width="760">
</p>

<p align="center">
  <sub>Interface screenshots use illustrative data.</sub>
</p>

---

## What is OpenTwit?

OpenTwit is a lightweight desktop window for following public Stocktwits conversations without creating an account.

I built it because I wanted a simple way to keep up with what people were saying about the stocks I follow, without signing up, juggling tabs or dealing with unnecessary clutter.

Your watchlist, prices, posts, news and discussions all live in one place.

## ✨ Features

| | Feature | What it does |
|:--:|---|---|
| 👤 | **No sign-up** | Browse public posts and replies without an account or registration prompts. |
| 📋 | **A watchlist at a glance** | Keep your tickers together with prices and new-post counts. |
| 🆕 | **New-post tracking** | Easily spot posts published since your last visit. |
| 💬 | **Threaded conversations** | Follow replies in context instead of digging through a flat feed. |
| 📈 | **Ticker insights** | Bring price charts, discussions and news together on one page. |
| 📰 | **Latest news** | See Yahoo Finance headlines alongside the conversation. |
| 🔍 | **Public profiles** | Explore who's posting and browse their recent activity. |
| 🗂️ | **Your watchlist, your way** | Rearrange, import and export your tickers. Your data stays in a local file. |

## 📸 Screenshots

### 👀 Your watchlist, at a glance

See prices and new-post counts together. Posts you haven't seen since your last visit are marked **New**.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/newposts.png" alt="New posts highlighted in the OpenTwit watchlist" width="680">
</p>

### 📈 Everything about a ticker

Open a ticker to explore its price chart, Stocktwits discussions and related news without switching between apps.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/ticker.png" alt="Ticker page showing a price chart, posts and news" width="680">
</p>

### 📰 Keep up with the news

Browse Yahoo Finance headlines directly from the ticker page.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/news.png" alt="Yahoo Finance news headlines in OpenTwit" width="680">
</p>

### 💬 Follow the conversation

Replies stay underneath the posts they belong to, making discussions easier to follow.

You can also filter posts by **Bullish** or **Bearish** sentiment.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/threads.png" alt="Threaded Stocktwits conversation with nested replies" width="680">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/sentiment.png" alt="Bullish and Bearish sentiment filters" width="480">
</p>

### 👤 See who's behind the posts

Select a username or profile picture to explore a public profile, including account information and recent posts.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/profile.png" alt="Public Stocktwits profile card showing account details and recent activity" width="580">
</p>

### 🔒 Your watchlist stays yours

Reorder your tickers and import or export your watchlist whenever you like.

Your configuration is stored locally in `watchlist.json`, alongside the application.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/storage.png" alt="Local watchlist storage with import and export options" width="580">
</p>

## 🚀 Getting started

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

That's it. Your watchlist is ready.

### ⚡ Quick start

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/quickstart.png" alt="Four-step OpenTwit quick start guide" width="760">
</p>

## 💡 Good to know

A few things worth knowing before you get started.

| Topic | Details |
|---|---|
| 🖥️ **Platform** | Designed for desktop use. |
| 🌐 **Data sources** | OpenTwit retrieves public content from Stocktwits and Yahoo Finance. |
| 🔌 **Unofficial access** | Neither service guarantees uninterrupted access. APIs and access restrictions can change, and some discussions may load partially. |
| 🕵️ **Privacy** | No accounts or stored credentials. Requests go directly to the relevant services to retrieve content. Fonts and images may also load from their respective hosts. |
| 💾 **Local storage** | Your watchlist is saved locally in `watchlist.json`. |
| 🚦 **HTTP 403 / 429 errors** | These usually indicate access restrictions or rate limiting. Wait before retrying and consider keeping your watchlist shorter. |
| 🔄 **Missing prices or news** | Try pressing **Refresh**. |
| 🪟 **Window won't open** | Check your browser installation and try reinstalling the Python requirements. |
| 🧪 **Testing** | There is currently no automated test suite. Recent features have not been independently verified against the live services. |

## 🔧 How it works

OpenTwit keeps things straightforward.

The desktop interface communicates with `app.py`, which retrieves the requested information from Stocktwits and Yahoo Finance and passes it back to the window.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/dataflow.png" alt="OpenTwit data flow between the desktop window, app.py, Stocktwits and Yahoo Finance" width="760">
</p>

### 🔐 Privacy by design

No OpenTwit account, analytics pipeline or credential storage.

<p align="center">
  <img src="https://raw.githubusercontent.com/iteratequickly/OpenTwit/refs/heads/main/assets/privacy.png" alt="OpenTwit privacy overview showing what information leaves your computer" width="640">
</p>

## ⚖️ Licence and Terms

### 📜 Terms of Service
OpenTwit accesses publicly available content from third-party services. Users are responsible for complying with the applicable Terms of Service, usage restrictions and rate limits of those services. Automated, bulk or repetitive requests may be restricted.

### 🚨 Disclaimer
This software is provided "as-is", without warranty of any kind. OpenTwit is an independent project and is not affiliated with, endorsed by or officially associated with Stocktwits or Yahoo. The authors accept no responsibility for service interruptions, inaccurate or incomplete data, account restrictions, access limitations or any loss arising from the use of this software.

Nothing displayed by OpenTwit constitutes financial advice or a recommendation to buy or sell any security or asset.

### 📄 Licence
This project is licensed under the **MIT Licence**. See the [LICENSE](LICENSE) file for details.
