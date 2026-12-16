const TZ = process.env.APP_TIMEZONE || 'Asia/Kolkata';

function partsInTz(date = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).reduce((a, x) => (a[x.type] = x.value, a), {});
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second };
}
const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => { const t = partsInTz(); return `${t.y}-${pad(t.m)}-${pad(t.d)}`; };
const secondsUntilMidnight = () => { const t = partsInTz(); return Math.max(60, 86400 - (t.h * 3600 + t.mi * 60 + t.s)); };
const timeStr = (date) => new Date(date).toLocaleTimeString('en-US', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: true });

// Last n months (oldest first) as [{key:'2026-07', label:'Jul'}]
function lastMonths(n = 6) {
  const t = partsInTz(); const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(t.y, t.m - 1 - i, 1));
    out.push({ key: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`,
               label: d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }) });
  }
  return out;
}
const str = (v, max = 200) => (v == null ? '' : String(v).trim().slice(0, max));
module.exports = { TZ, todayStr, secondsUntilMidnight, timeStr, lastMonths, str };
