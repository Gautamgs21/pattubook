// ============================================================
//  DYNAMIC TOTAL CALCULATION
// ============================================================
function updateBulkTotal() {
    const rows = document.querySelectorAll('#bulkTableBody tr');
    let totalDebit = 0;
    let totalCredit = 0;

    rows.forEach(row => {
        const checkbox = row.querySelector('.bulk-checkbox');
        if (!checkbox || !checkbox.checked) return;

        const typeEl = row.querySelector('.bulk-type');
        const amountEl = row.querySelector('.bulk-amount');

        const type = typeEl ? typeEl.value : 'Debit';
        const amount = parseFloat(amountEl ? amountEl.value : 0) || 0;

        if (type === 'Debit') {
            totalDebit += amount;
        } else if (type === 'Credit') {
            totalCredit += amount;
        }
    });

    const netSpending = totalDebit - totalCredit;
    const bulkNetTotal = document.getElementById('bulkNetTotal');
    
    if (bulkNetTotal) {
        const sign = netSpending < 0 ? '-' : '';
        bulkNetTotal.textContent = `${sign}₹${Math.abs(netSpending).toFixed(0)}`;
        bulkNetTotal.style.color = netSpending > 0 ? 'var(--danger)' : netSpending < 0 ? 'var(--success)' : 'var(--primary)';
    }
}


// ============================================================
//  RENDER: BULK TABLE
// ============================================================
function renderBulkTable() {
    if (!members || members.length === 0) {
        bulkTableBody.innerHTML = `<tr><td colspan="5" class="text-center" style="padding:20px;color:var(--text-muted);">No members. Add them in Settings.</td></tr>`;
        updateBulkTotal();
        return;
    }
    let html = '';
    members.forEach(name => {
        const safeName = escapeHtml(name);
        html += `
            <tr>
                <td style="text-align:center;"><input type="checkbox" class="bulk-checkbox" checked></td>
                <td class="member-name-cell">${safeName}</td>
                <td>
                    <select class="bulk-type">
                        <option value="Debit">Debit</option>
                        <option value="Credit">Credit</option>
                    </select>
                </td>
                <td><input type="number" class="form-control amount-input bulk-amount" placeholder="0" min="0.01" step="0.01"></td>
                <td>
                    <select class="form-control cat-select bulk-cat">
                        <option value="Tea">☕ Tea</option>
                        <option value="Snacks">🍿 Snacks</option>
                        <option value="Travel">🚌 Travel</option>
                        <option value="Food">🍽️ Food</option>
                        <option value="Top Up">💰 Top Up</option>
                        <option value="Others">📌 Others</option>
                    </select>
                </td>
            </tr>
        `;
    });
    bulkTableBody.innerHTML = html;

    updateSelectAllState();

    selectAllBulk.onchange = function() {
        const checked = this.checked;
        document.querySelectorAll('.bulk-checkbox').forEach(cb => cb.checked = checked);
        updateBulkTotal();
    };

    document.querySelectorAll('.bulk-checkbox').forEach(cb => {
        cb.onchange = function() {
            updateSelectAllState();
            updateBulkTotal();
        };
    });

    document.querySelectorAll('.bulk-amount, .bulk-type').forEach(el => {
        el.addEventListener('input', updateBulkTotal);
        el.addEventListener('change', updateBulkTotal);
    });

    updateBulkTotal();
}

function updateSelectAllState() {
    const checkboxes = document.querySelectorAll('.bulk-checkbox');
    const checked = document.querySelectorAll('.bulk-checkbox:checked');
    if (checkboxes.length === 0) return;
    selectAllBulk.checked = (checked.length === checkboxes.length);
    selectAllBulk.indeterminate = (checked.length > 0 && checked.length < checkboxes.length);
}


