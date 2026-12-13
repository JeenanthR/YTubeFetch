const axios = require('axios');

function extractVideoId(url) {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Fallback Audio via YTStream (Works for 1–4 hour long courses when MP3 API says "in process")
async function fetchAudioYtStreamFallback(videoId, rapidApiKey) {
  const res = await axios.get('https://ytstream-download-youtube-videos.p.rapidapi.com/dl', {
    params: { id: videoId },
    headers: {
      'x-rapidapi-key': rapidApiKey,
      'x-rapidapi-host': 'ytstream-download-youtube-videos.p.rapidapi.com'
    },
    timeout: 9000
  });

  const adaptive = res.data?.adaptiveFormats || [];
  const audioStreams = adaptive.filter(
    (f) => f.mimeType && f.mimeType.includes('audio/mp4') && f.url
  );

  if (audioStreams.length > 0) {
    // Pick highest bitrate M4A/MP4 audio stream
    audioStreams.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
    return audioStreams[0].url;
  }

  // Backup: any audio stream
  const anyAudio = adaptive.find((f) => f.mimeType && f.mimeType.startsWith('audio/') && f.url);
  if (anyAudio) return anyAudio.url;

  throw new Error('Audio is still processing. Please tap MP3 Audio again in 5 seconds.');
}

// 1. MP3 Audio via YouTube MP3 (gitnol) + Automatic YTStream Audio Fallback
async function fetchMp3Cdn(videoId, rapidApiKey) {
  try {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const res = await axios.get('https://youtube-mp36.p.rapidapi.com/dl', {
        params: { id: videoId },
        headers: {
          'x-rapidapi-key': rapidApiKey,
          'x-rapidapi-host': 'youtube-mp36.p.rapidapi.com'
        },
        timeout: 7000
      });

      if (res.data?.status === 'ok' && res.data?.link) {
        return res.data.link;
      }

      if ((res.data?.status === 'processing' || res.data?.msg?.toLowerCase().includes('process')) && attempt < 2) {
        await sleep(2500);
        continue;
      }

      break;
    }
  } catch (e) {
    // Ignore and fall back to YTStream audio
  }

  // Fallback for long-duration videos or slow MP3 conversion
  return await fetchAudioYtStreamFallback(videoId, rapidApiKey);
}

// 2. Fallback MP4 Engine via YTStream (Supports 1–4 hour long videos with no duration cap)
async function fetchMp4YtStreamFallback(videoId, quality, rapidApiKey) {
  const res = await axios.get('https://ytstream-download-youtube-videos.p.rapidapi.com/dl', {
    params: { id: videoId },
    headers: {
      'x-rapidapi-key': rapidApiKey,
      'x-rapidapi-host': 'ytstream-download-youtube-videos.p.rapidapi.com'
    },
    timeout: 9000
  });

  const formats = res.data?.formats || [];
  if (!formats.length) {
    throw new Error('No downloadable MP4 streams found for this video.');
  }

  const mp4Formats = formats.filter((f) => f.mimeType && f.mimeType.includes('video/mp4') && f.url);

  if (quality === '720') {
    const hd = mp4Formats.find((f) => f.itag === 22 || f.qualityLabel === '720p');
    if (hd) return hd.url;
  }

  const sd = mp4Formats.find((f) => f.itag === 18 || f.qualityLabel === '360p');
  if (sd) return sd.url;

  if (mp4Formats[0]?.url) return mp4Formats[0].url;

  throw new Error('Unable to extract MP4 link for this video.');
}

// 3. Primary MP4 Engine via YouTube Info & Download API (Non-IP-Locked CDN) + Auto Fallback
async function fetchMp4Cdn(youtubeUrl, videoId, quality, rapidApiKey) {
  const format = quality === '360' ? '360' : '720';

  try {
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

    if (data.success === false && data.message?.toLowerCase().includes('duration')) {
      return await fetchMp4YtStreamFallback(videoId, format, rapidApiKey);
    }

    if (data.url && !data.url.includes('googlevideo.com')) {
      return data.url;
    }

    const progressUrl =
      data.progress_url ||
      (data.id ? `https://p.savenow.to/api/progress?id=${data.id}&src=rapidapi` : null);

    if (!progressUrl) {
      return await fetchMp4YtStreamFallback(videoId, format, rapidApiKey);
    }

    for (let attempt = 1; attempt <= 4; attempt++) {
      await sleep(1800);
      const progRes = await axios.get(progressUrl, { timeout: 6000 });
      const pData = progRes.data || {};

      if (pData.download_url) {
        return pData.download_url;
      }
      if (pData.success === 0 && pData.text && pData.text.toLowerCase().includes('error')) {
        return await fetchMp4YtStreamFallback(videoId, format, rapidApiKey);
      }
    }

    return await fetchMp4YtStreamFallback(videoId, format, rapidApiKey);
  } catch (err) {
    return await fetchMp4YtStreamFallback(videoId, format, rapidApiKey);
  }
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
      return await fetchMp4Cdn(youtubeUrl, videoId, options.quality, rapidApiKey);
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
