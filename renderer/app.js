// Get root element - will be initialized when DOM is ready
let root = null;

const SNAP_URL = "https://web.snapchat.com/";
const DEFAULT_COUNT = 5;

// Toast notification system (matches send.js implementation)
function showToast(message, type = 'info') {
  // Create toast container if it doesn't exist
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  
  // Create toast element
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  
  // Add to container
  container.appendChild(toast);
  
  // Remove after 4 seconds
  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 300);
  }, 4000);
  
  return toast;
}

let state = {
  stage: "launch", // launch | main
  count: DEFAULT_COUNT,
  tiles: [], // {id, idx, partition, }
  fullscreenId: null,
  webviewPreload: null,
  loggedWebviews: { count: 0, total: 0, details: [] }, // Track logged webview info
  sentPhotoCounts: {} // Track sent photo count per webview: { webviewId: count }
};

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "style") node.setAttribute("style", v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children) node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  return node;
}

function titlebar(){
  const controls = el("div", { class: "windowControls" }, [
    // macOS-style order (red, yellow, green)
    el("div", { class: "macBtn close", title: "Close", onclick: () => window.snapify.windowControl("close") }, []),
    el("div", { class: "macBtn min", title: "Minimize", onclick: () => window.snapify.windowControl("minimize") }, []),
    el("div", { class: "macBtn max", title: "Maximize", onclick: () => window.snapify.windowControl("maximize") }, [])
  ]);

  return el("div", { class: "titlebar" }, [
    el("div", { class: "title" }, ["Snapchat Multiview"]),
    controls
  ]);
}

function topbar(){
  // Combined logged info display
  const combinedInfoChildren = [
    el("span", { class: "loggedLabel" }, ["Logged: "]),
    el("span", { class: "loggedCount", id: "loggedCount" }, [
      `${state.loggedWebviews.count || 0}/${state.loggedWebviews.total || 0}`
    ])
  ];
  
  const combinedInfo = el("div", { class: "combinedInfo", id: "combinedInfo" }, combinedInfoChildren);
  
  // Sent photo counts display for logged-in webviews
  const sentPhotoCountsDisplay = el("div", { class: "sentPhotoCountsDisplay", id: "sentPhotoCountsDisplay" });
  updateSentPhotoCountsDisplay();

  const buttons = [
    combinedInfo,
    sentPhotoCountsDisplay,
    el("button", { class: "btn", onclick: checkLoggedWebviews }, ["Refresh Status"]),
    el("button", { class: "btn", onclick: () => window.snapify.openFriendsWindow() }, ["Add Friends"]),
    el("button", { class: "btn", onclick: startAutoPhotoSend }, ["Auto Photo Send"]),
    el("button", { class: "btn", onclick: () => window.snapify.openProxyWindow(state.count || 1) }, ["Proxy Settings"]),
    el("button", { class: "btn", onclick: clearAllWebviewData }, ["Clear Cookies"]),
    el("button", { 
      class: "btn", 
      title: "Toggle Developer Tools",
      style: "display: none;",
      onclick: async () => {
        try {
          await window.snapify.openMainDevTools();
        } catch (e) {
          console.error("Failed to open devtools:", e);
        }
      }
    }, [
      "DevTools"
    ]),
  ];

  // Add stop button if 24/7 mode is active
  if (autoSend24_7.isActive) {
    buttons.push(
      el("button", { 
        // Stable selector so updateTopbar() can find it and avoid duplicates
        class: "btn stop-24-7-btn",
        style: "background: #ff5f57; border-color: #ff5f57; color: #ffffff;",
        onclick: () => {
          stop24_7AutoSend();
          // Allow user to reselect and start again
          setTimeout(() => {
            startAutoPhotoSend();
          }, 500);
        }
      }, ["Stop"])
    );
  }

  return el("div", { class: "topbar" }, buttons);
}

// Update topbar to reflect current state (without re-rendering everything)
function updateTopbar() {
  if (state.stage !== "main") {
    return;
  }
  
  const topbar = document.querySelector('.topbar');
  if (!topbar) {
    return;
  }
  
  // Find existing stop button(s)
  const stopBtns = topbar.querySelectorAll('.stop-24-7-btn');
  const existingStopBtn = stopBtns[0] || null;

  // Defensive: if older builds appended multiple stop buttons, keep only the first
  if (stopBtns.length > 1) {
    for (let i = 1; i < stopBtns.length; i++) {
      stopBtns[i].remove();
    }
  }
  
  if (autoSend24_7.isActive) {
    // Add stop button if it doesn't exist
    if (!existingStopBtn) {
      const stopBtn = el("button", { 
        class: "btn stop-24-7-btn",
        style: "background: #ff5f57; border-color: #ff5f57; color: #ffffff;",
        onclick: () => {
          stop24_7AutoSend();
          // Allow user to reselect and start again
          setTimeout(() => {
            startAutoPhotoSend();
          }, 500);
        }
      }, ["Stop"]);
      topbar.appendChild(stopBtn);
    }
  } else {
    // Remove stop button(s) if they exist
    stopBtns.forEach(btn => btn.remove());
  }
}

function footer(){
  return el("div", { class: "footer" }, [
    el("div", { class: "footerTime", id: "footerTime" }, [""])
  ]);
}

function makeTiles(n){
  return Array.from({length:n}, (_,i) => ({
    id: crypto.randomUUID(),
    idx: i+1,
    // persistent partition (with "persist:" prefix)
    partition: `persist:snapify-${i+1}`
  }));
}

async function enterMain(){
  try { await window.snapify.setSessionCount(state.count || 1); } catch(e) {}

  // Resize the app window from small launch to full dashboard
  try { window.snapify.resizeMain(); } catch(e) {}
  const ua = await window.snapify.getUserAgent();
  const tiles = makeTiles(state.count);

  // Get the webview preload script for injection
  const webviewPreload = await window.snapify.getWebviewPreload();

  // Setup session spoofing for each partition (don't clear - preserve login)
  for (const t of tiles){
    await window.snapify.setupSession(t.partition);
  }

  state.stage = "main";
  state.tiles = tiles;
  state.ua = ua;
  state.webviewPreload = webviewPreload;
  state.loggedWebviews.total = tiles.length;
  state.loggedWebviews.count = 0;
  state.loggedWebviews.details = [];
  // Initialize sent photo counts for all tiles
  state.sentPhotoCounts = {};
  tiles.forEach(tile => {
    state.sentPhotoCounts[tile.id] = 0;
  });
  render();
  
  // Check logged webviews after delays to allow webviews to load
  // Multiple checks to catch webviews that load at different times
  setTimeout(() => {
    checkLoggedWebviews();
  }, 3000);
  
  // Additional check after more time for slower-loading webviews
  setTimeout(() => {
    checkLoggedWebviews();
  }, 6000);
  
  // Final check after even more time
  setTimeout(() => {
    checkLoggedWebviews();
  }, 10000);
}

