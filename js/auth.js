// ============================================================
//  AUTH  (server session in an httpOnly cookie; expires at midnight IST)
// ============================================================
function initDeviceAuth() {
  callServer('getSession', null, (res) => {
    if (res && res.authenticated) {
      currentUser = res.user;
      document.getElementById('pinModal').style.display = 'none';
      showToast(`Welcome back, ${currentUser.name}!`, 'info', 1500);
      fetchDashboard();            // hides the splash when data arrives
    } else {
      showLogin();
    }
  }, showLogin);
}

// Not logged in: load the (public) member names for the dropdown, then show the PIN modal
function showLogin() {
  currentUser = null;
  fetchMembersOnly();
  const splash = document.getElementById('splashScreen');
  if (splash) splash.style.display = 'none';
  showPinModal();
}

function showPinModal() {
  document.getElementById('pinModal').style.display = 'flex';
  populateMemberDropdowns();
}

document.getElementById('loginSubmitBtn').addEventListener('click', () => {
  const name = document.getElementById('loginNameSelect').value;
  const pin = document.getElementById('loginPinInput').value.trim();
  if (!name || !pin) { showToast('Please select your name and enter PIN.', 'error'); return; }

  const btn = document.getElementById('loginSubmitBtn');
  const reset = () => { btn.disabled = false; btn.innerHTML = '<i class="fas fa-key"></i> Unlock & Register'; };
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verifying...';

  callServer('verifyPin', { name, pin }, (res) => {
    reset();
    if (res && res.success) {
      currentUser = res.user;
      document.getElementById('pinModal').style.display = 'none';
      document.getElementById('loginPinInput').value = '';
      showToast(`Welcome, ${currentUser.name}!`, 'success');
      fetchDashboard();
    } else {
      showToast((res && res.message) || 'Login failed.', 'error');
    }
  }, reset);
});
