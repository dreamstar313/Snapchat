// Friends window: persists usernames across window closes
const MAX_USERS = 15;
let usernames = [];
// Track status for each username/webview combination
// Format: { usernameIndex: { webviewId: { status: 'pending'|'processing'|'success'|'error', webviewTitle: string, error?: string, startTime?: number } } }
let friendStatus = {};
let isAddingFriends = false; // Track if add friends process is running
let currentDelayMs = 60000; // Store current delay time (default: 1 minute)

const canvas = document.getElementById('chart');
const ctx = canvas.getContext('2d');

const meta = document.getElementById('meta');

// NOTE: button IDs must match friends.html
const addFriendsBtn = document.getElementById('addBtn');
const loadBtn = document.getElementById('loadBtn');
const clearBtn = document.getElementById('clearBtn');
const delayInput = document.getElementById('delayInput');

function setMeta() {
  if (!meta) return;
  meta.textContent = `${usernames.length} / ${MAX_USERS} users`;
}

function updateDelayDisplay() {
  if (delayInput) {
    // Display in minutes (convert from milliseconds)
    delayInput.value = String((currentDelayMs / 60000).toFixed(1));
  }
  setMeta();
}

async function loadDelaySetting() {
  if (!window.snapify || typeof window.snapify.getDelayMs !== 'function') {
    return;
  }
  try {
    const delay = await window.snapify.getDelayMs();
    currentDelayMs = Math.max(60000, Math.min(120000, Number(delay) || 60000));
    updateDelayDisplay();
  } catch (e) {
    console.warn('Failed to load delay setting:', e);
  }
}

async function saveDelaySetting(value) {
  if (!window.snapify || typeof window.snapify.setDelayMs !== 'function') {
    return;
  }
  try {
    const delay = Math.max(60000, Math.min(120000, Number(value) || 60000));
    await window.snapify.setDelayMs(delay);
    currentDelayMs = delay;
    updateDelayDisplay();
  } catch (e) {
    console.warn('Failed to save delay setting:', e);
  }
}

function updateButtonStates() {
  const hasData = usernames.length > 0;
  const isFull = usernames.length >= MAX_USERS;
  
  if (addFriendsBtn) {
    addFriendsBtn.disabled = !hasData || isAddingFriends;
  }
  if (clearBtn) {
    clearBtn.disabled = !hasData || isAddingFriends;
  }
  if (loadBtn) {
    // Disable load button if already at max capacity or if adding friends
    loadBtn.disabled = isFull || isAddingFriends;
    if (isFull) {
      loadBtn.title = `Maximum ${MAX_USERS} users reached. Clear list to load more.`;
    } else if (isAddingFriends) {
      loadBtn.title = 'Cannot load file while adding friends.';
    } else {
      loadBtn.title = '';
    }
  }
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
  let parsed = [];
  
  if (!isCsvLike) {
    parsed = lines;
  } else {
    // CSV-ish: take first column. Skip header if it looks like one.
    const rows = lines.map((l) => l.split(',').map((c) => c.trim()));
    const first = (rows[0]?.[0] || '').toLowerCase();
    const headerish = ['username', 'user', 'name', 'handle'].includes(first);
    const start = headerish ? 1 : 0;

    for (let i = start; i < rows.length; i++) {
      const u = rows[i]?.[0];
      if (u) parsed.push(u);
    }
  }
  
  // Limit to MAX_USERS
  const limited = parsed.slice(0, MAX_USERS);
  if (parsed.length > MAX_USERS) {
    alert(`Only the first ${MAX_USERS} usernames will be loaded. ${parsed.length - MAX_USERS} usernames were skipped.`);
  }
  
  return limited;
}

