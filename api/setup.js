// ONE-TIME data import from the browser (setup.html). Disabled unless SETUP_KEY is set in Vercel.
// After importing: delete the SETUP_KEY variable in Vercel (and redeploy) to switch this off.
const crypto = require('crypto');
const { getDb } = require('../lib/db');
const { route } = require('../lib/http');
const { importSheets } = require('../lib/importer');

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

module.exports = route({
  async POST(req, res) {
    const key = process.env.SETUP_KEY;
    if (!key) return res.status(404).json({ success: false, message: 'Setup is disabled (SETUP_KEY is not set).' });
    const { key: given, membersCsv, transactionsCsv, wipe } = req.body;
    if (!same(given || '', key)) return res.status(403).json({ success: false, message: 'Wrong setup key.' });
    if (!membersCsv) return res.json({ success: false, message: 'Please choose Members.csv.' });

    const db = await getDb();
    if (!wipe && (await db.collection('members').countDocuments()) > 0)
      return res.json({ success: false, message: 'Database already has data. Tick "Replace existing data" to import again.' });
    try {
      const r = await importSheets(db, membersCsv, transactionsCsv || '', !!wipe);
      const warn = r.admins === 0 ? ' WARNING: no admin found - set User_Privilage to "admin" for at least one member in your CSV and import again.' : '';
      res.json({ success: true, message: `Imported ${r.members} members (${r.admins} admin) and ${r.transactions} transactions (${r.skipped} skipped).${warn}` });
    } catch (e) { res.json({ success: false, message: e.message }); }
  },
});
