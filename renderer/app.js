const root = document.getElementById("root");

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
  loggedWebviews: { count: 0, total: 0, details: [] } // Track logged webview info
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
  const loggedInfo = el("div", { class: "loggedInfo" }, [
    el("span", { class: "loggedLabel" }, ["Logged: "]),
    el("span", { class: "loggedCount", id: "loggedCount" }, [
      `${state.loggedWebviews.count || 0}/${state.loggedWebviews.total || 0}`
    ])
  ]);

  return el("div", { class: "topbar" }, [
    loggedInfo,
    el("button", { class: "btn", onclick: checkLoggedWebviews }, ["Refresh Status"]),
    el("button", { class: "btn", onclick: () => window.snapify.openFriendsWindow() }, ["Add Friends"]),
    el("button", { class: "btn", onclick: () => window.snapify.openSendWindow() }, ["Send Messages"]),
    el("button", { class: "btn", onclick: startAutoPhotoSend }, ["Auto Photo Send"]),
    el("button", { class: "btn", onclick: () => window.snapify.openProxyWindow(state.count || 1) }, ["Proxy Settings"]),
  ]);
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
  root.innerHTML = "";
  root.appendChild(state.stage === "launch" ? renderLaunch() : renderMain());
  // Update footer time after rendering
  if (state.stage === "main") {
    setTimeout(updateFooterTime, 0);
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
  }
  
  // Update count based on status change
  if (isLoggedIn && !wasLoggedIn) {
    state.loggedWebviews.count++;
  } else if (!isLoggedIn && wasLoggedIn) {
    state.loggedWebviews.count = Math.max(0, state.loggedWebviews.count - 1);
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
    }
    
    state.loggedWebviews.details.push({
      id: webviewId,
      title: webviewTitle,
      loggedIn: isLoggedIn
    });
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

