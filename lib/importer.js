// Google Sheets CSV -> MongoDB. Shared by api/setup.js (browser import) and scripts/migrate.js (CLI).
const bcrypt = require('bcryptjs');

function parseCsv(text) {            // minimal RFC-4180 parser
  text = String(text || '').replace(/^\uFEFF/, '');
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim() !== ''));
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || '').trim()])));
}
const pad = (n) => String(n).padStart(2, '0');
function normDate(v, fallback) {
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  const d = new Date(v);
  if (!isNaN(d)) return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return fallback;
}
const pick = (o, ...keys) => { for (const k of keys) if (o[k] !== undefined) return o[k]; return ''; };

async function importSheets(db, membersText, txText, wipe) {
  const membersCsv = parseCsv(membersText), txCsv = parseCsv(txText);
  if (!membersCsv.length || !('Name' in membersCsv[0])) throw new Error('Members CSV needs a "Name" column and at least one row.');

  if (wipe) { await db.collection('members').deleteMany({}); await db.collection('transactions').deleteMany({}); }

  const members = []; const seen = new Set();
  for (const [i, r] of membersCsv.entries()) {
    const name = pick(r, 'Name').trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const pin = pick(r, 'Pin');
    members.push({
      name, nameLower: name.toLowerCase(), userId: pick(r, 'User_id') || String(i + 1).padStart(3, '0'),
      pinHash: pin ? await bcrypt.hash(pin, 10) : null,
      privilege: pick(r, 'User_Privilage', 'User_Privilege').toLowerCase() === 'admin' ? 'admin' : 'user',
      createdAt: new Date(Date.now() + i),
    });
  }
  await db.collection('members').createIndex({ nameLower: 1 }, { unique: true });
  if (members.length) await db.collection('members').insertMany(members);

  const txs = []; let skipped = 0;
  for (const r of txCsv) {
    const amount = parseFloat(pick(r, 'Amount'));
    const person = pick(r, 'Person');
    const ts = pick(r, 'Timestamp');
    const timestamp = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(ts) ? new Date(ts.replace(' ', 'T') + '+05:30') : new Date(ts);
    const date = normDate(pick(r, 'Date'), isNaN(timestamp) ? null : timestamp.toISOString().slice(0, 10));
    if (!person || !(amount > 0) || !date) { skipped++; continue; }
    txs.push({
      timestamp: isNaN(timestamp) ? new Date(date) : timestamp, date, person,
      type: pick(r, 'Type') === 'Credit' ? 'Credit' : 'Debit',
      category: pick(r, 'Category') || 'General', amount, notes: pick(r, 'Notes'), registrar: pick(r, 'Registrar') || 'System',
    });
  }
  if (txs.length) await db.collection('transactions').insertMany(txs);
  return { members: members.length, admins: members.filter((m) => m.privilege === 'admin').length, transactions: txs.length, skipped };
}
module.exports = { importSheets, parseCsv };
