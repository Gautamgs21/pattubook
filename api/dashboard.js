const { getDb } = require('../lib/db');
const { route, unauthorized } = require('../lib/http');
const { lastMonths } = require('../lib/util');
const A = require('../lib/auth');

module.exports = route({
  async GET(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const db = await getDb();
    const tx = db.collection('transactions');
    const monthsList = lastMonths(6);

    const [memberDocs, byPersonType, byCategory, byMonth] = await Promise.all([
      db.collection('members').find({}, { projection: { name: 1 } }).sort({ createdAt: 1, _id: 1 }).toArray(),
      tx.aggregate([{ $group: { _id: { person: '$person', type: '$type' }, total: { $sum: '$amount' } } }]).toArray(),
      tx.aggregate([{ $match: { type: 'Debit' } },
                    { $group: { _id: { person: '$person', category: '$category' }, total: { $sum: '$amount' } } }]).toArray(),
      tx.aggregate([{ $match: { type: 'Debit', date: { $gte: monthsList[0].key + '-01' } } },
                    { $group: { _id: { person: '$person', month: { $substrBytes: ['$date', 0, 7] } }, total: { $sum: '$amount' } } }]).toArray(),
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

    // Spending by category (debits by current members)
    const cat = {};
    for (const r of byCategory) if (isMember.has(r._id.person)) cat[r._id.category || 'General'] = (cat[r._id.category || 'General'] || 0) + r.total;
    const categories = Object.entries(cat).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);

    // Monthly debit spending: ALL + per member
    const data = { ALL: {} };
    names.forEach((n) => (data[n] = {}));
    monthsList.forEach(({ key }) => { data.ALL[key] = 0; names.forEach((n) => (data[n][key] = 0)); });
    for (const r of byMonth) {
      if (!(r._id.month in data.ALL)) continue;
      data.ALL[r._id.month] += r.total;
      if (data[r._id.person]) data[r._id.person][r._id.month] += r.total;
    }

    res.json({
      members: names.map((name) => ({ name, balance: balances[name] })),
      categories,
      summary: { totalDebit, totalCredit, netBalance: totalCredit - totalDebit },
      monthly: { monthsList, data },
    });
  },
});
