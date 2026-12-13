const axios = require('axios');

function extractVideoId(url) {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

async function fetchFromCobalt(youtubeUrl, options = {}) {
  const videoId = extractVideoId(youtubeUrl);
  if (!videoId) throw new Error('Invalid YouTube URL.');

  const rapidApiKey = process.env.RAPIDAPI_KEY;
  if (!rapidApiKey) {
    throw new Error('RAPIDAPI_KEY is missing in Vercel Environment Variables.');
  }

  try {
    const res = await axios.get('https://ytstream-download-youtube-videos.p.rapidapi.com/dl', {
      params: {
        id: videoId,
        cgeo: 'LK' // Matches Sri Lanka end-user region for direct playback
      },
      headers: {
        'x-rapidapi-key': rapidApiKey,
        'x-rapidapi-host': 'ytstream-download-youtube-videos.p.rapidapi.com'
      },
      timeout: 8500
    });

    const data = res.data;
    if (!data || data.status === 'fail') {
      throw new Error(data?.msg || 'Failed to fetch stream from RapidAPI');
    }

    if (options.mode === 'audio') {
      const adaptive = data.adaptiveFormats || [];
      const audio = adaptive.find((f) => f.mimeType && f.mimeType.includes('audio/') && f.url);
      if (audio?.url) return audio.url;
    } else {
      const formats = data.formats || [];
      const targetQ = options.quality === '360' ? '360p' : '720p';
      const video =
        formats.find((f) => f.qualityLabel === targetQ && f.url) ||
        formats.find((f) => f.url);
      if (video?.url) return video.url;
    }

    throw new Error('Requested quality is not available for this video.');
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
