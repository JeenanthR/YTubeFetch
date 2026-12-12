const axios = require('axios');

// YouTube Video ID-a mattum clean-aa pirikkum function
function extractVideoId(url) {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

// Public Cobalt instances list (ad-free direct download links tharum)
const COBALT_INSTANCES = [
  'https://api.cobalt.tools',
  'https://cobalt-api.kwiatekmiki.com',
  'https://cobalt.api.timelessnesses.me'
];

async function fetchFromCobalt(youtubeUrl, options = {}) {
  for (const instance of COBALT_INSTANCES) {
    try {
      const response = await axios.post(
        `${instance}/`,
        {
          url: youtubeUrl,
          videoQuality: options.quality || '720',
          audioFormat: 'mp3',
          downloadMode: options.mode || 'auto', // 'auto' or 'audio'
          filenameStyle: 'pretty'
        },
        {
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json'
          },
          timeout: 7000
        }
      );

      if (response.data && (response.data.url || response.data.status === 'tunnel' || response.data.status === 'redirect')) {
        return response.data.url;
      }
    } catch (err) {
      // Next instance try pannum
      continue;
    }
  }
  throw new Error('Could not fetch direct download link right now. Please try again.');
}

async function getVideoInfo(url) {
  const videoId = extractVideoId(url);
  if (!videoId) {
    throw new Error('Invalid YouTube URL.');
  }

  const cleanUrl = `https://www.youtube.com/watch?v=${videoId}`;

  // YouTube oEmbed vazhiya Title & Thumbnail fast-aa edukkalam (Zero API key needed!)
  let title = 'YouTube Video';
  let thumbnail = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

  try {
    const oembed = await axios.get(`https://www.youtube.com/oembed?url=${encodeURIComponent(cleanUrl)}&format=json`, {
      timeout: 4000
    });
    if (oembed.data?.title) title = oembed.data.title;
  } catch (e) {
    // Fallback title/thumbnail use pannum
  }

  return {
    videoId,
    cleanUrl,
    title,
    thumbnail
  };
}

module.exports = {
  extractVideoId,
  getVideoInfo,
  fetchFromCobalt
};