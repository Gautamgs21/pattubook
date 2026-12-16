// ============================================================
//  DOM REFS
// ============================================================
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const tabs = {
    dashboard: $('#tab-dashboard'),
    transaction: $('#tab-transaction'),
    history: $('#tab-history'),
    settings: $('#tab-settings'),
};
const navBtns = $$('.nav-btn');
const refreshBtn = $('#refreshBtn');

// Dashboard
const memberListContainer = $('#memberListContainer');
const categoryContainer = $('#categoryContainer');
const statTotalDebt = $('#statTotalDebt');
const statTotalCredit = $('#statTotalCredit');
const statNet = $('#statNet');

// Transaction - Sub Tabs
const subTabBtns = $$('.sub-tab');
const bulkView = $('#bulk-entry');
const singleView = $('#single-entry');

// Bulk
const bulkDate = $('#bulkDate');
const bulkTableBody = $('#bulkTableBody');
const selectAllBulk = $('#selectAllBulk');
const submitBulkBtn = $('#submitBulkBtn');

// Single
const txForm = $('#transactionForm');
const txPerson = $('#txPerson');
const txType = $('#txType');
const typeDebitBtn = $('#typeDebitBtn');
const typeCreditBtn = $('#typeCreditBtn');
const txCategory = $('#txCategory');
const txOtherCategory = $('#txOtherCategory');
const otherCategoryWrapper = $('#otherCategoryWrapper');
const txAmount = $('#txAmount');
const txDate = $('#txDate');
const txNotes = $('#txNotes');
const submitBtn = $('#submitTxBtn');

// Settings
const settingsMemberList = $('#settingsMemberList');
const newMemberName = $('#newMemberName');
const addMemberBtn = $('#addMemberBtn');

// Toast
const toastContainer = $('#toastContainer');

