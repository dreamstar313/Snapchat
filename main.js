const { app, BrowserWindow, ipcMain, session, dialog, clipboard } = require("electron");
const path = require("path");
const fs = require("fs");
const PRELOAD_PATH = path.join(__dirname, "preload.js");



// --- Snapify runtime state (in-memory only; resets on app exit) ---
let proxyWin = null;
let delayMs = 0;
let sessionCount = 1;
let proxyConfigs = {}; // { "1": { raw, proxyRules, username, password }, ... }
// ---------------------------------------------------------------

// Allow <webview>
app.commandLine.appendSwitch("enable-features", "WebViewTag");

// Chrome-like User-Agent to bypass Snapchat's browser detection
const CHROME_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

let win;

function createWindow() {
  win = new BrowserWindow({
    width: 620,
    height: 430,
    backgroundColor: "#000000",
    frame: false,
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true
    }
  });

  win.loadFile(path.join(__dirname, "renderer", "index.html"));
}

app.whenReady().then(async () => {
  createWindow();

  // Set up User-Agent spoofing for all webview partitions
  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
    details.requestHeaders["User-Agent"] = CHROME_UA;
    callback({ requestHeaders: details.requestHeaders });
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

// IPC for renderer actions
ipcMain.handle("snapify:getUserAgent", () => CHROME_UA);

ipcMain.handle("snapify:clearSession", async (event, partition) => {
  try {
    const ses = session.fromPartition(partition, { cache: false });
    await ses.clearStorageData({
      storages: [
        "appcache",
        "cookies",
        "filesystem",
        "indexdb",
        "localstorage",
        "shadercache",
        "websql",
        "serviceworkers",
        "cachestorage"
      ]
    });
    await ses.clearCache();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

// Browser spoofing script to inject into webviews
const BROWSER_SPOOF_SCRIPT = `
(function() {
  'use strict';
  const CHROME_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

  // Helper function to safely define properties
  function safeDefineProperty(obj, prop, descriptor) {
    try {
      if (descriptor.configurable === false && Object.getOwnPropertyDescriptor(obj, prop)?.configurable === false) {
        // Property is already non-configurable, try to redefine with configurable: true first
        Object.defineProperty(obj, prop, { ...descriptor, configurable: true });
        Object.defineProperty(obj, prop, descriptor);
      } else {
        Object.defineProperty(obj, prop, descriptor);
      }
    } catch (e) {
      // If defineProperty fails, try direct assignment
      try {
        obj[prop] = descriptor.get ? descriptor.get() : descriptor.value;
      } catch (e2) {
        // Silently fail if both methods fail
      }
    }
  }

  safeDefineProperty(navigator, 'userAgent', { get: () => CHROME_UA, configurable: true });
  safeDefineProperty(navigator, 'appVersion', { get: () => "5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36", configurable: true });
  safeDefineProperty(navigator, 'platform', { get: () => "Win32", configurable: true });
  safeDefineProperty(navigator, 'vendor', { get: () => "Google Inc.", configurable: true });
  safeDefineProperty(navigator, 'productSub', { get: () => "20030107", configurable: true });
  safeDefineProperty(navigator, 'webdriver', { get: () => false, configurable: true });
  safeDefineProperty(navigator, 'maxTouchPoints', { get: () => 0, configurable: true });
  safeDefineProperty(navigator, 'languages', { get: () => ['en-US', 'en'], configurable: true });

  if (!window.chrome) {
    window.chrome = { runtime: {}, loadTimes: function() {}, csi: function() {}, app: {} };
  }

  safeDefineProperty(navigator, 'plugins', {
    get: () => {
      const plugins = [
        { name: 'Chrome PDF Plugin', filename: 'internal-pdf-viewer', description: 'Portable Document Format' },
        { name: 'Chrome PDF Viewer', filename: 'mhjfbmdgcfjbbpaeojofohoefgiehjai', description: '' },
        { name: 'Native Client', filename: 'internal-nacl-plugin', description: '' }
      ];
      plugins.item = (i) => plugins[i];
      plugins.namedItem = (name) => plugins.find(p => p.name === name);
      plugins.refresh = () => {};
      return plugins;
    },
    configurable: true
  });

  // Clean up Electron/Node.js references
  try { delete window.process; } catch (e) {}
  try { delete window.require; } catch (e) {}
  try { delete window.module; } catch (e) {}
  try { delete window.exports; } catch (e) {}
})();
`;

// Setup User-Agent spoofing for a given partition
function setupSessionSpoofing(partition) {
  const ses = session.fromPartition(partition, { cache: false });
  
  // Override User-Agent in all requests
  ses.webRequest.onBeforeSendHeaders((details, callback) => {
    details.requestHeaders["User-Agent"] = CHROME_UA;
    // Remove Electron-specific headers
    delete details.requestHeaders["X-Electron-Version"];
    callback({ requestHeaders: details.requestHeaders });
  });
  
  ses.setUserAgent(CHROME_UA);
}

ipcMain.handle("snapify:setupSession", async (event, partition) => {
  try {
    setupSessionSpoofing(partition);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

// Get the browser spoofing script for injection
ipcMain.handle("snapify:getWebviewPreload", async () => {
  return BROWSER_SPOOF_SCRIPT;
});


// Window controls (custom title bar buttons)
ipcMain.on("snapify:window-control", (event, action) => {
  const w = BrowserWindow.fromWebContents(event.sender);
  if (!w) return;
  if (action === "minimize") w.minimize();
  else if (action === "maximize") {
    if (w.isMaximized()) w.unmaximize();
    else w.maximize();
  } else if (action === "close") w.close();
});


// Resize window when switching from launch -> main
ipcMain.on("snapify:resize-main", (event) => {
  const w = BrowserWindow.fromWebContents(event.sender);
  if (!w) return;
  // Set to main dashboard size
  w.setResizable(true);
  w.setSize(1600, 980, true);
  w.center();
});


// Proxy manager window

ipcMain.handle("snapify:get-proxy-configs", async () => {
  return proxyConfigs;
});

ipcMain.handle("snapify:set-proxy-configs", async (event, cfgs) => {
  // Replace store
  for (const k of Object.keys(proxyConfigs)) delete proxyConfigs[k];
  if (cfgs && typeof cfgs === "object") {
    for (const [k,v] of Object.entries(cfgs)) proxyConfigs[String(k)] = v;
  }
  return true;
});

// Apply proxy settings to current active tile sessions

// Proxy authentication support (per partition)


// Proxy window controls (for frameless proxy manager)
ipcMain.handle("snapify:proxy-window-action", async (event, action) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return false;
  try {
    if (action === "close") win.close();
    else if (action === "minimize") win.minimize();
    else if (action === "maximize") {
      if (win.isMaximized()) win.unmaximize();
      else win.maximize();
    }
    return true;
  } catch (e) {
    return false;
  }
});


function parseCustomProxy(custom) {
  const s = (custom || "").trim();
  if (!s) return null;

  // If it's a URL like scheme://user:pass@host:port
  const m = /^([a-zA-Z0-9]+):\/\/(?:(.+?):(.+?)@)?([^:\/\s]+):(\d+)/.exec(s);
  if (m) {
    const scheme = m[1].toLowerCase();
    const host = m[4];
    const port = m[5];
    const username = m[2] || "";
    const password = m[3] || "";
    return { proxyRules: `${scheme}=${host}:${port}`, username, password };
  }

  // Otherwise treat as raw proxyRules string
  return { proxyRules: s };
}

// Apply proxy settings to current active tile sessions
ipcMain.handle("snapify:apply-proxies", async () => {
  try {
    for (const [idxStr, cfg] of Object.entries(proxyConfigs)) {
      const idx = Number(idxStr);
      if (!idx || !cfg) continue;

      const part = `persist:snapify-${idx}`;
      const ses = session.fromPartition(part);

      let proxyRules = "";
      // custom mode
      if (cfg.type === "custom") {
        const parsed = parseCustomProxy(cfg.custom);
        if (!parsed || !parsed.proxyRules) continue;
        proxyRules = parsed.proxyRules;
        // if url had creds, overwrite cfg creds (used by login handler)
        if (parsed.username) {
          cfg.username = parsed.username;
          cfg.password = parsed.password || "";
        }
      } else {
        // structured mode
        proxyRules = `${cfg.type}=${cfg.host}:${cfg.port}`;
      }

      await ses.setProxy({ proxyRules, proxyBypassRules: "<-loopback>" });
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});


ipcMain.handle("snapify:open-delay", async () => {
  try {
    const win = new BrowserWindow({
      width: 720,
      height: 420,
      frame: false,
      backgroundColor: "#000000",
      resizable: true,
      minimizable: true,
      maximizable: true,
      autoHideMenuBar: true,
      webPreferences: {
        preload: PRELOAD_PATH,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      }
    });
    win.loadFile(path.join(__dirname, "renderer", "delay.html"));
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
});


ipcMain.handle("snapify:delay-window-action", async (event, action) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return false;
  try {
    if (action === "close") win.close();
    else if (action === "minimize") win.minimize();
    else if (action === "maximize") {
      if (win.isMaximized()) win.unmaximize();
      else win.maximize();
    }
    return true;
  } catch (e) {
    return false;
  }
});


ipcMain.handle("snapify:open-scores", async () => {
  try {
    const win = new BrowserWindow({
      width: 1180,
      height: 720,
      frame: false,
      backgroundColor: "#000000",
      resizable: true,
      minimizable: true,
      maximizable: true,
      autoHideMenuBar: true,
      webPreferences: {
        preload: PRELOAD_PATH,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      }
    });
    await win.loadFile(path.join(__dirname, "renderer", "scores.html"));
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
});

ipcMain.handle("snapify:open-friends", async () => {
  try {
    const win = new BrowserWindow({
      width: 1180,
      height: 720,
      frame: false,
      backgroundColor: "#000000",
      resizable: true,
      minimizable: true,
      maximizable: true,
      autoHideMenuBar: true,
      webPreferences: {
        preload: PRELOAD_PATH,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      }
    });
    await win.loadFile(path.join(__dirname, "renderer", "friends.html"));
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
});

ipcMain.handle("snapify:scores-window-action", async (event, action) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return false;
  try {
    if (action === "close") win.close();
    else if (action === "minimize") win.minimize();
    else if (action === "maximize") {
      if (win.isMaximized()) win.unmaximize();
      else win.maximize();
    }
    return true;
  } catch (e) {
    return false;
  }
});

ipcMain.handle("snapify:friends-window-action", async (event, action) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return false;
  try {
    if (action === "close") win.close();
    else if (action === "minimize") win.minimize();
    else if (action === "maximize") {
      if (win.isMaximized()) win.unmaximize();
      else win.maximize();
    }
    return true;
  } catch (e) {
    return false;
  }
});

// Friends: helper action for the "Add Friends" button.
// We keep it intentionally lightweight (no persistence) — it just copies
// the loaded usernames to clipboard so the user can paste them as needed.
ipcMain.handle("snapify:friends-add", async (_event, usernames) => {
  try {
    if (!Array.isArray(usernames)) return false;
    const text = usernames.filter(Boolean).join("\n");
    clipboard.writeText(text);
    return true;
  } catch (_e) {
    return false;
  }
});

ipcMain.handle("snapify:pick-user-file", async (event) => {
  try {
    const parent = BrowserWindow.fromWebContents(event.sender);
    const opts = {
      title: "Load usernames (.txt/.csv)",
      properties: ["openFile"],
      filters: [
        { name: "Username Lists", extensions: ["txt", "csv"] },
        { name: "All Files", extensions: ["*"] },
      ]
    };
    const res = parent ? await dialog.showOpenDialog(parent, opts) : await dialog.showOpenDialog(opts);
    if (res.canceled || !res.filePaths || !res.filePaths.length) return null;
    const filePath = res.filePaths[0];
    const content = await fs.promises.readFile(filePath, "utf-8");
    return { path: filePath, content };
  } catch (e) {
    console.error(e);
    return null;
  }
});

ipcMain.handle("snapify:pick-proxy-file", async (event) => {
  try {
    const parent = BrowserWindow.fromWebContents(event.sender);
    const opts = {
      title: "Load proxies (.txt/.csv/.json/etc)",
      properties: ["openFile"],
      filters: [
        { name: "Proxy Lists", extensions: ["txt", "csv", "json"] },
        { name: "All Files", extensions: ["*"] },
      ]
    };
    const res = parent ? await dialog.showOpenDialog(parent, opts) : await dialog.showOpenDialog(opts);
    if (res.canceled || !res.filePaths || !res.filePaths.length) return null;
    const filePath = res.filePaths[0];
    const content = await fs.promises.readFile(filePath, "utf-8");
    return { path: filePath, content };
  } catch (e) {
    console.error(e);
    return null;
  }
});


function getSessionPartition(ses) {
  try {
    if (!ses) return "";
    if (typeof ses.getPartition === "function") return ses.getPartition();
    if (typeof ses.partition === "string") return ses.partition;
    return "";
  } catch {
    return "";
  }
}


function parseProxyInput(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;

  // If it's a Chromium proxyRules string already (contains '=' or ';')
  if (s.includes('=') || s.includes(';')) {
    return { proxyRules: s };
  }

  // URL format: scheme://user:pass@host:port
  const urlm = /^([a-zA-Z0-9]+):\/\/(?:(.+?):(.+?)@)?([^:\/\s]+):(\d+)\s*$/.exec(s);
  if (urlm) {
    const scheme = urlm[1].toLowerCase();
    const host = urlm[4];
    const port = urlm[5];
    const username = urlm[2] || "";
    const password = urlm[3] || "";
    return { proxyRules: `${scheme}=${host}:${port}`, username, password };
  }

  // user:pass@host:port
  const uphp = /^(.+?):(.+?)@([^:\/\s]+):(\d+)\s*$/.exec(s);
  if (uphp) {
    return { proxyRules: `http=${uphp[3]}:${uphp[4]}`, username: uphp[1], password: uphp[2] };
  }

  // host:port:user:pass (common list format)
  const hpup = /^([^:\/\s]+):(\d+):(.+?):(.+?)\s*$/.exec(s);
  if (hpup) {
    return { proxyRules: `http=${hpup[1]}:${hpup[2]}`, username: hpup[3], password: hpup[4] };
  }

  // type:host:port:user:pass
  const thpup = /^([a-zA-Z0-9]+):([^:\/\s]+):(\d+):(.+?):(.+?)\s*$/.exec(s);
  if (thpup) {
    const scheme = thpup[1].toLowerCase();
    return { proxyRules: `${scheme}=${thpup[2]}:${thpup[3]}`, username: thpup[4], password: thpup[5] };
  }

  // type:host:port
  const thp = /^([a-zA-Z0-9]+):([^:\/\s]+):(\d+)\s*$/.exec(s);
  if (thp) {
    const scheme = thp[1].toLowerCase();
    return { proxyRules: `${scheme}=${thp[2]}:${thp[3]}` };
  }

  // host:port
  const hp = /^([^:\/\s]+):(\d+)\s*$/.exec(s);
  if (hp) {
    return { proxyRules: `http=${hp[1]}:${hp[2]}` };
  }

  // Fallback: treat as direct rules string
  return { proxyRules: s };
}


ipcMain.handle("snapify:set-session-count", async (e, n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return sessionCount;
  sessionCount = Math.max(1, Math.min(10, Math.floor(v)));
  return sessionCount;
});

ipcMain.handle("snapify:get-session-count", async () => sessionCount);

ipcMain.handle("snapify:get-delay", async () => delayMs);
ipcMain.handle("snapify:set-delay", async (e, ms) => {
  delayMs = Math.max(0, Math.min(15, Number(ms) || 0));
  return delayMs;
});


ipcMain.handle("snapify:open-proxy", async (event, n) => {
  try {
    // allow passing an updated count (optional)
    const v = Number(n);
    if (Number.isFinite(v)) {
      sessionCount = Math.max(1, Math.min(10, Math.floor(v)));
    }

    const loadOpts = { query: { count: String(sessionCount || 10) } };

    if (proxyWin && !proxyWin.isDestroyed()) {
      // Reload so the panel always matches the current session count.
      try {
        await proxyWin.loadFile(path.join(__dirname, "renderer", "proxy.html"), loadOpts);
      } catch {}
      proxyWin.focus();
      return true;
    }

    proxyWin = new BrowserWindow({
      width: 980,
      height: 650,
      backgroundColor: "#0b0b0b",
      frame: false,
      resizable: true,
      webPreferences: {
        preload: PRELOAD_PATH,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    proxyWin.on("closed", () => {
      proxyWin = null;
    });

    await proxyWin.loadFile(path.join(__dirname, "renderer", "proxy.html"), loadOpts);
    return true;
  } catch (e) {
    console.error("open-proxy failed", e);
    return false;
  }
});


// [removed duplicate handler for snapify:get-proxy-configs]

// [removed duplicate handler for snapify:apply-proxies]

// [removed duplicate handler for snapify:proxy-window-action]
// Proxy authentication per partition (snapify-<index>)
app.on("login", (event, webContents, request, authInfo, callback) => {
  try {
    if (!authInfo || !authInfo.isProxy) return;
    const part = getSessionPartition(webContents.session);
    const m = /^(?:persist:)?snapify-(\d+)$/.exec(part || "");
    if (!m) return;

    const cfg = proxyConfigs[m[1]];
    if (!cfg || !cfg.username) return;

    event.preventDefault();
    callback(cfg.username, cfg.password || "");
  } catch {
    // ignore
  }
});
