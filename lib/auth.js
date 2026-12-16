const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { ObjectId } = require('mongodb');
const { getDb } = require('./db');
const { secondsUntilMidnight } = require('./util');

const COOKIE = 'ledgerly_session';
const MAX_FAILS = 5, LOCK_MS = 15 * 60 * 1000;
const secret = () => { if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set'); return process.env.JWT_SECRET; };

const publicUser = (m) => ({ name: m.name, userId: m.userId, privilege: m.privilege || 'user' });
const hashPin = (pin) => bcrypt.hash(String(pin), 10);
const validPin = (pin) => /^\d{4,8}$/.test(String(pin || ''));

function setSessionCookie(res, memberId) {
  const ttl = secondsUntilMidnight();               // one login per day, like the original app
  const token = jwt.sign({ sub: String(memberId) }, secret(), { expiresIn: ttl });
  const secure = ['production', 'preview'].includes(process.env.VERCEL_ENV) ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${ttl}${secure}`);
}
function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
}

// Returns the member document for the current session, or null.
async function getSessionUser(req) {
  const m = /(?:^|;\s*)ledgerly_session=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return null;
  try {
    const { sub } = jwt.verify(m[1], secret());
    const db = await getDb();
    return await db.collection('members').findOne({ _id: new ObjectId(sub) });
  } catch (_) { return null; }
}

// Checks a PIN with lockout after repeated failures. Returns { ok, message }.
async function checkPin(member, pin) {
  const db = await getDb();
  const col = db.collection('members');
  if (member.lockUntil && member.lockUntil > new Date())
    return { ok: false, message: 'Too many attempts. Try again in a few minutes.' };
  if (!member.pinHash) return { ok: false, message: 'No PIN set for this member. Ask an admin to set one.' };
  if (await bcrypt.compare(String(pin), member.pinHash)) {
    if (member.failedAttempts) await col.updateOne({ _id: member._id }, { $set: { failedAttempts: 0 }, $unset: { lockUntil: '' } });
    return { ok: true };
  }
  const fails = (member.failedAttempts || 0) + 1;
  const set = fails >= MAX_FAILS ? { failedAttempts: 0, lockUntil: new Date(Date.now() + LOCK_MS) } : { failedAttempts: fails };
  await col.updateOne({ _id: member._id }, { $set: set });
  return { ok: false, message: fails >= MAX_FAILS ? 'Too many attempts. Locked for 15 minutes.' : 'Incorrect PIN.' };
}

module.exports = { publicUser, hashPin, validPin, setSessionCookie, clearSessionCookie, getSessionUser, checkPin };