function removeTile(id){
  state.tiles = state.tiles.filter(t => t.id !== id);
  state.loggedWebviews.total = state.tiles.length;
  // Remove from details if exists
  state.loggedWebviews.details = state.loggedWebviews.details.filter(d => d.id !== id);
  // Remove sent photo count for this webview
  if (state.sentPhotoCounts[id]) {
    delete state.sentPhotoCounts[id];
  }
  // Recalculate count
  state.loggedWebviews.count = state.loggedWebviews.details.filter(d => d.loggedIn).length;
  render();
  updateLoggedDisplay();
}

function toggleFullscreen(id){
  state.fullscreenId = (state.fullscreenId === id) ? null : id;
  render();
}

function openDebug(id){
  const wv = document.querySelector(`webview[data-id="${id}"]`);
  if (wv) wv.openDevTools();
}

function renderLaunch(){
  const badge = el("div", { class: "badge", id: "countBadge" }, [String(state.count)]);
  const slider = el("input", {
    class: "pretty",
    type: "range",
    min: "1",
    max: "10",
    value: String(state.count),
    oninput: (e) => {
      state.count = Number(e.target.value);
      badge.textContent = String(state.count);
    }
  });

  return el("div", {}, [
    titlebar(),
    el("div", { class: "centerWrap" }, [
      el("div", { class: "card launchCard" }, [
        el("div", { class: "h1" }, ["Launch Snapchat Sessions"]),
        el("div", { class: "sliderWrap" }, [
          el("div", { class: "sliderTop" }, [
            el("div", { class: "sliderLabel" }, ["Sessions"]),
            badge
          ]),
          slider]),
        el("button", { class: "btn primary launchBtn", onclick: enterMain }, ["Launch"])
      ])
    ])
  ]);
}

function renderTile(t){
  const header = el("div", { class: "tileHeader" }, [
    el("div", { class: "tileTitle" }, [`Snapchat ${t.idx}`]),
    el("div", { class: "tileControls" }, [
      el("div", { class: "iconBtn", title: "Debug", onclick: () => openDebug(t.id) }, [
        el("img", { src: "./icons/debug.png", alt: "debug" })
      ]),
      el("div", { class: "iconBtn", title: "Fullscreen", onclick: () => toggleFullscreen(t.id) }, [
        el("img", { src: "./icons/fullscreen.png", alt: "fullscreen" })
      ]),
      el("div", { class: "iconBtn", title: "Close", onclick: () => removeTile(t.id) }, [
        el("img", { src: "./icons/close.png", alt: "close" })
      ])
    ])
  ]);

  const body = el("div", { class: false ? "tileBody " : "tileBody" }, []);

  if (!false){
    const wv = document.createElement("webview");
    wv.setAttribute("data-id", t.id);
    wv.setAttribute("data-title", `Snapchat ${t.idx}`);
    wv.setAttribute("src", SNAP_URL);
    wv.setAttribute("partition", t.partition);
    wv.setAttribute("allowpopups", "true");

    // Hard UA spoof to pass basic checks
    if (state.ua) wv.setAttribute("useragent", state.ua);

    // Increase max listeners limit to prevent warnings
    // This needs to be done after the webview's WebContents is created
    let maxListenersSet = false;
    const setMaxListenersOnce = () => {
      if (maxListenersSet) return;
      try {
        const webContents = wv.getWebContents();
        if (webContents && typeof webContents.setMaxListeners === 'function') {
          webContents.setMaxListeners(20); // Increase from default 10 to 20
          maxListenersSet = true;
        }
      } catch (e) {
        // Ignore errors (webContents might not be available yet)
      }
    };
    // Try to set max listeners when webview becomes ready
    wv.addEventListener("dom-ready", setMaxListenersOnce);
    wv.addEventListener("did-attach", setMaxListenersOnce);

    // Inject browser spoofing script as early as possible
    const injectSpoof = async () => {
      if (state.webviewPreload) {
        try {
          await wv.executeJavaScript(state.webviewPreload);
        } catch (e) {}
      }
    };

    // Inject on multiple events to ensure it runs before Snapchat's detection
    wv.addEventListener("did-start-loading", injectSpoof);
    wv.addEventListener("dom-ready", injectSpoof);
    wv.addEventListener("did-navigate", injectSpoof);
    wv.addEventListener("did-navigate-in-page", injectSpoof);

    // Check login status when webview finishes loading
    const checkLoginOnLoad = async () => {
      // Wait a bit for the page to fully render
      await new Promise(resolve => setTimeout(resolve, 2000));
      await updateSingleWebviewStatus(wv);
    };

    // Check login status when webview finishes loading or navigates
    wv.addEventListener("did-finish-load", checkLoginOnLoad);
    wv.addEventListener("did-navigate", checkLoginOnLoad);

    // Prevent chat links from opening new webviews - redirect to current webview instead
    wv.addEventListener("new-window", (event) => {
      event.preventDefault();
      // Navigate to the URL in the current webview instead of opening a popup
      wv.loadURL(event.url);
    });

    // Inject script to intercept link clicks and window.open calls
    const interceptLinksScript = `
      (function() {
        'use strict';
        
        // Override window.open to navigate in current window instead
        const originalWindowOpen = window.open;
        window.open = function(url, name, features) {
          if (url && typeof url === 'string') {
            // Navigate current window instead of opening new one
            window.location.href = url;
            return null;
          }
          return originalWindowOpen.apply(this, arguments);
        };
        
        // Intercept all link clicks
        document.addEventListener('click', function(e) {
          let target = e.target;
          
          // Find the anchor element (might be nested)
          while (target && target.tagName !== 'A' && target.parentElement) {
            target = target.parentElement;
          }
          
          if (target && target.tagName === 'A' && target.href) {
            const href = target.href;
            const targetAttr = target.getAttribute('target');
            
            // If link has target="_blank" or similar, prevent default and navigate in current window
            if (targetAttr === '_blank' || targetAttr === '_new' || targetAttr === 'blank') {
              e.preventDefault();
              e.stopPropagation();
              window.location.href = href;
              return false;
            }
          }
        }, true); // Use capture phase to catch early
        
        // Also intercept on anchor elements directly
        document.addEventListener('click', function(e) {
          if (e.target.tagName === 'A' && e.target.href) {
            const targetAttr = e.target.getAttribute('target');
            if (targetAttr === '_blank' || targetAttr === '_new' || targetAttr === 'blank') {
              e.preventDefault();
              e.stopPropagation();
              window.location.href = e.target.href;
              return false;
            }
          }
        });
      })();
    `;
    
    // Inject the script when webview is ready
    const injectLinkInterceptor = async () => {
      try {
        await wv.executeJavaScript(interceptLinksScript);
      } catch (e) {
        // Ignore errors (might fail if page isn't ready)
      }
    };
    
    // Inject on multiple events to ensure it runs
    wv.addEventListener("dom-ready", injectLinkInterceptor);
    wv.addEventListener("did-finish-load", injectLinkInterceptor);
    wv.addEventListener("did-navigate", injectLinkInterceptor);

    // Auto-refresh on crash
    wv.addEventListener("crashed", () => {
      console.log(`Webview ${t.idx} crashed, reloading...`);
      // Reload the webview after a short delay
      setTimeout(() => {
        try {
          if (wv && wv.getAttribute && wv.getAttribute("src")) {
            wv.reload();
          }
        } catch (e) {
          console.error(`Error reloading webview ${t.idx}:`, e);
        }
      }, 1000);
    });

    body.appendChild(wv);
  }

  return el("div", { class: state.fullscreenId === t.id ? "tile fullscreen" : "tile" }, [header, body]);
}

