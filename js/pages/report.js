// Birthday pops and flares on member cards
let birthdayTimer = null;
function burst(card) {
  const x = 10 + Math.random() * 80;
  for (let i = 0; i < 22; i++) {
    const p = document.createElement('i');
    const angle = Math.random() * Math.PI * 2, dist = 25 + Math.random() * 55;
    p.className = 'spark';
    p.style.cssText = `left:${x}%;background:hsl(${Math.random() * 360},95%,60%);--x:${Math.cos(angle) * dist}px;--y:${Math.sin(angle) * dist}px`;
    card.appendChild(p);
    setTimeout(() => p.remove(), 1100);
  }
}
function startBirthdayBursts() {
  clearInterval(birthdayTimer);
  const pop = () => { if (!document.hidden && currentTab === 'dashboard') $$('.member-item.birthday').forEach(burst); };
  setTimeout(pop, 100);
  birthdayTimer = setInterval(pop, 1400);
}

// Report card, drawn on a canvas and saved as a one-page PDF
function drawReport(r) {
  const c = document.createElement('canvas');
  c.width = 1240; c.height = 1754;
  const g = c.getContext('2d');
  const text = (t, x, y, size, color = '#0F172A', weight = 400, align = 'left') => {
    g.font = `${weight} ${size}px Inter, sans-serif`; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y);
  };
  const month = new Date(r.month + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const [band, color] = r.score >= 800 ? ['Excellent', '#059669'] : r.score >= 700 ? ['Good', '#0284C7'] : r.score >= 600 ? ['Fair', '#D97706'] : ['Needs care', '#E11D48'];

  g.fillStyle = '#fff'; g.fillRect(0, 0, 1240, 1754);
  g.fillStyle = '#0F172A'; g.fillRect(0, 0, 1240, 220);
  text('LEDGERLY', 90, 105, 52, '#fff', 700);
  text('Monthly Usage Report', 90, 160, 30, '#94A3B8');
  text(r.name, 1150, 105, 40, '#fff', 600, 'right');
  text(month, 1150, 160, 30, '#94A3B8', 400, 'right');

  g.lineWidth = 36; g.lineCap = 'round';
  const arc = (to, stroke) => { g.beginPath(); g.arc(620, 640, 310, Math.PI, Math.PI * (1 + to)); g.strokeStyle = stroke; g.stroke(); };
  arc(1, '#E2E8F0'); arc(Math.max(0.01, (r.score - 300) / 600), color);
  text(String(r.score), 620, 620, 190, color, 700, 'center');
  text('USAGE SCORE / 900', 620, 690, 28, '#64748B', 600, 'center');
  text(`${band}  •  ${r.change >= 0 ? '+' : ''}${r.change} this month`, 620, 750, 34, color, 600, 'center');

  text('Total spending', 90, 880, 34, '#64748B');
  text(`₹${r.total.toFixed(2)}`, 1150, 880, 52, '#0F172A', 700, 'right');
  g.fillStyle = '#E2E8F0'; g.fillRect(90, 915, 1060, 2);
  CATEGORIES.filter(n => n !== 'Top Up').forEach((name, i) => {
    const y = 990 + i * 92, amount = r.categories[name] || 0;
    text(name, 90, y, 32, '#0F172A', 600);
    text(`₹${amount.toFixed(2)}`, 1150, y, 32, '#0F172A', 600, 'right');
    g.fillStyle = '#F1F5F9'; g.fillRect(90, y + 20, 1060, 14);
    g.fillStyle = CATEGORY_COLORS[name]; g.fillRect(90, y + 20, r.total ? 1060 * amount / r.total : 0, 14);
  });
  text('Higher Tea and Snacks spending lowers your score.', 620, 1650, 26, '#64748B', 400, 'center');
  return c;
}
function loadJsPdf() {
  if (window.jspdf) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    s.onload = resolve; s.onerror = () => { s.remove(); reject(new Error('PDF library failed')); };
    document.head.appendChild(s);
  });
}
document.getElementById('downloadReportBtn').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  try {
    const [r] = await Promise.all([request('getReport', $('#reportMemberSelect').value), loadJsPdf()]);
    if (!r.success) throw new Error(r.message);
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    pdf.addImage(drawReport(r).toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
    pdf.save(`Ledgerly_${r.name}_${r.month}.pdf`);
  } catch (err) {
    console.error(err);
    showToast('Could not create the report.', 'error');
  }
  btn.disabled = false;
});
