// Friends window: in-memory only (no persistence)
let usernames = [];

const canvas = document.getElementById('chart');
const ctx = canvas.getContext('2d');

const meta = document.getElementById('meta');

// NOTE: button IDs must match friends.html
const addFriendsBtn = document.getElementById('addBtn');
const loadBtn = document.getElementById('loadBtn');
const clearBtn = document.getElementById('clearBtn');

function setMeta() {
  if (!meta) return;
  meta.textContent = `${usernames.length} users`;
}

function parseTextFile(contents) {
  // Supports:
  // - Plain .txt (one username per line)
  // - .csv (first column is username; optional header)
  const lines = contents
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (!lines.length) return [];

  const isCsvLike = lines[0].includes(',') || lines.some((l) => l.includes(','));
  if (!isCsvLike) {
    return lines;
  }

  // CSV-ish: take first column. Skip header if it looks like one.
  const rows = lines.map((l) => l.split(',').map((c) => c.trim()));
  const first = (rows[0]?.[0] || '').toLowerCase();
  const headerish = ['username', 'user', 'name', 'handle'].includes(first);
  const start = headerish ? 1 : 0;

  const out = [];
  for (let i = start; i < rows.length; i++) {
    const u = rows[i]?.[0];
    if (u) out.push(u);
  }
  return out;
}

function resizeCanvasToContainer() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;

  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function clearCanvas() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function drawChart() {
  resizeCanvasToContainer();
  clearCanvas();

  const rect = canvas.getBoundingClientRect();
  const W = rect.width;
  const H = rect.height;

  // Layout
  const padX = 22;
  const padY = 18;
  const rowH = 28;
  const rowsVisible = Math.floor((H - padY * 2) / rowH);
  const rows = Math.min(rowsVisible, usernames.length);
  const startIndex = 0;

  // Column anchors
  const nameX = padX;
  const checkX = W - padX;

  // Background
  ctx.fillStyle = '#00000000';
  ctx.fillRect(0, 0, W, H);

  // Grid lines go ALL the way across
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= rowsVisible + 1; i++) {
    const y = padY + i * rowH;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(W - padX, y);
    ctx.stroke();
  }

  // Text
  ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  for (let i = 0; i < rows; i++) {
    const idx = startIndex + i;
    const yMid = padY + i * rowH + rowH / 2;
    const u = usernames[idx];
    if (!u) continue;

    // Username
    ctx.fillText(u, nameX, yMid);

    // Right-side check mark
    ctx.textAlign = 'right';
    ctx.fillStyle = '#33ff66';
    ctx.font = '18px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
    ctx.fillText('✓', checkX, yMid + 0.5);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
  }
}

async function loadFile() {
  if (!window.snapify || typeof window.snapify.pickUserFile !== 'function') {
    console.warn('snapify.pickUserFile is not available');
    return;
  }
  const res = await window.snapify.pickUserFile();
  if (!res || !res.content) return;

  usernames = parseTextFile(res.content);
  setMeta();
  drawChart();
}

function clearAll() {
  usernames = [];
  setMeta();
  drawChart();
}

async function addFriends() {
  if (!usernames.length) return;
  if (!window.snapify || typeof window.snapify.friendsAdd !== 'function') {
    console.warn('snapify.friendsAdd is not available');
    return;
  }
  await window.snapify.friendsAdd(usernames);
}

// Window controls (mac-style dots)
// Keep null-safe so a missing element doesn't crash the script.
const btnClose = document.getElementById('btnClose');
const btnMin = document.getElementById('btnMin');
const btnMax = document.getElementById('btnMax');
if (btnClose) btnClose.addEventListener('click', () => window.snapify.friendsWindowAction('close'));
if (btnMin) btnMin.addEventListener('click', () => window.snapify.friendsWindowAction('minimize'));
if (btnMax) btnMax.addEventListener('click', () => window.snapify.friendsWindowAction('maximize'));

if (addFriendsBtn) addFriendsBtn.addEventListener('click', addFriends);
if (loadBtn) loadBtn.addEventListener('click', loadFile);
if (clearBtn) clearBtn.addEventListener('click', clearAll);

window.addEventListener('resize', () => {
  // Keep it crisp on resize/DPI changes
  drawChart();
});

// Init
setMeta();
drawChart();
