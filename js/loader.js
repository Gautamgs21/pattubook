// ============================================================
//  LOADER: fetch page fragments + modals, inject them, then load scripts in order
// ============================================================
(async function boot() {
  const PAGES = ['dashboard', 'transaction', 'history', 'settings'];
  const MODALS = ['edit-member-modal', 'edit-tx-modal', 'pin-modal'];
  const SCRIPTS = [
    'js/state.js', 'js/dom.js', 'js/utils.js', 'js/api.js', 'js/router.js', 'js/auth.js',
    'js/pages/dashboard.js', 'js/pages/report.js', 'js/pages/transaction.js', 'js/pages/history.js', 'js/pages/settings.js',
    'js/app.js',
  ];
  const get = async (url) => {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return r.text();
  };
  try {
    const [pages, modals] = await Promise.all([
      Promise.all(PAGES.map((p) => get(`pages/${p}.html`))),
      Promise.all(MODALS.map((m) => get(`components/${m}.html`))),
    ]);
    // pages go right before the bottom nav (same DOM position as the original single file)
    const nav = document.querySelector('.bottom-nav');
    pages.forEach((html) => nav.insertAdjacentHTML('beforebegin', html));
    document.getElementById('app').insertAdjacentHTML('beforeend', modals.join('\n'));

    for (const src of SCRIPTS) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('Failed to load ' + src));
        document.body.appendChild(s);
      });
    }
  } catch (err) {
    console.error(err);
    const p = document.querySelector('#splashScreen p');
    if (p) p.textContent = 'Failed to load app. Please refresh.';
  }
})();
