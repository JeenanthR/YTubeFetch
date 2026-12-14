const TelegramBot = require('node-telegram-bot-api');
const { getVideoInfo, fetchFromCobalt } = require('./youtube');
require('dotenv').config();

const REPO_URL = 'https://github.com/JeenanthR/YTubeFetch';

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(200).send('YTubeFetch Bot is Active!');
  }

  const token = process.env.BOT_TOKEN;
  if (!token) {
    return res.status(200).json({ ok: false, error: 'BOT_TOKEN missing' });
  }

  const bot = new TelegramBot(token);
  const update = req.body || {};

  try {
    if (update.message && update.message.text) {
      const chatId = update.message.chat.id;
      const text = update.message.text.trim();
      const user = update.message.from || {};
      const username = user.username ? `@${user.username}` : (user.first_name || 'User');

      if (text.startsWith('/start')) {
        await bot.sendMessage(
          chatId,
          `👋 Hello ${username}!\n\nSend me any public **YouTube Video or Shorts** link to get ad-free direct download links (MP4 & MP3).`,
          { parse_mode: 'Markdown' }
        );
        return res.status(200).end();
      }

      if (!text.includes('youtube.com') && !text.includes('youtu.be')) {
        await bot.sendMessage(chatId, '⚠️ Please send a valid YouTube Video or Shorts URL.');
        return res.status(200).end();
      }

      await bot.sendChatAction(chatId, 'typing');

      try {
        const info = await getVideoInfo(text);
        const captionText = `🎬 *${info.title.replace(/[*_`\[\]]/g, '')}*\n\nSelect your preferred format below:`;
        const replyMarkup = {
          inline_keyboard: [
            [
              { text: '🎥 720p MP4', callback_data: `dl|720|auto|${info.videoId}` },
              { text: '📱 360p MP4', callback_data: `dl|360|auto|${info.videoId}` }
            ],
            [
              { text: '🎵 MP3 Audio', callback_data: `dl|128|audio|${info.videoId}` }
            ]
          ]
        };

        try {
          await bot.sendPhoto(chatId, info.thumbnail, {
            caption: captionText,
            parse_mode: 'Markdown',
            reply_markup: replyMarkup
          });
        } catch (photoErr) {
          // Fallback to text message with buttons if Telegram fails to fetch thumbnail URL
          await bot.sendMessage(chatId, captionText, {
            parse_mode: 'Markdown',
            reply_markup: replyMarkup
          });
        }
      } catch (err) {
        await bot.sendMessage(chatId, `❌ Error: ${err.message}`);
      }
    }

    if (update.callback_query) {
      const query = update.callback_query;
      const chatId = query.message.chat.id;
      const data = query.data || '';

      if (data.startsWith('dl|')) {
        const [, quality, mode, videoId] = data.split('|');
        const ytUrl = `https://www.youtube.com/watch?v=${videoId}`;

        await bot.answerCallbackQuery(query.id, { text: '⏳ Generating ad-free link...' });
        await bot.sendChatAction(chatId, 'typing');

        try {
          const downloadUrl = await fetchFromCobalt(ytUrl, { quality, mode });
          const label = mode === 'audio' ? '🎵 Download MP3 Audio' : `🎥 Download ${quality}p MP4`;

          await bot.sendMessage(
            chatId,
            `✅ *Your ad-free download link is ready!*\n\nClick the button below to download directly:`,
            {
              parse_mode: 'Markdown',
              reply_markup: {
                inline_keyboard: [
                  [{ text: label, url: downloadUrl }]
                ]
              }
            }
          );

          await bot.sendMessage(
            chatId,
            `🌟 Give me a star on GitHub:\n${REPO_URL}`
          );
        } catch (err) {
          await bot.sendMessage(chatId, `⚠️ ${err.message}`);
        }
      }
    }

    return res.status(200).end();
  } catch (err) {
    console.error('Webhook Error:', err);
    return res.status(200).end();
  }
};
