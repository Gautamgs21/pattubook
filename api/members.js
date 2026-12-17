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

  // Self or admin. Two separate actions: { newPin } changes the PIN, otherwise details are saved.
  // A PIN is only asked for when you change your own PIN.
  async PUT(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const oldName = str(req.body.oldName, 60);
    const db = await getDb();
    const members = db.collection('members');
    const target = await members.findOne({ nameLower: oldName.toLowerCase() });
    if (!target) return res.json({ success: false, message: 'Member not found.' });
    const isSelf = String(target._id) === String(me._id);
    if (!isSelf && me.privilege !== 'admin') return res.json({ success: false, message: 'Only Admin users can edit other members.' });

    if (req.body.newPin !== undefined) {
      const newPin = str(req.body.newPin, 20);
      if (!A.validPin(newPin)) return res.json({ success: false, message: 'New PIN must be 4-8 digits.' });
      if (isSelf) {
        const check = await A.checkPin(me, str(req.body.currentPin, 20));
        if (!check.ok) return res.json({ success: false, message: check.message });
      }
      await members.updateOne({ _id: target._id }, { $set: { pinHash: await A.hashPin(newPin), failedAttempts: 0 }, $unset: { lockUntil: '' } });
      return res.json({ success: true, message: 'PIN updated.' });
    }

    const newName = str(req.body.newName, 60);
    const email = str(req.body.email, 160).toLowerCase();
    const phone = str(req.body.phone, 20);
    if (!newName) return res.json({ success: false, message: 'Name cannot be empty.' });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.json({ success: false, message: 'Enter a valid email address.' });
    const set = { name: newName, nameLower: newName.toLowerCase(), email, phone };
    const dob = str(req.body.dob, 10);
    if (dob && !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return res.json({ success: false, message: 'Enter a valid date of birth.' });
    set.dob = dob;
    if (await members.findOne({ nameLower: set.nameLower, _id: { $ne: target._id } }))
      return res.json({ success: false, message: `"${newName}" already exists.` });
    await members.updateOne({ _id: target._id }, { $set: set });
    if (target.name !== newName)
      await db.collection('transactions').updateMany({ person: target.name }, { $set: { person: newName } });
    res.json({ success: true, message: 'Member details updated.' });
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
