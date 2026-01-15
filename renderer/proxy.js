/* Proxy Manager
 * - Shows Snapchat 1..N (N comes from Launch slider / query param)
 * - One proxy per session (supports many formats)
 * - Load from file (txt/csv/tsv/json)
 * - No persistence to disk: stored only in memory in main process
 */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function getCount() {
  const p = new URLSearchParams(location.search);
  const n = Number(p.get('count') || '10');
  return Number.isFinite(n) && n > 0 ? Math.min(Math.max(1, n), 10) : 10;
}

function sanitizeProxyValue(v) {
  if (!v) return '';
  return String(v).trim().replace(/^['"]|['"]$/g, '');
}

function rowId(i) {
  return `proxy-row-${i}`;
}

function updateRowStatus(rowEl) {
  const input = rowEl.querySelector('input');
  const check = rowEl.querySelector('.check');
  const active = sanitizeProxyValue(input.value).length > 0;
  check.style.opacity = active ? '1' : '0';
}

function buildRows(count) {
  const list = $('#proxy-list');
  list.innerHTML = '';

  for (let i = 1; i <= count; i++) {
    const row = document.createElement('div');
    row.className = 'row';
    row.id = rowId(i);
    row.innerHTML = `
      <div class="session">Snapchat ${i}</div>
      <input class="proxyInput" spellcheck="false" placeholder="e.g. socks5://user:pass@host:port" />
      <div class="status"><span class="check">✓</span></div>
    `;

    const input = row.querySelector('input');
    input.addEventListener('input', () => updateRowStatus(row));

    list.appendChild(row);
    updateRowStatus(row);
  }
}

function setRowsFromConfigs(configs, count) {
  for (let i = 1; i <= count; i++) {
    const row = document.getElementById(rowId(i));
    if (!row) continue;

    const input = row.querySelector('input');
    const cfg = configs?.[String(i)] || configs?.[i];

    // Prefer the raw/"custom" string if present
    const val = sanitizeProxyValue(cfg?.custom || cfg?.proxy || cfg?.value || cfg?.raw || '');
    input.value = val;
    updateRowStatus(row);
  }
}

function getConfigsFromRows(count) {
  const out = {};
  for (let i = 1; i <= count; i++) {
    const row = document.getElementById(rowId(i));
    if (!row) continue;
    const v = sanitizeProxyValue(row.querySelector('input').value);
    if (v) {
      // "custom" is parsed on the main process side (supports http/https/socks4/socks5 + creds)
      out[String(i)] = { type: 'custom', custom: v };
    }
  }
  return out;
}

function clearAll(count) {
  for (let i = 1; i <= count; i++) {
    const row = document.getElementById(rowId(i));
    if (!row) continue;
    row.querySelector('input').value = '';
    updateRowStatus(row);
  }
}

function extractIndexToken(token) {
  const t = String(token || '').trim().toLowerCase();
  const m1 = t.match(/^\d+$/);
  if (m1) return Number(m1[0]);
  const m2 = t.match(/(snapchat\s*)?(\d{1,2})/i);
  if (m2) return Number(m2[2]);
  return null;
}

function parseTextToProxyMap(text, count) {
  const out = {};
  const nextIdx = (() => {
    let i = 1;
    return () => {
      while (out[String(i)] && i <= count) i++;
      return i;
    };
  })();

  const raw = String(text || '').trim();
  if (!raw) return out;

  // JSON support
  if (raw.startsWith('{') || raw.startsWith('[')) {
    try {
      const j = JSON.parse(raw);
      if (Array.isArray(j)) {
        j.forEach((v, k) => {
          const idx = k + 1;
          if (idx <= count) out[String(idx)] = sanitizeProxyValue(v);
        });
        return out;
      }
      if (j && typeof j === 'object') {
        Object.keys(j).forEach((k) => {
          const idx = extractIndexToken(k);
          if (idx && idx >= 1 && idx <= count) out[String(idx)] = sanitizeProxyValue(j[k]);
        });
        return out;
      }
    } catch {
      // fall through to text parsing
    }
  }

  // Line-based parsing (txt/csv/tsv)
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith('//'));

  // Detect header row in CSV/TSV
  const headerLike = (l) => /session|snapchat|proxy/i.test(l) && (l.includes(',') || l.includes('\t'));

  let start = 0;
  if (lines.length && headerLike(lines[0])) start = 1;

  for (let li = start; li < lines.length; li++) {
    const line = lines[li];

    // If csv/tsv with at least 2 columns, try mapping by index
    const delim = line.includes('\t') ? '\t' : (line.includes(',') ? ',' : null);
    if (delim) {
      const parts = line.split(delim).map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const idx = extractIndexToken(parts[0]);
        const proxy = sanitizeProxyValue(parts.slice(1).join(delim));
        if (idx && idx >= 1 && idx <= count) {
          out[String(idx)] = proxy;
          continue;
        }

        // If first column isn't an index, treat first column as proxy and fill sequentially
        const seqIdx = nextIdx();
        if (seqIdx <= count) {
          out[String(seqIdx)] = sanitizeProxyValue(parts[0]);
          continue;
        }
      }
    }

    // Otherwise treat the whole line as one proxy and fill sequentially
    const idx = nextIdx();
    if (idx <= count) out[String(idx)] = sanitizeProxyValue(line);
  }

  return out;
}

async function loadExisting(count) {
  try {
    const existing = await window.snapify.getProxyConfigs();
    setRowsFromConfigs(existing || {}, count);
  } catch {
    // ignore
  }
}

async function loadFile(count) {
  const res = await window.snapify.pickProxyFile();
  if (!res || !res.content) return;

  const map = parseTextToProxyMap(res.content, count);
  for (let i = 1; i <= count; i++) {
    const row = document.getElementById(rowId(i));
    if (!row) continue;
    const input = row.querySelector('input');
    input.value = map[String(i)] || '';
    updateRowStatus(row);
  }
}

async function save(count) {
  const configs = getConfigsFromRows(count);
  await window.snapify.setProxyConfigs(configs);
  await window.snapify.applyProxies(count, configs);
}

function wireWindowButtons() {
  $('#btnClose')?.addEventListener('click', () => window.snapify.windowControl('close'));
  $('#btnMinimize')?.addEventListener('click', () => window.snapify.windowControl('minimize'));
  $('#btnMaximize')?.addEventListener('click', () => window.snapify.windowControl('maximize'));
}

(async function init() {
  const count = getCount();
  buildRows(count);
  wireWindowButtons();

  $('#btnLoad')?.addEventListener('click', () => loadFile(count));
  $('#btnClear')?.addEventListener('click', () => clearAll(count));
  $('#btnSave')?.addEventListener('click', () => save(count));

  await loadExisting(count);
})();
