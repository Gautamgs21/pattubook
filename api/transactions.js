const { ObjectId } = require('mongodb');
const { getDb } = require('../lib/db');
const { route, unauthorized } = require('../lib/http');
const { todayStr, timeStr, str } = require('../lib/util');
const { normCategory } = require('../lib/categories');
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
    ...normCategory(str(d.category, 50) || defaultCategory, str(d.subCategory, 30)),
    amount: Math.round(amount * 100) / 100,
    notes: str(d.notes, 500),
    registrar,
  };
}

// Admin can change anything; others only entries they made themselves.
const canModify = (t, me) => me.privilege === 'admin' ||
  (t.registrarId ? t.registrarId === String(me._id) : String(t.registrar || '').endsWith(`(${me.userId})`));
const DENIED = 'You can only change entries that you made.';

module.exports = route({
  async PUT(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    if (!ObjectId.isValid(req.body.id)) return res.json({ success: false, message: 'Transaction not found.' });
    const db = await getDb();
    const col = db.collection('transactions');
    const old = await col.findOne({ _id: new ObjectId(req.body.id) });
    if (!old) return res.json({ success: false, message: 'Transaction not found.' });
    if (!canModify(old, me)) return res.json({ success: false, message: DENIED });
    const members = await db.collection('members').find({}, { projection: { name: 1 } }).toArray();
    const nameMap = new Map(members.map((m) => [m.name.toLowerCase(), m.name]));
    nameMap.set(old.person.toLowerCase(), old.person);   // entries of removed members stay editable
    const doc = buildTx(req.body, nameMap, old.registrar, 'Other');
    if (!doc) return res.json({ success: false, message: 'Invalid transaction data.' });
    delete doc.timestamp; delete doc.registrar;
    await col.updateOne({ _id: old._id }, { $set: { ...doc, editedBy: me.name, editedAt: new Date() } });
    res.json({ success: true, message: 'Transaction updated.' });
  },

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
      ...normCategory(t.category, t.subCategory), canModify: canModify(t, me), amount: t.amount, notes: t.notes || '', registrar: t.registrar || 'System',
    })));
  },

  // Single ({person, type, category, amount, date, notes}) or bulk ({transactions: [...]})
  async POST(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const db = await getDb();
    const members = await db.collection('members').find({}, { projection: { name: 1 } }).toArray();
    const nameMap = new Map(members.map((m) => [m.name.toLowerCase(), m.name]));
    const registrar = `${me.name} (${me.userId})`;
    const own = { registrarId: String(me._id) };     // set server-side, never trusted from the client
    const col = db.collection('transactions');

    if (Array.isArray(req.body.transactions)) {
      const docs = req.body.transactions.slice(0, 500).map((t) => buildTx(t, nameMap, registrar, 'Tea')).filter(Boolean).map((d) => ({ ...d, ...own }));
      if (!docs.length) return res.json({ success: false, message: 'No valid transactions to record.' });
      await col.insertMany(docs);
      return res.json({ success: true, message: `Added ${docs.length} transactions successfully!` });
    }
    const doc = buildTx(req.body, nameMap, registrar, 'Other');
    if (!doc) return res.json({ success: false, message: 'Invalid transaction data.' });
    await col.insertOne({ ...doc, ...own });
    res.json({ success: true, message: 'Transaction added successfully!' });
  },

  // { ids: [...] }
  async DELETE(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).filter((i) => ObjectId.isValid(i)).map((i) => new ObjectId(i));
    if (!ids.length) return res.json({ success: false, message: 'No transactions selected.' });
    const db = await getDb();
    const found = await db.collection('transactions').find({ _id: { $in: ids } }).toArray();
    if (found.some((t) => !canModify(t, me))) return res.json({ success: false, message: DENIED });
    const r = await db.collection('transactions').deleteMany({ _id: { $in: ids } });
    if (!r.deletedCount) return res.json({ success: false, message: 'Transaction not found.' });
    res.json({ success: true, message: ids.length === 1 ? 'Transaction deleted successfully!' : `Successfully deleted ${r.deletedCount} transaction(s)!` });
  },
});
