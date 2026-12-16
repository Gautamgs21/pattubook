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

const CATEGORY_ICONS = {
    'Tea': 'fa-mug-saucer',
    'Snacks': 'fa-utensils',
    'Travel': 'fa-bus',
    'Food': 'fa-utensils',
    'Others': 'fa-ellipsis'
};
const CATEGORY_COLORS = {
    'Tea': '#8B5CF6',
    'Snacks': '#F59E0B',
    'Travel': '#3B82F6',
    'Food': '#EC4899',
    'Others': '#6B7280'
};

