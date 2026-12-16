// ============================================================
//  TAB SWITCHING
// ============================================================
function switchTab(tabId) {
    if (currentTab === tabId) return;
    currentTab = tabId;
    // Automatically close bulk delete mode when switching tabs
    if (isBulkDeleteMode) exitHistoryBulkMode();            
    Object.keys(tabs).forEach(key => {
        tabs[key].classList.toggle('active', key === tabId);
    });
    navBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    
    if (tabId === 'dashboard') {
        fetchDashboard();
    } else if (tabId === 'settings') {
        fetchMembersOnly();
    } else if (tabId === 'history') {
        populateFilterDropdown();
        if (!filterDate.value) filterDate.value = getTodayStr();
        fetchHistory();
    } else if (tabId === 'transaction') {
        populateMemberDropdowns();
        if (!txDate.value) txDate.value = getTodayStr();
        if (!bulkDate.value) bulkDate.value = getTodayStr();
        renderBulkTable();
    }
}

