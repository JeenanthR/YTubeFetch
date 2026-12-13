# 🎬 YTubeFetch — Serverless Ad-Free YouTube Downloader Telegram Bot

[![Telegram Bot](https://img.shields.io/badge/Telegram-@YTubeFetch__bot-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/YTubeFetch_bot)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://ytubefetch-two.vercel.app)

**YTubeFetch** (`@YTubeFetch_bot`) is a fast, ad-free Telegram bot built with **Node.js** and deployed on **Vercel Serverless Functions**. Send any public YouTube Video, Shorts, or long-form lecture URL to receive instant, direct download links for **720p MP4**, **360p MP4**, and **MP3 Audio**—with zero pop-up ads, zero redirects, and automatic multi-API failover for both audio and video.

---

## ✨ Key Features

- **🚫 100% Ad-Free Experience:** Clean inline Telegram buttons directly deliver media files without third-party ad-heavy websites.
- **🎥 Multi-Format Support:** Download videos in **720p MP4** or **360p MP4**, or extract high-quality **MP3 / M4A Audio**.
- **🔄 Full Dual-Engine Failover (Audio & Video):** Routes standard videos through an async CDN transcoding pipeline (`403` IP-lock bypass) and seamlessly fails over to a secondary stream extraction engine (`YTStream`) for **long-duration videos (1–4+ hour courses)** or slow audio conversions.
- **⚡ Serverless & Scalable:** Powered by Vercel webhook endpoints (`/api/bot`) for instant response times and zero server maintenance.
- **📱 Supports Videos, Shorts & Long Courses:** Works seamlessly with `youtube.com/watch`, `youtu.be`, and `youtube.com/shorts` URLs.

---

## 🏗️ Architecture & How It Works

```text
User (Telegram) ──► Telegram Webhook ──► Vercel Serverless (/api/bot.js)
                                               │
                        ┌──────────────────────┴──────────────────────┐
                        ▼                                             ▼
            YouTube oEmbed Metadata                    Dual-Engine Media Pipeline (/api/youtube.js)
         (Title & HD Thumbnail Preview)           ┌───────────────────┴───────────────────┐
                                                  ▼                                       ▼
                                         Audio Engine (MP3)                      Video Engine (MP4)
                                ┌─────────────────┴─────────────────┐   ┌─────────────────┴─────────────────┐
                                ▼                                   ▼   ▼                                   ▼
                        Primary MP3 CDN                     YTStream Audio      Primary Async CDN           YTStream Video
                     (Fast Direct MP3)                  (Long-Video Failover)   (Zero 403 IP-Lock)      (1–4h+ Course Failover)
```

1. **Metadata Extraction:** Extracts the 11-character video ID and fetches the video title and thumbnail via YouTube's `oEmbed` endpoint.
2. **Interactive Format Selection:** Displays an inline keyboard (`720p MP4`, `360p MP4`, `MP3 Audio`) using callback payloads.
3. **Resilient Media Delivery:** Polls non-IP-locked CDN endpoints for fast downloads and automatically switches to `YTStream` (`formats` & `adaptiveFormats`) whenever a video exceeds standard free-tier duration caps or takes too long to transcode.

---

## 🛠️ Tech Stack

- **Runtime:** Node.js
- **Bot Framework:** `node-telegram-bot-api` (Webhook mode)
- **HTTP Client:** `axios`
- **Hosting:** Vercel Serverless Functions
- **APIs:** YouTube oEmbed API, RapidAPI (`YouTube MP3`, `YouTube Info & Download API`, `YTStream`)

---

## 📂 Project Structure

```text
YTubeFetch/
├── api/
│   ├── bot.js          # Telegram webhook handler, commands & inline button callbacks
│   └── youtube.js      # URL parser, metadata fetcher & dual-engine CDN/stream pipeline
├── package.json        # Dependencies and scripts
├── vercel.json         # Vercel serverless routing configuration
└── README.md           # Project documentation
```

---

## 🚀 Self-Hosting & Local Setup

### 1. Clone the Repository
```bash
git clone [https://github.com/JeenanthR/YTubeFetch.git](https://github.com/JeenanthR/YTubeFetch.git)
cd YTubeFetch
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the root directory (or add these variables in your **Vercel Project Settings → Environment Variables**):

```env
BOT_TOKEN=your_telegram_bot_token_from_botfather
RAPIDAPI_KEY=your_rapidapi_key
```

### 3. Deploy to Vercel & Register Webhook
Push your repository to GitHub and import it into Vercel. Once deployed, bind your Telegram bot webhook by visiting:

```text
[https://api.telegram.org/bot](https://api.telegram.org/bot)<YOUR_BOT_TOKEN>/setWebhook?url=https://<YOUR_VERCEL_DOMAIN>/api/bot&drop_pending_updates=true
```

---

## 🤖 Live Demo

Try the live bot directly on Telegram: **[@YTubeFetch_bot](https://t.me/YTubeFetch_bot)**

1. Open [@YTubeFetch_bot](https://t.me/YTubeFetch_bot) and tap **Start** (`/start`).
2. Paste any public YouTube Video, Shorts, or Course link.
3. Choose **720p MP4**, **360p MP4**, or **MP3 Audio** and tap the download button.

---

## ⚠️ Disclaimer

This project is built for educational and personal use only. Please respect YouTube's Terms of Service and copyright laws when downloading content.

---

## 👨‍💻 Author

**Jeenanth R**  
- GitHub: [@JeenanthR](https://github.com/JeenanthR)
- Live Bot: [@YTubeFetch_bot](https://t.me/YTubeFetch_bot)
