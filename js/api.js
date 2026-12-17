// ============================================================
//  API CLIENT  (replaces google.script.run)
//  Keeps the same callServer(fn, params, onSuccess, onError) contract
//  so every page script works unchanged.
// ============================================================
const ENDPOINTS = {
  getDashboardData:       ()  => ['GET',    '/api/dashboard'],
  getMembers:             ()  => ['GET',    '/api/members'],
  addMember:              (data) => ['POST',   '/api/members', typeof data === 'string' ? { name: data } : data],
  deleteMember:           (name) => ['DELETE', '/api/members', { name }],
  updateMember:           (p) => ['PUT',    '/api/members', p],
  addTransaction:         (d) => ['POST',   '/api/transactions', d],
  addBulkTransactions:    (p) => ['POST',   '/api/transactions', p],
  getTransactionHistory:  (f = {}) => ['GET', '/api/transactions?' + new URLSearchParams(
                                Object.entries(f).filter(([, v]) => v)).toString()],
  updateTransaction:      (d) => ['PUT',    '/api/transactions', d],
  deleteTransaction:      (id)  => ['DELETE', '/api/transactions', { ids: [id] }],
  deleteBulkTransactions: (ids) => ['DELETE', '/api/transactions', { ids }],
  verifyPin:              (p) => ['POST',   '/api/auth', { action: 'login', ...p }],
  logout:                 ()  => ['POST',   '/api/auth', { action: 'logout' }],
  getSession:             ()  => ['GET',    '/api/auth'],
  getReport:              (name) => ['GET', '/api/report?' + new URLSearchParams({ member: name })],
  getSettings:            ()  => ['GET',    '/api/settings'],
  saveSettings:           (p) => ['PUT',    '/api/settings', p],
};

async function request(fn, params) {
  const [method, url, body] = ENDPOINTS[fn](params);
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch (_) {}
  if (res.status === 401 && fn !== 'verifyPin' && fn !== 'getSession' && fn !== 'getMembers') {
    currentUser = null;
    if (typeof showPinModal === 'function') showPinModal();
    throw new Error('Session expired');
  }
  if (!res.ok && !data) throw new Error('HTTP ' + res.status);
  return data;
}

function callServer(fn, params, onSuccess, onError) {
  request(fn, params)
    .then((result) => { if (onSuccess) onSuccess(result); })
    .catch((err) => {
      console.error(`${fn} error:`, err);
      showToast(err.message === 'Session expired'
        ? 'Session expired. Please log in again.'
        : 'Something went wrong. Please try again.', 'error');
      if (onError) onError(err);
    });
}
