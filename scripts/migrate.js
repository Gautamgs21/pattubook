// Optional CLI import (needs Node). Most people should use /setup.html instead - see README.
//   node --env-file=.env.local scripts/migrate.js [--wipe]     (reads data/Members.csv + data/Transactions.csv)
const fs = require('fs'), path = require('path');
const { MongoClient } = require('mongodb');
const { importSheets } = require('../lib/importer');
(async () => {
  const dir = path.join(__dirname, '..', 'data');
  const client = await new MongoClient(process.env.MONGODB_URI).connect();
  const r = await importSheets(client.db(process.env.DB_NAME || 'ledgerly'),
    fs.readFileSync(path.join(dir, 'Members.csv'), 'utf8'), fs.readFileSync(path.join(dir, 'Transactions.csv'), 'utf8'),
    process.argv.includes('--wipe'));
  console.log(`Imported ${r.members} members, ${r.transactions} transactions (${r.skipped} skipped).`);
  await client.close();
})().catch((e) => { console.error(e); process.exit(1); });