function updateCanvasHeight() {
  // Calculate height based on number of users (min 200px, max for 15 users)
  const rowH = 56; // Match rowH in drawChart (increased for better spacing)
  const padY = 20;
  const minHeight = 200;
  const calculatedHeight = Math.max(minHeight, padY * 2 + usernames.length * rowH);
  const maxHeight = padY * 2 + MAX_USERS * rowH;
  const height = Math.min(calculatedHeight, maxHeight);
  
  canvas.style.height = `${height}px`;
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

  // Improved layout with more space
  const padX = 24;
  const padY = 20;
  const rowH = 56; // Increased row height for better spacing
  const maxRows = MAX_USERS;
  const rows = Math.min(maxRows, usernames.length);

  // Column anchors - better spacing
  const nameX = padX;
  const statusX = W - padX - 16;
  const statusLeftX = nameX + 280; // Start of status area

  // Background
  ctx.fillStyle = '#00000000';
  ctx.fillRect(0, 0, W, H);

  // Draw grid lines for all possible rows (up to MAX_USERS)
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= maxRows; i++) {
    const y = padY + i * rowH;
    if (y > H - padY) break;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(W - padX, y);
    ctx.stroke();
  }

  // Draw usernames with improved status display
  for (let i = 0; i < rows; i++) {
    const yTop = padY + i * rowH;
    const yMid = yTop + rowH / 2;
    const u = usernames[i];
    if (!u) continue;

    const statusData = friendStatus[i] || {};
    const statusEntries = Object.entries(statusData);
    const hasStatus = statusEntries.length > 0;

    // Username with index
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    
    const indexText = `${i + 1}.`;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
    ctx.fillText(indexText, nameX, yMid);
    
    // Username
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
    const usernameX = nameX + 32;
    ctx.fillText(u, usernameX, yMid);

    // Status area - organized layout
    if (hasStatus) {
      const processingCount = statusEntries.filter(([_, s]) => s.status === 'processing').length;
      const successCount = statusEntries.filter(([_, s]) => s.status === 'success').length;
      const alreadyAddedCount = statusEntries.filter(([_, s]) => s.status === 'already_added').length;
      const notFoundCount = statusEntries.filter(([_, s]) => s.status === 'not_found').length;
      const errorEntries = statusEntries.filter(([_, s]) => s.status === 'error');
      const errorCount = errorEntries.length;
      const totalWebviews = statusEntries.length;
      
      let statusY = yTop + 14; // Start status info from top of row
      
      // Status summary badges on the right
      ctx.textAlign = 'right';
      const statusBadges = [];
      if (successCount > 0) {
        statusBadges.push({ text: `✓${successCount}`, color: 'rgba(51,255,102,0.9)' });
      }
      if (alreadyAddedCount > 0) {
        statusBadges.push({ text: `✓${alreadyAddedCount}`, color: 'rgba(100,200,255,0.9)' }); // Blue for already added
      }
      if (processingCount > 0) {
        statusBadges.push({ text: `⏳${processingCount}`, color: '#febc2e' });
      }
      if (notFoundCount > 0) {
        statusBadges.push({ text: `?${notFoundCount}`, color: '#ffaa00' }); // Orange for not found
      }
      if (errorCount > 0) {
        statusBadges.push({ text: `✗${errorCount}`, color: '#ff4444' });
      }
      
      // Draw status badges
      if (statusBadges.length > 0) {
        ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
        let badgeX = statusX;
        for (const badge of statusBadges) {
          ctx.fillStyle = badge.color;
          ctx.fillText(badge.text, badgeX, statusY);
          badgeX -= 35; // Space badges apart
        }
      }
      
      // Processing webview info (left side of status area)
      const processing = statusEntries.find(([_, s]) => s.status === 'processing');
      if (processing) {
        const [webviewId, status] = processing;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#febc2e';
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
        const webviewInfo = status.webviewTitle || `Webview ${webviewId}`;
        let displayText = `Processing: ${webviewInfo}`;
        if (status.startTime) {
          const elapsed = Math.floor((Date.now() - status.startTime) / 1000);
          displayText += ` (${elapsed}s)`;
        }
        // Truncate if too long
        const maxWidth = statusX - statusLeftX - 20;
        if (ctx.measureText(displayText).width > maxWidth) {
          let truncated = displayText;
          while (ctx.measureText(truncated + '...').width > maxWidth && truncated.length > 0) {
            truncated = truncated.slice(0, -1);
          }
          displayText = truncated + '...';
        }
        ctx.fillText(displayText, statusLeftX, statusY);
        statusY += 16;
      }
      
      // Success info (if completed)
      const successEntries = statusEntries.filter(([_, s]) => s.status === 'success');
      if (successEntries.length > 0 && !processing) {
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(51,255,102,0.9)';
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
        const webviewTitles = successEntries.map(([_, s]) => s.webviewTitle || 'Unknown').slice(0, 2);
        let successText = `Added: ${webviewTitles.join(', ')}`;
        if (successEntries.length > 2) {
          successText += ` +${successEntries.length - 2} more`;
        }
        // Truncate if too long
        const maxWidth = statusX - statusLeftX - 20;
        if (ctx.measureText(successText).width > maxWidth) {
          let truncated = successText;
          while (ctx.measureText(truncated + '...').width > maxWidth && truncated.length > 0) {
            truncated = truncated.slice(0, -1);
          }
          successText = truncated + '...';
        }
        ctx.fillText(successText, statusLeftX, statusY);
        statusY += 16;
      }
      
      // Already added info
      const alreadyAddedEntries = statusEntries.filter(([_, s]) => s.status === 'already_added');
      if (alreadyAddedEntries.length > 0 && !processing) {
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(100,200,255,0.9)';
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
        const webviewTitles = alreadyAddedEntries.map(([_, s]) => s.webviewTitle || 'Unknown').slice(0, 2);
        let addedText = `Already added: ${webviewTitles.join(', ')}`;
        if (alreadyAddedEntries.length > 2) {
          addedText += ` +${alreadyAddedEntries.length - 2} more`;
        }
        // Truncate if too long
        const maxWidth = statusX - statusLeftX - 20;
        if (ctx.measureText(addedText).width > maxWidth) {
          let truncated = addedText;
          while (ctx.measureText(truncated + '...').width > maxWidth && truncated.length > 0) {
            truncated = truncated.slice(0, -1);
          }
          addedText = truncated + '...';
        }
        ctx.fillText(addedText, statusLeftX, statusY);
        statusY += 16;
      }
      
      // Not found info
      const notFoundEntries = statusEntries.filter(([_, s]) => s.status === 'not_found');
      if (notFoundEntries.length > 0 && !processing) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffaa00';
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
        const webviewTitles = notFoundEntries.map(([_, s]) => s.webviewTitle || 'Unknown').slice(0, 2);
        let notFoundText = `Not found: ${webviewTitles.join(', ')}`;
        if (notFoundEntries.length > 2) {
          notFoundText += ` +${notFoundEntries.length - 2} more`;
        }
        // Truncate if too long
        const maxWidth = statusX - statusLeftX - 20;
        if (ctx.measureText(notFoundText).width > maxWidth) {
          let truncated = notFoundText;
          while (ctx.measureText(truncated + '...').width > maxWidth && truncated.length > 0) {
            truncated = truncated.slice(0, -1);
          }
          notFoundText = truncated + '...';
        }
        ctx.fillText(notFoundText, statusLeftX, statusY);
        statusY += 16;
      }
      
      // Error webviews (below other info)
      if (errorEntries.length > 0) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ff4444';
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
        const errorTitles = errorEntries.map(([webviewId, s]) => {
          const title = s.webviewTitle || `Webview ${webviewId}`;
          return title.length > 15 ? title.substring(0, 12) + '...' : title;
        });
        let errorText = `Errors: ${errorTitles.join(', ')}`;
        if (errorEntries.length > 3) {
          errorText = `Errors: ${errorTitles.slice(0, 2).join(', ')} +${errorEntries.length - 2} more`;
        }
        // Truncate if too long
        const maxWidth = statusX - statusLeftX - 20;
        if (ctx.measureText(errorText).width > maxWidth) {
          let truncated = errorText;
          while (ctx.measureText(truncated + '...').width > maxWidth && truncated.length > 0) {
            truncated = truncated.slice(0, -1);
          }
          errorText = truncated + '...';
        }
        ctx.fillText(errorText, statusLeftX, statusY);
      }
    } else {
      // Default pending state
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
      ctx.fillText('Pending', statusX, yMid);
    }
    
    ctx.textAlign = 'left';
  }

  // Draw empty state message if no users
  if (usernames.length === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('No usernames loaded. Click "Load File" to import.', W / 2, H / 2);
    ctx.textAlign = 'left';
  }
}

