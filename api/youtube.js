const axios = require('axios');

function extractVideoId(url) {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

// 1. Direct YouTube InnerTube API (Android / iOS client simulation - fastest & no third-party server needed)
async function tryInnerTube(videoId, options) {
  const clients = [
    {
      name: 'ANDROID',
      version: '19.09.37',
      userAgent: 'com.google.android.youtube/19.09.37 (Linux; U; Android 11) gzip',
      clientNameHeader: '3'
    },
    {
      name: 'IOS',
      version: '19.09.3',
      userAgent: 'com.google.ios.youtube/19.09.3 (iPhone14,3; U; CPU iOS 15_6 like Mac OS X)',
      clientNameHeader: '5'
    }
  ];

  for (const client of clients) {
    try {
      const res = await axios.post(
        'https://www.youtube.com/youtubei/v1/player?prettyPrint=false',
        {
          videoId,
          context: {
            client: {
              clientName: client.name,
              clientVersion: client.version,
              hl: 'en',
              gl: 'US',
              utcOffsetMinutes: 0
            }
          }
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': client.userAgent,
            'X-YouTube-Client-Name': client.clientNameHeader,
            'X-YouTube-Client-Version': client.version
          },
          timeout: 5000
        }
      );

      const streamingData = res.data?.streamingData;
      if (!streamingData) continue;

      if (options.mode === 'audio') {
        const audioFormats = (streamingData.adaptiveFormats || []).filter(
          (f) => f.mimeType && f.mimeType.includes('audio/') && f.url
        );
        if (audioFormats.length > 0) {
          audioFormats.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
          return audioFormats[0].url;
        }
      } else {
        // Combined video + audio formats (MP4)
        const formats = (streamingData.formats || []).filter(
          (f) => f.mimeType && f.mimeType.includes('video/mp4') && f.url
        );
        if (formats.length > 0) {
          const target =
            options.quality === '360'
              ? formats.find((f) => f.qualityLabel && f.qualityLabel.includes('360')) || formats[0]
              : formats.find((f) => f.qualityLabel && f.qualityLabel.includes('720')) || formats[formats.length - 1];
          if (target?.url) return target.url;
        }
      }
    } catch (err) {
      continue;
    }
  }
  throw new Error('InnerTube failed');
}

// 2. Parallel Invidious & Piped Race (Fallback)
async function tryFallbackApis(videoId, options) {
  const endpoints = [
    { type: 'invidious', url: `https://inv.nadeko.net/api/v1/videos/${videoId}` },
    { type: 'invidious', url: `https://invidious.nerdvpn.de/api/v1/videos/${videoId}` },
    { type: 'piped', url: `https://pipedapi.kavin.rocks/streams/${videoId}` },
    { type: 'piped', url: `https://api.piped.private.coffee/streams/${videoId}` }
  ];

  const requests = endpoints.map(async (ep) => {
    const res = await axios.get(ep.url, {
      timeout: 5000,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const data = res.data;
    if (!data) throw new Error('Empty data');

    if (ep.type === 'invidious') {
      if (options.mode === 'audio') {
        const audios = (data.adaptiveFormats || []).filter((f) => f.type?.includes('audio/') && f.url);
        if (!audios.length) throw new Error('No audio');
        return audios[0].url;
      }
      const formats = (data.formatStreams || []).filter((f) => f.url);
      if (!formats.length) throw new Error('No video');
      const target =
        options.quality === '360'
          ? formats.find((f) => f.resolution === '360p') || formats[formats.length - 1]
          : formats.find((f) => f.resolution === '720p') || formats[0];
      if (!target?.url) throw new Error('No target');
      return target.url;
    } else {
      if (options.mode === 'audio') {
        const audios = (data.audioStreams || []).filter((f) => f.url);
        if (!audios.length) throw new Error('No audio');
        return audios[0].url;
      }
      const videos = (data.videoStreams || []).filter((v) => !v.videoOnly && v.url);
      if (!videos.length) throw new Error('No video');
      const target =
        options.quality === '360'
          ? videos.find((v) => v.quality === '360p') || videos[videos.length - 1]
          : videos.find((v) => v.quality === '720p') || videos[0];
      if (!target?.url) throw new Error('No target');
      return target.url;
    }
  });

  return Promise.any(requests);
}

async function fetchFromCobalt(youtubeUrl, options = {}) {
  const videoId = extractVideoId(youtubeUrl);
  if (!videoId) throw new Error('Invalid YouTube URL.');

  try {
    // Run InnerTube and Fallback APIs in parallel - whichever succeeds first wins!
    return await Promise.any([
      tryInnerTube(videoId, options),
      tryFallbackApis(videoId, options)
    ]);
  } catch (err) {
    throw new Error('Could not extract stream link for this video. Please try another public video.');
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
