const { MongoClient } = require('mongodb');

// Reuse the connection across warm serverless invocations.
const cache = global.__ledgerlyMongo || (global.__ledgerlyMongo = { client: null, promise: null, indexed: false });

async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  if (!cache.promise) {
    cache.client = new MongoClient(uri, { maxPoolSize: 5 });
    cache.promise = cache.client.connect();
  }
  try { await cache.promise; } catch (e) { cache.promise = null; throw e; }
  const db = cache.client.db(process.env.DB_NAME || 'ledgerly');
  if (!cache.indexed) {
    await Promise.all([
      db.collection('members').createIndex({ nameLower: 1 }, { unique: true }),
      db.collection('transactions').createIndex({ date: 1 }),
      db.collection('transactions').createIndex({ person: 1 }),
      db.collection('transactions').createIndex({ timestamp: -1 }),
    ]);
    cache.indexed = true;
  }
  return db;
}
module.exports = { getDb };
