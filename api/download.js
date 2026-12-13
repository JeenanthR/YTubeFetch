const axios = require('axios');

module.exports = async function handler(req, res) {
  const { url, filename } = req.query;

  if (!url) {
    return res.status(400).send('Missing stream URL');
  }

  try {
    const response = await axios({
      method: 'GET',
      url: decodeURIComponent(url),
      responseType: 'stream',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Referer: 'https://www.youtube.com/',
        Origin: 'https://www.youtube.com'
      },
      timeout: 9000
    });

    const contentType = response.headers['content-type'] || 'application/octet-stream';
    const safeName = (filename || 'YTubeFetch_media.mp4').replace(/[^a-zA-Z0-9._-]/g, '_');

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    if (response.headers['content-length']) {
      res.setHeader('Content-Length', response.headers['content-length']);
    }

    response.data.pipe(res);
  } catch (err) {
    // If Vercel 4.5MB limit or stream error occurs, fallback redirect
    return res.redirect(302, decodeURIComponent(url));
  }
};