# 🎬 YTubeFetch — Serverless Ad-Free YouTube Downloader Telegram Bot

[![Telegram Bot](https://img.shields.io/badge/Telegram-@YTubeFetch__bot-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/YTubeFetch_bot)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://ytubefetch-two.vercel.app)

**YTubeFetch** (`@YTubeFetch_bot`) is a fast, ad-free Telegram bot built with **Node.js** and deployed on **Vercel Serverless Functions**. Send any public YouTube Video or Shorts URL to receive instant, direct CDN download links for **720p MP4**, **360p MP4**, and **MP3 Audio**—with zero pop-up ads, zero redirects, and zero `403` IP-lock errors.

---

## ✨ Key Features

- **🚫 100% Ad-Free Experience:** Clean inline Telegram buttons directly deliver media files without third-party ad-heavy websites.
- **🎥 Multi-Format Support:** Download videos in **720p MP4** or **360p MP4**, or extract high-quality **MP3 Audio**.
- **⚡ Serverless & Scalable:** Powered by Vercel webhook endpoints (`/api/bot`) for instant response times and zero server maintenance.
- **🔄 Async CDN Polling & IP-Lock Bypass:** Bypasses YouTube's IP-bound `googlevideo.com` `403` restrictions by integrating dedicated server-side transcoding APIs with automatic status polling for direct, browser-compatible CDN links.
- **📱 Supports Videos & Shorts:** Works seamlessly with standard `youtube.com/watch`, `youtu.be`, and `youtube.com/shorts` URLs.

---

## 🏗️ Architecture & How It Works

```text
User (Telegram) ──► Telegram Webhook ──► Vercel Serverless (/api/bot.js)
                                               │
                        ┌──────────────────────┴──────────────────────┐
                        ▼                                             ▼
            YouTube oEmbed Metadata                       CDN Media Engine (/api/youtube.js)
         (Title & HD Thumbnail Preview)           ┌───────────────────┴───────────────────┐
                                                  ▼                                       ▼
                                         MP3 Audio CDN API                       MP4 Video CDN API
                                    (Auto-Polling Direct MP3)               (Async Job + Progress Poll)
                                                  │                                       │
                                                  └───────────────────┬───────────────────┘
                                                                      ▼
                                                     Direct Non-IP-Locked CDN Download