function renderMain(){
  const grid = el("div", { class: "grid" }, state.tiles.map(renderTile));
  const gridWrap = el("div", { class: state.fullscreenId ? "gridWrap fullscreenMode" : "gridWrap" }, [grid]);
  return el("div", { class: "container" }, [
    titlebar(),
    topbar(),
    el("div", { class: "mainArea" }, [gridWrap]),
    footer()
  ]);
}

function render(){
  if (!root) {
    console.error('Cannot render: root element not found');
    return;
  }
  
  try {
    root.innerHTML = "";
    const content = state.stage === "launch" ? renderLaunch() : renderMain();
    if (content) {
      root.appendChild(content);
    }
    
    // Update footer time after rendering
    if (state.stage === "main") {
      setTimeout(updateFooterTime, 0);
    }
  } catch (error) {
    console.error('Error in render function:', error);
    if (root) {
      root.innerHTML = '<div style="padding: 20px; color: #ff5f57;">Error rendering app: ' + error.message + '</div>';
    }
  }
}

// Function to inject CSS styles into a logged-in webview
async function injectLoggedInStyles(webview) {
  if (!webview) {
    return;
  }

  const cssStyles = `
    (function() {
      'use strict';
      
      // Check if styles already injected
      if (document.getElementById('snapify-logged-in-styles')) {
        return;
      }
      
      // Create style element
      const style = document.createElement('style');
      style.id = 'snapify-logged-in-styles';
      style.textContent = \`
        @media screen and (max-width: 850px) {
          .Fpg8t {
            grid-template-columns: 130px minmax(0, 1fr);
          }
        }
        
        .LNwMF {
          display: none;
        }
        
        @media screen and (max-width: 850px) {
          .BbZFb {
            display: flex;
          }
        }
        
        .mYSR9 {
          font-size: 12px;
        }
      \`;
      
      // Append to head
      if (document.head) {
        document.head.appendChild(style);
      } else {
        // If head doesn't exist yet, wait for it
        const observer = new MutationObserver((mutations, obs) => {
          if (document.head) {
            document.head.appendChild(style);
            obs.disconnect();
          }
        });
        observer.observe(document.documentElement, { childList: true });
      }
    })();
  `;

  try {
    await webview.executeJavaScript(cssStyles);
  } catch (error) {
    console.error('Failed to inject logged-in styles:', error);
  }
}

// Function to update status of a single webview and refresh the display
async function updateSingleWebviewStatus(webview) {
  if (!webview || state.stage !== "main") {
    return;
  }

  const webviewId = webview.getAttribute('data-id');
  if (!webviewId) {
    return;
  }

  const webviewTitle = webview.getAttribute('data-title') || `Webview ${webviewId}`;
  const isLoggedIn = await isWebviewLoggedIn(webview);
  
  // Find existing detail or create new one
  const existingIndex = state.loggedWebviews.details.findIndex(d => d.id === webviewId);
  const wasLoggedIn = existingIndex >= 0 ? state.loggedWebviews.details[existingIndex].loggedIn : false;
  
  if (existingIndex >= 0) {
    // Update existing detail
    state.loggedWebviews.details[existingIndex].loggedIn = isLoggedIn;
    state.loggedWebviews.details[existingIndex].title = webviewTitle;
  } else {
    // Add new detail
    state.loggedWebviews.details.push({
      id: webviewId,
      title: webviewTitle,
      loggedIn: isLoggedIn
    });
    // Initialize sent photo count for new webview
    if (!state.sentPhotoCounts[webviewId]) {
      state.sentPhotoCounts[webviewId] = 0;
    }
  }
  
  // Update count based on status change
  if (isLoggedIn && !wasLoggedIn) {
    state.loggedWebviews.count++;
  } else if (!isLoggedIn && wasLoggedIn) {
    state.loggedWebviews.count = Math.max(0, state.loggedWebviews.count - 1);
  }
  
  // Inject CSS styles whenever webview is logged in (handles initial load and page reloads)
  if (isLoggedIn) {
    await injectLoggedInStyles(webview);
  }
  
  // Ensure total matches actual webview count
  const allWebviews = Array.from(document.querySelectorAll('webview[data-id]'));
  state.loggedWebviews.total = allWebviews.length;
  
  updateLoggedDisplay();
}

// Function to check all logged webviews and update display
async function checkLoggedWebviews() {
  if (state.stage !== "main" || !state.tiles || state.tiles.length === 0) {
    return;
  }

  const allWebviews = Array.from(document.querySelectorAll('webview[data-id]'));
  if (allWebviews.length === 0) {
    state.loggedWebviews = { count: 0, total: 0, details: [] };
    updateLoggedDisplay();
    return;
  }

  state.loggedWebviews.total = allWebviews.length;
  state.loggedWebviews.count = 0;
  state.loggedWebviews.details = [];

  for (const wv of allWebviews) {
    const webviewId = wv.getAttribute('data-id');
    const webviewTitle = wv.getAttribute('data-title') || `Webview ${webviewId}`;
    const isLoggedIn = await isWebviewLoggedIn(wv);
    
    if (isLoggedIn) {
      state.loggedWebviews.count++;
      // Inject CSS styles for logged-in webviews
      await injectLoggedInStyles(wv);
    }
    
    state.loggedWebviews.details.push({
      id: webviewId,
      title: webviewTitle,
      loggedIn: isLoggedIn
    });
    // Initialize sent photo count for new webview
    if (!state.sentPhotoCounts[webviewId]) {
      state.sentPhotoCounts[webviewId] = 0;
    }
  }

  updateLoggedDisplay();
  
  console.log(`Logged webviews: ${state.loggedWebviews.count}/${state.loggedWebviews.total}`);
  console.log('Details:', state.loggedWebviews.details);
}

