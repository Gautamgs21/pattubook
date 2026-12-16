// Tiny helpers shared by all API routes.
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body) { try { return JSON.parse(req.body); } catch (_) { return {}; } }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  try { return raw ? JSON.parse(raw) : {}; } catch (_) { return {}; }
}

// route({ GET: fn, POST: fn }) -> Vercel handler with method dispatch + error handling
function route(handlers) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const fn = handlers[req.method];
    if (!fn) {
      res.setHeader('Allow', Object.keys(handlers).join(', '));
      return res.status(405).json({ success: false, message: 'Method not allowed.' });
    }
    try {
      req.body = await readBody(req);
      await fn(req, res);
    } catch (e) {
      console.error(e);
      res.status(500).json({ success: false, message: 'Server error. Please try again.' });
    }
  };
}
const unauthorized = (res) => res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Please log in.' });
module.exports = { route, unauthorized };
