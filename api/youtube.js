const axios = require('axios');

function extractVideoId(url) {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

// 1. Working Community Cobalt Instances (No API Key / No Turnstile)
const COBALT_INSTANCES = [
  'https://cobalt.canine.tools',
  'https://c.blahaj.land',
  'https://cobalt-backend.canine.tools',
  'https://api.cobalt.best'
];

// 2. Public Invidious Instances (Direct googlevideo.com stream fallback)
const INVIDIOUS_INSTANCES = [
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://yewtu.be'
];

// 3. Public Piped Instances (Direct audio/video stream fallback)
const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://api.piped.private.coffee',
  'https://pipedapi.adminforge.de'
];

async function tryCobalt(youtubeUrl, options) {
  for (const instance of COBALT_INSTANCES) {
    try {
      const response = await axios.post(
        `${instance}/`,
        {
          url: youtubeUrl,
          videoQuality: options.quality || '720',
          audioFormat: 'mp3',
          downloadMode: options.mode || 'auto',
          filenameStyle: 'pretty'
        },
        {
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          },
          timeout: 4500
        }
      );

      if (response.data?.url) {
        return response.data.url;
      }
    } catch (err) {
      continue;
    }
  }
  return null;
}

async function tryInvidious(videoId, options) {
  for (const instance of INVIDIOUS_INSTANCES) {
    try {
      const res = await axios.get(`${instance}/api/v1/videos/${videoId}`, {
        timeout: 4500,
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });

      const data = res.data;
      if (!data) continue;

      if (options.mode === 'audio') {
        const audioStreams = (data.adaptiveFormats || []).filter((f) =>
          f.type && f.type.includes('audio/')
        );
        if (audioStreams.length > 0) {
          // Best audio stream
          audioStreams.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
          return audioStreams[0].url;
        }
      } else {
        // formatStreams contains combined video + audio (360p / 720p MP4)
        const formats = (data.formatStreams || []).filter((f) => f.url);
        if (formats.length > 0) {
          const target = options.quality === '360'
            ? formats.find((f) => f.resolution === '360p') || formats[formats.length - 1]
            : formats.find((f) => f.resolution === '720p') || formats[0];
          if (target?.url) return target.url;
        }
      }
    } catch (err) {
      continue;
    }
  }
  return null;
}

async function tryPiped(videoId, options) {
  for (const instance of PIPED_INSTANCES) {
    try {
      const res = await axios.get(`${instance}/streams/${videoId}`, {
        timeout: 4500,
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });

      const data = res.data;
      if (!data) continue;

      if (options.mode === 'audio') {
        const audios = data.audioStreams || [];
        if (audios.length > 0) {
          audios.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
          return audios[0].url;
        }
      } else {
        // Non-videoOnly streams have both audio + video
        const videos = (data.videoStreams || []).filter((v) => !v.videoOnly && v.url);
        if (videos.length > 0) {
          const target = options.quality === '360'
            ? videos.find((v) => v.quality === '360p') || videos[videos.length - 1]
            : videos.find((v) => v.quality === '720p') || videos[0];
          if (target?.url) return target.url;
        }
      }
    } catch (err) {
      continue;
    }
  }
  return null;
}

async function fetchFromCobalt(youtubeUrl, options = {}) {
  const videoId = extractVideoId(youtubeUrl);

  // 1st Try: Community Cobalt
  const cobaltUrl = await tryCobalt(youtubeUrl, options);
  if (cobaltUrl) return cobaltUrl;

  // 2nd Try: Invidious Direct Streams
  if (videoId) {
    const invidiousUrl = await tryInvidious(videoId, options);
    if (invidiousUrl) return invidiousUrl;

    // 3rd Try: Piped Direct Streams
    const pipedUrl = await tryPiped(videoId, options);
    if (pipedUrl) return pipedUrl;
  }

  throw new Error('All download servers are currently busy. Please try again in a moment.');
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
  } catch (e) {
    // Fallback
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