// Update the logged webview display
function updateLoggedDisplay() {
  const loggedCountEl = document.getElementById('loggedCount');
  if (loggedCountEl) {
    loggedCountEl.textContent = `${state.loggedWebviews.count || 0}/${state.loggedWebviews.total || 0}`;
  }
  updateSentPhotoCountsDisplay();
}

// Update sent photo counts display
function updateSentPhotoCountsDisplay() {
  const displayEl = document.getElementById('sentPhotoCountsDisplay');
  if (!displayEl) {
    return;
  }
  
  // Get logged-in webviews with their sent photo counts
  const loggedInDetails = state.loggedWebviews.details.filter(d => d.loggedIn);
  
  if (loggedInDetails.length === 0) {
    displayEl.innerHTML = '';
    return;
  }
  
  // Create display for each logged-in webview
  const counts = loggedInDetails.map(detail => {
    const count = state.sentPhotoCounts[detail.id] || 0;
    // Replace "Snapchat" with "S" in the title for shorter display
    const shortTitle = detail.title.replace(/Snapchat/gi, 'S');
    return `${shortTitle}: ${count}`;
  }).join(' | ');
  
  displayEl.innerHTML = `<span class="sentPhotoLabel">Sent:</span> <span class="sentPhotoCounts">${counts}</span>`;
}

// Clear all cookies and data from all webviews
async function clearAllWebviewData() {
  if (state.stage !== "main" || !state.tiles || state.tiles.length === 0) {
    showToast('No webviews to clear', 'error');
    return;
  }

  try {
    showToast('Clearing all cookies and data...', 'info');
    
    // Stop 24/7 auto send if active
    if (autoSend24_7.isActive) {
      await stop24_7AutoSend();
    }
    
    // Get all partitions from tiles
    const partitions = state.tiles.map(tile => tile.partition);
    
    // Clear session for each partition in parallel
    const clearPromises = partitions.map(partition => 
      window.snapify.clearSession(partition).catch(err => {
        console.error(`Failed to clear session for ${partition}:`, err);
        return { ok: false, error: err };
      })
    );
    
    const results = await Promise.all(clearPromises);
    
    // Check if any failed
    const failed = results.filter(r => !r || !r.ok);
    if (failed.length > 0) {
      console.warn('Some sessions failed to clear:', failed);
    }
    
    // Wait a bit to ensure storage is cleared
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Reload all webviews
    const allWebviews = Array.from(document.querySelectorAll('webview[data-id]'));
    for (const wv of allWebviews) {
      try {
        if (wv && wv.reload) {
          wv.reload();
        }
      } catch (error) {
        console.error('Failed to reload webview:', error);
      }
    }
    
    // Reset logged-in status
    state.loggedWebviews.count = 0;
    state.loggedWebviews.details = [];
    // Reset sent photo counts
    state.sentPhotoCounts = {};
    updateLoggedDisplay();
    
    showToast('All cookies and data cleared. Webviews reloaded.', 'success');
    
    // Re-check logged status after a delay to allow webviews to load
    setTimeout(() => {
      checkLoggedWebviews();
    }, 3000);
    
  } catch (error) {
    console.error('Error clearing webview data:', error);
    showToast('Failed to clear cookies and data', 'error');
  }
}

// Helper function to check if a webview is logged in
// Checks for the user settings button (class="D8ovh" id="downshift-0-toggle-button")
async function isWebviewLoggedIn(webview) {
  try {
    if (!webview || !webview.getURL) {
      return false;
    }
    
    // Check URL - if it's on login page, not logged in
    const url = webview.getURL();
    if (!url || url.includes('/login') || url.includes('/accounts/login') || url.includes('/accounts/signup')) {
      return false;
    }
    
    // Wait for page to be ready
    if (webview.isLoading()) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Check for the user settings button (class="D8ovh" id="downshift-0-toggle-button")
    const checkScript = `
      (function() {
        try {
          // Check if we're on login page
          if (window.location.href.includes('/login') || window.location.href.includes('/accounts/login')) {
            return false;
          }
          
          // Look for the user settings button
          const settingsButton = document.querySelector('button.D8ovh#downshift-0-toggle-button');
          
          return settingsButton && settingsButton.offsetParent !== null;
        } catch (e) {
          return false;
        }
      })();
    `;
    
    const isLoggedIn = await webview.executeJavaScript(checkScript).catch(() => false);
    return !!isLoggedIn;
  } catch (error) {
    return false;
  }
}

