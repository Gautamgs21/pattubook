// ============================================================
//  FETCH DATA
// ============================================================
function applyDashboard(data) {
    dashboardData = data;
    members = data.members.map(m => m.name);
    renderDashboard(data);
    populateMemberDropdowns();
    renderBulkTable();
    renderSplitMembers();
    populateFilterDropdown();
}
function fetchDashboard() {
    callServer('getDashboardData', null, (data) => {
        applyDashboard(data);
        if (currentUser) loadSettings();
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
                <div class="member-item${m.birthday ? ' birthday' : ''}">
                    <div class="member-info">
                        <div class="member-avatar" style="background:${getColorForName(m.name)}">${initials}</div>
                        <span class="member-name">${escapeHtml(m.name)}${m.birthday ? ' <span class="bday-tag">🎂 Happy Birthday!</span>' : ''}</span>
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

    const own = currentUser.name;
    fillSelect('reportMemberSelect', (currentUser.privilege === 'admin' ? [own, ...members.filter(m => m !== own)] : [own]).map(m => [m, m]));
    startBirthdayBursts();
    fillSelect('monthlyMemberSelect', [['ALL','All members'], ...members.map(m => [m, m])]);
    fillSelect('categoryMemberSelect', [['ALL','All members'], ...members.map(m => [m, m])]);
    fillSelect('monthlyCategorySelect', [['ALL','All categories'], ...CATEGORIES.map(c => [c, c])]);
    const months = [...new Set(data.rows.map(r => r.month))].sort().reverse();
    fillSelect('categoryMonthSelect', [['ALL','All months'], ...months.map(k => [k,
        new Date(k + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })])]);
    renderCategories();
    renderMonthlyChart();
}

function fillSelect(id, options) {
    const el = document.getElementById(id);
    const current = el.value;
    el.innerHTML = options.map(([v, t]) => `<option value="${escapeHtml(v)}">${escapeHtml(t)}</option>`).join('');
    if (options.some(([v]) => v === current)) el.value = current;
}

// Rows matching the chosen member / month / category ('ALL' matches everything)
function filterRows(person, month, category) {
    return dashboardData.rows.filter(r => (person === 'ALL' || r.person === person) &&
        (month === 'ALL' || r.month === month) && (category === 'ALL' || r.category === category));
}
const sumRows = (rows) => rows.reduce((s, r) => s + r.amount, 0);

function renderCategories() {
    if (!dashboardData) return;
    const rows = filterRows($('#categoryMemberSelect').value, $('#categoryMonthSelect').value, 'ALL');
    const totals = CATEGORIES.map(c => ({ c, amount: sumRows(rows.filter(r => r.category === c)) }));
    const spent = totals.filter(t => t.c !== 'Top Up').reduce((s, t) => s + t.amount, 0);
    categoryContainer.innerHTML = '<div class="category-list">' + totals.map(({ c, amount }) => {
        const pct = c !== 'Top Up' && spent > 0 ? amount / spent * 100 : 0;
        return `<div class="category-row">
            <div class="cat-icon" style="background:${CATEGORY_COLORS[c]}"><i class="fas ${CATEGORY_ICONS[c]}"></i></div>
            <span class="cat-name">${c}${c === 'Top Up' ? ' <small>(added)</small>' : ''}</span>
            <span class="cat-amount">₹${amount.toFixed(0)}</span>
            <div class="cat-bar"><div class="fill" style="width:${pct}%;background:${CATEGORY_COLORS[c]}"></div></div>
        </div>`;
    }).join('') + '</div>';
}

function renderMonthlyChart() {
    if (!dashboardData) return;
    const person = $('#monthlyMemberSelect').value, category = $('#monthlyCategorySelect').value;
    // "All categories" means spending, so money added (Top Up) is left out
    const points = dashboardData.monthsList.map(m => ({ label: m.label, val: sumRows(filterRows(person, m.key, category)
        .filter(r => category !== 'ALL' || r.category !== 'Top Up')) }));
    const max = Math.max(...points.map(p => p.val), 0) || 1;
    const box = $('#monthlyChartContainer');
    if (document.documentElement.dataset.chart === 'line') {
        const step = 320 / points.length;
        const xy = points.map((p, i) => ({ ...p, x: step * (i + 0.5), y: 130 - p.val / max * 105 }));
        box.innerHTML = `<svg viewBox="0 0 320 155" style="width:100%" role="img" aria-label="Monthly spending line graph">
            <polyline fill="none" style="stroke:var(--primary)" stroke-width="2.5" points="${xy.map(p => `${p.x},${p.y}`).join(' ')}"/>
            ${xy.map(p => `<circle cx="${p.x}" cy="${p.y}" r="3.5" style="fill:var(--primary)"/>
            <text x="${p.x}" y="${p.y - 9}" text-anchor="middle" font-size="10" style="fill:var(--text-secondary)">₹${p.val.toFixed(0)}</text>
            <text x="${p.x}" y="150" text-anchor="middle" font-size="10" style="fill:var(--text-muted)">${p.label}</text>`).join('')}</svg>`;
        return;
    }
    box.innerHTML = '<div class="chart-bars">' + points.map(p => `<div class="bar-col">
        <span class="bar-val">₹${p.val.toFixed(0)}</span>
        <div class="bar-fill-wrap"><div class="bar-fill" style="height:${p.val / max * 100}%;"></div></div>
        <span class="bar-lbl">${p.label}</span></div>`).join('') + '</div>';
}

['monthlyMemberSelect','monthlyCategorySelect'].forEach(id => document.getElementById(id).addEventListener('change', renderMonthlyChart));
['categoryMemberSelect','categoryMonthSelect'].forEach(id => document.getElementById(id).addEventListener('change', renderCategories));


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

