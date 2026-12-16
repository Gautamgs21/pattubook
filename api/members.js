const { ObjectId } = require('mongodb');
const { getDb } = require('../lib/db');
const { route, unauthorized } = require('../lib/http');
const { str } = require('../lib/util');
const A = require('../lib/auth');

module.exports = route({
  // Public: names only (needed for the login dropdown)
  async GET(req, res) {
    const db = await getDb();
    const list = await db.collection('members').find({}, { projection: { name: 1 } }).sort({ createdAt: 1, _id: 1 }).toArray();
    res.json(list.map((m) => m.name));
  },

  // Admin: add a member (PIN is set afterwards via Edit)
  async POST(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    if (me.privilege !== 'admin') return res.json({ success: false, message: 'Only Admin users can add members.' });
    const name = str(req.body.name, 60);
    const email = str(req.body.email, 160).toLowerCase();
    const phone = str(req.body.phone, 20);
    if (!name) return res.json({ success: false, message: 'Name cannot be empty.' });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.json({ success: false, message: 'Enter a valid email address.' });
    const db = await getDb();
    if (await db.collection('members').findOne({ nameLower: name.toLowerCase() }))
      return res.json({ success: false, message: `"${name}" already exists.` });
    await db.collection('members').insertOne({
      name, nameLower: name.toLowerCase(), userId: new ObjectId().toString().slice(-6),
      pinHash: null, privilege: 'user', email, phone, preferences: { theme: 'light', scheme: 'indigo' }, createdAt: new Date(),
    });
    res.json({ success: true, message: `"${name}" added! Use Edit to set their PIN so they can log in.` });
  },

  // Self or admin: rename and/or change PIN. currentPin = the LOGGED-IN user's PIN.
  async PUT(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const oldName = str(req.body.oldName, 60), newName = str(req.body.newName, 60);
    const currentPin = str(req.body.currentPin, 20), newPin = str(req.body.newPin, 20);
    if (!newName) return res.json({ success: false, message: 'Name cannot be empty.' });
    if (!currentPin) return res.json({ success: false, message: 'Current PIN is required.' });
    if (newPin && !A.validPin(newPin)) return res.json({ success: false, message: 'New PIN must be 4-8 digits.' });

    const db = await getDb();
    const members = db.collection('members');
    const target = await members.findOne({ nameLower: oldName.toLowerCase() });
    if (!target) return res.json({ success: false, message: 'Member not found.' });
    const isSelf = String(target._id) === String(me._id);
    if (!isSelf && me.privilege !== 'admin') return res.json({ success: false, message: 'Only Admin users can edit other members.' });

    const pinCheck = await A.checkPin(me, currentPin);
    if (!pinCheck.ok) return res.json({ success: false, message: pinCheck.message.replace('Incorrect PIN.', 'Current PIN is incorrect.') });

    const email = str(req.body.email, 160).toLowerCase();
    const phone = str(req.body.phone, 20);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.json({ success: false, message: 'Enter a valid email address.' });
    const set = { name: newName, nameLower: newName.toLowerCase(), email, phone };
    if (newName.toLowerCase() !== target.nameLower) {
      const clash = await members.findOne({ nameLower: set.nameLower, _id: { $ne: target._id } });
      if (clash) return res.json({ success: false, message: `"${newName}" already exists.` });
    }
    if (newPin) set.pinHash = await A.hashPin(newPin);
    await members.updateOne({ _id: target._id }, { $set: set });
    if (target.name !== newName)
      await db.collection('transactions').updateMany({ person: target.name }, { $set: { person: newName } });
    res.json({ success: true, message: 'Member details updated successfully!' });
  },

  // Self or admin: remove a member (their transactions are kept)
  async DELETE(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const name = str(req.body.name, 60);
    const db = await getDb();
    const members = db.collection('members');
    const target = await members.findOne({ nameLower: name.toLowerCase() });
    if (!target) return res.json({ success: false, message: `"${name}" not found.` });
    const isSelf = String(target._id) === String(me._id);
    if (!isSelf && me.privilege !== 'admin') return res.json({ success: false, message: 'Only Admin users can remove other members.' });
    if (target.privilege === 'admin' && (await members.countDocuments({ privilege: 'admin' })) <= 1)
      return res.json({ success: false, message: 'Cannot remove the last admin.' });
    await members.deleteOne({ _id: target._id });
    res.json({ success: true, message: `"${target.name}" removed.` });
  },
});
