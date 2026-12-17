// ============================================================
//  GLOBAL STATE
// ============================================================
let currentTab = 'dashboard';
let members = [];
let dashboardData = null;
let isLoading = false;
let isBulkDeleteMode = false;
let selectedTxRows = new Set();
let currentHistoryData = [];
let currentUser = null;   // set from the server session (httpOnly cookie)

const CATEGORIES = ['Tea','Snacks','Travel','Food','Top Up','Gift','Other'];
const CATEGORY_EMOJI = {'Tea':'☕','Snacks':'🍿','Travel':'🚌','Food':'🍽️','Top Up':'💰','Gift':'🎁','Other':'📌'};
const CATEGORY_ICONS = {'Tea':'fa-mug-saucer','Snacks':'fa-cookie-bite','Travel':'fa-bus','Food':'fa-utensils','Top Up':'fa-wallet','Gift':'fa-gift','Other':'fa-ellipsis'};
const CATEGORY_COLORS = {'Tea':'#8B5CF6','Snacks':'#F59E0B','Travel':'#3B82F6','Food':'#EC4899','Top Up':'#22C55E','Gift':'#EF4444','Other':'#6B7280'};
const categoryOptions = (selected) => CATEGORIES.map(c => `<option value="${c}"${c === selected ? ' selected' : ''}>${CATEGORY_EMOJI[c]} ${c}</option>`).join('');
