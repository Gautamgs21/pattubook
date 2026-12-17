// ============================================================
//  HISTORY: Fetch with Filters
// ============================================================
const historyContainer = $('#historyContainer');
const filterPerson = $('#filterPerson');
const filterDate = $('#filterDate');
const resetFilterBtn = $('#resetFilterBtn');
let rawHistoryCache = []; // Cache history in memory

function populateFilterDropdown() {
    const currentVal = filterPerson.value;
    filterPerson.innerHTML = '<option value="">All</option>';
    members.forEach(m => {
        filterPerson.innerHTML += `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`;
    });
    if (currentVal && members.includes(currentVal)) {
        filterPerson.value = currentVal;
    }
}

// Fetch from server ONLY when opening tab or deleting items
function fetchHistory() {
    callServer('getTransactionHistory', {}, (data) => {
        rawHistoryCache = data || [];
        applyHistoryFilters(); // Filter instantly in browser
    });
}

// Instant client-side filter (0 millisecond delay)
function applyHistoryFilters() {
    const pFilter = filterPerson.value ? filterPerson.value.toLowerCase() : '';
    const dFilter = filterDate.value || '';

    const filtered = rawHistoryCache.filter(tx => {
        const matchPerson = !pFilter || (tx.person && tx.person.toLowerCase() === pFilter);
        const matchDate = !dFilter || tx.date === dFilter;
        return matchPerson && matchDate;
    });

    renderHistory(filtered);
}

function renderHistory(transactions) {
    currentHistoryData = transactions || [];
    if (!transactions || transactions.length === 0) {
        historyContainer.innerHTML = `<div class="empty-state"><i class="fas fa-receipt"></i><p>No transactions match your filters.</p></div>`;
        return;
    }
    
    let html = '<div class="history-list" style="display:flex;flex-direction:column;gap:8px;max-height:420px;overflow-y:auto;padding-right:4px;">';
    
    transactions.forEach(tx => {
        const amountClass = tx.type === 'Credit' ? 'positive' : 'negative';
        const sign = tx.type === 'Credit' ? '+' : '-';
        const dateStr = tx.date ? new Date(tx.date).toLocaleDateString('en-IN') : 'No date';
        const isChecked = selectedTxRows.has(tx.id);

        html += `
            <div class="history-item" style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:var(--bg);border-radius:var(--radius-sm);border:1px solid var(--border);">
                ${isBulkDeleteMode && tx.canModify ? `
                    <input type="checkbox" class="history-checkbox" data-row="${tx.id}" ${isChecked ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--danger);cursor:pointer;margin-right:10px;flex-shrink:0;">
                ` : ''}
                <div style="display:flex;flex-direction:column;gap:2px;flex:1;min-width:0;">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span style="font-weight:600;font-size:14px;">${escapeHtml(tx.person)}</span>
                        <span style="font-size:10px;background:var(--card-bg);padding:1px 8px;border-radius:10px;border:1px solid var(--border);">${escapeHtml(tx.type)}</span>
                        <span style="font-size:10px;color:var(--text-muted);">${escapeHtml(tx.category)}${tx.subCategory ? ' · ' + escapeHtml(tx.subCategory) : ''}</span>
                    </div>
                    <div style="display:flex;gap:12px;font-size:11px;color:var(--text-muted);flex-wrap:wrap;">
                        <span><i class="far fa-calendar"></i> ${dateStr}</span>
                        ${tx.time ? `<span><i class="far fa-clock"></i> ${escapeHtml(tx.time)}</span>` : ''}
                        <span><i class="far fa-user"></i> ${escapeHtml(tx.registrar || 'System')}</span>
                        ${tx.notes ? `<span><i class="far fa-note-sticky"></i> ${escapeHtml(tx.notes)}</span>` : ''}
                    </div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                    <span class="member-balance ${amountClass}" style="font-size:15px;">
                        <span class="currency">₹</span>${sign}${Math.abs(tx.amount).toFixed(0)}
                    </span>
                    ${!isBulkDeleteMode && tx.canModify ? `
                        <button class="edit-tx-btn" data-row="${tx.id}" style="background:none;border:none;color:var(--text-muted);font-size:16px;padding:6px;cursor:pointer;" aria-label="Edit"><i class="fas fa-pen"></i></button>
                        <button class="del-tx-btn" data-row="${tx.id}" style="background:none;border:none;color:var(--text-muted);font-size:16px;padding:6px 8px;cursor:pointer;border-radius:6px;touch-action:manipulation;" aria-label="Delete">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    ` : ''}
                </div>
            </div>
        `;
    });
    html += '</div>';
    historyContainer.innerHTML = html;

    // Bind single delete buttons
    document.querySelectorAll('.del-tx-btn').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const row = this.dataset.row;
            const item = this.closest('.history-item');
            const nameSpan = item ? item.querySelector('span:first-child') : null;
            const name = nameSpan ? nameSpan.innerText : 'this transaction';
            if (confirm(`Delete transaction for ${name}?`)) {
                callServer('deleteTransaction', row, (result) => {
                    if (result.success) {
                        showToast(result.message, 'success');
                        fetchHistory();
                        fetchDashboard();
                    } else {
                        showToast(result.message || 'Failed to delete transaction.', 'error');
                    }
                });
            }
        });
    });

    document.querySelectorAll('.edit-tx-btn').forEach(btn => btn.addEventListener('click', () => openEditTx(btn.dataset.row)));

    // Bind bulk checkboxes
    document.querySelectorAll('.history-checkbox').forEach(cb => {
        cb.addEventListener('change', function() {
            const row = this.dataset.row;
            if (this.checked) {
                selectedTxRows.add(row);
            } else {
                selectedTxRows.delete(row);
            }
            updateHistoryBulkCount();
        });
    });
}


