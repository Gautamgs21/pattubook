// ============================================================
//  AUTH  (server session in an httpOnly cookie; expires at midnight IST)
// ============================================================
let splashShownAt = 0;   // 0 = page load
const splashEl = document.getElementById('splashScreen');
function showSplash() { splashShownAt = performance.now(); splashEl.style.display = 'flex'; }
async function hideSplash() {
  await new Promise(r => setTimeout(r, Math.max(0, 3000 - (performance.now() - splashShownAt))));
  splashEl.style.display = 'none';
}

async function startSession(greeting) {
  try {
    const [settings, data] = await Promise.all([request('getSettings'), request('getDashboardData')]);
    if (!settings.success || !data.members) throw new Error('Load failed');
    applyDashboard(data);
    applySettings(settings);
    const font = getComputedStyle(document.documentElement).getPropertyValue('--app-font');
    await Promise.race([document.fonts.load(`16px ${font}`).then(() => document.fonts.ready), new Promise(r => setTimeout(r, 5000))]).catch(() => {});
    await hideSplash();
    showToast(greeting(), 'success', 1500);
  } catch (err) {
    console.error(err);
    if (!currentUser) return hideSplash();   // session expired: login is already open behind the splash
    splashEl.querySelector('p').textContent = 'Could not load. Tap to retry.';
    splashEl.onclick = () => location.reload();
  }
}

function initDeviceAuth() {
  callServer('getSession', null, (res) => {
    if (res && res.authenticated) {
      currentUser = res.user;
      document.getElementById('pinModal').style.display = 'none';
      startSession(() => `Welcome back, ${currentUser.name}!`);
    } else {
      showLogin();
    }
  }, showLogin);
}

// Not logged in: load the (public) member names for the dropdown, then show the PIN modal
function showLogin() {
  currentUser = null;
  fetchMembersOnly();
  showPinModal();
  hideSplash();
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
      showSplash();
      startSession(() => `Welcome, ${currentUser.name}!`);
    } else {
      showToast((res && res.message) || 'Login failed.', 'error');
    }
  }, reset);
});
