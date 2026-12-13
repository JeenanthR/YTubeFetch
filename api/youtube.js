const axios = require('axios');

function extractVideoId(url) {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

// 1. MP3 Audio via YouTube MP3 (gitnol / youtube-mp36 - Direct CDN Link, Zero 403!)
async function fetchMp3Cdn(videoId, rapidApiKey) {
  const res = await axios.get('https://youtube-mp36.p.rapidapi.com/dl', {
    params: { id: videoId },
    headers: {
      'x-rapidapi-key': rapidApiKey,
      'x-rapidapi-host': 'youtube-mp36.p.rapidapi.com'
    },
    timeout: 9000
  });

  if (res.data?.status === 'ok' && res.data?.link) {
    return res.data.link;
  }
  throw new Error(res.data?.msg || 'MP3 conversion in progress, click MP3 Audio again in 3 seconds.');
}

// 2. Video (and fallback Audio) via YouTube Media Downloader (DataFanatic)
async function fetchMediaDownloader(videoId, options, rapidApiKey) {
  const res = await axios.get('https://youtube-media-downloader.p.rapidapi.com/v2/video/details', {
    params: { videoId },
    headers: {
      'x-rapidapi-key': rapidApiKey,
      'x-rapidapi-host': 'youtube-media-downloader.p.rapidapi.com'
    },
    timeout: 9000
  });

  if (options.mode === 'audio') {
    const audios = res.data?.audios?.items || [];
    const audio = audios.find((a) => a.url);
    if (audio?.url) return audio.url;
    throw new Error('No audio stream found.');
  }

  const items = res.data?.videos?.items || [];
  if (items.length === 0) {
    throw new Error('No video streams returned.');
  }

  const targetQ = options.quality === '360' ? '360p' : '720p';
  const match =
    items.find((v) => v.quality === targetQ && v.hasAudio && v.url) ||
    items.find((v) => v.hasAudio && v.url) ||
    items[0];

  if (match?.url) return match.url;
  throw new Error('Matching video format not found.');
}

async function fetchFromCobalt(youtubeUrl, options = {}) {
  const videoId = extractVideoId(youtubeUrl);
  if (!videoId) throw new Error('Invalid YouTube URL.');

  const rapidApiKey = process.env.RAPIDAPI_KEY;
  if (!rapidApiKey) {
    throw new Error('RAPIDAPI_KEY is missing in Vercel Environment Variables.');
  }

  try {
    if (options.mode === 'audio') {
      try {
        return await fetchMp3Cdn(videoId, rapidApiKey);
      } catch (mp3Err) {
        // Fallback to DataFanatic audio if youtube-mp36 is still converting
        return await fetchMediaDownloader(videoId, options, rapidApiKey);
      }
    } else {
      return await fetchMediaDownloader(videoId, options, rapidApiKey);
    }
  } catch (err) {
    const detail = err.response?.data?.message || err.message;
    throw new Error(`API Error: ${detail}`);
  }
}

async function getVideoInfo(url) {
  const videoId = extractVideoId(url);
  if (!videoId) {
    throw new Error('Invalid YouTube URL.');
  }

  const cleanUrl = `https://www.youtube.com/watch?v=${videoId}`;
  let title = 'YouTube Video';
  let thumbnail = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

  try {
    const oembed = await axios.get(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(cleanUrl)}&format=json`,
      { timeout: 4000 }
    );
    if (oembed.data?.title) title = oembed.data.title;
  } catch (e) {}

  return { videoId, cleanUrl, title, thumbnail };
}

module.exports = {
  extractVideoId,
  getVideoInfo,
  fetchFromCobalt
};
