const { getDb } = require('../lib/db');
const { route, unauthorized } = require('../lib/http');
const { lastMonths, todayStr } = require('../lib/util');
const { normCategory } = require('../lib/categories');
const A = require('../lib/auth');

module.exports = route({
  async GET(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const db = await getDb();
    const tx = db.collection('transactions');
    const monthsList = lastMonths(6);

    const [memberDocs, byPersonType, grouped] = await Promise.all([
      db.collection('members').find({}, { projection: { name: 1, dob: 1 } }).sort({ createdAt: 1, _id: 1 }).toArray(),
      tx.aggregate([{ $group: { _id: { person: '$person', type: '$type' }, total: { $sum: '$amount' } } }]).toArray(),
      tx.aggregate([{ $group: { _id: { person: '$person', type: '$type', category: '$category', month: { $substrBytes: ['$date', 0, 7] } }, total: { $sum: '$amount' } } }]).toArray(),
    ]);

    // Birthday check in app time zone; only a yes/no leaves the server
    const today = todayStr(), y = +today.slice(0, 4);
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const isBirthday = (dob = '') => {
      const md = dob.slice(5);
      return md === today.slice(5) || (!leap && md === '02-29' && today.slice(5) === '02-28');
    };
    const birthdays = new Set(memberDocs.filter((m) => isBirthday(m.dob)).map((m) => m.name));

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
      members: names.map((name) => ({ name, balance: balances[name], birthday: birthdays.has(name) })),
      rows,
      summary: { totalDebit, totalCredit, netBalance: totalCredit - totalDebit },
      monthsList,
    });
  },
});
