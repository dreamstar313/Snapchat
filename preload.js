const { contextBridge, ipcRenderer } = require('electron');

/**
 * Expose a minimal, safe API to the renderer.
 * Everything is in-memory unless main.js explicitly persists it.
 */
contextBridge.exposeInMainWorld('snapify', {
  // Window chrome
  windowControl: (action) => ipcRenderer.send('snapify:window-control', action),
  resizeMain: () => ipcRenderer.send('snapify:resize-main'),

  // Session count (1–10)
  setSessionCount: (count) => ipcRenderer.invoke('snapify:set-session-count', count),
  getSessionCount: () => ipcRenderer.invoke('snapify:get-session-count'),

  // App / session helpers
  getUserAgent: () => ipcRenderer.invoke('snapify:getUserAgent'),
  clearSession: (partition) => ipcRenderer.invoke('snapify:clearSession', partition),
  setupSession: (partition) => ipcRenderer.invoke('snapify:setupSession', partition),
  getWebviewPreload: () => ipcRenderer.invoke('snapify:getWebviewPreload'),
  clearCache: (partition) => ipcRenderer.invoke('snapify:clear-cache', partition),
  clearStorage: (partition) => ipcRenderer.invoke('snapify:clear-storage', partition),

  // Proxy window
  openProxyWindow: (n) => ipcRenderer.invoke('snapify:open-proxy', n),
  getProxyConfigs: () => ipcRenderer.invoke('snapify:get-proxy-configs'),
  setProxyConfigs: (configs) => ipcRenderer.invoke('snapify:set-proxy-configs', configs),
  pickProxyFile: () => ipcRenderer.invoke('snapify:pick-proxy-file'),
  applyProxies: (count, configs) => ipcRenderer.invoke('snapify:apply-proxies'),
  applyProxiesToActiveTiles: () => ipcRenderer.invoke('snapify:apply-proxies-to-active-tiles'),
  proxyWindowAction: (action) => ipcRenderer.invoke('snapify:proxy-window-action', action),

  // Delay settings (used by Friends window, no separate Delay window)
  getDelayMs: () => ipcRenderer.invoke('snapify:get-delay'),
  setDelayMs: (ms) => ipcRenderer.invoke('snapify:set-delay', ms),

  // Scores window (hidden for now, may be used later)
  openScoresWindow: () => ipcRenderer.invoke('snapify:open-scores'),
  pickUserFile: () => ipcRenderer.invoke('snapify:pick-user-file'),
  scoresWindowAction: (action) => ipcRenderer.invoke('snapify:scores-window-action', action),

  // Friends window (separate from Scores)
  openFriendsWindow: () => ipcRenderer.invoke('snapify:open-friends'),
  friendsWindowAction: (action) => ipcRenderer.invoke('snapify:friends-window-action', action),
  friendsAdd: (usernames) => ipcRenderer.invoke('snapify:friends-add', usernames),
  getAddFriendScript: () => ipcRenderer.invoke('snapify:getAddFriendScript'),
  autoAddFriend: (webviewId, username, delayMs) => ipcRenderer.invoke('snapify:auto-add-friend', webviewId, username, delayMs),
  getWebviews: () => ipcRenderer.invoke('snapify:get-webviews'),
  getFriendsListStorage: () => ipcRenderer.invoke('snapify:get-friends-list-storage'),
  setFriendsListStorage: (usernames) => ipcRenderer.invoke('snapify:set-friends-list-storage', usernames),
  onWebviewList: (callback) => {
    ipcRenderer.on('snapify:webview-list', (event, webviews) => callback(webviews));
  },
  onExecuteAddFriend: (callback) => {
    ipcRenderer.on('snapify:execute-add-friend', (event, webviewId, username, delayMs) => callback(webviewId, username, delayMs));
  },
  requestAddFriends: (usernames, delayMs) => ipcRenderer.send('snapify:request-add-friends', usernames, delayMs),
  onAddFriendsRequest: (callback) => {
    ipcRenderer.on('snapify:add-friends-request', (event, usernames, delayMs) => callback(usernames, delayMs));
  },
  onAddFriendProgress: (callback) => {
    ipcRenderer.on('snapify:add-friend-progress', (event, data) => callback(data));
  },
  sendAddFriendProgress: (data) => {
    ipcRenderer.send('snapify:add-friend-progress', data);
  },
  getPhotoSendScript: () => ipcRenderer.invoke('snapify:getPhotoSendScript'),
  getImagesBase64: () => ipcRenderer.invoke('snapify:get-images-base64'),
  requestPhotoSend: (delayMs, selectedFriends) => ipcRenderer.send('snapify:request-photo-send', delayMs, selectedFriends),
  onPhotoSendRequest: (callback) => {
    ipcRenderer.on('snapify:photo-send-request', (event, delayMs, imageBase64, selectedFriends) => callback(delayMs, imageBase64, selectedFriends));
  },
  onPhotoSendProgress: (callback) => {
    ipcRenderer.on('snapify:photo-send-progress', (event, data) => callback(data));
  },
  sendPhotoSendProgress: (data) => {
    ipcRenderer.send('snapify:photo-send-progress', data);
  },
});
