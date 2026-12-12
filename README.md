# 🎬 YTubeFetch — Serverless YouTube Downloader Telegram Bot

[![Node.js](https://img.shields.io/badge/Node.js-18.x+-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com/)
[![Telegram Bot API](https://img.shields.io/badge/Telegram-Bot%20API-26A5E4?style=flat-square&logo=telegram&logoColor=white)](https://core.telegram.org/bots/api)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](https://opensource.org/licenses/MIT)

**YTubeFetch** (`@YTubeFetch_bot`) is a fast, 100% serverless Telegram bot built with **Node.js** and **Vercel Serverless Functions**. It extracts ad-free, direct download links for public **YouTube Videos** and **YouTube Shorts** in multiple formats (`720p MP4`, `360p MP4`, and `MP3 Audio`) without pop-ups or third-party redirects.

🤖 **Live Bot:** [@YTubeFetch_bot](https://t.me/YTubeFetch_bot)

---

## ✨ Features

- **⚡ 100% Serverless & Webhook-Driven:** Runs on Vercel Serverless Functions with zero idle server costs and instant webhook responses.
- **🚫 Zero Ads & Direct Links:** Delivers clean, direct stream URLs via Telegram inline buttons—no ad-heavy landing pages or redirects.
- **🎞️ Multi-Format Selection:**
  - **🎥 720p MP4** (HD Video)
  - **📱 360p MP4** (Data-Saver Video)
  - **🎵 MP3 Audio** (High-Quality Audio Stream)
- **🖼️ Rich Media Previews:** Automatically fetches video thumbnails and titles before generating download links.
- **🛡️ Resilient Webhook Handling:** Built-in timeout safeguards and clean `200 OK` webhook responses to prevent Telegram retry loops.

---

## 🏗️ Architecture

```text
Telegram User ──▶ Telegram Bot API (Webhook) ──▶ Vercel Serverless (/api/bot)
                                                         │
                                                         ▼
                                              Stream Extractor (/api/youtube)
                                                         │
                                                         ▼
                                            Direct Media URL (MP4 / MP3)
```

---

## 📂 Project Structure

```text
YTubeFetch/
├── api/
│   ├── bot.js          # Telegram webhook handler & inline keyboard controller
│   └── youtube.js      # Video metadata & stream URL extraction logic
├── package.json        # Project dependencies & configuration
├── vercel.json         # Vercel serverless routing & timeout configuration
└── README.md           # Project documentation
```

---

## 🚀 Quick Setup & Deployment

### 1. Prerequisites
- A Telegram Bot Token from [@BotFather](https://t.me/BotFather)
- A free API key from [RapidAPI (YTStream)](https://rapidapi.com/)
- A [Vercel](https://vercel.com/) account connected to your GitHub

### 2. Clone the Repository
```bash
git clone [https://github.com/JeenanthR/YTubeFetch.git](https://github.com/JeenanthR/YTubeFetch.git)
cd YTubeFetch
npm install
```

### 3. Configure Environment Variables
Add the following environment variables in your **Vercel Project Settings → Environment Variables** (or in a local `.env` file for testing):

| Variable | Description | Required |
| :--- | :--- | :---: |
| `BOT_TOKEN` | Telegram Bot API token obtained from `@BotFather` | ✅ |
| `RAPIDAPI_KEY` | Your `X-RapidAPI-Key` for the YTStream extraction endpoint | ✅ |

### 4. Deploy to Vercel
Push your code to GitHub and import the repository into Vercel, or deploy via CLI:
```bash
vercel --prod
```

### 5. Connect Telegram Webhook
Once deployed, link your Vercel domain to Telegram by visiting the following URL in your browser:
```text
[https://api.telegram.org/bot](https://api.telegram.org/bot)<YOUR_BOT_TOKEN>/setWebhook?url=https://<YOUR_VERCEL_DOMAIN>/api/bot
```

---

## 💬 Usage

1. Open [@YTubeFetch_bot](https://t.me/YTubeFetch_bot) on Telegram and send `/start`.
2. Paste any public **YouTube Video** or **YouTube Shorts** link.
3. Tap your preferred format (**720p MP4**, **360p MP4**, or **MP3 Audio**).
4. Click the generated download button to save the file directly.

---

## ⚠️ Disclaimer

This project is intended for personal and educational use only. Users are responsible for complying with YouTube's Terms of Service and applicable copyright laws when downloading content.

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to fork the repository and submit a pull request.

⭐ **If you found this project helpful, consider giving it a star on GitHub!**
