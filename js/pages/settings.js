// ============================================================
//  RENDER: SETTINGS MEMBERS
        // ============================================================
function renderSettingsMembers() {
    if (members.length === 0) {
        settingsMemberList.innerHTML = `<div class="empty-state" style="padding:16px 0;"><p style="font-size:13px;">No members added yet.</p></div>`;
        return;
    }

    const isAdmin = currentUser && currentUser.privilege === 'admin';
    const loggedInName = currentUser ? currentUser.name : '';

    let html = '<div class="settings-member-list">';
    members.forEach(m => {
        const isSelf = (m === loggedInName);
        const canEdit = isSelf || isAdmin;
        const disabledAttr = canEdit ? '' : 'disabled style="opacity:0.35; cursor:not-allowed;"';

        html += `
            <div class="settings-member-item">
                <span class="name"><i class="fas fa-user" style="color:${getColorForName(m)};margin-right:8px;"></i>${escapeHtml(m)}</span>
                <div style="display:flex;gap:6px;">
                    <button class="edit-btn btn btn-outline btn-sm" data-name="${escapeHtml(m)}" ${disabledAttr} style="padding:4px 8px;font-size:12px;">
                        <i class="fas fa-pen"></i> Edit
                    </button>
                    <button class="del-btn btn btn-outline btn-sm" data-name="${escapeHtml(m)}" ${disabledAttr} style="padding:4px 8px;font-size:12px;color:var(--danger);border-color:var(--danger);" aria-label="Delete ${escapeHtml(m)}">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </div>
        `;
    });
    html += '</div>';
    settingsMemberList.innerHTML = html;

    // Attach click handlers ONLY to active/enabled buttons
    settingsMemberList.querySelectorAll('.edit-btn:not([disabled])').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const name = btn.dataset.name;
            document.getElementById('editOldNameInput').value = name;
            document.getElementById('editNameInput').value = name;
            document.getElementById('editCurrentPinInput').value = '';
            document.getElementById('editPinInput').value = '';
            document.getElementById('editMemberModal').style.display = 'flex';
        });
    });

    settingsMemberList.querySelectorAll('.del-btn:not([disabled])').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const name = btn.dataset.name;
            if (name && confirm(`Remove "${name}" from members?`)) {
                deleteMember(name);
            }
        });
    });
}

// Close Edit Modal
document.getElementById('cancelEditMemberBtn').addEventListener('click', () => {
    document.getElementById('editMemberModal').style.display = 'none';
});

// Save Edit Changes
document.getElementById('saveEditMemberBtn').addEventListener('click', () => {
    const oldName = document.getElementById('editOldNameInput').value;
    const newName = document.getElementById('editNameInput').value.trim();
    const currentPin = document.getElementById('editCurrentPinInput').value.trim();
    const newPin = document.getElementById('editPinInput').value.trim();
    const requesterName = currentUser ? currentUser.name : '';

    if (!newName) {
        showToast('Please enter a name.', 'error');
        return;
    }
    if (!currentPin) {
        showToast('Please enter your current PIN.', 'error');
        return;
    }

    const saveBtn = document.getElementById('saveEditMemberBtn');
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';

    callServer('updateMember', { requesterName, oldName, newName, currentPin, newPin }, (result) => {
        saveBtn.disabled = false;
        saveBtn.innerHTML = 'Save Changes';

        if (result.success) {
            // Update local memory if editing logged-in user's own profile
            if (currentUser && currentUser.name.toLowerCase() === oldName.toLowerCase()) {
                currentUser.name = newName;
                // session user is kept server-side; nothing to persist here
            }

            document.getElementById('editMemberModal').style.display = 'none';
            showToast(result.message, 'success');
            fetchDashboard();
            fetchHistory();
        } else {
            showToast(result.message || 'Failed to update member.', 'error');
        }
    });
});


// ============================================================
//  CRUD OPERATIONS
// ============================================================
function addMember(name) {
    const trimmed = name.trim();
    if (!trimmed) { showToast('Please enter a name.', 'error'); return; }
    if (members.includes(trimmed)) { showToast(`"${trimmed}" already exists.`, 'error'); return; }
    callServer('addMember', trimmed, (result) => {
        if (result.success) {
            showToast(result.message, 'success');
            fetchDashboard();
            newMemberName.value = '';
        } else {
            showToast(result.message || 'Failed to add member.', 'error');
        }
    });
}

function deleteMember(name) {
    callServer('deleteMember', name, (result) => {
        if (result.success) {
            showToast(result.message, 'success');
            fetchDashboard();
        } else {
            showToast(result.message || 'Failed to delete member.', 'error');
        }
    });
}


// ============================================================
//  EVENTS
// ============================================================
addMemberBtn.addEventListener('click', () => addMember(newMemberName.value));
newMemberName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addMember(newMemberName.value); }
});

