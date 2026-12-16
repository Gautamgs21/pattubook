# LEDGERLY

Static frontend (GitHub) + serverless API (Vercel) + MongoDB Atlas.

```
index.html              shell: header, bottom nav, splash (loads everything else)
pages/                  one HTML file per page  -> dashboard, transaction, history, settings
components/             modals                  -> pin-modal, edit-member-modal
css/                    base, one per page, layout (responsive; loads last)
js/                     state, dom, utils, api (fetch client), router, auth, loader, app
js/pages/               one JS file per page
api/                    Vercel functions        -> auth, members, transactions, dashboard
lib/                    shared server code      -> db, auth (JWT + bcrypt), http, util
scripts/migrate.js      optional CLI import (setup.html does the same in the browser)
```

## Deploy (browser only - no Node.js needed on your computer)
1. **MongoDB Atlas**: free M0 cluster, a database user, Network Access `0.0.0.0/0`; copy the connection string.
2. **GitHub**: create a repo, unzip this project, and upload the *contents* of the folder (so `index.html` and `api/` sit at the repo root).
3. **Vercel**: import the repo (Framework: **Other**, no build command) and add the environment variables
   `MONGODB_URI`, `JWT_SECRET` (any long random string), `SETUP_KEY` (any password you choose), optionally `DB_NAME`, `APP_TIMEZONE`.
4. **Import your data**: export `Members` and `Transactions` from Google Sheets as CSV, open
   `https://<your-app>.vercel.app/setup.html`, enter the SETUP_KEY, pick both files, click Import.
5. **Lock it down**: delete `SETUP_KEY` in Vercel and redeploy (this disables the import endpoint).
   Optionally delete `setup.html` and `api/setup.js` from the repo.

(Developers who have Node can still use `scripts/migrate.js` and `vercel dev`.)

## Behaviour changes vs the Apps Script version
- Login sets an httpOnly session cookie that expires at midnight (IST) - same "log in once a day" feel.
- All data endpoints require login; the member-name list stays public for the login dropdown.
- PINs are hashed; 5 wrong attempts lock that member for 15 minutes. New PINs must be 4-8 digits.
- The registrar on each transaction is set by the server from the session.
- Adding a member is admin-only; the new member has no PIN until set via **Edit**.
- Editing: "Current PIN" is now the PIN of the person who is logged in (admins don't need to know others' PINs).
- Cannot delete the last admin. Transactions use real ids instead of sheet row numbers.
- Device-ID registration (unused by the UI) was dropped.

## Adding a page
Create `pages/foo.html` (root element `<div id="tab-foo" class="tab-content">`), `js/pages/foo.js`,
optionally `css/foo.css`; list them in `js/loader.js`, add a nav button in `index.html`, and handle it in `js/router.js`.
