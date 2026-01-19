const { app, BrowserWindow, ipcMain, session, dialog, clipboard } = require("electron");
const path = require("path");
const fs = require("fs");
const PRELOAD_PATH = path.join(__dirname, "preload.js");
const { AUTO_PHOTO_SEND_SCRIPT } = require("./auto-photo-send.js");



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

// Get the auto-add friend script
ipcMain.handle("snapify:getAddFriendScript", async () => {
  return AUTO_ADD_FRIEND_SCRIPT;
});

// Get the auto-send message script
ipcMain.handle("snapify:getSendMessageScript", async () => {
  return AUTO_SEND_MESSAGE_SCRIPT;
});

// Get the auto photo send script
ipcMain.handle("snapify:getPhotoSendScript", async () => {
  return AUTO_PHOTO_SEND_SCRIPT;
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
      width: 900,
      height: 600,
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

ipcMain.handle("snapify:open-send", async () => {
  try {
    const win = new BrowserWindow({
      width: 850,
      height: 650,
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
    await win.loadFile(path.join(__dirname, "renderer", "send.html"));
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
});

ipcMain.handle("snapify:send-window-action", async (event, action) => {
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

// Auto-add friend script to inject into webview
const AUTO_ADD_FRIEND_SCRIPT = `
(async function(username, delayMs) {
  'use strict';
  
  const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  
  try {
    // Step 1: Find and click the button to show search user (View friend requests button)
    // Try multiple selector strategies
    let searchButton = document.querySelector('button[title="View friend requests"]');
    if (!searchButton) {
      // Try with classes
      searchButton = document.querySelector('button.kwuI_.eKaL7.Bnaur.zUzvu[title="View friend requests"]');
    }
    if (!searchButton) {
      // Try just finding button with the classes
      const buttons = document.querySelectorAll('button.kwuI_');
      for (const btn of buttons) {
        if (btn.title === 'View friend requests' || btn.getAttribute('title') === 'View friend requests') {
          searchButton = btn;
          break;
        }
      }
    }
    if (!searchButton) {
      return { success: false, error: 'Search button not found' };
    }
    
    searchButton.click();
    await delay(500 + delayMs);
    
    // Step 2: Wait for add friend modal to appear
    let modal = null;
    for (let i = 0; i < 20; i++) {
      modal = document.querySelector('div.JB8Z3');
      if (modal && modal.offsetParent !== null) break;
      await delay(100);
    }
    
    if (!modal || modal.offsetParent === null) {
      return { success: false, error: 'Add friend modal not found' };
    }
    
    // Step 3: Find search input and enter username
    const searchInput = modal.querySelector('input.dmsdi[type="text"][role="searchbox"]');
    if (!searchInput) {
      return { success: false, error: 'Search input not found' };
    }
    
    // Helper function to set value and trigger React's onChange
    const setReactInputValue = (element, value) => {
      // Get the native input value setter
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      
      // Set the value using the native setter (triggers React's onChange)
      nativeInputValueSetter.call(element, value);
      
      // Create and dispatch input event with proper properties for React
      const inputEvent = new Event('input', { bubbles: true, cancelable: true });
      
      // Add properties that React might check
      Object.defineProperty(inputEvent, 'target', {
        value: element,
        enumerable: true
      });
      
      element.dispatchEvent(inputEvent);
    };
    
    // Helper function to simulate realistic keyboard input
    const simulateKeyInput = (element, char) => {
      const key = char;
      const keyCode = char.charCodeAt(0);
      const which = keyCode;
      
      // Create keyboard events with proper properties
      const keyCodeStr = key.length === 1 ? 'Key' + key.toUpperCase() : key;
      
      // Get current value
      const currentValue = element.value || '';
      const newValue = currentValue + char;
      
      // Set value using React-compatible method
      setReactInputValue(element, newValue);
      
      // Also dispatch keyboard events for completeness
      const keydownEvent = new KeyboardEvent('keydown', {
        key: key,
        code: keyCodeStr,
        keyCode: keyCode,
        which: which,
        bubbles: true,
        cancelable: true
      });
      
      const keypressEvent = new KeyboardEvent('keypress', {
        key: key,
        code: keyCodeStr,
        keyCode: keyCode,
        which: which,
        bubbles: true,
        cancelable: true
      });
      
      const keyupEvent = new KeyboardEvent('keyup', {
        key: key,
        code: keyCodeStr,
        keyCode: keyCode,
        which: which,
        bubbles: true,
        cancelable: true
      });
      
      // Dispatch keyboard events
      element.dispatchEvent(keydownEvent);
      element.dispatchEvent(keypressEvent);
      element.dispatchEvent(keyupEvent);
    };
    
    // Clear the input field first
    searchInput.focus();
    searchInput.click(); // Ensure input is active
    await delay(150);
    
    // Verify input is focused
    if (document.activeElement !== searchInput) {
      searchInput.focus();
      await delay(100);
    }
    
    // Clear using React-compatible method
    setReactInputValue(searchInput, '');
    await delay(200);
    
    // Ensure input stays focused
    if (document.activeElement !== searchInput) {
      searchInput.focus();
    }
    
    // Try multiple approaches to ensure React recognizes the input
    
    // Approach 1: Type character by character (more natural)
    for (const char of username) {
      simulateKeyInput(searchInput, char);
      await delay(80 + Math.random() * 40); // Variable delay to simulate human typing
    }
    
    // Wait a bit for debouncing
    await delay(300);
    
    // Approach 2: Set the full value at once and trigger events (fallback)
    // This ensures React gets the final value even if character-by-character didn't work
    setReactInputValue(searchInput, username);
    
    // Trigger change event
    const changeEvent = new Event('change', { bubbles: true, cancelable: true });
    Object.defineProperty(changeEvent, 'target', {
      value: searchInput,
      enumerable: true
    });
    searchInput.dispatchEvent(changeEvent);
    
    // Also trigger input event again with full value
    const finalInputEvent = new Event('input', { bubbles: true, cancelable: true });
    Object.defineProperty(finalInputEvent, 'target', {
      value: searchInput,
      enumerable: true
    });
    Object.defineProperty(finalInputEvent, 'data', {
      value: username,
      enumerable: true
    });
    searchInput.dispatchEvent(finalInputEvent);
    
    // Approach 3: Try to trigger React's onChange directly via React fiber
    try {
      const reactKey = Object.keys(searchInput).find(key => 
        key.startsWith('__reactFiber') || 
        key.startsWith('__reactInternalInstance') ||
        key.startsWith('__reactContainer')
      );
      if (reactKey) {
        const reactFiber = searchInput[reactKey];
        // Try to find onChange handler in various React versions
        let onChangeHandler = null;
        
        if (reactFiber && reactFiber.memoizedProps && reactFiber.memoizedProps.onChange) {
          onChangeHandler = reactFiber.memoizedProps.onChange;
        } else if (reactFiber && reactFiber.return && reactFiber.return.memoizedProps && reactFiber.return.memoizedProps.onChange) {
          onChangeHandler = reactFiber.return.memoizedProps.onChange;
        } else if (reactFiber && reactFiber.stateNode && reactFiber.stateNode.props && reactFiber.stateNode.props.onChange) {
          onChangeHandler = reactFiber.stateNode.props.onChange;
        }
        
        if (onChangeHandler) {
          const syntheticEvent = {
            target: searchInput,
            currentTarget: searchInput,
            bubbles: true,
            cancelable: true,
            defaultPrevented: false,
            eventPhase: 3,
            isTrusted: false,
            nativeEvent: finalInputEvent,
            preventDefault: () => {},
            stopPropagation: () => {},
            type: 'change',
            persist: () => {}
          };
          onChangeHandler(syntheticEvent);
        }
      }
    } catch (e) {
      // React fiber access failed, continue with normal events
    }
    
    // Wait for search to complete (React might debounce)
    await delay(800);
    
    // Step 4: Find friend list and wait for it to appear
    let friendList = null;
    for (let i = 0; i < 30; i++) {
      friendList = modal.querySelector('div.ReactVirtualized__Grid.ReactVirtualized__List.buksD[role="list"]');
      if (friendList) break;
      await delay(100);
    }
    
    if (!friendList) {
      return { success: false, error: 'Friend list not found' };
    }
    
    // Step 5: Wait for friend items to appear and find matching user by nickname and username
    let targetFriendItem = null;
    let foundUsers = [];
    
    for (let attempt = 0; attempt < 40; attempt++) {
      const friendItems = friendList.querySelectorAll('div.H8CAi');
      
      // Extract nickname and username from each friend item
      for (const item of friendItems) {
        const itemText = item.textContent || '';
        
        // Method 1: Look for username in the specific span element
        // Username is in: <span class="iQDcn nonIntl">harry95</span>
        const usernameSpans = item.querySelectorAll('span.iQDcn.nonIntl, span.iQDcn');
        let foundUsername = '';
        let nickname = '';
        
        for (const span of usernameSpans) {
          const spanText = span.textContent?.trim() || '';
          // Check for EXACT match (case-insensitive) - this prevents matching "harry9544" when searching "harry95"
          if (spanText.toLowerCase() === username.toLowerCase()) {
            foundUsername = spanText; // Use actual text from DOM
            break;
          }
        }
        
        // Only proceed if we found an exact username match
        if (!foundUsername) {
          continue; // Skip this item - no exact username match
        }
        
        // Method 2: Extract nickname - usually appears before username in the DOM
        // Look for text elements that come before the username span
        if (usernameSpans.length > 0) {
          const usernameSpan = Array.from(usernameSpans).find(span => 
            span.textContent?.trim().toLowerCase() === username.toLowerCase()
          );
          
          if (usernameSpan) {
            // Try to find nickname in parent or sibling elements
            let parent = usernameSpan.parentElement;
            let attempts = 0;
            
            while (parent && attempts < 5) {
              // Look for nickname - usually in a different element structure
              // Try to find all text nodes in parent and identify which is nickname
              const allChildren = Array.from(parent.children);
              const usernameIndex = allChildren.indexOf(usernameSpan);
              
              // Nickname is usually before username in the DOM order
              if (usernameIndex > 0) {
                for (let i = usernameIndex - 1; i >= 0; i--) {
                  const sibling = allChildren[i];
                  const siblingText = sibling.textContent?.trim() || '';
                  // Nickname is usually longer and different from username
                  if (siblingText && 
                      siblingText.toLowerCase() !== username.toLowerCase() &&
                      siblingText.length > 0 &&
                      siblingText.length < 100) {
                    nickname = siblingText;
                    break;
                  }
                }
              }
              
              if (nickname) break;
              
              // Try parsing from parent text content
              const parentText = parent.textContent || '';
              const parts = parentText.split(foundUsername);
              if (parts[0]) {
                const beforeText = parts[0].trim();
                // Get the last meaningful text before username
                const lines = beforeText.split(/\\n|\\r/).filter(l => l.trim());
                if (lines.length > 0) {
                  nickname = lines[lines.length - 1].trim();
                } else {
                  const words = beforeText.split(/\\s+/).filter(w => w.trim());
                  if (words.length > 0) {
                    nickname = words[words.length - 1].trim();
                  }
                }
                if (nickname && nickname.toLowerCase() !== username.toLowerCase()) {
                  break;
                }
              }
              
              parent = parent.parentElement;
              attempts++;
            }
          }
        }
        
        // Fallback: if no nickname found, use username as nickname
        if (!nickname) {
          nickname = foundUsername;
        }
        
        // Store user info - only if we have an exact username match
        if (foundUsername && foundUsername.toLowerCase() === username.toLowerCase()) {
          foundUsers.push({
            item: item,
            nickname: nickname,
            username: foundUsername,
            fullText: itemText
          });
        }
      }
      
      if (foundUsers.length > 0) break;
      await delay(150);
    }
    
    // Step 6: Find the correct user
    // Priority: Exact username match first, then prefer nickname match if multiple exact username matches
    let correctUser = null;
    
    // First, find all users with exact username match
    const exactUsernameMatches = foundUsers.filter(u => 
      u.username.toLowerCase() === username.toLowerCase()
    );
    
    if (exactUsernameMatches.length === 0) {
      // No exact username match - check if any users were found at all
      if (foundUsers.length === 0) {
        return { success: false, status: 'not_found', error: 'User "' + username + '" not found in search results' };
      } else {
        // Found users but none with exact username match
        const foundUsernames = foundUsers.map(u => u.username).join(', ');
        return { success: false, status: 'not_found', error: 'User "' + username + '" not found. Found usernames: ' + foundUsernames };
      }
    }
    
    // If only one exact username match, use it
    if (exactUsernameMatches.length === 1) {
      correctUser = exactUsernameMatches[0];
    } else {
      // Multiple exact username matches - prefer the one where nickname also matches
      const nicknameMatch = exactUsernameMatches.find(u => 
        u.nickname.toLowerCase() === username.toLowerCase()
      );
      
      if (nicknameMatch) {
        correctUser = nicknameMatch;
      } else {
        // No nickname match, just use the first exact username match
        correctUser = exactUsernameMatches[0];
      }
    }
    
    targetFriendItem = correctUser.item;
    
    // Step 7: Check if user is already added
    const addButtonContainer = targetFriendItem.querySelector('div.sGsBQ');
    if (!addButtonContainer) {
      return { success: false, status: 'error', error: 'Add button container not found' };
    }
    
    const addButton = addButtonContainer.querySelector('button.F7jpS.eKaL7.Bnaur.zUzvu');
    if (!addButton) {
      return { success: false, status: 'error', error: 'Add button not found' };
    }
    
    // Check if button indicates user is already added
    const buttonText = addButton.textContent?.trim() || '';
    const isDisabled = addButton.disabled || addButton.getAttribute('disabled') !== null;
    const buttonAriaLabel = addButton.getAttribute('aria-label') || '';
    const isAdded = buttonText.toLowerCase().includes('added') || 
                    buttonText.toLowerCase().includes('✓') ||
                    buttonAriaLabel.toLowerCase().includes('added') ||
                    isDisabled;
    
    if (isAdded) {
      return { 
        success: true, 
        status: 'already_added', 
        username: correctUser.username,
        nickname: correctUser.nickname
      };
    }
    
    // Step 8: Click the add button
    addButton.click();
    await delay(300 + delayMs);
    
    return { 
      success: true, 
      status: 'success', 
      username: correctUser.username,
      nickname: correctUser.nickname
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
})
`;

// Auto-send message script to inject into webview
// Message format: { text: string, imageFiles: File[] }
const AUTO_SEND_MESSAGE_SCRIPT = `
(async function(messageText, imageFilesBase64, delayMs) {
  'use strict';
  
  const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  
  // Helper to set contenteditable value and trigger React events
  const setContentEditableValue = (element, text) => {
    if (!element) return;
    
    // Clear existing content
    element.innerHTML = '';
    element.textContent = '';
    
    // Set text content
    element.textContent = text;
    
    // Trigger input event
    const inputEvent = new Event('input', { bubbles: true, cancelable: true });
    Object.defineProperty(inputEvent, 'target', { value: element, enumerable: true });
    element.dispatchEvent(inputEvent);
    
    // Also try to access React fiber and trigger onChange
    try {
      const reactKey = Object.keys(element).find(key => 
        key.startsWith('__reactFiber') || key.startsWith('__reactInternalInstance')
      );
      if (reactKey && element[reactKey]) {
        const reactFiber = element[reactKey];
        if (reactFiber.memoizedProps && reactFiber.memoizedProps.onInput) {
          const syntheticEvent = {
            target: element,
            currentTarget: element,
            bubbles: true,
            cancelable: true,
            preventDefault: () => {},
            stopPropagation: () => {}
          };
          reactFiber.memoizedProps.onInput(syntheticEvent);
        }
      }
    } catch (e) {
      // React fiber access failed, continue with events
    }
  };
  
  try {
    // Step 1: Find friend list
    let friendList = null;
    for (let i = 0; i < 30; i++) {
      friendList = document.querySelector('div[aria-label="Friends Feed"].ReactVirtualized__Grid.ReactVirtualized__List.QAr02[role="list"]');
      if (friendList) break;
      // Also try without QAr02 class in case it changes
      if (!friendList) {
        friendList = document.querySelector('div[aria-label="Friends Feed"][role="list"].ReactVirtualized__Grid.ReactVirtualized__List');
      }
      if (friendList) break;
      await delay(100);
    }
    
    if (!friendList) {
      return { success: false, error: 'Friend list not found' };
    }
    
    // Step 2: Get all friend items
    let friendItems = [];
    for (let i = 0; i < 50; i++) {
      friendItems = Array.from(friendList.querySelectorAll('div[role="listitem"]'));
      if (friendItems.length > 0) break;
      await delay(100);
    }
    
    if (friendItems.length === 0) {
      return { success: false, error: 'No friend items found in friend list' };
    }
    
    // Helper function to check if a friend item should be skipped (AI friend or Team Snapchat)
    const shouldSkipFriend = (friendItem) => {
      if (!friendItem) return false;
      
      const itemText = (friendItem.textContent || '').trim();
      
      // Check for "My AI"
      if (itemText.includes('My AI')) {
        return true;
      }
      
      // Check for "Team Snapchat"
      if (itemText.includes('Team Snapchat')) {
        return true;
      }
      
      // Check for span elements with "My AI" or "Team Snapchat" text
      const spans = friendItem.querySelectorAll('span.nonIntl');
      for (const span of spans) {
        const spanText = (span.textContent || '').trim();
        if (spanText === 'My AI' || spanText === 'Team Snapchat') {
          return true;
        }
      }
      
      return false;
    };
    
    // Filter out AI friends and Team Snapchat
    const nonAIFriends = friendItems.filter(item => !shouldSkipFriend(item));
    
    if (nonAIFriends.length === 0) {
      return { success: false, error: 'No friends found in friend list (all friends appear to be AI or Team Snapchat)' };
    }
    
    let successCount = 0;
    let errorCount = 0;
    let skippedCount = friendItems.length - nonAIFriends.length;
    const errors = [];
    
    // Step 3: Process each friend (excluding AI friends and Team Snapchat)
    for (let friendIndex = 0; friendIndex < nonAIFriends.length; friendIndex++) {
      const friendItem = nonAIFriends[friendIndex];
      if (!friendItem) continue;
      
      try {
        // Find the clickable button/div inside the friend item
        const friendButton = friendItem.querySelector('div.O4POs.qFDXZ, div.O4POs');
        if (!friendButton) {
          errors.push(\`Friend \${friendIndex + 1}: Friend button not found\`);
          errorCount++;
          continue;
        }
        
        // Click on friend to open chat
        friendButton.click();
        await delay(500 + delayMs);
        
        // Step 4: Wait for chat panel to open and message input to appear
        let messageInput = null;
        for (let i = 0; i < 40; i++) {
          messageInput = document.querySelector('div[role="textbox"].euyIb.nonIntl[contenteditable="true"]');
          if (messageInput && messageInput.offsetParent !== null) break;
          await delay(100);
        }
        
        if (!messageInput || messageInput.offsetParent === null) {
          errors.push(\`Friend \${friendIndex + 1}: Message input not found\`);
          errorCount++;
          continue;
        }
        
        // Step 5: Enter message text
        if (messageText && messageText.trim()) {
          messageInput.focus();
          await delay(200);
          
          // Type the text character by character for natural input
          for (const char of messageText) {
            const keydownEvent = new KeyboardEvent('keydown', {
              key: char,
              code: 'Key' + char.toUpperCase(),
              keyCode: char.charCodeAt(0),
              which: char.charCodeAt(0),
              bubbles: true,
              cancelable: true
            });
            const keypressEvent = new KeyboardEvent('keypress', {
              key: char,
              code: 'Key' + char.toUpperCase(),
              keyCode: char.charCodeAt(0),
              which: char.charCodeAt(0),
              bubbles: true,
              cancelable: true
            });
            const keyupEvent = new KeyboardEvent('keyup', {
              key: char,
              code: 'Key' + char.toUpperCase(),
              keyCode: char.charCodeAt(0),
              which: char.charCodeAt(0),
              bubbles: true,
              cancelable: true
            });
            
            messageInput.dispatchEvent(keydownEvent);
            messageInput.dispatchEvent(keypressEvent);
            
            // Append character to text content
            const currentText = messageInput.textContent || '';
            messageInput.textContent = currentText + char;
            
            messageInput.dispatchEvent(keyupEvent);
            
            // Also trigger input event
            const inputEvent = new Event('input', { bubbles: true, cancelable: true });
            messageInput.dispatchEvent(inputEvent);
            
            await delay(50 + Math.random() * 30);
          }
          
          // Also set the full text at once using contenteditable method
          setContentEditableValue(messageInput, messageText);
          
          await delay(300);
        }
        
        // Step 6: Upload images if provided
        if (imageFilesBase64 && imageFilesBase64.length > 0) {
          const imageUploadButton = document.querySelector('button.elAZh.EQJi_.rk6JA.eKaL7.Bnaur[type="button"]');
          if (imageUploadButton) {
            const fileInput = imageUploadButton.querySelector('input[type="file"][name="uploadImages"]');
            if (fileInput) {
              // Convert base64 to File objects
              const files = [];
              for (const base64Data of imageFilesBase64) {
                try {
                  // base64Data format: { name: string, data: string (base64), type: string }
                  const base64Str = base64Data.data;
                  const byteCharacters = atob(base64Str.split(',')[1] || base64Str);
                  const byteNumbers = new Array(byteCharacters.length);
                  for (let i = 0; i < byteCharacters.length; i++) {
                    byteNumbers[i] = byteCharacters.charCodeAt(i);
                  }
                  const byteArray = new Uint8Array(byteNumbers);
                  // Determine default file name and type based on MIME type
                  const defaultName = base64Data.type && base64Data.type.startsWith('video/') 
                    ? 'video.mp4' 
                    : 'image.png';
                  const defaultType = base64Data.type || (base64Data.name && base64Data.name.match(/\.(mp4|webm|mov|avi)$/i) ? 'video/mp4' : 'image/png');
                  const file = new File([byteArray], base64Data.name || defaultName, { type: defaultType });
                  files.push(file);
                } catch (e) {
                  console.warn('Failed to convert base64 to file:', e);
                }
              }
              
              if (files.length > 0) {
                // Create DataTransfer to set files
                const dataTransfer = new DataTransfer();
                files.forEach(file => dataTransfer.items.add(file));
                
                // Set files on input
                fileInput.files = dataTransfer.files;
                
                // Trigger change event
                const changeEvent = new Event('change', { bubbles: true, cancelable: true });
                fileInput.dispatchEvent(changeEvent);
                
                await delay(500);
              }
            }
          }
        }
        
        // Step 7: Wait for send button to appear and click it
        let sendButton = null;
        for (let i = 0; i < 30; i++) {
          sendButton = document.querySelector('button.IHV_t.v4zfr');
          if (sendButton && sendButton.offsetParent !== null) break;
          await delay(100);
        }
        
        if (!sendButton || sendButton.offsetParent === null) {
          errors.push(\`Friend \${friendIndex + 1}: Send button not found\`);
          errorCount++;
          continue;
        }
        
        sendButton.click();
        await delay(1000 + delayMs);
        
        successCount++;
        
      } catch (error) {
        errors.push(\`Friend \${friendIndex + 1}: \${error.message}\`);
        errorCount++;
      }
    }
    
    return {
      success: true,
      totalFriends: nonAIFriends.length,
      nonAIFriends: nonAIFriends.length,
      skippedAIFriends: skippedCount,
      successCount: successCount,
      errorCount: errorCount,
      errors: errors.length > 0 ? errors : undefined
    };
    
  } catch (error) {
    return { success: false, error: error.message };
  }
})
`;

// Execute add friend script in a specific webview
ipcMain.handle("snapify:auto-add-friend", async (event, webviewId, username, delayMs) => {
  try {
    // Send message to renderer to execute script in webview
    // The renderer process has access to webview elements
    event.sender.send('snapify:execute-add-friend', webviewId, username, delayMs || 0);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

// Get list of active webviews
ipcMain.handle("snapify:get-webviews", async (event) => {
  try {
    // Return instruction for renderer to get webviews
    event.sender.send('snapify:request-webviews');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

// Handle request to add friends - broadcast to main window
ipcMain.on("snapify:request-add-friends", (event, usernames, delayMs) => {
  // Send to all windows, but main window (app.js) will handle it
  const allWindows = BrowserWindow.getAllWindows();
  for (const win of allWindows) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('snapify:add-friends-request', usernames, delayMs);
    }
  }
});

// Handle progress updates from main window to friends window
ipcMain.on("snapify:add-friend-progress", (event, data) => {
  // Send progress to friends window
  const allWindows = BrowserWindow.getAllWindows();
  for (const win of allWindows) {
    if (win && !win.isDestroyed()) {
      const url = win.webContents.getURL();
      if (url && url.includes('friends.html')) {
        win.webContents.send('snapify:add-friend-progress', data);
      }
    }
  }
});

// Handle request to send messages - broadcast to main window
ipcMain.on("snapify:request-send-messages", (event, messageText, imageFiles, delayMs) => {
  // Send to all windows, but main window (app.js) will handle it
  const allWindows = BrowserWindow.getAllWindows();
  for (const win of allWindows) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('snapify:send-messages-request', messageText, imageFiles, delayMs);
    }
  }
});

// Handle progress updates from main window to friends window and send window for message sending
ipcMain.on("snapify:send-message-progress", (event, data) => {
  // Send progress to friends window and send window
  const allWindows = BrowserWindow.getAllWindows();
  for (const win of allWindows) {
    if (win && !win.isDestroyed()) {
      const url = win.webContents.getURL();
      if (url && (url.includes('friends.html') || url.includes('send.html'))) {
        win.webContents.send('snapify:send-message-progress', data);
      }
    }
  }
});

// Handle request to auto photo send - broadcast to main window
ipcMain.on("snapify:request-photo-send", async (event, delayMs) => {
  // Read all image files from assets directory and convert to base64 array
  const imagesBase64 = [];
  try {
    const assetsDir = path.join(__dirname, "assets");
    if (fs.existsSync(assetsDir)) {
      const files = await fs.promises.readdir(assetsDir);
      const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'];
      
      for (const file of files) {
        const filePath = path.join(assetsDir, file);
        const ext = path.extname(file).toLowerCase();
        
        if (imageExtensions.includes(ext)) {
          try {
            const imageBuffer = await fs.promises.readFile(filePath);
            const imageBase64 = imageBuffer.toString('base64');
            imagesBase64.push(imageBase64);
            console.log(`Image file loaded: ${file}`);
          } catch (error) {
            console.error(`Error reading image file ${file}:`, error);
          }
        }
      }
      
      if (imagesBase64.length === 0) {
        console.warn('No image files found in assets directory');
      } else {
        console.log(`Loaded ${imagesBase64.length} image(s) from assets directory`);
      }
    } else {
      console.warn('Assets directory not found at:', assetsDir);
    }
  } catch (error) {
    console.error('Error reading image files:', error);
  }
  
  // Send to all windows, but main window (app.js) will handle it
  const allWindows = BrowserWindow.getAllWindows();
  for (const win of allWindows) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('snapify:photo-send-request', delayMs, imagesBase64);
    }
  }
});

// Handle progress updates from main window for photo sending
ipcMain.on("snapify:photo-send-progress", (event, data) => {
  // Send progress to any listening windows
  const allWindows = BrowserWindow.getAllWindows();
  for (const win of allWindows) {
    if (win && !win.isDestroyed()) {
      const url = win.webContents.getURL();
      if (url && url.includes('index.html')) {
        win.webContents.send('snapify:photo-send-progress', data);
      }
    }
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
