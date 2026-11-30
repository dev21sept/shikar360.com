// Tiny in-memory rate limiter (per user id, falling back to IP). Fine for a single Node process;
// use a shared store (Redis) if the API is ever scaled horizontally.
const buckets = new Map();

export const rateLimit = ({ windowMs = 60_000, max = 10, message = 'Too many attempts. Please wait a minute and try again.' } = {}) =>
  (req, res, next) => {
    const key = `${req.baseUrl}${req.path}:${req.user?.id || req.ip}`;
    const now = Date.now();
    const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= max) {
      res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ success: false, message });
    }
    hits.push(now);
    buckets.set(key, hits);
    return next();
  };

// Drop stale buckets occasionally so the Map can't grow without bound.
setInterval(() => {
  const cutoff = Date.now() - 10 * 60_000;
  for (const [k, v] of buckets) if (!v.length || v[v.length - 1] < cutoff) buckets.delete(k);
}, 5 * 60_000).unref();