// ============================================================
//  HISTORY BULK DELETE LOGIC (WITH SELECT ALL)
// ============================================================
const bulkDeleteModeBtn = $('#bulkDeleteModeBtn');
const historyBulkToolbar = $('#historyBulkToolbar');
const bulkSelectionCount = $('#bulkSelectionCount');
const selectAllHistoryBulk = $('#selectAllHistoryBulk');
const confirmHistoryBulkDeleteBtn = $('#confirmHistoryBulkDeleteBtn');
const cancelHistoryBulkDeleteBtn = $('#cancelHistoryBulkDeleteBtn');

function updateHistoryBulkCount() {
    const count = selectedTxRows.size;
    const totalVisible = currentHistoryData ? currentHistoryData.filter(t => t.canModify).length : 0;

    bulkSelectionCount.textContent = `${count} ${count === 1 ? 'entry' : 'entries'} selected for deletion`;
    confirmHistoryBulkDeleteBtn.disabled = count === 0;

    // Update "Select All" checkbox state
    if (selectAllHistoryBulk) {
        if (totalVisible > 0 && count === totalVisible) {
            selectAllHistoryBulk.checked = true;
            selectAllHistoryBulk.indeterminate = false;
        } else if (count > 0 && count < totalVisible) {
            selectAllHistoryBulk.checked = false;
            selectAllHistoryBulk.indeterminate = true;
        } else {
            selectAllHistoryBulk.checked = false;
            selectAllHistoryBulk.indeterminate = false;
        }
    }
}

function exitHistoryBulkMode() {
    isBulkDeleteMode = false;
    selectedTxRows.clear();
    if (selectAllHistoryBulk) {
        selectAllHistoryBulk.checked = false;
        selectAllHistoryBulk.indeterminate = false;
    }
    if (historyBulkToolbar) historyBulkToolbar.style.display = 'none';
    if (bulkDeleteModeBtn) bulkDeleteModeBtn.style.display = 'inline-flex';
    renderHistory(currentHistoryData);
}

