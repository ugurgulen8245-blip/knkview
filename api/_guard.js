// Basit koruma kalkanı (tüm /api uçlarında):
// - başka sitelerden tarayıcı üzerinden yapılan istekleri reddeder (Sec-Fetch-Site),
// - bilinmeyen sorgu parametrelerini reddeder (önbelleği delip sunucuyu yorma girişimleri),
// - IP başına istek sınırı uygular (çalışan örnek başına; Vercel Firewall kuralının yanında ikinci katman).
const HITS = new Map();
let sweep = 0;

function clientIp(req) {
  return String(req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || 'x').trim().slice(0, 64);
}

function limited(key, max, win) {
  const now = Date.now();
  if (now - sweep > 60000) { sweep = now; for (const [k, v] of HITS) if (now - v.t > win * 2) HITS.delete(k); }
  let h = HITS.get(key);
  if (!h || now - h.t > win) { h = { t: now, n: 0 }; HITS.set(key, h); }
  h.n++;
  return h.n > max;
}

module.exports = function guard(req, res, { params = [], max = 120, win = 60000, methods = ['GET'] } = {}) {
  if (!methods.includes(req.method)) { res.setHeader('Allow', methods.join(', ')); res.status(405).json({ error: 'yöntem desteklenmiyor' }); return false; }
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') { res.status(403).json({ error: 'izin yok' }); return false; }
  for (const k of Object.keys(req.query || {})) {
    if (!params.includes(k)) { res.status(400).json({ error: 'geçersiz parametre' }); return false; }
    if (Array.isArray(req.query[k])) { res.status(400).json({ error: 'geçersiz parametre' }); return false; }
  }
  const path = String(req.url || '').split('?')[0];
  if (limited(clientIp(req) + '|' + path, max, win)) {
    res.setHeader('Retry-After', String(Math.ceil(win / 1000)));
    res.status(429).json({ error: 'Çok fazla istek. Biraz bekleyip tekrar dene.' });
    return false;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return true;
};
