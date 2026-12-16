// ============================================================
//  FETCH DATA
// ============================================================
function fetchDashboard() {
    callServer('getDashboardData', null, (data) => {
        dashboardData = data;
        members = data.members.map(m => m.name);
        renderDashboard(data);
        populateMemberDropdowns();
        renderBulkTable();
        renderSettingsMembers();
        if (typeof loadSettings === 'function' && currentUser) loadSettings();
        populateFilterDropdown(); // Also update filter dropdown

        const splash = document.getElementById('splashScreen');
        if (splash) splash.style.display = 'none';
    });
}

function fetchMembersOnly() {
    callServer('getMembers', null, (data) => {
        members = data;
        populateMemberDropdowns();
        renderBulkTable();
        renderSettingsMembers();
        populateFilterDropdown();
    });
}


// ============================================================
//  RENDER: DASHBOARD
// ============================================================
function renderDashboard(data) {
    if (!data) return;
    const totalDebt = data.summary.totalDebit || 0;
    const totalCredit = data.summary.totalCredit || 0;
    const net = data.summary.netBalance || 0;

    statTotalDebt.textContent = `₹${totalDebt.toFixed(0)}`;
    statTotalCredit.textContent = `₹${totalCredit.toFixed(0)}`;
    statNet.textContent = `₹${net.toFixed(0)}`;
    statNet.className = 'stat-value ' + (net > 0 ? 'positive' : net < 0 ? 'negative' : 'neutral');

    if (data.members.length === 0) {
        memberListContainer.innerHTML = `<div class="empty-state"><i class="fas fa-user-plus"></i><p>No members yet. Add some in Settings.</p></div>`;
    } else {
        let html = '<div class="member-list">';
        data.members.forEach(m => {

            const bal = m.balance || 0;
            const isLowCredit = (bal > 0 && bal <= 50);

            // Set status label and blinking class if credit is 50 or less
            const statusClass = bal > 0 ? (isLowCredit ? 'low-credit' : 'credit') : (bal < 0 ? 'debt' : 'settled');
            const statusLabel = bal > 0 ? 'Credit' : bal < 0 ? 'Debt' : 'Settled';

            // Set balance color (orange if <= 50)
            const balanceClass = bal > 0 ? (isLowCredit ? 'warning' : 'positive') : (bal < 0 ? 'negative' : 'neutral');

            const sign = bal > 0 ? '+' : '';
            const initials = m.name.charAt(0).toUpperCase();
            html += `
                <div class="member-item">
                    <div class="member-info">
                        <div class="member-avatar" style="background:${getColorForName(m.name)}">${initials}</div>
                        <span class="member-name">${escapeHtml(m.name)}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;">
                        <span class="member-balance ${balanceClass}">
                            <span class="currency">₹</span>${sign}${Math.abs(bal).toFixed(0)}
                        </span>
                        <span class="member-status ${statusClass}">${statusLabel}</span>
                    </div>
                </div>
            `;
        });
        html += '</div>';
        memberListContainer.innerHTML = html;
    }

    if (data.categories.length === 0) {
        categoryContainer.innerHTML = `<div class="empty-state"><i class="fas fa-receipt"></i><p>No transactions yet.</p></div>`;
    } else {
        const total = data.categories.reduce((s, c) => s + c.amount, 0);
        let html = '<div class="category-list">';
        data.categories.forEach(c => {
            const pct = total > 0 ? (c.amount / total * 100) : 0;
            const icon = CATEGORY_ICONS[c.category] || 'fa-tag';
            const color = CATEGORY_COLORS[c.category] || '#6B7280';
            html += `
                <div class="category-row">
                    <div class="cat-icon" style="background:${color}"><i class="fas ${icon}"></i></div>
                    <span class="cat-name">${escapeHtml(c.category)}</span>
                    <span class="cat-amount">₹${c.amount.toFixed(0)}</span>
                    <div class="cat-bar"><div class="fill" style="width:${pct}%;background:${color}"></div></div>
                </div>
            `;
        });
        html += '</div>';
        categoryContainer.innerHTML = html;
    }
    populateMonthlyMemberDropdown();
    renderMonthlyChart();
}

function populateMonthlyMemberDropdown() {
    const select = document.getElementById('monthlyMemberSelect');
    if (!select) return;
    const currentVal = select.value;
    let html = '<option value="ALL">ALL</option>';
    members.forEach(m => {
        html += `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`;
    });
    select.innerHTML = html;
    if (currentVal && (currentVal === 'ALL' || members.includes(currentVal))) {
        select.value = currentVal;
    }
}

function renderMonthlyChart() {
    const container = document.getElementById('monthlyChartContainer');
    const select = document.getElementById('monthlyMemberSelect');
    if (!container || !dashboardData || !dashboardData.monthly) return;

    const selectedMember = select ? select.value : 'ALL';
    const monthsList = dashboardData.monthly.monthsList;
    const memberData = dashboardData.monthly.data[selectedMember] || {};

    let maxVal = 0;
    monthsList.forEach(m => {
        const val = memberData[m.key] || 0;
        if (val > maxVal) maxVal = val;
    });

    let html = '<div class="chart-bars">';
    monthsList.forEach(m => {
        const val = memberData[m.key] || 0;
        const pct = maxVal > 0 ? (val / maxVal * 100) : 0;
        html += `
            <div class="bar-col">
                <span class="bar-val">₹${val.toFixed(0)}</span>
                <div class="bar-fill-wrap">
                    <div class="bar-fill" style="height:${pct}%;"></div>
                </div>
                <span class="bar-lbl">${m.label}</span>
            </div>
        `;
    });
    html += '</div>';
    container.innerHTML = html;
}

document.getElementById('monthlyMemberSelect').addEventListener('change', renderMonthlyChart);


// ============================================================
//  EVENTS
// ============================================================
// Copy Balances to Clipboard
document.getElementById('copyBalancesBtn').addEventListener('click', () => {
    if (!dashboardData || !dashboardData.members || dashboardData.members.length === 0) {
        showToast('No balances to copy.', 'error');
        return;
    }

    let text = "☕ *Chaya Patt Balances*\n";
    dashboardData.members.forEach(m => {
        const bal = m.balance || 0;
        const sign = bal > 0 ? '+' : '';
        const status = bal > 0 ? '(Credit)' : bal < 0 ? '(Debt)' : '(Settled)';
        text += `${m.name}: ₹${sign}${bal.toFixed(0)} ${status}\n`;
    });

    navigator.clipboard.writeText(text.trim()).then(() => {
        showToast('Balances copied to clipboard!', 'success');
    }).catch(() => {
        showToast('Failed to copy.', 'error');
    });
});

