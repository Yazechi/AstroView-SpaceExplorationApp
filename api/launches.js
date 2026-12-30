// Vercel Serverless Function: cached proxy for Launch Library 2 v2.3.0
// Protects the 15 req/hr unauthenticated limit by caching responses at the edge.

const LL2_BASE = 'https://ll.thespacedevs.com/2.3.0';

export default async function handler(req, res) {
  const limitRaw = Number(req.query?.limit ?? 15);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 30) : 15;
  const search = typeof req.query?.search === 'string' ? req.query.search.trim().slice(0, 80) : '';

  const params = new URLSearchParams({
    limit: String(limit),
    mode: 'normal',
    hide_recent_previous: 'true',
  });
  if (search) params.set('search', search);

  const upstreamUrl = `${LL2_BASE}/launches/upcoming/?${params.toString()}`;
  const headers = { Accept: 'application/json', 'User-Agent': 'AstroView-App/2.0' };
  if (process.env.LL2_API_KEY) {
    headers.Authorization = `Token ${process.env.LL2_API_KEY}`;
  }

  try {
    const upstream = await fetch(upstreamUrl, { headers });
    const text = await upstream.text();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (upstream.ok) {
      res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
    } else {
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    }
    res.status(upstream.status).send(text);
  } catch (err) {
    res.status(502).json({
      error: 'Launch Library 2 upstream request failed',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}
