// ============================================================
//  EVENT BINDING
// ============================================================
navBtns.forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

refreshBtn.addEventListener('click', () => {
    fetchDashboard();
    showToast('Refreshed', 'info', 1200);
});


// ============================================================
//  INIT
// ============================================================
txDate.value = getTodayStr();
bulkDate.value = getTodayStr();


// Set default history filters: Today's date and All persons
filterDate.value = getTodayStr();
filterPerson.value = '';

setType('Debit');
handleCategoryChange();
initDeviceAuth();   // checks the session first; data loads after login

let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouchEnd <= 300) e.preventDefault();
    lastTouchEnd = now;
}, { passive: false });

console.log('💰 Chaya Patt App initialized!');