// Enter Bulk Mode
bulkDeleteModeBtn.addEventListener('click', () => {
    isBulkDeleteMode = true;
    selectedTxRows.clear();
    historyBulkToolbar.style.display = 'block';
    bulkDeleteModeBtn.style.display = 'none';
    updateHistoryBulkCount();
    renderHistory(currentHistoryData);
});

// "Select All" Toggle Event Listener
if (selectAllHistoryBulk) {
    selectAllHistoryBulk.addEventListener('change', function() {
        if (this.checked) {
            currentHistoryData.filter(t => t.canModify).forEach(tx => selectedTxRows.add(tx.id));
        } else {
            selectedTxRows.clear();
        }
        
        // Synchronize all individual checkboxes on screen
        document.querySelectorAll('.history-checkbox').forEach(cb => {
            cb.checked = this.checked;
        });
        
        updateHistoryBulkCount();
    });
}

cancelHistoryBulkDeleteBtn.addEventListener('click', exitHistoryBulkMode);

confirmHistoryBulkDeleteBtn.addEventListener('click', () => {
    const rowsToDelete = Array.from(selectedTxRows);
    if (rowsToDelete.length === 0) return;

    if (confirm(`Are you sure you want to delete ${rowsToDelete.length} selected transaction(s)?`)) {
        confirmHistoryBulkDeleteBtn.disabled = true;
        confirmHistoryBulkDeleteBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Deleting...';

        callServer('deleteBulkTransactions', rowsToDelete, (result) => {
            confirmHistoryBulkDeleteBtn.disabled = false;
            confirmHistoryBulkDeleteBtn.innerHTML = '<i class="fas fa-trash"></i> Delete';
            if (result.success) {
                showToast(result.message, 'success');
                exitHistoryBulkMode();
                fetchHistory();
                fetchDashboard();
            } else {
                showToast(result.message || 'Failed to delete transactions.', 'error');
            }
        });
    }
});


// ============================================================
//  EVENTS
// ============================================================
// 1. Dynamic Auto-Filter: Triggers instantly whenever Person or Date changes
filterPerson.addEventListener('change', applyHistoryFilters);
filterDate.addEventListener('change', applyHistoryFilters);

resetFilterBtn.addEventListener('click', function() {
    filterPerson.value = '';
    filterDate.value = getTodayStr();
    applyHistoryFilters();
});


// ============================================================
//  EDIT ENTRY (own entries; admin can edit all)
// ============================================================
function openEditTx(id) {
    const t = rawHistoryCache.find(x => x.id === id);
    if (!t) return;
    const names = members.includes(t.person) ? members : [t.person, ...members];
    $('#etPerson').innerHTML = names.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
    $('#etCategory').innerHTML = categoryOptions(t.category);
    for (const [k, v] of Object.entries({ Person: t.person, Type: t.type, Amount: t.amount, Date: t.date, Notes: t.notes, Other: t.subCategory }))
        $('#et' + k).value = v || '';
    $('#etOther').style.display = t.category === 'Other' ? '' : 'none';
    $('#editTxModal').dataset.id = id;
    $('#editTxModal').style.display = 'flex';
}
$('#etCategory').addEventListener('change', e => $('#etOther').style.display = e.target.value === 'Other' ? '' : 'none');
$('#etCancel').addEventListener('click', () => $('#editTxModal').style.display = 'none');
$('#etSave').addEventListener('click', () => {
    const category = $('#etCategory').value, subCategory = $('#etOther').value.trim();
    if (category === 'Other' && !subCategory) return showToast('Please type the category.', 'error');
    callServer('updateTransaction', { id: $('#editTxModal').dataset.id, person: $('#etPerson').value, type: $('#etType').value,
        amount: $('#etAmount').value, date: $('#etDate').value, notes: $('#etNotes').value, category, subCategory }, (r) => {
        if (!r.success) return showToast(r.message || 'Could not update.', 'error');
        $('#editTxModal').style.display = 'none';
        showToast(r.message, 'success');
        fetchHistory();
        fetchDashboard();
    });
});
