// Project likes for prabhtejsahni.com, run by Vercel as a serverless function at /api/likes.
//
// Storage: an Upstash Redis database added through Vercel's Marketplace (Storage tab). Vercel then sets
// KV_REST_API_URL and KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN) for this
// project. Until one of those pairs exists, this answers 503 and the like buttons still work on each
// visitor's own browser, with no counts shown.
//
//   GET  /api/likes?slugs=lilly,robot   -> { counts: { lilly: 3, robot: 5 }, liked: { lilly: false, robot: true } }
//   POST /api/likes  {"slug":"robot"}   -> toggles this visitor's like: { slug, count, liked }
//
// A visitor is a salted hash of their IP address and browser string, so no IP is stored. Each visitor can
// like a project once, and a visitor can make at most 30 changes a minute.

const crypto = require('crypto');

const SLUGS = ['lilly', 'arterial-flow', 'humidity-sensor', 'meniscal-root', 'robot', 'design-notebook'];
const YEAR = 60 * 60 * 24 * 365;

function store() {
  let url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  let token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  // Some Upstash setups only give REDIS_URL (rediss://default:PASSWORD@HOST:6379). Upstash serves the same
  // database over HTTPS at https://HOST, with the password as the token.
  if ((!url || !token) && /^rediss?:\/\//.test(process.env.REDIS_URL || '')) {
    try {
      const u = new URL(process.env.REDIS_URL);
      if (/upstash\.io$/.test(u.hostname) && u.password) {
        url = 'https://' + u.hostname;
        token = decodeURIComponent(u.password);
      }
    } catch (e) {}
  }
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

async function redis(db, commands) {
  const r = await fetch(db.url + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + db.token, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error('store ' + r.status);
  const out = await r.json();
  return out.map((x) => {
    if (x.error) throw new Error(x.error);
    return x.result;
  });
}

function visitor(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  const ua = String(req.headers['user-agent'] || '').slice(0, 200);
  const salt = process.env.LIKES_SALT || 'prabhtejsahni.com likes';
  return crypto.createHash('sha256').update(salt + '|' + ip + '|' + ua).digest('hex').slice(0, 32);
}

function sameSite(req) {
  const from = req.headers.origin || req.headers.referer || '';
  if (!from) return true;
  try {
    return new URL(from).host === req.headers.host;
  } catch (e) {
    return false;
  }
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1000) break;
  }
  return JSON.parse(raw || '{}');
}

module.exports = async function handler(req, res) {
  const db = store();
  if (!db) return send(res, 503, { error: 'not_configured' });
  const who = visitor(req);

  try {
    if (req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams.get('slugs') || '';
      const slugs = q.split(',').filter((s) => SLUGS.includes(s)).slice(0, SLUGS.length);
      if (!slugs.length) return send(res, 400, { error: 'bad_slugs' });
      const out = await redis(db, [
        ['MGET', ...slugs.map((s) => 'likes:' + s)],
        ['MGET', ...slugs.map((s) => 'liked:' + s + ':' + who)],
      ]);
      const counts = {};
      const liked = {};
      slugs.forEach((s, i) => {
        counts[s] = Math.max(0, parseInt(out[0][i], 10) || 0);
        liked[s] = out[1][i] !== null;
      });
      return send(res, 200, { counts, liked });
    }

    if (req.method === 'POST') {
      if (!sameSite(req)) return send(res, 403, { error: 'wrong_origin' });
      let body;
      try {
        body = await readBody(req);
      } catch (e) {
        return send(res, 400, { error: 'bad_json' });
      }
      const slug = body && body.slug;
      if (!SLUGS.includes(slug)) return send(res, 400, { error: 'bad_slug' });

      const [, hits] = await redis(db, [['SET', 'rate:' + who, '0', 'NX', 'EX', 60], ['INCR', 'rate:' + who]]);
      if (hits > 30) return send(res, 429, { error: 'slow_down' });

      const mark = 'liked:' + slug + ':' + who;
      const key = 'likes:' + slug;
      const [added] = await redis(db, [['SET', mark, '1', 'NX', 'EX', YEAR]]);
      let count;
      let liked;
      if (added === 'OK') {
        [count] = await redis(db, [['INCR', key]]);
        liked = true;
      } else {
        const out = await redis(db, [['DEL', mark], ['DECR', key]]);
        count = out[1];
        if (count < 0) {
          await redis(db, [['SET', key, '0']]);
          count = 0;
        }
        liked = false;
      }
      return send(res, 200, { slug, count, liked });
    }

    res.setHeader('Allow', 'GET, POST');
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 502, { error: 'store_unavailable' });
  }
};
