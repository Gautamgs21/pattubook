const { getDb } = require('../lib/db');
const { route } = require('../lib/http');
const { str } = require('../lib/util');
const A = require('../lib/auth');

module.exports = route({
  // Who am I? (used on app start)
  async GET(req, res) {
    const user = await A.getSessionUser(req);
    res.json(user ? { authenticated: true, user: A.publicUser(user) } : { authenticated: false });
  },

  // { action: 'login', name, pin }  |  { action: 'logout' }
  async POST(req, res) {
    const { action } = req.body;
    if (action === 'logout') { A.clearSessionCookie(res); return res.json({ success: true }); }
    if (action !== 'login') return res.status(400).json({ success: false, message: 'Bad request.' });

    const name = str(req.body.name), pin = str(req.body.pin, 20);
    if (!name || !pin) return res.json({ success: false, message: 'Please enter both name and PIN.' });

    const db = await getDb();
    const member = await db.collection('members').findOne({ nameLower: name.toLowerCase() });
    if (!member) return res.json({ success: false, message: 'User not found.' });

    const r = await A.checkPin(member, pin);
    if (!r.ok) return res.json({ success: false, message: r.message });

    A.setSessionCookie(res, member._id);
    res.json({ success: true, user: A.publicUser(member) });
  },
});
