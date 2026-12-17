// SETTINGS: member administration and persisted appearance preferences
const FONT_STACKS = {
  'Aptos Display': "'Aptos Display','Segoe UI',sans-serif",
  'Inter': "'Inter',sans-serif",
  'Aptos Serif': "'Aptos Serif',Georgia,serif",
  'Roboto': "'Roboto',sans-serif",
  'Arial': "Arial,sans-serif",
  'Georgia': "Georgia,serif",
  'Lato': "'Lato',sans-serif",
  'Montserrat': "'Montserrat',sans-serif",
  'Open Sans': "'Open Sans',sans-serif",
  'Nunito Sans': "'Nunito Sans',sans-serif",
  'Poppins': "'Poppins',sans-serif",
  'Source Sans 3': "'Source Sans 3',sans-serif"
};
let settingsMembers = [];

function applyAppearance(prefs = {}) {
  const root = document.documentElement;
  root.dataset.chart = prefs.chartType || root.dataset.chart || 'bar';
  document.querySelectorAll('[data-chart-choice]').forEach(b => b.classList.toggle('active', b.dataset.chartChoice === root.dataset.chart));
  root.dataset.theme = prefs.theme === 'dark' ? 'dark' : 'light';
  root.dataset.scheme = prefs.scheme || 'indigo';
  try { localStorage.setItem('ledgerlyLook', JSON.stringify({ theme: root.dataset.theme, scheme: root.dataset.scheme })); } catch (_) {}
  document.querySelectorAll('[data-theme]').forEach(b => b.classList.toggle('active', b.dataset.theme === root.dataset.theme));
  document.querySelectorAll('#schemeChoices [data-scheme]').forEach(b => b.classList.toggle('active', b.dataset.scheme === root.dataset.scheme));
}
function applyFont(font) {
  const selected = FONT_STACKS[font] ? font : 'Aptos Serif';
  document.documentElement.style.setProperty('--app-font', FONT_STACKS[selected]);
  const select = document.getElementById('fontFamilySelect');
  if (select) select.value = selected;
  const preview = document.getElementById('fontPreview');
  if (preview) preview.style.fontFamily = FONT_STACKS[selected];
}
function applySettings(data) {
  if (!data || !data.success) return;
  applyAppearance({ chartType: 'bar', ...data.preferences });
  applyFont(data.fontFamily);
  settingsMembers = data.members || [];
  renderSettingsMembers();
  renderMonthlyChart();
  const isAdmin = currentUser && currentUser.privilege === 'admin';
  document.getElementById('fontSettingsSection').style.display = isAdmin ? '' : 'none';
  document.querySelector('.member-create-grid').style.display = isAdmin ? '' : 'none';
}
function loadSettings() { callServer('getSettings', null, applySettings); }
function savePreferences(patch) {
  callServer('saveSettings', patch, result => {
    if (result && result.success) {
      applyAppearance(result.preferences || patch);
      showToast('Appearance preferences saved.', 'success');
    } else showToast((result && result.message) || 'Could not save preferences.', 'error');
  });
}
document.querySelectorAll('#themeChoices [data-theme]').forEach(btn => btn.addEventListener('click', () => {
  const theme = btn.dataset.theme;
  applyAppearance({theme, scheme:document.documentElement.dataset.scheme || 'indigo'});
  savePreferences({preferences:{theme, scheme:document.documentElement.dataset.scheme || 'indigo'}});
}));
document.querySelectorAll('#schemeChoices [data-scheme]').forEach(btn => btn.addEventListener('click', () => {
  const scheme = btn.dataset.scheme;
  applyAppearance({theme:document.documentElement.dataset.theme || 'light', scheme});
  savePreferences({preferences:{theme:document.documentElement.dataset.theme || 'light', scheme}});
}));
document.getElementById('fontFamilySelect').addEventListener('change', e => applyFont(e.target.value));
document.getElementById('saveFontBtn').addEventListener('click', () => {
  const fontFamily = document.getElementById('fontFamilySelect').value;
  callServer('saveSettings', {fontFamily}, result => {
    if (result && result.success) { applyFont(fontFamily); showToast('Application font updated for all members.', 'success'); }
    else showToast((result && result.message) || 'Could not update font.', 'error');
  });
});

