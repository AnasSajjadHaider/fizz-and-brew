const { app } = require('../backend/dist/app.js');

module.exports = (req, res) => {
  // Restore original /api/... path when Vercel rewrites /api/(.*) -> /api?__vercel_path=$1
  if (req.url && req.url.includes('__vercel_path=')) {
    const parsed = new URL(req.url, 'http://localhost');
    const subPath = parsed.searchParams.get('__vercel_path') || '';
    parsed.searchParams.delete('__vercel_path');
    const qs = parsed.searchParams.toString();
    req.url = `/api/${subPath}${qs ? `?${qs}` : ''}`;
  }
  return app(req, res);
};

