const { getDb } = require('../lib/db');
const { route, unauthorized } = require('../lib/http');
const { lastMonths, str } = require('../lib/util');
const { normCategory } = require('../lib/categories');
const { RULES, monthDelta, clamp } = require('../lib/score');
const A = require('../lib/auth');

// Report for the last completed month. Saved once, so it does not change afterwards.
async function getReport(db, member) {
  const [{ key: month }] = lastMonths(2);
  const col = db.collection('reports');
  const _id = `${member._id}:${month}`;
  const saved = await col.findOne({ _id });
  if (saved) return saved;

  const prev = await col.find({ memberId: String(member._id), month: { $lt: month } }).sort({ month: -1 }).limit(1).next();
  const rows = await db.collection('transactions').find({ person: member.name, type: 'Debit' }).toArray();
  const months = {};
  for (const t of rows) {
    const m = String(t.date).slice(0, 7), c = normCategory(t.category).category;
    if (m > month || c === 'Top Up') continue;
    months[m] = months[m] || {};
    months[m][c] = (months[m][c] || 0) + t.amount;
  }
  // Carry the score forward from the previous report (or replay history the first time)
  let score = prev ? prev.score : RULES.start, before = score;
  for (const m of Object.keys(months).sort()) {
    if (prev && m <= prev.month) continue;
    if (m === month) before = score;
    score = clamp(score + monthDelta(months[m]));
  }
  if (!months[month]) before = score;
  const categories = months[month] || {};
  const report = { _id, memberId: String(member._id), month, score, change: score - before, categories,
    total: Object.values(categories).reduce((s, v) => s + v, 0), createdAt: new Date() };
  await col.updateOne({ _id }, { $setOnInsert: report }, { upsert: true });
  return report;
}

module.exports = route({
  async GET(req, res) {
    const db = await getDb();
    // Vercel Cron (1st of the month) generates everyone's report
    if (process.env.CRON_SECRET && req.headers.authorization === `Bearer ${process.env.CRON_SECRET}`) {
      const all = await db.collection('members').find().toArray();
      for (const m of all) await getReport(db, m);
      return res.json({ success: true, generated: all.length });
    }
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const name = str(req.query.member, 60);
    let member = me;
    if (name && name.toLowerCase() !== me.nameLower) {
      if (me.privilege !== 'admin') return res.json({ success: false, message: 'You can only view your own report.' });
      member = await db.collection('members').findOne({ nameLower: name.toLowerCase() });
      if (!member) return res.json({ success: false, message: 'Member not found.' });
    }
    const r = await getReport(db, member);
    res.json({ success: true, name: member.name, month: r.month, score: r.score, change: r.change, total: r.total, categories: r.categories });
  },
});
