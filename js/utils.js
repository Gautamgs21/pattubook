// ============================================================
//  UTILITY
// ============================================================
function getTodayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function getColorForName(name) {
    const colors = ['#4F46E5', '#7C3AED', '#EC4899', '#EF4444', '#F59E0B', '#22C55E', '#3B82F6', '#14B8A6', '#8B5CF6', '#F97316'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
}


// ============================================================
//  TOAST SYSTEM
// ============================================================
function showToast(message, type = 'info', duration = 2800) {
    const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle' };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i> ${message}`;
    toastContainer.appendChild(toast);
    setTimeout(() => {
        toast.classList.add('removing');
        setTimeout(() => toast.remove(), 300);
    }, duration);
}


// ============================================================
//  POPULATE DROPDOWNS
// ============================================================

function populateMemberDropdowns() {
    const loginNameSel = document.getElementById('loginNameSelect');
    const selects = [txPerson, loginNameSel];
    
    selects.forEach(sel => {
        if (!sel) return;
        const currentVal = sel.value;
        let html = '<option value="">Select your name...</option>';
        members.forEach(m => {
            html += `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`;
        });
        sel.innerHTML = html;
        if (currentVal && members.includes(currentVal)) {
            sel.value = currentVal;
        }
    });
}