// ============================================================
//  SUBMIT: BULK TRANSACTIONS
// ============================================================
function submitBulk() {
            const rows = document.querySelectorAll('#bulkTableBody tr');
            const commonNotesInput = document.getElementById('bulkCommonNotes');
            const commonNotes = commonNotesInput ? commonNotesInput.value.trim() : '';
            const transactions = [];
            let hasError = false;

            rows.forEach(row => {
                const checkbox = row.querySelector('.bulk-checkbox');
                if (!checkbox || !checkbox.checked) return;

                const nameEl = row.querySelector('.member-name-cell');
                const typeEl = row.querySelector('.bulk-type');
                const amountEl = row.querySelector('.bulk-amount');
                const catEl = row.querySelector('.bulk-cat');

                const person = nameEl ? nameEl.textContent.trim() : '';
                const type = typeEl ? typeEl.value : 'Debit';
                const amount = parseFloat(amountEl ? amountEl.value : 0);
                const category = catEl ? catEl.value : 'Tea';

                if (!person || isNaN(amount) || amount <= 0) {
                    hasError = true;
                    if (amountEl) amountEl.style.borderColor = 'var(--danger)';
                    return;
                }
                if (amountEl) amountEl.style.borderColor = '';

                transactions.push({
                    person: person,
                    type: type,
                    amount: amount,
                    category: category,
                    notes: commonNotes,
                    date: bulkDate.value || getTodayStr()
                });
            });

            if (transactions.length === 0) {
                showToast('Select at least one member with a valid amount.', 'error');
                return;
            }
            if (hasError) {
                showToast('Some rows have invalid amounts. Please fix them.', 'error');
                return;
            }

            // Build the registrar tag and payload AFTER all rows are collected
            const registrarTag = currentUser ? `${currentUser.name} (${currentUser.userId})` : 'System';
            const payload = {
                transactions: transactions,
                registrar: registrarTag
            };

            submitBulkBtn.disabled = true;
            submitBulkBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';

            // Pass 'payload' (not 'transactions') to the server
            callServer('addBulkTransactions', payload, 
                (result) => {
                    submitBulkBtn.disabled = false;
                    submitBulkBtn.innerHTML = '<i class="fas fa-check-circle"></i> Add Selected Transactions';
                    if (result.success) {
                        showToast(result.message, 'success');
                        document.querySelectorAll('.bulk-amount').forEach(el => el.value = '');
                        if (commonNotesInput) commonNotesInput.value = '';
                        updateBulkTotal();
                        fetchDashboard();
                        fetchHistory(); // <-- Added here to instantly update History tab
                    } else {
                        showToast(result.message || 'Failed to add transactions.', 'error');
                    }
                },
                (err) => {
                    submitBulkBtn.disabled = false;
                    submitBulkBtn.innerHTML = '<i class="fas fa-check-circle"></i> Add Selected Transactions';
                }
            );
        }


// ============================================================
//  SUBMIT: SINGLE TRANSACTION
// ============================================================
function setType(type) {
    txType.value = type;
    const isDebit = type === 'Debit';
    typeDebitBtn.className = `toggle-btn ${isDebit ? 'active-debit' : ''}`;
    typeCreditBtn.className = `toggle-btn ${!isDebit ? 'active-credit' : ''}`;
    const categoryGroup = $('#categoryGroup');
    if (isDebit) {
        categoryGroup.style.display = 'block';
    } else {
        categoryGroup.style.display = 'none';
    }
    submitBtn.innerHTML = isDebit ?
        '<i class="fas fa-arrow-down"></i> Add Debit' :
        '<i class="fas fa-arrow-up"></i> Add Top-Up';
}

function handleCategoryChange() {
    const val = txCategory.value;
    if (val === 'Others') {
        otherCategoryWrapper.classList.add('show');
        txOtherCategory.setAttribute('required', 'required');
    } else {
        otherCategoryWrapper.classList.remove('show');
        txOtherCategory.removeAttribute('required');
        txOtherCategory.value = '';
    }
}

function submitSingleTransaction() {
    const registrarTag = currentUser ? `${currentUser.name} (${currentUser.userId})` : 'System';
    const data = {
        person: txPerson.value,
        type: txType.value,
        amount: parseFloat(txAmount.value),
        notes: txNotes.value.trim() || '',
        date: txDate.value || getTodayStr(),
        registrar: registrarTag
    };

    if (!data.person) { showToast('Please select a person.', 'error'); return; }
    if (data.type === 'Debit') {
        let cat = txCategory.value;
        if (cat === 'Others') {
            const custom = txOtherCategory.value.trim();
            if (!custom) { showToast('Please enter a custom category name.', 'error'); return; }
            cat = custom;
        }
        data.category = cat;
    } else {
        data.category = 'Top Up';
    }
    if (!data.amount || data.amount <= 0) { showToast('Please enter a valid amount.', 'error'); return; }

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Adding...';

    callServer('addTransaction', data,
        (result) => {
            submitBtn.disabled = false;
            submitBtn.innerHTML = txType.value === 'Debit' ?
                '<i class="fas fa-arrow-down"></i> Add Debit' :
                '<i class="fas fa-arrow-up"></i> Add Top-Up';
            if (result.success) {
                showToast(result.message, 'success');
                txForm.reset();
                txDate.value = getTodayStr();
                setType('Debit');
                fetchDashboard();
                setTimeout(() => switchTab('dashboard'), 400);
            } else {
                showToast(result.message || 'Failed to add transaction.', 'error');
            }
        },
        (err) => {
            submitBtn.disabled = false;
            submitBtn.innerHTML = txType.value === 'Debit' ?
                '<i class="fas fa-arrow-down"></i> Add Debit' :
                '<i class="fas fa-arrow-up"></i> Add Top-Up';
        }
    );
}


// ============================================================
//  EVENTS
// ============================================================
subTabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        subTabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const view = btn.dataset.view;
        bulkView.classList.toggle('active', view === 'bulk');
        singleView.classList.toggle('active', view === 'single');
        if (view === 'bulk') renderBulkTable();
    });
});

typeDebitBtn.addEventListener('click', () => setType('Debit'));
typeCreditBtn.addEventListener('click', () => setType('Credit'));
txCategory.addEventListener('change', handleCategoryChange);

txForm.addEventListener('submit', (e) => {
    e.preventDefault();
    submitSingleTransaction();
});

submitBulkBtn.addEventListener('click', submitBulk);

