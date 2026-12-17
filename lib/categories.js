const CATEGORIES = ['Tea','Snacks','Travel','Food','Top Up','Gift','Other'];
// Maps anything (including old 'Others' / custom values) onto the 7 categories.
function normCategory(category, sub = '') {
  const c = String(category || '').trim();
  if (CATEGORIES.includes(c)) return { category: c, subCategory: c === 'Other' ? sub : '' };
  return { category: 'Other', subCategory: sub || (['Others','General',''].includes(c) ? '' : c) };
}
module.exports = { CATEGORIES, normCategory };
