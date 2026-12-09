const fs = require('fs');
const path = require('path');

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
const GITHUB_API_URL = 'https://api.github.com/repos/abbosov792-crypto/aiuzbxminiapp/contents/otzivlar';

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');

  let images = [];

  // 1) Try reading local otzivlar/ directory bundled with deployment
  try {
    const dirPath = path.join(process.cwd(), 'otzivlar');
    if (fs.existsSync(dirPath)) {
      const files = fs.readdirSync(dirPath);
      images = files
        .filter((name) => IMAGE_EXTS.has(path.extname(name).toLowerCase()))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map((name) => `/otzivlar/${encodeURIComponent(name)}`);
    }
  } catch (_) {}

  // 2) Fallback: read otzivlar/ from GitHub repo if serverless bundle omitted static folder
  if (images.length === 0) {
    try {
      const ghRes = await fetch(GITHUB_API_URL, {
        headers: {
          'Accept': 'application/vnd.github.v3+json',
          'User-Agent': 'AIUZBX-App'
        }
      });
      if (ghRes.ok) {
        const list = await ghRes.json();
        if (Array.isArray(list)) {
          images = list
            .filter((item) => item && item.type === 'file' && IMAGE_EXTS.has(path.extname(item.name || '').toLowerCase()))
            .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true }))
            .map((item) => `/otzivlar/${encodeURIComponent(item.name)}`);
        }
      }
    } catch (_) {}
  }

  return res.status(200).json({ images });
};
