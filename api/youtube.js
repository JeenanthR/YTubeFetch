const axios = require('axios');

function extractVideoId(url) {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 1. MP3 Audio via YouTube MP3 (gitnol) with Auto-Polling for CDN Link (Zero 403!)
async function fetchMp3Cdn(videoId, rapidApiKey) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await axios.get('https://youtube-mp36.p.rapidapi.com/dl', {
      params: { id: videoId },
      headers: {
        'x-rapidapi-key': rapidApiKey,
        'x-rapidapi-host': 'youtube-mp36.p.rapidapi.com'
      },
      timeout: 8000
    });

    if (res.data?.status === 'ok' && res.data?.link) {
      return res.data.link; // Non-Google CDN URL (100% works in browser!)
    }

    if (res.data?.status === 'processing' && attempt < 3) {
      await sleep(2500);
      continue;
    }

    throw new Error(res.data?.msg || 'MP3 conversion failed.');
  }
  throw new Error('MP3 is still converting. Please tap MP3 Audio again in 3 seconds.');
}

// 2. Video via YouTube Media Downloader (filters out IP-locked googlevideo URLs if proxy available)
async function fetchVideoStream(videoId, quality, rapidApiKey) {
  const res = await axios.get('https://youtube-media-downloader.p.rapidapi.com/v2/video/details', {
    params: { videoId },
    headers: {
      'x-rapidapi-key': rapidApiKey,
      'x-rapidapi-host': 'youtube-media-downloader.p.rapidapi.com'
    },
    timeout: 8000
  });

  const items = res.data?.videos?.items || [];
  const targetQ = quality === '360' ? '360p' : '720p';

  // First check if any non-googlevideo CDN URL exists
  const cdnVideo =
    items.find((v) => v.url && !v.url.includes('googlevideo.com') && v.quality === targetQ) ||
    items.find((v) => v.url && !v.url.includes('googlevideo.com'));

  if (cdnVideo?.url) return cdnVideo.url;

  throw new Error(
    'Direct MP4 CDN is temporarily unavailable for this video (YouTube IP-lock). Try 🎵 MP3 Audio — it uses a dedicated CDN!'
  );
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
      return await fetchMp3Cdn(videoId, rapidApiKey);
    } else {
      return await fetchVideoStream(videoId, options.quality, rapidApiKey);
    }
  } catch (err) {
    const detail = err.response?.data?.message || err.message;
    throw new Error(detail);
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
