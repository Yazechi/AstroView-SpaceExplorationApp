// Vercel Serverless Function: cached proxy for NASA Open APIs (NeoWs, DONKI)
// Keeps NASA_API_KEY server-side and shares rate limit via edge caching.

const NASA_BASE = 'https://api.nasa.gov';
const ALLOWED_PATHS = new Set([
  'neo/rest/v1/feed',
  'DONKI/CME',
  'DONKI/GST',
  'DONKI/FLR',
  'DONKI/SEP',
]);

export default async function handler(req, res) {
  const endpoint = typeof req.query?.endpoint === 'string' ? req.query.endpoint.replace(/^\/+/, '') : '';
  if (!ALLOWED_PATHS.has(endpoint)) {
    res.status(400).json({ error: 'Unsupported NASA endpoint' });
    return;
  }

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(req.query || {})) {
    if (key === 'endpoint' || key === 'api_key') continue;
    if (typeof value === 'string') params.set(key, value);
  }
  const apiKey = process.env.NASA_API_KEY || 'DEMO_KEY';
  params.set('api_key', apiKey);

  try {
    const upstream = await fetch(`${NASA_BASE}/${endpoint}?${params.toString()}`);
    const text = await upstream.text();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (upstream.ok) {
      res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=7200');
    } else {
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=180');
    }
    res.status(upstream.status).send(text);
  } catch (err) {
    res.status(502).json({
      error: 'NASA API upstream request failed',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}
