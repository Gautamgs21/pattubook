const { ObjectId } = require('mongodb');
const { getDb } = require('../lib/db');
const { route, unauthorized } = require('../lib/http');
const { todayStr, timeStr, str } = require('../lib/util');
const A = require('../lib/auth');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Validate one raw transaction; returns a document or null.
function buildTx(d, nameMap, registrar, defaultCategory) {
  const person = nameMap.get(str(d.person, 60).toLowerCase());
  const amount = parseFloat(d.amount);
  if (!person || !Number.isFinite(amount) || amount <= 0) return null;
  return {
    timestamp: new Date(),
    date: DATE_RE.test(str(d.date, 10)) ? str(d.date, 10) : todayStr(),
    person,
    type: d.type === 'Credit' ? 'Credit' : 'Debit',
    category: str(d.category, 50) || defaultCategory,
    amount: Math.round(amount * 100) / 100,
    notes: str(d.notes, 500),
    registrar,
  };
}

module.exports = route({
  async GET(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const q = {};
    const person = str(req.query.person, 60), date = str(req.query.date, 10);
    if (person) q.person = person;
    if (date) q.date = date;
    const db = await getDb();
    const rows = await db.collection('transactions').find(q).collation({ locale: 'en', strength: 2 })
      .sort({ timestamp: -1, _id: -1 }).limit(30).toArray();
    res.json(rows.map((t) => ({
      id: String(t._id), date: t.date, time: timeStr(t.timestamp), person: t.person, type: t.type,
      category: t.category, amount: t.amount, notes: t.notes || '', registrar: t.registrar || 'System',
    })));
  },

  // Single ({person, type, category, amount, date, notes}) or bulk ({transactions: [...]})
  async POST(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const db = await getDb();
    const members = await db.collection('members').find({}, { projection: { name: 1 } }).toArray();
    const nameMap = new Map(members.map((m) => [m.name.toLowerCase(), m.name]));
    const registrar = `${me.name} (${me.userId})`;     // set server-side, never trusted from the client
    const col = db.collection('transactions');

    if (Array.isArray(req.body.transactions)) {
      const docs = req.body.transactions.slice(0, 500).map((t) => buildTx(t, nameMap, registrar, 'Tea')).filter(Boolean);
      if (!docs.length) return res.json({ success: false, message: 'No valid transactions to record.' });
      await col.insertMany(docs);
      return res.json({ success: true, message: `Added ${docs.length} transactions successfully!` });
    }
    const doc = buildTx(req.body, nameMap, registrar, 'General');
    if (!doc) return res.json({ success: false, message: 'Invalid transaction data.' });
    await col.insertOne(doc);
    res.json({ success: true, message: 'Transaction added successfully!' });
  },

  // { ids: [...] }
  async DELETE(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).filter((i) => ObjectId.isValid(i)).map((i) => new ObjectId(i));
    if (!ids.length) return res.json({ success: false, message: 'No transactions selected.' });
    const db = await getDb();
    const r = await db.collection('transactions').deleteMany({ _id: { $in: ids } });
    if (!r.deletedCount) return res.json({ success: false, message: 'Transaction not found.' });
    res.json({ success: true, message: ids.length === 1 ? 'Transaction deleted successfully!' : `Successfully deleted ${r.deletedCount} transaction(s)!` });
  },
});
