const { getDb } = require('../lib/db');
const { route, unauthorized } = require('../lib/http');
const A = require('../lib/auth');

module.exports = route({
  async GET(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const db = await getDb();
    const [member, config] = await Promise.all([
      db.collection('members').findOne({ _id: me._id }, { projection: { preferences: 1 } }),
      db.collection('app_settings').findOne({ _id: 'global' }),
    ]);
    const isAdmin = me.privilege === 'admin';
    const members = await db.collection('members').find(isAdmin ? {} : { _id: me._id }, { projection: { name:1, dob:1, email:1, phone:1, privilege:1 } }).sort({ createdAt:1, _id:1 }).toArray()
    res.json({
      success: true,
      preferences: member?.preferences || { theme:'light', scheme:'indigo' },
      fontFamily: config?.fontFamily || 'Aptos Serif',
      members: members.map(m => ({ id:String(m._id), name:m.name, dob:m.dob || '', email:m.email || '', phone:m.phone || '', privilege:m.privilege || 'user' })),
    });
  },
  async PUT(req, res) {
    const me = await A.getSessionUser(req); if (!me) return unauthorized(res);
    const db = await getDb();
    const updates = {};
    if (req.body.preferences) {
      const theme = req.body.preferences.theme;
      const scheme = req.body.preferences.scheme;
      const chartType = req.body.preferences.chartType;
      if (chartType !== undefined && !['bar','line'].includes(chartType)) return res.json({ success:false, message:'Invalid chart type.' });
      if (!['light','dark'].includes(theme) || !['indigo','ocean','emerald','rose','amber','violet','slate','teal'].includes(scheme))
        return res.json({ success:false, message:'Invalid appearance preference.' });
      await db.collection('members').updateOne({ _id:me._id }, { $set:{ 'preferences.theme':theme, 'preferences.scheme':scheme, ...(chartType && { 'preferences.chartType':chartType }) } });
          }
    if (req.body.fontFamily !== undefined) {
      if (me.privilege !== 'admin') return res.json({ success:false, message:'Only Admin users can change the application font.' });
      const fonts = ['Aptos Display','Inter','Aptos Serif','Roboto','Arial','Georgia','Lato','Montserrat','Open Sans','Nunito Sans','Poppins','Source Sans 3'];
      if (!fonts.includes(req.body.fontFamily)) return res.json({ success:false, message:'Invalid font selection.' });
      await db.collection('app_settings').updateOne({ _id:'global' }, { $set:{ fontFamily:req.body.fontFamily, updatedAt:new Date(), updatedBy:String(me._id) } }, { upsert:true });
      updates.fontFamily = req.body.fontFamily;
    }
    const saved = await db.collection('members').findOne({ _id:me._id }, { projection:{ preferences:1 } });
    res.json({ success:true, preferences:saved?.preferences || {theme:'light',scheme:'indigo'}, ...updates });
  },
});