async function loadFile() {
  if (isAddingFriends) {
    alert('Cannot load file while adding friends. Please wait for the process to complete.');
    return;
  }
  if (!window.snapify || typeof window.snapify.pickUserFile !== 'function') {
    console.warn('snapify.pickUserFile is not available');
    return;
  }
  const res = await window.snapify.pickUserFile();
  if (!res || !res.content) return;

  // Clear existing usernames and status before loading new file
  usernames = [];
  friendStatus = {};
  
  usernames = parseTextFile(res.content);
  
  // Save to persistent storage
  if (window.snapify && typeof window.snapify.setFriendsListStorage === 'function') {
    await window.snapify.setFriendsListStorage(usernames).catch(err => {
      console.warn('Failed to save friends list:', err);
    });
  }
  
  setMeta();
  updateButtonStates();
  updateCanvasHeight();
  drawChart();
}

async function clearAll() {
  usernames = [];
  friendStatus = {};
  
  // Save to persistent storage
  if (window.snapify && typeof window.snapify.setFriendsListStorage === 'function') {
    await window.snapify.setFriendsListStorage(usernames).catch(err => {
      console.warn('Failed to save friends list:', err);
    });
  }
  
  setMeta();
  updateButtonStates();
  updateCanvasHeight();
  drawChart();
}

