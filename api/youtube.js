const axios = require('axios');

function extractVideoId(url) {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 1. MP3 Audio via YouTube MP3 (gitnol) - Already working & auto-downloading!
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
      return res.data.link;
    }

    if (res.data?.status === 'processing' && attempt < 3) {
      await sleep(2500);
      continue;
    }

    throw new Error(res.data?.msg || 'MP3 conversion failed.');
  }
  throw new Error('MP3 is still converting. Tap MP3 Audio again in 3 seconds.');
}

// 2. MP4 Video (720p / 360p) via YouTube Info & Download API (Non-IP-Locked CDN!)
async function fetchMp4Cdn(youtubeUrl, quality, rapidApiKey) {
  const format = quality === '360' ? '360' : '720';

  const startRes = await axios.get('https://youtube-info-download-api.p.rapidapi.com/ajax/download.php', {
    params: {
      url: youtubeUrl,
      format
    },
    headers: {
      'x-rapidapi-key': rapidApiKey,
      'x-rapidapi-host': 'youtube-info-download-api.p.rapidapi.com'
    },
    timeout: 8000
  });

  const data = startRes.data || {};
  if (data.url && !data.url.includes('googlevideo.com')) {
    return data.url;
  }

  const progressUrl =
    data.progress_url ||
    (data.id ? `https://p.savenow.to/api/progress?id=${data.id}&src=rapidapi` : null);

  if (!progressUrl) {
    throw new Error('Could not initialize video conversion.');
  }

  // Poll progress_url until download_url is ready (max ~7.5 seconds for Vercel limit)
  for (let attempt = 1; attempt <= 4; attempt++) {
    await sleep(1800);
    const progRes = await axios.get(progressUrl, { timeout: 6000 });
    const pData = progRes.data || {};

    if (pData.download_url) {
      return pData.download_url;
    }
    if (pData.success === 0 && pData.text && pData.text.toLowerCase().includes('error')) {
      throw new Error(pData.text);
    }
  }

  throw new Error('Video is still rendering on CDN. Please tap the button again in 5 seconds!');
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
      return await fetchMp4Cdn(youtubeUrl, options.quality, rapidApiKey);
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
