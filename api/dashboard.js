const { getDb } = require('../lib/db');
const { route, unauthorized } = require('../lib/http');
const { lastMonths } = require('../lib/util');
const { normCategory } = require('../lib/categories');
const A = require('../lib/auth');

module.exports = route({
  async GET(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const db = await getDb();
    const tx = db.collection('transactions');
    const monthsList = lastMonths(6);

    const [memberDocs, byPersonType, grouped] = await Promise.all([
      db.collection('members').find({}, { projection: { name: 1 } }).sort({ createdAt: 1, _id: 1 }).toArray(),
      tx.aggregate([{ $group: { _id: { person: '$person', type: '$type' }, total: { $sum: '$amount' } } }]).toArray(),
      tx.aggregate([{ $group: { _id: { person: '$person', type: '$type', category: '$category', month: { $substrBytes: ['$date', 0, 7] } }, total: { $sum: '$amount' } } }]).toArray(),
    ]);

    const names = memberDocs.map((m) => m.name);
    const isMember = new Set(names);

    // Balances: credits add, debits subtract (members only)
    const balances = Object.fromEntries(names.map((n) => [n, 0]));
    for (const r of byPersonType) {
      if (!isMember.has(r._id.person)) continue;
      balances[r._id.person] += r._id.type === 'Credit' ? r.total : -r.total;
    }
    let totalDebit = 0, totalCredit = 0;
    for (const n of names) { const b = balances[n]; if (b < 0) totalDebit += -b; else if (b > 0) totalCredit += b; }

    // Spending = debits. "Top Up" also includes credits (money added). Current members only.
    const rows = grouped.map((r) => ({ person: r._id.person, month: r._id.month, type: r._id.type,
      category: normCategory(r._id.category).category, amount: r.total }))
      .filter((r) => isMember.has(r.person) && (r.type === 'Debit' || r.category === 'Top Up'));

    res.json({
      members: names.map((name) => ({ name, balance: balances[name] })),
      rows,
      summary: { totalDebit, totalCredit, netBalance: totalCredit - totalDebit },
      monthsList,
    });
  },
});