// Listen for send messages requests from friends window
function setupSendMessagesListener() {
  if (!window.snapify) {
    // Retry after a short delay if snapify isn't ready yet
    setTimeout(setupSendMessagesListener, 100);
    return;
  }
  
  // Set up listener for send messages requests
  if (window.snapify.onSendMessagesRequest) {
    window.snapify.onSendMessagesRequest(async (messageText, imageFiles, delayMs) => {
      if (!messageText && (!imageFiles || imageFiles.length === 0)) return;
      
      // Get the send message script
      const script = await window.snapify.getSendMessageScript().catch(() => null);
      if (!script) {
        console.error('Failed to get send message script');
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
        console.warn('No logged-in webviews found. Please log in to at least one webview before sending messages.');
        if (window.snapify && typeof window.snapify.sendMessageProgress === 'function') {
          window.snapify.sendMessageProgress({ 
            type: 'finished',
            error: 'No logged-in webviews found'
          });
        }
        return;
      }
      
      console.log(`Found ${loggedInWebviews.length} logged-in webview(s). Sending messages.`);
      
      // Send progress: started
      if (window.snapify && typeof window.snapify.sendMessageProgress === 'function') {
        window.snapify.sendMessageProgress({ 
          type: 'started', 
          webviewCount: loggedInWebviews.length 
        });
      }
      
      // Aggregate results from all webviews
      let totalFriends = 0;
      let successCount = 0;
      let errorCount = 0;
      let hasSuccess = false;
      
      // Send messages to each logged-in webview sequentially
      for (let wvIndex = 0; wvIndex < loggedInWebviews.length; wvIndex++) {
        const wv = loggedInWebviews[wvIndex];
        try {
          const webviewId = wv.getAttribute('data-id');
          const webviewTitle = wv.getAttribute('data-title') || `Webview ${webviewId}`;
          
          // Send progress: processing
          if (window.snapify && typeof window.snapify.sendMessageProgress === 'function') {
            window.snapify.sendMessageProgress({
              type: 'processing',
              webviewId: webviewId,
              webviewTitle: webviewTitle,
              webviewIndex: wvIndex
            });
          }
          
          console.log(`Sending messages to webview ${webviewId}...`);
          
          // Prepare imageFilesBase64 array - need to pass base64 strings
          const imageFilesBase64 = imageFiles || [];
          
          // Escape messageText for JavaScript
          const escapedMessageText = (messageText || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r');
          
          // Convert imageFilesBase64 to JSON string - JSON.stringify already handles escaping
          const imageFilesJson = JSON.stringify(imageFilesBase64 || []);
          
          // Execute the script in the webview - pass imageFilesJson as a JSON string that will be parsed
          // We need to escape the JSON string properly for injection
          const imageFilesJsonEscaped = imageFilesJson.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\${/g, '\\${');
          
          // Execute the script - the script will receive the JSON string and parse it
          const result = await wv.executeJavaScript(`(${script})("${escapedMessageText}", JSON.parse('${imageFilesJsonEscaped.replace(/'/g, "\\'")}'), ${delayMs || 0})`);
          console.log(result,'result');
          // Aggregate results
          if (result) {
            totalFriends += result.totalFriends || 0;
            if (result.success) {
              successCount += result.successCount || 0;
              errorCount += result.errorCount || 0;
              hasSuccess = true;
            }
          }
          
          // Send progress: result
          if (window.snapify && typeof window.snapify.sendMessageProgress === 'function') {
            if (result && result.success) {
              window.snapify.sendMessageProgress({
                type: 'success',
                webviewId: webviewId,
                webviewTitle: webviewTitle,
                webviewIndex: wvIndex,
                result: result
              });
              console.log(`Successfully sent messages in ${webviewTitle}`);
            } else {
              window.snapify.sendMessageProgress({
                type: 'error',
                webviewId: webviewId,
                webviewTitle: webviewTitle,
                webviewIndex: wvIndex,
                error: result?.error || 'Unknown error'
              });
              console.error(`Failed to send messages in ${webviewTitle}:`, result?.error || 'Unknown error');
            }
          }
          
          // Wait between webviews
          await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (error) {
          errorCount++;
          // Send progress: error
          if (window.snapify && typeof window.snapify.sendMessageProgress === 'function') {
            window.snapify.sendMessageProgress({
              type: 'error',
              webviewId: wv.getAttribute('data-id'),
              webviewTitle: wv.getAttribute('data-title') || `Webview ${wv.getAttribute('data-id')}`,
              webviewIndex: wvIndex,
              error: error.message || String(error)
            });
          }
          console.error(`Error sending messages to webview:`, error);
        }
      }
      
      // Send progress: finished with aggregated results
      if (window.snapify && typeof window.snapify.sendMessageProgress === 'function') {
        window.snapify.sendMessageProgress({ 
          type: 'finished',
          result: {
            success: hasSuccess,
            totalFriends: totalFriends,
            successCount: successCount,
            errorCount: errorCount
          }
        });
      }
      
      console.log('Finished sending messages');
    });
  }
}

// Start auto photo send workflow
async function startAutoPhotoSend() {
  if (state.stage !== "main" || !state.tiles || state.tiles.length === 0) {
    console.warn('Cannot start auto photo send: not in main stage or no tiles');
    return;
  }

  // Get delay setting
  const delayMs = await window.snapify.getDelayMs().catch(() => 0);
  
  // Request photo send workflow
  window.snapify.requestPhotoSend(delayMs);
}

// Listen for photo send requests
function setupPhotoSendListener() {
  if (!window.snapify) {
    // Retry after a short delay if snapify isn't ready yet
    setTimeout(setupPhotoSendListener, 100);
    return;
  }
  
  // Set up listener for photo send requests
  if (window.snapify.onPhotoSendRequest) {
    window.snapify.onPhotoSendRequest(async (delayMs, imagesBase64) => {
      // Get the photo send script
      const script = await window.snapify.getPhotoSendScript().catch(() => null);
      if (!script) {
        console.error('Failed to get photo send script');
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
        console.warn('No logged-in webviews found. Please log in to at least one webview before auto photo send.');
        if (window.snapify && typeof window.snapify.sendPhotoSendProgress === 'function') {
          window.snapify.sendPhotoSendProgress({ 
            type: 'finished',
            error: 'No logged-in webviews found'
          });
        }
        return;
      }
      
      console.log(`Found ${loggedInWebviews.length} logged-in webview(s). Starting auto photo send.`);
      
      // Send progress: started
      if (window.snapify && typeof window.snapify.sendPhotoSendProgress === 'function') {
        window.snapify.sendPhotoSendProgress({ 
          type: 'started', 
          webviewCount: loggedInWebviews.length 
        });
      }
      
      // Aggregate results from all webviews
      let totalFriends = 0;
      let successCount = 0;
      let sentCount = 0;
      let errorCount = 0;
      let hasSuccess = false;
      
      // Process each logged-in webview sequentially
      for (let wvIndex = 0; wvIndex < loggedInWebviews.length; wvIndex++) {
        const wv = loggedInWebviews[wvIndex];
        let originalSize = null;
        let tileElement = null;
        
        try {
          const webviewId = wv.getAttribute('data-id');
          const webviewTitle = wv.getAttribute('data-title') || `Webview ${webviewId}`;
          
          // Find the tile container for this webview
          tileElement = wv.closest('.tile');
          if (!tileElement) {
            // Try finding by data-id
            const tileId = wv.getAttribute('data-id');
            tileElement = document.querySelector(`.tile webview[data-id="${tileId}"]`)?.closest('.tile');
          }
          
          // Store original size
          if (tileElement) {
            const computedStyle = window.getComputedStyle(tileElement);
            originalSize = {
              width: computedStyle.width,
              height: computedStyle.height,
              minWidth: computedStyle.minWidth,
              minHeight: computedStyle.minHeight
            };
            
            // Resize tile to > 850px width so camera modal displays in webview
            // Set width to 900px (or use a percentage/flex value)
            tileElement.style.width = '900px';
            tileElement.style.minWidth = '900px';
            // Ensure height is maintained
            tileElement.style.height = originalSize.height || 'auto';
            
            // Wait for resize to complete
            await new Promise(resolve => setTimeout(resolve, 300));
          }
          
          // Send progress: processing
          if (window.snapify && typeof window.snapify.sendPhotoSendProgress === 'function') {
            window.snapify.sendPhotoSendProgress({
              type: 'processing',
              webviewId: webviewId,
              webviewTitle: webviewTitle,
              webviewIndex: wvIndex
            });
          }
          
          console.log(`Starting auto photo send for webview ${webviewId}...`);
          
          // Prepare images base64 array for injection
          // Use JSON.stringify to safely pass the base64 array
          const imagesBase64Json = imagesBase64 && Array.isArray(imagesBase64) && imagesBase64.length > 0 
            ? JSON.stringify(imagesBase64) 
            : '[]';
          
          // Execute the script in the webview with image data
          const result = await wv.executeJavaScript(`(${script})(${delayMs || 0}, ${imagesBase64Json})`);
          console.log('Photo send result:', result);
          
          // Aggregate results
          if (result) {
            totalFriends += result.totalFriends || 0;
            if (result.success) {
              successCount += result.successCount || 0;
              sentCount += result.sentCount || 0;
              errorCount += result.errorCount || 0;
              hasSuccess = true;
            }
          }
          
          // Restore original size
          if (tileElement && originalSize) {
            tileElement.style.width = originalSize.width;
            tileElement.style.minWidth = originalSize.minWidth;
            tileElement.style.height = originalSize.height;
            tileElement.style.minHeight = originalSize.minHeight;
            await new Promise(resolve => setTimeout(resolve, 200));
          }
          
          // Send progress: result
          if (window.snapify && typeof window.snapify.sendPhotoSendProgress === 'function') {
            if (result && result.success) {
              window.snapify.sendPhotoSendProgress({
                type: 'success',
                webviewId: webviewId,
                webviewTitle: webviewTitle,
                webviewIndex: wvIndex,
                result: result
              });
              console.log(`Successfully completed auto photo send in ${webviewTitle}`);
            } else {
              window.snapify.sendPhotoSendProgress({
                type: 'error',
                webviewId: webviewId,
                webviewTitle: webviewTitle,
                webviewIndex: wvIndex,
                error: result?.error || 'Unknown error'
              });
              console.error(`Failed to complete auto photo send in ${webviewTitle}:`, result?.error || 'Unknown error');
            }
          }
          
          // Wait between webviews
          await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (error) {
          errorCount++;
          
          // Restore original size on error
          if (tileElement && originalSize) {
            tileElement.style.width = originalSize.width;
            tileElement.style.minWidth = originalSize.minWidth;
            tileElement.style.height = originalSize.height;
            tileElement.style.minHeight = originalSize.minHeight;
          }
          
          // Send progress: error
          if (window.snapify && typeof window.snapify.sendPhotoSendProgress === 'function') {
            window.snapify.sendPhotoSendProgress({
              type: 'error',
              webviewId: wv.getAttribute('data-id'),
              webviewTitle: wv.getAttribute('data-title') || `Webview ${wv.getAttribute('data-id')}`,
              webviewIndex: wvIndex,
              error: error.message || String(error)
            });
          }
          console.error(`Error during auto photo send for webview:`, error);
        }
      }
      
      // Send progress: finished with aggregated results
      if (window.snapify && typeof window.snapify.sendPhotoSendProgress === 'function') {
        // Simplified message showing only success count
        const finalMessage = sentCount > 0 
          ? `Successfully sent photos to ${sentCount} friend${sentCount !== 1 ? 's' : ''}!`
          : 'No photos were sent. Please check your connection and try again.';
        
        window.snapify.sendPhotoSendProgress({ 
          type: 'finished',
          result: {
            success: hasSuccess,
            totalFriends: totalFriends,
            successCount: successCount,
            sentCount: sentCount,
            errorCount: errorCount,
            webviewCount: loggedInWebviews.length,
            message: finalMessage
          }
        });
        
        // Display final result message using toast
        if (sentCount > 0) {
          showToast(finalMessage, 'success');
        } else if (errorCount > 0) {
          showToast(finalMessage, 'error');
        } else {
          showToast(finalMessage, 'info');
        }
      }
      
      console.log('Finished auto photo send workflow');
      console.log('Final Results:', {
        totalFriends,
        sentCount,
        successCount,
        errorCount,
        webviewCount: loggedInWebviews.length
      });
    });
  }
}

setupAddFriendsListener();
setupSendMessagesListener();
setupPhotoSendListener();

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
    const timeString = now.toLocaleTimeString('en-US', { 
      hour12: false, 
      hour: '2-digit', 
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

// Update time immediately and then every second
updateFooterTime();
setInterval(updateFooterTime, 1000);

render();
