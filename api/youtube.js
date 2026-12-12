const axios = require('axios');

function extractVideoId(url) {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

// 1. VKRDownloader / Multi-Engine Extraction API (Bypasses Datacenter IP Blocks)
async function tryVkrApi(youtubeUrl, options) {
  const res = await axios.get(
    `https://vkrdownloader.xyz/server?api_key=vkrdownloader&vkr=${encodeURIComponent(youtubeUrl)}`,
    {
      timeout: 7500,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'application/json'
      }
    }
  );

  const downloads = res.data?.data?.downloads;
  if (!Array.isArray(downloads) || downloads.length === 0) {
    throw new Error('No VKR streams');
  }

  if (options.mode === 'audio') {
    const audio = downloads.find(
      (d) =>
        (d.format_id && String(d.format_id).includes('mp3')) ||
        (d.ext && (d.ext === 'mp3' || d.ext === 'm4a')) ||
        (d.quality && String(d.quality).toLowerCase().includes('audio'))
    );
    if (audio?.url) return audio.url;
  } else {
    const targetQ = options.quality === '360' ? '360' : '720';
    const match =
      downloads.find((d) => d.ext === 'mp4' && String(d.quality).includes(targetQ)) ||
      downloads.find((d) => d.ext === 'mp4' && d.url);
    if (match?.url) return match.url;
  }

  throw new Error('Matching VKR format not found');
}

// 2. Loader.to / OceanSaver Direct Extraction API
async function tryLoaderApi(youtubeUrl, options) {
  const format = options.mode === 'audio' ? 'mp3' : options.quality === '360' ? '360' : '720';

  const initRes = await axios.get(
    `https://p.oceansaver.in/ajax/download.php?copyright=0&format=${format}&url=${encodeURIComponent(youtubeUrl)}`,
    {
      timeout: 5000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    }
  );

  const taskId = initRes.data?.id;
  if (!taskId) throw new Error('Loader init failed');

  // Poll progress up to 3 times (total ~3.5 seconds)
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, 900));
    const progRes = await axios.get(
      `https://p.oceansaver.in/ajax/progress.php?id=${taskId}`,
      { timeout: 3000 }
    );
    if (progRes.data?.download_url) {
      return progRes.data.download_url;
    }
  }

  throw new Error('Loader timeout');
}

// 3. Y2Mate / Social-Down API Fallback
async function trySocialDownApi(youtubeUrl, options) {
  const res = await axios.post(
    'https://api.social-down.com/api/youtube',
    { url: youtubeUrl },
    {
      timeout: 6500,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0'
      }
    }
  );

  const medias = res.data?.medias || res.data?.data?.medias;
  if (!Array.isArray(medias) || medias.length === 0) {
    throw new Error('No SocialDown media');
  }

  if (options.mode === 'audio') {
    const audio = medias.find((m) => m.type === 'audio' || m.extension === 'mp3' || m.extension === 'm4a');
    if (audio?.url) return audio.url;
  } else {
    const targetQ = options.quality === '360' ? '360' : '720';
    const video =
      medias.find((m) => m.type === 'video' && String(m.quality).includes(targetQ)) ||
      medias.find((m) => m.type === 'video' && m.url);
    if (video?.url) return video.url;
  }

  throw new Error('No matching format');
}

async function fetchFromCobalt(youtubeUrl, options = {}) {
  const videoId = extractVideoId(youtubeUrl);
  if (!videoId) throw new Error('Invalid YouTube URL.');

  const cleanUrl = `https://www.youtube.com/watch?v=${videoId}`;

  try {
    // Run all 3 proxy-backed extractors in parallel - fastest valid URL wins!
    return await Promise.any([
      tryVkrApi(cleanUrl, options),
      tryLoaderApi(cleanUrl, options),
      trySocialDownApi(cleanUrl, options)
    ]);
  } catch (err) {
    throw new Error('Could not generate download link right now. Please try again in a few seconds.');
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