async function addFriends() {
  if (!usernames.length) return;
  if (isAddingFriends) return; // Prevent multiple simultaneous runs
  if (!window.snapify || typeof window.snapify.friendsAdd !== 'function') {
    console.warn('snapify.friendsAdd is not available');
    return;
  }
  
  // Set adding flag
  isAddingFriends = true;
  updateButtonStates();
  
  // Reset status tracking
  friendStatus = {};
  drawChart();
  
  // Disable button during processing
  if (addFriendsBtn) {
    addFriendsBtn.disabled = true;
    addFriendsBtn.textContent = 'Processing...';
  }
  
  // Use current delay setting (already loaded)
  const delayMs = currentDelayMs;
  
  // Get the add friend script
  const script = await window.snapify.getAddFriendScript().catch(() => null);
  if (!script) {
    console.error('Failed to get add friend script');
    // Fallback to clipboard copy
    await window.snapify.friendsAdd(usernames);
    isAddingFriends = false;
    updateButtonStates();
    if (addFriendsBtn) {
      addFriendsBtn.disabled = false;
      addFriendsBtn.textContent = 'Add Friends';
    }
    return;
  }
  
  // Request webview list from main window
  // The main window (app.js) will handle executing the script
  if (window.snapify && typeof window.snapify.requestAddFriends === 'function') {
    await window.snapify.requestAddFriends(usernames, delayMs);
  } else {
    // Fallback: copy to clipboard
    await window.snapify.friendsAdd(usernames);
    alert('Auto-add friend requires the main window to be open. Usernames copied to clipboard.');
    isAddingFriends = false;
    updateButtonStates();
    if (addFriendsBtn) {
      addFriendsBtn.disabled = false;
      addFriendsBtn.textContent = 'Add Friends';
    }
  }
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

// Setup delay input
if (delayInput) {
  delayInput.addEventListener('input', (e) => {
    // Convert minutes to milliseconds
    const minutes = Math.max(1, Math.min(2, Number(e.target.value) || 1));
    const value = Math.round(minutes * 60000);
    currentDelayMs = value;
  });
  
  delayInput.addEventListener('change', async (e) => {
    // Convert minutes to milliseconds
    const minutes = Math.max(1, Math.min(2, Number(e.target.value) || 1));
    const value = Math.round(minutes * 60000);
    await saveDelaySetting(value);
  });
}

window.addEventListener('resize', () => {
  // Keep it crisp on resize/DPI changes
  drawChart();
});

// Setup progress listener
function setupProgressListener() {
  if (!window.snapify) {
    setTimeout(setupProgressListener, 100);
    return;
  }
  
  if (window.snapify.onAddFriendProgress) {
    window.snapify.onAddFriendProgress((data) => {
      if (data.type === 'started') {
        // Initialize status tracking
        friendStatus = {};
        for (let i = 0; i < usernames.length; i++) {
          friendStatus[i] = {};
        }
        drawChart();
      } else if (data.type === 'processing') {
        // Update status to processing
        if (!friendStatus[data.usernameIndex]) {
          friendStatus[data.usernameIndex] = {};
        }
        friendStatus[data.usernameIndex][data.webviewId] = {
          status: 'processing',
          webviewTitle: data.webviewTitle || `Webview ${data.webviewId}`,
          startTime: Date.now()
        };
        drawChart();
      } else if (data.type === 'success') {
        // Update status to success
        if (!friendStatus[data.usernameIndex]) {
          friendStatus[data.usernameIndex] = {};
        }
        const prevStatus = friendStatus[data.usernameIndex][data.webviewId];
        const duration = prevStatus && prevStatus.startTime ? Date.now() - prevStatus.startTime : 0;
        friendStatus[data.usernameIndex][data.webviewId] = {
          status: 'success',
          webviewTitle: data.webviewTitle || `Webview ${data.webviewId}`,
          duration: duration
        };
        drawChart();
      } else if (data.type === 'already_added') {
        // Update status to already_added
        if (!friendStatus[data.usernameIndex]) {
          friendStatus[data.usernameIndex] = {};
        }
        const prevStatus = friendStatus[data.usernameIndex][data.webviewId];
        const duration = prevStatus && prevStatus.startTime ? Date.now() - prevStatus.startTime : 0;
        friendStatus[data.usernameIndex][data.webviewId] = {
          status: 'already_added',
          webviewTitle: data.webviewTitle || `Webview ${data.webviewId}`,
          nickname: data.nickname || data.username,
          duration: duration
        };
        drawChart();
      } else if (data.type === 'not_found') {
        // Update status to not_found
        if (!friendStatus[data.usernameIndex]) {
          friendStatus[data.usernameIndex] = {};
        }
        const prevStatus = friendStatus[data.usernameIndex][data.webviewId];
        const duration = prevStatus && prevStatus.startTime ? Date.now() - prevStatus.startTime : 0;
        friendStatus[data.usernameIndex][data.webviewId] = {
          status: 'not_found',
          webviewTitle: data.webviewTitle || `Webview ${data.webviewId}`,
          error: data.error || 'User not found'
        };
        drawChart();
      } else if (data.type === 'error') {
        // Update status to error
        if (!friendStatus[data.usernameIndex]) {
          friendStatus[data.usernameIndex] = {};
        }
        friendStatus[data.usernameIndex][data.webviewId] = {
          status: 'error',
          webviewTitle: data.webviewTitle || `Webview ${data.webviewId}`,
          error: data.error
        };
        drawChart();
      } else if (data.type === 'finished') {
        // Re-enable button and reset adding flag
        isAddingFriends = false;
        updateButtonStates();
        if (addFriendsBtn) {
          addFriendsBtn.disabled = false;
          addFriendsBtn.textContent = 'Add Friends';
        }
        
        // Show alert if no logged-in webviews were found
        if (data.error && data.error.includes('No logged-in webviews')) {
          alert('No logged-in webviews found. Please log in to at least one webview before adding friends.');
        }
        
        drawChart();
      }
    });
  }
}

// Load usernames from persistent storage
async function loadFriendsListFromStorage() {
  if (window.snapify && typeof window.snapify.getFriendsListStorage === 'function') {
    try {
      const savedUsernames = await window.snapify.getFriendsListStorage();
      if (Array.isArray(savedUsernames) && savedUsernames.length > 0) {
        usernames = savedUsernames;
      }
    } catch (err) {
      console.warn('Failed to load friends list from storage:', err);
    }
  }
}

// Init
loadDelaySetting().then(async () => {
  await loadFriendsListFromStorage();
  setMeta();
  updateButtonStates();
  updateCanvasHeight();
  setupProgressListener();
  drawChart();
});
