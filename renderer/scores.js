
function fitTextToWidth(ctx, text, maxWidth){
  const t = (text || "").toString();
  if (!t) return "";
  if (ctx.measureText(t).width <= maxWidth) return t;
  const ell = "…";
  let lo = 0, hi = t.length;
  // binary search best cut
  while (lo < hi){
    const mid = Math.floor((lo + hi) / 2);
    const cand = t.slice(0, mid) + ell;
    if (ctx.measureText(cand).width <= maxWidth) lo = mid + 1;
    else hi = mid;
  }
  const cut = Math.max(0, lo - 1);
  return t.slice(0, cut) + ell;
}

// Scores window: in-memory only (no localStorage)
let users = []; // {username, count}

function sanitize(s){
  return String(s || "").trim();
}

function parseTxt(text){
  const out = [];
  const lines = text.replace(/\r/g, "\n").split("\n");
  for (const raw of lines){
    const u = sanitize(raw);
    if (!u) continue;
    out.push({ username: u, count: 1 });
  }
  return out;
}

// Very small CSV parser (handles simple quoted cells)
function parseCsv(text){
  const rows = [];
  const lines = text.replace(/\r/g, "\n").split("\n").filter(l => l.trim().length);
  for (const line of lines){
    const cells = [];
    let cur = "";
    let inQ = false;
    for (let i=0;i<line.length;i++){
      const ch = line[i];
      if (ch === '"' ){
        if (inQ && line[i+1] === '"'){ cur += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === "," && !inQ){
        cells.push(cur); cur = "";
      } else {
        cur += ch;
      }
    }
    cells.push(cur);
    rows.push(cells.map(c => sanitize(c)));
  }
  // drop header if looks like it
  if (rows.length && /user/i.test(rows[0][0] || "")) rows.shift();

  const out = [];
  for (const r of rows){
    const username = sanitize(r[0]);
    if (!username) continue;
    let count = 1;
    if (r.length > 1){
      const n = Number(String(r[1]).trim());
      if (!Number.isNaN(n) && Number.isFinite(n)) count = Math.max(0, Math.floor(n));
    }
    out.push({ username, count });
  }
  return out;
}

function renderList(){
  const meta = document.getElementById("meta");
  if (meta) meta.textContent = `${users.length} users`;
  drawChart(users);
}



function escapeHtml(s){
  return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}

function drawChart(data){
  const c = document.getElementById("chart");
  const ctx = c.getContext("2d");
  // HiDPI scaling
  const dpr = window.devicePixelRatio || 1;
  const w = c.clientWidth;
  const h = c.clientHeight;
  c.width = Math.floor(w * dpr);
  c.height = Math.floor(h * dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);

  ctx.clearRect(0,0,w,h);

  // (no background grid here — we draw per-row separators so usernames stay clean)

  if (!data || !data.length){
    // keep empty state clean (no instructional text)
    return;
  }

  const topPad = 16;
  const rowH = Math.max(22, Math.min(30, Math.floor((h - topPad*2) / Math.min(data.length, 18))));
  const visible = Math.min(data.length, Math.floor((h - topPad*2) / rowH));
  const slice = data.slice(0, visible);

  // compute a left label column width (prevents usernames from sitting on grid/dashes)
  let labelW = 220;
  try {
    let max = 0;
    for (const d of slice){
      const s = (d.username || "").trim();
      const w2 = ctx.measureText(s).width;
      if (w2 > max) max = w2;
    }
    labelW = Math.min(300, Math.max(180, Math.ceil(max + 44)));
  } catch {}

  ctx.font = "12px ui-monospace, Menlo, Consolas, monospace";
  ctx.textBaseline = "middle";

  const checkX = w - 22;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  slice.forEach((d, i) => {
    const y = topPad + i*rowH + rowH/2;
    const yC = Math.round(y);

    // Row separator lines (full-width across the chart pane)
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    const x0 = 12;
    const x1 = w - 12;
    const bottomY = Math.floor(topPad + (i+1)*rowH) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x0, bottomY);
    ctx.lineTo(x1, bottomY);
    ctx.stroke();
    if (i === 0){
      const topY = Math.floor(topPad) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x0, topY);
      ctx.lineTo(x1, topY);
      ctx.stroke();
    }
    ctx.restore();

    // Username (NO black background; light shadow for readability)
    const raw = (d.username || "").trim();
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.shadowColor = "rgba(0,0,0,0.85)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;
    const short = fitTextToWidth(ctx, raw, labelW - 32);
    ctx.fillText(short, 14, yC);
    ctx.restore();

    // green checkmark on the far right (fixed column alignment)
    ctx.strokeStyle = "#31d158";
    ctx.beginPath();
    ctx.moveTo(checkX - 10, yC);
    ctx.lineTo(checkX - 4, yC + 6);
    ctx.lineTo(checkX + 10, yC - 8);
    ctx.stroke();
  });
}
function roundRect(ctx, x, y, w, h, r){
  const rr = Math.min(r, h/2, w/2);
  ctx.beginPath();
  ctx.moveTo(x+rr, y);
  ctx.arcTo(x+w, y, x+w, y+h, rr);
  ctx.arcTo(x+w, y+h, x, y+h, rr);
  ctx.arcTo(x, y+h, x, y, rr);
  ctx.arcTo(x, y, x+w, y, rr);
  ctx.closePath();
}

async function loadFile(){
  const res = await window.snapify.pickUserFile();
  if (!res || !res.content) return;
  const name = (res.path || "").toLowerCase();
  let parsed = [];
  if (name.endsWith(".csv") || res.content.includes(",")) parsed = parseCsv(res.content);
  else parsed = parseTxt(res.content);
  users = parsed;
  renderList();
}

function clearAll(){
  users = [];
  renderList();
}

function bindWindowButtons(){
  document.getElementById("btnClose").addEventListener("click", () => window.snapify.scoresWindowAction("close"));
  document.getElementById("btnMin").addEventListener("click", () => window.snapify.scoresWindowAction("minimize"));
  document.getElementById("btnMax").addEventListener("click", () => window.snapify.scoresWindowAction("maximize"));
}

function resizeChart(){
  drawChart(users);
}

async function main(){
  bindWindowButtons();
  document.getElementById("loadBtn").addEventListener("click", loadFile);
  document.getElementById("clearBtn").addEventListener("click", clearAll);
  window.addEventListener("resize", resizeChart);
  renderList();
}
main();
