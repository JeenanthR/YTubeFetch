const axios = require('axios');

function extractVideoId(url) {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

// Primary: Proxied CDN Direct Links (No IP-lock / No 403 Error on User Browser)
async function fetchFromSocialAllInOne(cleanUrl, options, rapidApiKey) {
  const res = await axios.post(
    'https://social-download-all-in-one.p.rapidapi.com/v1/social/autolink',
    { url: cleanUrl },
    {
      headers: {
        'content-type': 'application/json',
        'x-rapidapi-key': rapidApiKey,
        'x-rapidapi-host': 'social-download-all-in-one.p.rapidapi.com'
      },
      timeout: 8000
    }
  );

  const medias = res.data?.medias;
  if (!Array.isArray(medias) || medias.length === 0) {
    throw new Error(res.data?.message || 'No proxied media found');
  }

  if (options.mode === 'audio') {
    const audio = medias.find(
      (m) => m.type === 'audio' || m.extension === 'mp3' || m.extension === 'm4a'
    );
    if (audio?.url) return audio.url;
  } else {
    const targetQ = options.quality === '360' ? '360' : '720';
    // Prefer combined video+audio mp4 without mute/no-audio tags
    const video =
      medias.find(
        (m) =>
          m.type === 'video' &&
          m.extension === 'mp4' &&
          String(m.quality).includes(targetQ) &&
          !String(m.quality).toLowerCase().includes('no audio')
      ) ||
      medias.find((m) => m.type === 'video' && m.extension === 'mp4' && m.url) ||
      medias.find((m) => m.type === 'video' && m.url);

    if (video?.url) return video.url;
  }

  throw new Error('Matching format not available');
}

// Fallback: YTStream Extractor
async function fetchFromYtStream(videoId, options, rapidApiKey) {
  const res = await axios.get('https://ytstream-download-youtube-videos.p.rapidapi.com/dl', {
    params: { id: videoId },
    headers: {
      'x-rapidapi-key': rapidApiKey,
      'x-rapidapi-host': 'ytstream-download-youtube-videos.p.rapidapi.com'
    },
    timeout: 8000
  });

  const data = res.data;
  if (!data || data.status === 'fail') {
    throw new Error(data?.msg || data?.reason || 'Video restricted or unavailable');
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

  throw new Error('Requested quality is not available');
}

async function fetchFromCobalt(youtubeUrl, options = {}) {
  const videoId = extractVideoId(youtubeUrl);
  if (!videoId) throw new Error('Invalid YouTube URL.');

  const cleanUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const rapidApiKey = process.env.RAPIDAPI_KEY;

  if (!rapidApiKey) {
    throw new Error('RAPIDAPI_KEY is missing in Vercel Environment Variables.');
  }

  // 1. Try Proxied CDN API first (Bypasses 403 IP-lock)
  try {
    return await fetchFromSocialAllInOne(cleanUrl, options, rapidApiKey);
  } catch (primaryErr) {
    // 2. Fallback to YTStream if primary is not subscribed or fails
    try {
      return await fetchFromYtStream(videoId, options, rapidApiKey);
    } catch (fallbackErr) {
      const reason = fallbackErr.response?.data?.message || fallbackErr.message;
      throw new Error(`Unable to extract video (may be region-locked or private): ${reason}`);
    }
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
