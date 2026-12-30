// Vercel Serverless Function: cached proxy for NOAA SWPC real-time space weather JSON
// Eliminates browser CORS blocks and caches feeds briefly at the edge.

const NOAA_BASE = 'https://services.swpc.noaa.gov';
const ALLOWED_PATHS = new Set([
  'json/noaa-planetary-k-index.json',
  'json/noaa-planetary-k-index-forecast.json',
  'json/goes/primary/xrays-6-hour.json',
  'json/ovation_aurora_latest.json',
  'products/solar-wind/plasma-5-minute.json',
  'products/solar-wind/plasma-1-day.json',
  'products/solar-wind/mag-5-minute.json',
  'products/solar-wind/mag-1-day.json',
]);

export default async function handler(req, res) {
  const path = typeof req.query?.path === 'string' ? req.query.path.replace(/^\/+/, '') : '';
  if (!ALLOWED_PATHS.has(path)) {
    res.status(400).json({ error: 'Unsupported NOAA SWPC path' });
    return;
  }

  try {
    const upstream = await fetch(`${NOAA_BASE}/${path}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'SpaceView-App/2.0' },
    });
    const text = await upstream.text();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (upstream.ok) {
      res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=300');
    } else {
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    }
    res.status(upstream.status).send(text);
  } catch (err) {
    res.status(502).json({
      error: 'NOAA SWPC upstream request failed',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}