// Listen for add friends requests from friends window
function setupAddFriendsListener() {
  if (!window.snapify) {
    // Retry after a short delay if snapify isn't ready yet
    setTimeout(setupAddFriendsListener, 100);
    return;
  }
  
  // Set up listener for add friends requests
  if (window.snapify.onAddFriendsRequest) {
    window.snapify.onAddFriendsRequest(async (usernames, delayMs) => {
      if (!usernames || !Array.isArray(usernames) || usernames.length === 0) return;
      
      // Get the add friend script
      const script = await window.snapify.getAddFriendScript().catch(() => null);
      if (!script) {
        console.error('Failed to get add friend script');
        return;
      }
      
      // Get all active webviews
      const allWebviews = Array.from(document.querySelectorAll('webview[data-id]'));
      if (allWebviews.length === 0) {
        console.warn('No webviews found');
        return;
      }
      
      // Filter to only logged-in webviews
      const loggedInWebviews = [];
      for (const wv of allWebviews) {
        const isLoggedIn = await isWebviewLoggedIn(wv);
        if (isLoggedIn) {
          loggedInWebviews.push(wv);
        }
      }
      
      if (loggedInWebviews.length === 0) {
        console.warn('No logged-in webviews found. Please log in to at least one webview before adding friends.');
        if (window.snapify && typeof window.snapify.sendAddFriendProgress === 'function') {
          window.snapify.sendAddFriendProgress({ 
            type: 'finished',
            error: 'No logged-in webviews found'
          });
        }
        return;
      }
      
      console.log(`Found ${loggedInWebviews.length} logged-in webview(s). Processing ${usernames.length} usernames.`);
      
      // Send progress: started (only logged-in webviews)
      if (window.snapify && typeof window.snapify.sendAddFriendProgress === 'function') {
        window.snapify.sendAddFriendProgress({ 
          type: 'started', 
          total: usernames.length, 
          webviewCount: loggedInWebviews.length 
        });
      }
      
      // Add friends to each logged-in webview sequentially
      for (let usernameIndex = 0; usernameIndex < usernames.length; usernameIndex++) {
        const username = usernames[usernameIndex];
        if (!username || !username.trim()) continue;
        
        for (let wvIndex = 0; wvIndex < loggedInWebviews.length; wvIndex++) {
          const wv = loggedInWebviews[wvIndex];
          try {
            const webviewId = wv.getAttribute('data-id');
            const webviewTitle = wv.getAttribute('data-title') || `Webview ${webviewId}`;
            
            // Send progress: processing
            if (window.snapify && typeof window.snapify.sendAddFriendProgress === 'function') {
              window.snapify.sendAddFriendProgress({
                type: 'processing',
                username: username,
                usernameIndex: usernameIndex,
                webviewId: webviewId,
                webviewTitle: webviewTitle,
                webviewIndex: wvIndex
              });
            }
            
            console.log(`Adding friend "${username}" to webview ${webviewId}...`);
            
            // Execute the script in the webview - script is a function, so we call it
            const result = await wv.executeJavaScript(`(${script})("${username.replace(/"/g, '\\"').replace(/'/g, "\\'")}", ${delayMs || 0})`);
            
            // Send progress: result
            if (window.snapify && typeof window.snapify.sendAddFriendProgress === 'function') {
              if (result && result.success) {
                const status = result.status || 'success';
                if (status === 'already_added') {
                  window.snapify.sendAddFriendProgress({
                    type: 'already_added',
                    username: username,
                    usernameIndex: usernameIndex,
                    webviewId: webviewId,
                    webviewTitle: webviewTitle,
                    webviewIndex: wvIndex,
                    nickname: result.nickname || username
                  });
                  console.log(`User "${username}" already added in ${webviewTitle}`);
                } else {
                  window.snapify.sendAddFriendProgress({
                    type: 'success',
                    username: username,
                    usernameIndex: usernameIndex,
                    webviewId: webviewId,
                    webviewTitle: webviewTitle,
                    webviewIndex: wvIndex,
                    nickname: result.nickname || username
                  });
                  console.log(`Successfully added "${username}" to ${webviewTitle}`);
                }
              } else {
                const status = result?.status || 'error';
                if (status === 'not_found') {
                  window.snapify.sendAddFriendProgress({
                    type: 'not_found',
                    username: username,
                    usernameIndex: usernameIndex,
                    webviewId: webviewId,
                    webviewTitle: webviewTitle,
                    webviewIndex: wvIndex,
                    error: result?.error || 'User not found'
                  });
                  console.warn(`User "${username}" not found in ${webviewTitle}:`, result?.error || 'User not found');
                } else {
                  window.snapify.sendAddFriendProgress({
                    type: 'error',
                    username: username,
                    usernameIndex: usernameIndex,
                    webviewId: webviewId,
                    webviewTitle: webviewTitle,
                    webviewIndex: wvIndex,
                    error: result?.error || 'Unknown error'
                  });
                  console.error(`Failed to add "${username}" to ${webviewTitle}:`, result?.error || 'Unknown error');
                }
              }
            }
            
            // Wait between webviews
            await new Promise(resolve => setTimeout(resolve, 1000));
          } catch (error) {
            // Send progress: error
            if (window.snapify && typeof window.snapify.sendAddFriendProgress === 'function') {
              window.snapify.sendAddFriendProgress({
                type: 'error',
                username: username,
                usernameIndex: usernameIndex,
                webviewId: wv.getAttribute('data-id'),
                webviewTitle: wv.getAttribute('data-title') || `Webview ${wv.getAttribute('data-id')}`,
                webviewIndex: wvIndex,
                error: error.message || String(error)
              });
            }
            console.error(`Error adding friend "${username}" to webview:`, error);
          }
        }
        
        // Wait between usernames
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      
      // Send progress: finished
      if (window.snapify && typeof window.snapify.sendAddFriendProgress === 'function') {
        window.snapify.sendAddFriendProgress({ type: 'finished' });
      }
      
      console.log('Finished adding friends');
    });
  }
}


// Friend selection modal state
let friendSelectionModal = null;
let selectedFriends = [];

// 24/7 auto send state
let autoSend24_7 = {
  isActive: false,
  intervalId: null,
  selectedFriends: [],
  delayMs: 0,
  isSending: false,
  progressListener: false
};

// Show friend selection modal
async function showFriendSelectionModal() {
  // Get friends list from storage (loaded users)
  const friendsList = await window.snapify.getFriendsListStorage().catch(() => []);
  
  if (friendsList.length === 0) {
    showToast('No friends found. Please load friends from the Add Friends window first.', 'error');
    return;
  }

  // Start with no friends selected - user must select manually
  selectedFriends = [];

  // Create modal overlay
  const overlay = el("div", { 
    class: "friend-selection-overlay",
    onclick: (e) => {
      if (e.target === overlay) {
        closeFriendSelectionModal();
      }
    }
  });

  // Create modal content
  const modal = el("div", { class: "friend-selection-modal" });
  
  // Header
  const header = el("div", { class: "friend-selection-header" }, [
    el("div", { class: "friend-selection-title" }, ["Select Friends to Send Photos"]),
    el("button", { 
      class: "friend-selection-close",
      onclick: closeFriendSelectionModal
    }, ["×"])
  ]);

  // Search bar with select all toggle
  const searchContainer = el("div", { class: "friend-selection-search" }, [
    el("div", { 
      style: "display: flex; gap: 12px; align-items: center;"
    }, [
      el("input", { 
        type: "text",
        class: "friend-selection-search-input",
        placeholder: "Search friends...",
        style: "flex: 1;",
        oninput: (e) => filterFriends(e.target.value)
      }),
      el("button", {
        class: "btn",
        style: "padding: 8px 16px; font-size: 12px; min-width: auto;",
        id: "selectAllBtn",
        onclick: () => {
          const searchInput = modal.querySelector('.friend-selection-search-input');
          const filterText = searchInput ? searchInput.value : '';
          const allFiltered = friendsList.filter(friend => 
            !filterText || friend.toLowerCase().includes(filterText.toLowerCase())
          );
          
          const allSelected = allFiltered.length > 0 && allFiltered.every(f => selectedFriends.includes(f));
          
          if (allSelected) {
            // Deselect all filtered friends
            selectedFriends = selectedFriends.filter(f => !allFiltered.includes(f));
          } else {
            // Select all filtered friends
            allFiltered.forEach(friend => {
              if (!selectedFriends.includes(friend)) {
                selectedFriends.push(friend);
              }
            });
          }
          
          renderFriendsList(filterText);
          updateSendButton();
          updateSelectAllButton();
        }
      }, ["Select All"])
    ])
  ]);
  
  function updateSelectAllButton() {
    const selectAllBtn = document.getElementById('selectAllBtn');
    if (!selectAllBtn) return;
    
    const searchInput = modal.querySelector('.friend-selection-search-input');
    const filterText = searchInput ? searchInput.value : '';
    const allFiltered = friendsList.filter(friend => 
      !filterText || friend.toLowerCase().includes(filterText.toLowerCase())
    );
    const allSelected = allFiltered.length > 0 && allFiltered.every(f => selectedFriends.includes(f));
    
    // Update button text - textContent works better than innerHTML for buttons
    selectAllBtn.textContent = allSelected ? 'Deselect All' : 'Select All';
  }

  // Friends list container
  const friendsListContainer = el("div", { class: "friend-selection-list" });
  
  // Render friends list
  function renderFriendsList(filterText = '') {
    friendsListContainer.innerHTML = '';
    const filtered = friendsList.filter(friend => 
      !filterText || friend.toLowerCase().includes(filterText.toLowerCase())
    );
    
    if (filtered.length === 0) {
      friendsListContainer.appendChild(
        el("div", { class: "friend-selection-empty" }, ["No friends found"])
      );
      return;
    }

    filtered.forEach(friend => {
      const isSelected = selectedFriends.includes(friend);
      const checkbox = el("input", {
        type: "checkbox",
        class: "friend-selection-checkbox",
        onchange: (e) => {
          if (e.target.checked) {
            if (!selectedFriends.includes(friend)) {
              selectedFriends.push(friend);
            }
          } else {
            selectedFriends = selectedFriends.filter(f => f !== friend);
          }
          updateSendButton();
          updateSelectAllButton();
        }
      });
      // Set checked property directly (not just attribute)
      checkbox.checked = isSelected;
      
      const friendItem = el("div", { class: "friend-selection-item" }, [
        el("label", { class: "friend-selection-checkbox-label" }, [
          checkbox,
          el("span", { class: "friend-selection-name" }, [friend])
        ])
      ]);
      friendsListContainer.appendChild(friendItem);
    });
  }

  // Filter function
  function filterFriends(filterText) {
    renderFriendsList(filterText);
    updateSelectAllButton();
  }

  // Load current delay setting
  let currentDelayMs = 0;
  async function loadDelaySetting() {
    try {
      currentDelayMs = await window.snapify.getDelayMs().catch(() => 0);
      currentDelayMs = Math.max(0, Math.min(50, Number(currentDelayMs) || 0));
      const slider = document.getElementById('photoSendDelaySlider');
      const label = document.getElementById('photoSendDelayLabel');
      if (slider) slider.value = currentDelayMs;
      if (label) label.textContent = `${currentDelayMs}ms`;
    } catch (e) {
      console.warn('Failed to load delay setting:', e);
    }
  }

  async function saveDelaySetting(value) {
    try {
      const delay = Math.max(0, Math.min(50, Number(value) || 0));
      await window.snapify.setDelayMs(delay);
      currentDelayMs = delay;
      const label = document.getElementById('photoSendDelayLabel');
      if (label) label.textContent = `${delay}ms`;
    } catch (e) {
      console.warn('Failed to save delay setting:', e);
    }
  }

  // Delay slider container
  const delaySliderContainer = el("div", { class: "friend-selection-delay-container" }, [
    el("label", { 
      class: "friend-selection-delay-label",
      for: "photoSendDelaySlider"
    }, ["Delay:"]),
    el("input", {
      type: "range",
      id: "photoSendDelaySlider",
      class: "friend-selection-delay-slider",
      min: "0",
      max: "50",
      value: "0",
      oninput: async (e) => {
        const value = parseInt(e.target.value);
        await saveDelaySetting(value);
      }
    }),
    el("span", {
      id: "photoSendDelayLabel",
      class: "friend-selection-delay-value"
    }, ["0ms"])
  ]);

  // Footer with buttons
  const footerButtons = el("div", { class: "friend-selection-footer-buttons" }, [
    el("button", {
      class: "btn friend-selection-cancel",
      onclick: closeFriendSelectionModal
    }, ["Cancel"]),
    el("button", {
      class: "btn friend-selection-send",
      id: "friendSelectionSendBtn",
      onclick: () => {
        if (selectedFriends.length === 0) {
          showToast('Please select at least one friend', 'error');
          return;
        }
        // Capture selectedFriends before closing modal
        // Auto-sending will work 24/7 automatically
        const friendsToSend = [...selectedFriends]; // Create a copy
        closeFriendSelectionModal();
        proceedWithPhotoSend(friendsToSend);
      }
    }, ["Send"])
  ]);

  const footer = el("div", { class: "friend-selection-footer" }, [
    delaySliderContainer,
    footerButtons
  ]);

  function updateSendButton() {
    const sendBtn = document.getElementById('friendSelectionSendBtn');
    if (sendBtn) {
      sendBtn.textContent = selectedFriends.length > 0 
        ? `Send (${selectedFriends.length})` 
        : 'Send';
      sendBtn.disabled = selectedFriends.length === 0;
    }
    updateSelectAllButton();
  }

  // Assemble modal
  modal.appendChild(header);
  modal.appendChild(searchContainer);
  modal.appendChild(friendsListContainer);
  modal.appendChild(footer);
  overlay.appendChild(modal);
  
  // Add to DOM
  document.body.appendChild(overlay);
  friendSelectionModal = overlay;
  
  // Initial render
  renderFriendsList();
  updateSendButton();
  updateSelectAllButton();
  
  // Load delay setting
  loadDelaySetting();
  
  // Focus search input
  setTimeout(() => {
    const searchInput = modal.querySelector('.friend-selection-search-input');
    if (searchInput) searchInput.focus();
  }, 100);
}

function closeFriendSelectionModal() {
  if (friendSelectionModal) {
    friendSelectionModal.remove();
    friendSelectionModal = null;
  }
  // Don't reset selectedFriends here - it will be reset when modal opens again
  // This allows proceedWithPhotoSend to access the selected friends
}

async function proceedWithPhotoSend(selectedFriends) {
  if (state.stage !== "main" || !state.tiles || state.tiles.length === 0) {
    return;
  }

  // Get delay setting
  const delayMs = await window.snapify.getDelayMs().catch(() => 5000);
  
  // Start 24/7 mode
  start24_7AutoSend(selectedFriends, delayMs);
}

// Start 24/7 auto send - runs independently in each webview
async function start24_7AutoSend(selectedFriends, delayMs) {
  // Stop any existing 24/7 sending
  stop24_7AutoSend();
  
  // Focus the window to ensure webviews are active (especially when scrolled out of viewport)
  // This prevents Electron from throttling JavaScript execution in background webviews
  try {
    if (window.snapify && window.snapify.focusWindow) {
      window.snapify.focusWindow();
    }
  } catch (e) {
    console.warn('Failed to focus window:', e);
  }
  
  // Store state
  autoSend24_7.isActive = true;
  autoSend24_7.selectedFriends = [...selectedFriends];
  autoSend24_7.delayMs = delayMs;
  
  // Show stop button in topbar
  updateTopbar();
  
  // Get the photo send script
  const script = await window.snapify.getPhotoSendScript().catch(() => null);
  if (!script) {
    showToast('Failed to load photo send script.', 'error');
    autoSend24_7.isActive = false;
    return;
  }
  
  // Get all logged-in webviews
  const allWebviews = Array.from(document.querySelectorAll('webview[data-id]'));
  const loggedInWebviews = [];
  for (const wv of allWebviews) {
    if (await isWebviewLoggedIn(wv)) {
      loggedInWebviews.push(wv);
    }
  }
  
  if (loggedInWebviews.length === 0) {
    showToast('No logged-in webviews found.', 'error');
    autoSend24_7.isActive = false;
    return;
  }
  
  // Get images
  const imagesBase64 = await window.snapify.getImagesBase64().catch(() => []);
  const imagesBase64Json = imagesBase64 && Array.isArray(imagesBase64) && imagesBase64.length > 0 
    ? JSON.stringify(imagesBase64) 
    : '[]';
  const selectedFriendsJson = selectedFriends && Array.isArray(selectedFriends) && selectedFriends.length > 0
    ? JSON.stringify(selectedFriends)
    : 'null';
  
    // Inject 24/7 script into each webview independently
    // Each webview will run its own loop without waiting for others
    const perWebview24_7Script = `
      (function() {
        'use strict';
        
        // Stop any existing 24/7 loop
        if (window.__snapify24_7Interval) {
          clearInterval(window.__snapify24_7Interval);
          window.__snapify24_7Interval = null;
        }
        if (window.__snapify24_7IsRunning) {
          window.__snapify24_7IsRunning = false;
        }
        
        const imagesBase64 = ${imagesBase64Json};
        const selectedFriends = ${selectedFriendsJson};
        const photoSendScript = (${script});
        const delayMs = ${delayMs || 0}; // Delay between rounds in milliseconds
        
        let isRunning = false;
        let roundNumber = 0;
        let consecutiveFailures = 0; // Track consecutive rate limit failures
        let backoffDelay = 0; // Current backoff delay in ms
        window.__snapify24_7IsRunning = true;
        
        // Precise delay function that ensures actual elapsed time
        // Fixed: Store timer ID to prevent accumulation
        const preciseDelay = (ms) => {
          return new Promise((resolve) => {
            // Clear any existing timer for this delay
            if (window.__snapifyPreciseDelayTimer) {
              clearTimeout(window.__snapifyPreciseDelayTimer);
            }
            
            const startTime = performance.now();
            const checkDelay = () => {
              const elapsed = performance.now() - startTime;
              if (elapsed >= ms) {
                window.__snapifyPreciseDelayTimer = null;
                resolve();
              } else {
                window.__snapifyPreciseDelayTimer = setTimeout(checkDelay, Math.max(1, ms - elapsed));
              }
            };
            checkDelay();
          });
        };
        
        // Prevent throttling by keeping page active
        // Use requestAnimationFrame to keep the page active even when scrolled out of viewport
        function keepPageActive() {
          if (!window.__snapify24_7IsRunning) return;
          requestAnimationFrame(() => {
            if (window.__snapify24_7IsRunning) {
              // Clear previous timeout to prevent timer accumulation
              if (window.__snapifyRafId) clearTimeout(window.__snapifyRafId);
              window.__snapifyRafId = setTimeout(keepPageActive, 100);
            }
          });
        }
        keepPageActive();
        
        async function runPhotoSendRound() {
          // Skip if already running or stopped
          if (isRunning || !window.__snapify24_7IsRunning) {
            return;
          }
          
          isRunning = true;
          roundNumber++;
          
          try {
            // Execute the photo send script with delayMs parameter
            // Script waits for modal to close after clicking send, then returns immediately
            // Next round starts immediately after modal closes (no waiting for success message)
            const result = await photoSendScript(imagesBase64, selectedFriends, delayMs);
            
            // Check if rate limited (modal didn't close within timeout)
            const isRateLimited = result && !result.success && result.rateLimited;
            
            if (isRateLimited) {
              // Rate limit detected - increment failure count
              consecutiveFailures++;
              // Exponential backoff: 1s, 2s, 4s, 8s, 16s (max 16s)
              backoffDelay = Math.min(1000 * Math.pow(2, consecutiveFailures - 1), 16000);
              console.log(\`Rate limit detected. Waiting \${backoffDelay}ms before retry (failure #\${consecutiveFailures})\`);
            } else {
              // Success - reset backoff
              if (result && result.success && result.sentCount) {
                window.__snapifySentPhotoCount = (window.__snapifySentPhotoCount || 0) + result.sentCount;
              }
              consecutiveFailures = 0;
              backoffDelay = 1000; // 1 second delay after round completes
            }
            
            // Start next round after backoff delay (if any)
            isRunning = false;
            
            // If still active, wait for precise delay then start next round
            if (window.__snapify24_7IsRunning && backoffDelay > 0) {
              await preciseDelay(backoffDelay);
              if (window.__snapify24_7IsRunning) {
                runPhotoSendRound();
              }
            } else if (window.__snapify24_7IsRunning) {
              runPhotoSendRound();
            }
          } catch (error) {
            console.error('24/7 auto send error:', error);
            // Treat errors as rate limits
            consecutiveFailures++;
            backoffDelay = Math.min(1000 * Math.pow(2, consecutiveFailures - 1), 16000);
            isRunning = false;
            if (window.__snapify24_7IsRunning && backoffDelay > 0) {
              await preciseDelay(backoffDelay);
              if (window.__snapify24_7IsRunning) {
                runPhotoSendRound();
              }
            } else if (window.__snapify24_7IsRunning) {
              runPhotoSendRound();
            }
          }
        }
        
        // Start the first round immediately
        runPhotoSendRound();
      })();
    `;
  
  // Inject script into each webview
  for (const wv of loggedInWebviews) {
    try {
      const webviewId = wv.getAttribute('data-id');
      // Initialize sent photo count for this webview
      if (!state.sentPhotoCounts[webviewId]) {
        state.sentPhotoCounts[webviewId] = 0;
      }
      await wv.executeJavaScript(perWebview24_7Script);
    } catch (error) {
      console.error(`Failed to start 24/7 in webview ${wv.getAttribute('data-id')}:`, error);
    }
  }
  
  // Start polling for sent photo counts
  startSentPhotoCountPolling();
  
  showToast(`24/7 auto send started in ${loggedInWebviews.length} webview(s). Each webview runs independently.`, 'success');
}

// Poll webviews for sent photo counts
let sentPhotoCountPollInterval = null;
function startSentPhotoCountPolling() {
  // Clear existing interval if any
  if (sentPhotoCountPollInterval) {
    clearInterval(sentPhotoCountPollInterval);
  }
  
  // Poll every 2 seconds
  sentPhotoCountPollInterval = setInterval(async () => {
    if (!autoSend24_7.isActive || state.stage !== "main") {
      if (sentPhotoCountPollInterval) {
        clearInterval(sentPhotoCountPollInterval);
        sentPhotoCountPollInterval = null;
      }
      return;
    }
    
    const allWebviews = Array.from(document.querySelectorAll('webview[data-id]'));
    for (const wv of allWebviews) {
      const webviewId = wv.getAttribute('data-id');
      if (!webviewId) continue;
      
      try {
        // Get sent photo count from webview
        const count = await wv.executeJavaScript(`
          (function() {
            return window.__snapifySentPhotoCount || 0;
          })();
        `).catch(() => 0);
        
        // Update state if count changed
        if (state.sentPhotoCounts[webviewId] !== count) {
          state.sentPhotoCounts[webviewId] = count;
          updateSentPhotoCountsDisplay();
        }
      } catch (error) {
        // Ignore errors (webview might not be ready)
      }
    }
  }, 2000);
}

function stopSentPhotoCountPolling() {
  if (sentPhotoCountPollInterval) {
    clearInterval(sentPhotoCountPollInterval);
    sentPhotoCountPollInterval = null;
  }
}

// Stop 24/7 auto send
async function stop24_7AutoSend() {
  // Check if it was actually active before stopping
  const wasActive = autoSend24_7.isActive;
  
  if (autoSend24_7.intervalId) {
    clearInterval(autoSend24_7.intervalId);
    autoSend24_7.intervalId = null;
  }
  
  // Stop polling for sent photo counts
  stopSentPhotoCountPolling();
  
  autoSend24_7.isActive = false;
  autoSend24_7.isSending = false;
  autoSend24_7.selectedFriends = [];
  autoSend24_7.delayMs = 0;
  autoSend24_7.progressListener = false;
  
  // Stop 24/7 loops in all webviews
  const allWebviews = Array.from(document.querySelectorAll('webview[data-id]'));
  const stopScript = `
    (function() {
      if (window.__snapify24_7Interval) {
        clearInterval(window.__snapify24_7Interval);
        window.__snapify24_7Interval = null;
      }
      window.__snapify24_7IsRunning = false;
      // Clean up any animation frames used to keep page active
      if (window.__snapifyRafId) {
        clearTimeout(window.__snapifyRafId);
        window.__snapifyRafId = null;
      }
      // Clean up precise delay timer
      if (window.__snapifyPreciseDelayTimer) {
        clearTimeout(window.__snapifyPreciseDelayTimer);
        window.__snapifyPreciseDelayTimer = null;
      }
    })();
  `;
  
  for (const wv of allWebviews) {
    try {
      await wv.executeJavaScript(stopScript);
    } catch (error) {
      // Ignore errors (webview might not be ready)
    }
  }
  
  // Hide stop button in topbar
  updateTopbar();
  
  // Only show toast if it was actually active
  if (wasActive) {
    showToast('24/7 auto send stopped.', 'info');
  }
}

// Start auto photo send workflow
async function startAutoPhotoSend() {
  if (state.stage !== "main" || !state.tiles || state.tiles.length === 0) {
    return;
  }

  // Show friend selection modal
  await showFriendSelectionModal();
}


// Update footer time display
function updateFooterTime() {
  const timeElement = document.getElementById('footerTime');
  if (timeElement) {
    const now = new Date();
    // Format: Full date with timezone (e.g., "2024-01-15 14:30:45 PST")
    const dateString = now.toLocaleDateString('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }); // en-CA gives YYYY-MM-DD format
    // 12-hour time with AM/PM (e.g., "2:30:45 PM")
    const timeString = now.toLocaleTimeString('en-US', {
      hour12: true,
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit'
    });
    // Get timezone abbreviation
    const timeZoneParts = Intl.DateTimeFormat('en-US', {
      timeZoneName: 'short'
    }).formatToParts(now);
    const timeZone = timeZoneParts.find(part => part.type === 'timeZoneName')?.value || '';
    
    timeElement.textContent = `${dateString} ${timeString} ${timeZone}`;
  }
}

// Initialize app when DOM is ready
function init() {
  // Get root element
  root = document.getElementById("root");
  
  // Check if root element exists
  if (!root) {
    console.error('Root element not found! Make sure index.html has <div id="root"></div>');
    // Retry after a short delay
    setTimeout(init, 100);
    return;
  }
  
  // Set up listeners (non-blocking, they will retry if snapify isn't ready)
  setupAddFriendsListener();
  // Note: Photo sending now only uses 24/7 mode, no separate listener needed
  
  // Initial render (doesn't require snapify API)
  try {
    render();
  } catch (error) {
    console.error('Error during initial render:', error);
    root.innerHTML = '<div style="padding: 20px; color: #ff5f57;">Error loading app: ' + error.message + '</div>';
    return;
  }
  
  // Load saved session count if snapify is available (non-blocking)
  if (window.snapify) {
    window.snapify.getSessionCount().then(count => {
      if (count && count > 0) {
        state.count = count;
        // Re-render with updated count
        render();
      }
    }).catch(() => {
      // Ignore errors, use default
    });
  }
  
  // Update time immediately and then every second
  updateFooterTime();
  setInterval(updateFooterTime, 1000);
}

// Wait for DOM to be ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  // DOM is already ready
  init();
}