function renderSettingsMembers() {
  const isAdmin = currentUser && currentUser.privilege === 'admin';
  if (!settingsMembers.length) {
    settingsMemberList.innerHTML = '<div class="empty-state" style="padding:16px 0"><p>No members added yet.</p></div>';
    return;
  }
  settingsMemberList.innerHTML = '<div class="settings-member-list">' + settingsMembers.map(m => `
    <div class="settings-member-item">
      <div style="min-width:0;flex:1">
        <div class="name"><i class="fas fa-user" style="color:${getColorForName(m.name)};margin-right:7px"></i>${escapeHtml(m.name)}</div>
        <div class="member-contact">${m.email ? escapeHtml(m.email) : 'No email'}${m.phone ? ' · ' + escapeHtml(m.phone) : ' · No phone number'}</div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0">
        <button class="edit-btn btn btn-outline btn-sm" data-id="${m.id}"><i class="fas fa-pen"></i> Edit</button>
        ${isAdmin ? `<button class="del-btn" data-name="${escapeHtml(m.name)}" aria-label="Delete ${escapeHtml(m.name)}"><i class="fas fa-trash"></i></button>` : ''}
      </div>
    </div>`).join('') + '</div>';
  settingsMemberList.querySelectorAll('.edit-btn').forEach(btn => btn.addEventListener('click', () => {
    const m = settingsMembers.find(x => x.id === btn.dataset.id);
    if (!m) return;
    document.getElementById('editOldNameInput').value = m.name;
    document.getElementById('editNameInput').value = m.name;
    document.getElementById('editEmailInput').value = m.email || '';
    document.getElementById('editPhoneInput').value = m.phone || '';
    document.getElementById('editDobInput').value = m.dob || '';
    document.getElementById('editCurrentPinInput').value = '';
    document.getElementById('currentPinGroup').style.display = m.name === currentUser.name ? '' : 'none';
    document.getElementById('editPinInput').value = '';
    document.getElementById('editMemberModal').style.display = 'flex';
  }));
  settingsMemberList.querySelectorAll('.del-btn').forEach(btn => btn.addEventListener('click', () => {
    const name = btn.dataset.name;
    if (name && confirm(`Remove "${name}" from members? Transactions will be retained.`)) deleteMember(name);
  }));
}
document.getElementById('cancelEditMemberBtn').addEventListener('click', () => document.getElementById('editMemberModal').style.display = 'none');
function sendMemberUpdate(btn, payload, done) {
  btn.disabled = true;
  callServer('updateMember', payload, result => {
    btn.disabled = false;
    if (!result || !result.success) return showToast((result && result.message) || 'Failed to update.', 'error');
    showToast(result.message, 'success');
    done();
  }, () => { btn.disabled = false; });
}
document.getElementById('saveEditMemberBtn').addEventListener('click', e => {
  const oldName = $('#editOldNameInput').value, newName = $('#editNameInput').value.trim();
  if (!newName) return showToast('Please enter a name.', 'error');
  sendMemberUpdate(e.currentTarget, { oldName, newName, email: $('#editEmailInput').value.trim(), phone: $('#editPhoneInput').value.trim(), dob: $('#editDobInput').value }, () => {
    if (currentUser.name === oldName) currentUser.name = newName;
    $('#editOldNameInput').value = newName;
    fetchDashboard(); fetchHistory();
  });
});
document.getElementById('savePinBtn').addEventListener('click', e => {
  const oldName = $('#editOldNameInput').value, newPin = $('#editPinInput').value.trim();
  const currentPin = $('#editCurrentPinInput').value.trim();
  if (!/^\d{4,8}$/.test(newPin)) return showToast('New PIN must be 4-8 digits.', 'error');
  if (oldName === currentUser.name && !currentPin) return showToast('Please enter your current PIN.', 'error');
  sendMemberUpdate(e.currentTarget, { oldName, currentPin, newPin }, () => { $('#editPinInput').value = $('#editCurrentPinInput').value = ''; });
});
function addMember(name,email,phone) {
  const trimmed = name.trim();
  if (!trimmed) return showToast('Please enter a name.', 'error');
  callServer('addMember', {name:trimmed,email:email.trim(),phone:phone.trim()}, result => {
    if (result && result.success) {
      showToast(result.message, 'success');
      ['newMemberName','newMemberEmail','newMemberPhone'].forEach(id => document.getElementById(id).value = '');
      fetchDashboard(); loadSettings();
    } else showToast((result && result.message) || 'Failed to add member.', 'error');
  });
}
function deleteMember(name) {
  callServer('deleteMember', name, result => {
    if (result && result.success) { showToast(result.message, 'success'); fetchDashboard(); loadSettings(); }
    else showToast((result && result.message) || 'Failed to delete member.', 'error');
  });
}
addMemberBtn.addEventListener('click', () => addMember(newMemberName.value, document.getElementById('newMemberEmail').value, document.getElementById('newMemberPhone').value));
newMemberName.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addMember(newMemberName.value, document.getElementById('newMemberEmail').value, document.getElementById('newMemberPhone').value); } });

document.querySelectorAll('[data-chart-choice]').forEach(btn => btn.addEventListener('click', () => {
  const d = document.documentElement.dataset;
  const preferences = { theme: d.theme || 'light', scheme: d.scheme || 'indigo', chartType: btn.dataset.chartChoice };
  applyAppearance(preferences);
  renderMonthlyChart();
  savePreferences({ preferences });
}));
