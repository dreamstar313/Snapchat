const root = document.getElementById("root");

const SNAP_URL = "https://web.snapchat.com/";
const DEFAULT_COUNT = 5;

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
    el("button", { class: "btn", onclick: checkLoggedWebviews }, ["Check Logged"]),
    el("button", { class: "btn", onclick: () => window.snapify.openFriendsWindow() }, ["Friends"]),
    el("button", { class: "btn", onclick: () => window.snapify.openProxyWindow(state.count || 1) }, ["Proxy"]),
    el("button", { class: "btn", onclick: () => window.snapify.openScoresWindow() }, ["Scores"]),
    el("button", { class: "btn", onclick: () => window.snapify.openDelayWindow() }, ["Delay"]),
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
  render();
  
  // Check logged webviews after a delay to allow webviews to load
  setTimeout(() => {
    checkLoggedWebviews();
  }, 3000);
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

    // Prevent chat links from opening new webviews - redirect to current webview instead
    wv.addEventListener("new-window", (event) => {
      event.preventDefault();
      // Navigate to the URL in the current webview instead of opening a popup
      wv.loadURL(event.url);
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
    el("div", { class: "mainArea" }, [gridWrap])
  ]);
}

function render(){
  root.innerHTML = "";
  root.appendChild(state.stage === "launch" ? renderLaunch() : renderMain());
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

setupAddFriendsListener();

render();
