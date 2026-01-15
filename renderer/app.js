const root = document.getElementById("root");

const SNAP_URL = "https://web.snapchat.com/";
const DEFAULT_COUNT = 5;

let state = {
  stage: "launch", // launch | main
  count: DEFAULT_COUNT,
  tiles: [], // {id, idx, partition, }
  fullscreenId: null,
  webviewPreload: null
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
    el("div", { class: "title" }, ["Snapify Multiview"]),
    controls
  ]);
}

function topbar(){
  return el("div", { class: "topbar" }, [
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
  render();
}

function removeTile(id){
  state.tiles = state.tiles.filter(t => t.id !== id);
  render();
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
        el("div", { class: "h1" }, ["Launch Browsers"]),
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

render();
