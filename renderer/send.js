// Auto-send messages window
let selectedImages = []; // Store selected image/video files as base64
let isSendingMessages = false; // Track if send messages process is running
let currentDelayMs = 500; // Store current delay time (default 500ms)

// Toast notification system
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

const messageInput = document.getElementById('messageInput');
const imagePicker = document.getElementById('imagePicker');
const imagePreview = document.getElementById('imagePreview');
const emojiButton = document.getElementById('emojiButton');
const emojiPicker = document.getElementById('emojiPicker');
const emojiPickerContent = document.getElementById('emojiPickerContent');
const emojiPickerClose = document.getElementById('emojiPickerClose');
const sendBtnMain = document.getElementById('sendBtnMain');
const clearBtn = document.getElementById('clearBtn');
const delaySlider = document.getElementById('delaySlider');
const delayValue = document.getElementById('delayValue');

// Window controls
const btnClose = document.getElementById('btnClose');
const btnMin = document.getElementById('btnMin');
const btnMax = document.getElementById('btnMax');

if (btnClose) btnClose.addEventListener('click', () => window.snapify.sendWindowAction('close'));
if (btnMin) btnMin.addEventListener('click', () => window.snapify.sendWindowAction('minimize'));
if (btnMax) btnMax.addEventListener('click', () => window.snapify.sendWindowAction('maximize'));

// Convert File to base64
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        name: file.name,
        type: file.type,
        data: reader.result
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Update delay display
function updateDelayDisplay() {
  if (delayValue) {
    delayValue.textContent = String(currentDelayMs);
  }
  if (delaySlider) {
    delaySlider.value = String(currentDelayMs);
  }
}

// Handle image/video file selection
if (imagePicker) {
  imagePicker.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    
    selectedImages = [];
    if (imagePreview) imagePreview.innerHTML = '';
    
    for (const file of files) {
      try {
        const base64Data = await fileToBase64(file);
        selectedImages.push(base64Data);
        
        // Create preview
        if (imagePreview) {
          const isVideo = file.type.startsWith('video/');
          
          if (isVideo) {
            // Create video preview
            const video = document.createElement('video');
            video.src = base64Data.data;
            video.style.width = '80px';
            video.style.height = '80px';
            video.style.objectFit = 'cover';
            video.style.borderRadius = '8px';
            video.style.border = '1px solid var(--border)';
            video.controls = false;
            video.muted = true;
            video.loop = true;
            video.play().catch(() => {}); // Auto-play muted video
            imagePreview.appendChild(video);
          } else {
            // Create image preview
            const img = document.createElement('img');
            img.src = base64Data.data;
            img.style.width = '80px';
            img.style.height = '80px';
            img.style.objectFit = 'cover';
            img.style.borderRadius = '8px';
            img.style.border = '1px solid var(--border)';
            imagePreview.appendChild(img);
          }
        }
      } catch (error) {
        console.error('Failed to process media file:', error);
      }
    }
  });
}

// Handle delay slider
if (delaySlider) {
  delaySlider.addEventListener('input', (e) => {
    const value = Math.max(0, Math.min(3000, Number(e.target.value) || 500));
    currentDelayMs = value;
    updateDelayDisplay();
  });
}

// Clear all inputs
function clearAll() {
  if (messageInput) messageInput.value = '';
  if (imagePicker) imagePicker.value = '';
  if (imagePreview) imagePreview.innerHTML = '';
  selectedImages = [];
}

if (clearBtn) clearBtn.addEventListener('click', clearAll);

// Snapchat emojis and emotions
const snapchatEmojis = [
  // Smileys & People
  '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '☺️', '😚', '😙', '🥲', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵', '🥶', '😶‍🌫️', '😵', '😵‍💫', '🤯', '🤠', '🥳', '🥸', '😎', '🤓', '🧐',
  // Gestures & Body Parts
  '👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💪', '🦾', '🦿', '🦵', '🦶', '👂', '🦻', '👃', '👶', '🧒', '👦', '👧', '🧑', '👱', '👨', '🧔', '👨‍🦰', '👨‍🦱', '👨‍🦳', '👨‍🦲', '👩', '👩‍🦰', '🧑‍🦰', '👩‍🦱', '🧑‍🦱', '👩‍🦳', '🧑‍🦳', '👩‍🦲', '🧑‍🦲', '👱‍♀️', '👱‍♂️', '🧓', '👴', '👵', '🙍', '🙍‍♂️', '🙍‍♀️', '🙎', '🙎‍♂️', '🙎‍♀️', '🙅', '🙅‍♂️', '🙅‍♀️', '🙆', '🙆‍♂️', '🙆‍♀️', '💁', '💁‍♂️', '💁‍♀️', '🙋', '🙋‍♂️', '🙋‍♀️', '🧏', '🧏‍♂️', '🧏‍♀️', '🤦', '🤦‍♂️', '🤦‍♀️', '🤷', '🤷‍♂️', '🤷‍♀️', '🙇', '🙇‍♂️', '🙇‍♀️',
  // Love & Heart
  '💋', '💌', '💘', '💝', '💖', '💗', '💓', '💞', '💕', '💟', '❣️', '💔', '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💯', '💢', '💥', '💫', '💦', '💨', '🕳️', '💣', '💬', '👁️‍🗨️', '🗨️', '🗯️', '💭', '💤',
  // Animals & Nature
  '🐵', '🐒', '🦍', '🦧', '🐶', '🐕', '🦮', '🐕‍🦺', '🐩', '🐺', '🦊', '🦝', '🐱', '🐈', '🐈‍⬛', '🦁', '🐯', '🐅', '🐆', '🐴', '🐎', '🦄', '🦓', '🦌', '🦬', '🐮', '🐂', '🐃', '🐄', '🐷', '🐖', '🐗', '🐽', '🐏', '🐑', '🐐', '🐪', '🐫', '🦙', '🦒', '🐘', '🦣', '🦏', '🦛', '🐭', '🐁', '🐀', '🐹', '🐰', '🐇', '🐿️', '🦫', '🦔', '🦇', '🐻', '🐻‍❄️', '🐨', '🐼', '🦥', '🦦', '🦨', '🦘', '🦡', '🐾', '🦃', '🐔', '🐓', '🐣', '🐤', '🐥', '🐦', '🐦‍⬛', '🐧', '🕊️', '🦅', '🦆', '🦢', '🦉', '🦤', '🪶', '🦩', '🦚', '🦜', '🐸', '🐊', '🐢', '🦎', '🐍', '🐲', '🐉', '🦕', '🦖', '🐳', '🐋', '🐬', '🦭', '🐟', '🐠', '🐡', '🦈', '🐙', '🐚', '🐌', '🦋', '🐛', '🐜', '🐝', '🪲', '🐞', '🦗', '🕷️', '🕸️', '🦂', '🦟', '🪰', '🪱', '🦠', '💐', '🌸', '💮', '🏵️', '🌹', '🥀', '🌺', '🌻', '🌼', '🌷', '🌱', '🪴', '🌲', '🌳', '🌴', '🌵', '🌶️', '🫑', '🌾', '🌿', '☘️', '🍀', '🍁', '🍂', '🍃', '🍄',
  // Food & Drink
  '🍇', '🍈', '🍉', '🍊', '🍋', '🍌', '🍍', '🥭', '🍎', '🍏', '🍐', '🍑', '🍒', '🍓', '🫐', '🥝', '🍅', '🫒', '🥥', '🥑', '🍆', '🥔', '🥕', '🌽', '🌶️', '🫑', '🥒', '🥬', '🥦', '🧄', '🧅', '🍄', '🥜', '🌰', '🍞', '🥐', '🥖', '🫓', '🥨', '🥯', '🥞', '🧇', '🧈', '🍳', '🥚', '🥘', '🍲', '🫕', '🥣', '🥗', '🍿', '🧈', '🧂', '🥫', '🍱', '🍘', '🍙', '🍚', '🍛', '🍜', '🍝', '🍠', '🍢', '🍣', '🍤', '🍥', '🥮', '🍡', '🥟', '🥠', '🥡', '🦀', '🦞', '🦐', '🦑', '🦪', '🍦', '🍧', '🍨', '🍩', '🍪', '🎂', '🍰', '🧁', '🍫', '🍬', '🍭', '🍮', '🍯', '🍼', '🥛', '☕', '🫖', '🍵', '🍶', '🍾', '🍷', '🍸', '🍹', '🍺', '🍻', '🥂', '🥃', '🥤', '🧋', '🧃', '🧉', '🧊',
  // Activities & Sports
  '⚽', '⚾', '🥎', '🏀', '🏐', '🏈', '🏉', '🎾', '🥏', '🎳', '🏏', '🏑', '🏒', '🥍', '🏓', '🏸', '🥊', '🥋', '🥅', '⛳', '⛸️', '🎣', '🤿', '🎽', '🎿', '🛷', '🥌', '🎯', '🪀', '🪁', '🎱', '🔮', '🪄', '🎮', '🕹️', '🎰', '🎲', '🧩', '🧸', '🪅', '🪆', '♠️', '♥️', '♦️', '♣️', '♟️', '🃏', '🀄', '🎴', '🎭', '🖼️', '🎨', '🧵', '🪡', '🧶', '🎹', '🥁', '🎺', '🎷', '🎸', '🪕', '🎻', '🎲', '🎯', '🎳', '🎮', '🎰',
  // Travel & Places
  '🚗', '🚕', '🚙', '🚌', '🚎', '🏎️', '🚓', '🚑', '🚒', '🚐', '🛻', '🚚', '🚛', '🚜', '🏍️', '🛵', '🚲', '🛴', '🛹', '🛼', '🚁', '✈️', '🛩️', '🛫', '🛬', '🪂', '💺', '🚂', '🚃', '🚄', '🚅', '🚆', '🚇', '🚈', '🚉', '🚊', '🚝', '🚞', '🚋', '🚌', '🚍', '🚎', '🚐', '🚑', '🚒', '🚓', '🚔', '🚕', '🚖', '🚗', '🚘', '🚙', '🚚', '🚛', '🚜', '🏎️', '🏍️', '🛵', '🚲', '🛴', '🛹', '🛼', '🚁', '🚟', '🚠', '🚡', '🛸', '🚀', '🛰️', '💺', '🛎️', '🧳', '⌛', '⏳', '⌚', '⏰', '⏱️', '⏲️', '🕰️', '🕛', '🕧', '🕐', '🕜', '🕑', '🕝', '🕒', '🕞', '🕓', '🕟', '🕔', '🕠', '🕕', '🕡', '🕖', '🕢', '🕗', '🕣', '🕘', '🕤', '🕙', '🕥', '🕚', '🕦', '🌍', '🌎', '🌏', '🌐', '🗺️', '🗾', '🧭', '🏔️', '⛰️', '🌋', '🗻', '🏕️', '🏖️', '🏜️', '🏝️', '🏞️', '🏟️', '🏛️', '🏗️', '🧱', '🏘️', '🏚️', '🏠', '🏡', '🏢', '🏣', '🏤', '🏥', '🏦', '🏨', '🏩', '🏪', '🏫', '🏬', '🏭', '🏯', '🏰', '💒', '🗼', '🗽', '⛪', '🕌', '🛕', '🕍', '⛩️', '🕋', '⛲', '⛺', '🌁', '🌃', '🏙️', '🌄', '🌅', '🌆', '🌇', '🌉', '♨️', '🎠', '🎡', '🎢', '💈', '🎪', '🚂', '🚃', '🚄', '🚅', '🚆', '🚇', '🚈', '🚉', '🚊', '🚝', '🚞', '🚋', '🚌', '🚍', '🚎', '🚐', '🚑', '🚒', '🚓', '🚔', '🚕', '🚖', '🚗', '🚘', '🚙', '🚚', '🚛', '🚜', '🏎️', '🏍️', '🛵', '🚲', '🛴', '🛹', '🛼', '🚁', '✈️', '🛩️', '🛫', '🛬', '🪂', '💺', '🚀', '🛸',
  // Objects
  '💎', '🔪', '🗡️', '⚔️', '🛡️', '🚬', '⚰️', '🪦', '⚱️', '🏺', '🔮', '📿', '💈', '⚗️', '🔭', '🔬', '🕳️', '🩹', '🩺', '💊', '💉', '🩸', '🧬', '🦠', '🧫', '🧪', '🌡️', '🧹', '🪠', '🧺', '🧻', '🚽', '🚰', '🚿', '🛁', '🛀', '🧼', '🪥', '🪒', '🧴', '🧷', '🧹', '🧺', '🧻', '🧼', '🧽', '🧯', '🛒', '🚬', '⚰️', '🪦', '⚱️', '🏺', '💈', '🔮', '📿', '🧿', '💎', '🔪', '🗡️', '⚔️', '🛡️', '🚬',
  // Symbols
  '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️', '✝️', '☪️', '🕉️', '☸️', '✡️', '🔯', '🕎', '☯️', '☦️', '🛐', '⛎', '♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓', '🆔', '⚛️', '🉑', '☢️', '☣️', '📴', '📳', '🈶', '🈚', '🈸', '🈺', '🈷️', '✴️', '🆚', '💮', '🉐', '㊙️', '㊗️', '🈴', '🈵', '🈹', '🈲', '🅰️', '🅱️', '🆎', '🆑', '🅾️', '🆘', '❌', '⭕', '🛑', '⛔', '📛', '🚫', '💯', '💢', '♨️', '🚷', '🚯', '🚳', '🚱', '🔞', '📵', '🚭', '❗', '❓', '❕', '❔', '‼️', '⁉️', '🔅', '🔆', '〽️', '⚠️', '🚸', '🔱', '⚜️', '🔰', '♻️', '✅', '🈯', '💹', '❇️', '✳️', '❎', '🌐', '💠', 'Ⓜ️', '🌀', '💤', '🏧', '🚾', '♿', '🅿️', '🈳', '🈂️', '🛂', '🛃', '🛄', '🛅', '🚹', '🚺', '🚼', '🚻', '🚮', '🎦', '📶', '🈁', '🔣', 'ℹ️', '🔤', '🔡', '🔠', '🔢', '🔟', '🔢', '🔡', '🔠', '🔤', 'ℹ️', '🔣', '🈁', '📶', '🎦', '🚮', '🚻', '🚼', '🚺', '🚹', '🛅', '🛄', '🛃', '🛂', '🈂️', '🈳', '🅿️', '♿', '🚾', '🏧', '💤', '🌀', 'Ⓜ️', '💠', '🌐', '❎', '✳️', '❇️', '💹', '🈯', '✅', '♻️', '🔰', '⚜️', '🔱', '🚸', '⚠️', '〽️', '🔆', '🔅', '⁉️', '‼️', '❔', '❕', '❓', '❗', '🚭', '📵', '🔞', '🚱', '🚳', '🚯', '🚷', '♨️', '💢', '💯', '🚫', '📛', '⛔', '🛑', '⭕', '❌', '🆘', '🅾️', '🆑', '🆎', '🅱️', '🅰️', '🈲', '🈹', '🈵', '🈴', '㊗️', '㊙️', '🉐', '💮', '🆚', '✴️', '🈷️', '🈺', '🈸', '🈚', '🈶', '📳', '📴', '☣️', '☢️', '🉑', '⚛️', '🆔', '♓', '♒', '♑', '♐', '♏', '♎', '♍', '♌', '♋', '♊', '♉', '♈', '⛎', '🛐', '☦️', '☯️', '🕎', '🔯', '✡️', '☸️', '🕉️', '☪️', '✝️', '☮️', '💟', '💝', '💘', '💖', '💗', '💓', '💞', '💕', '❣️', '💔', '🤎', '🤍', '🖤', '💜', '💙', '💚', '💛', '🧡', '❤️',
];

// Initialize emoji picker
function initializeEmojiPicker() {
  if (!emojiPickerContent) return;
  
  // Remove duplicates from emoji array
  const uniqueEmojis = [...new Set(snapchatEmojis)];
  
  // Group emojis by category
  const categories = {
    'Smileys & People': uniqueEmojis.slice(0, 80),
    'Gestures': uniqueEmojis.slice(80, 150),
    'Love & Heart': uniqueEmojis.slice(150, 190),
    'Animals & Nature': uniqueEmojis.slice(190, 350),
    'Food & Drink': uniqueEmojis.slice(350, 450),
    'Activities': uniqueEmojis.slice(450, 500),
    'Travel & Places': uniqueEmojis.slice(500, 600),
    'Objects': uniqueEmojis.slice(600, 700),
    'Symbols': uniqueEmojis.slice(700),
  };
  
  // Create category sections
  Object.entries(categories).forEach(([categoryName, emojis]) => {
    const categoryDiv = document.createElement('div');
    categoryDiv.className = 'emojiCategory';
    
    const categoryTitle = document.createElement('div');
    categoryTitle.className = 'emojiCategoryTitle';
    categoryTitle.textContent = categoryName;
    categoryDiv.appendChild(categoryTitle);
    
    const emojiGrid = document.createElement('div');
    emojiGrid.className = 'emojiGrid';
    
    emojis.forEach(emoji => {
      const emojiBtn = document.createElement('button');
      emojiBtn.className = 'emojiItem';
      emojiBtn.textContent = emoji;
      emojiBtn.title = emoji;
      emojiBtn.addEventListener('click', () => insertEmoji(emoji));
      emojiGrid.appendChild(emojiBtn);
    });
    
    categoryDiv.appendChild(emojiGrid);
    emojiPickerContent.appendChild(categoryDiv);
  });
}

// Insert emoji into message input
function insertEmoji(emoji) {
  if (!messageInput) return;
  
  const cursorPos = messageInput.selectionStart || 0;
  const textBefore = messageInput.value.substring(0, cursorPos);
  const textAfter = messageInput.value.substring(messageInput.selectionEnd || cursorPos);
  
  messageInput.value = textBefore + emoji + textAfter;
  
  // Set cursor position after inserted emoji
  const newPos = cursorPos + emoji.length;
  messageInput.setSelectionRange(newPos, newPos);
  messageInput.focus();
  
  // Trigger input event for auto-resize
  messageInput.dispatchEvent(new Event('input', { bubbles: true }));
  
  // Close emoji picker after selection
  if (emojiPicker) {
    emojiPicker.classList.remove('active');
  }
}

// Toggle emoji picker
function toggleEmojiPicker() {
  if (!emojiPicker) return;
  emojiPicker.classList.toggle('active');
}

// Close emoji picker
function closeEmojiPicker() {
  if (!emojiPicker) return;
  emojiPicker.classList.remove('active');
}

// Event listeners for emoji picker
if (emojiButton) {
  emojiButton.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleEmojiPicker();
  });
}

if (emojiPickerClose) {
  emojiPickerClose.addEventListener('click', closeEmojiPicker);
}

// Close emoji picker when clicking outside
document.addEventListener('click', (e) => {
  if (emojiPicker && emojiPicker.classList.contains('active')) {
    if (!emojiPicker.contains(e.target) && !emojiButton.contains(e.target)) {
      closeEmojiPicker();
    }
  }
});

// Initialize emoji picker on load
initializeEmojiPicker();

// Auto-resize textarea
if (messageInput) {
  messageInput.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 200) + 'px';
  });
  
  // Handle Enter key (but allow Shift+Enter for new line)
  messageInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && !e.shiftKey && !isSendingMessages) {
      e.preventDefault();
      sendMessages();
    }
  });
}

// Handle send messages
async function sendMessages() {
  if (isSendingMessages) return;
  if (!messageInput || (!messageInput.value.trim() && selectedImages.length === 0)) {
    showToast('Please enter a message or select images/videos to send.', 'error');
    return;
  }
  
  if (!window.snapify || typeof window.snapify.requestSendMessages !== 'function') {
    showToast('Auto-send message requires the main window to be open.', 'error');
    return;
  }
  
  isSendingMessages = true;
  
  if (sendBtnMain) {
    sendBtnMain.disabled = true;
    sendBtnMain.textContent = 'Sending...';
  }
  
  const messageText = (messageInput.value || '').trim();
  const delayMs = currentDelayMs;
  
  // Request to send messages
  window.snapify.requestSendMessages(messageText, selectedImages, delayMs);
}

if (sendBtnMain) sendBtnMain.addEventListener('click', sendMessages);

// Setup progress listener for message sending
function setupSendMessageProgressListener() {
  if (!window.snapify) {
    setTimeout(setupSendMessageProgressListener, 100);
    return;
  }
  
  if (window.snapify.onSendMessageProgress) {
    window.snapify.onSendMessageProgress((data) => {
      if (data.type === 'started') {
        console.log('Started sending messages');
      } else if (data.type === 'processing') {
        console.log(`Processing webview ${data.webviewId}...`);
        if (sendBtnMain) {
          sendBtnMain.textContent = `Sending to ${data.webviewTitle || data.webviewId}...`;
        }
      } else if (data.type === 'success') {
        console.log(`Successfully sent messages in webview ${data.webviewId}`);
      } else if (data.type === 'error') {
        console.error(`Error sending messages in webview ${data.webviewId}:`, data.error);
      } else if (data.type === 'finished') {
        isSendingMessages = false;
        if (sendBtnMain) {
          sendBtnMain.disabled = false;
          sendBtnMain.textContent = 'Start Sending';
        }
        
        if (data.error && data.error.includes('No logged-in webviews')) {
          showToast('No logged-in webviews found. Please log in to at least one webview before sending messages.', 'error');
        } else if (data.result) {
          const result = data.result;
          
          if (result.success && result.successCount > 0) {
            showToast(`Successfully sent ${result.successCount} message${result.successCount !== 1 ? 's' : ''} to your friends`, 'success');
          } else if (result.totalFriends > 0) {
            // Some messages were attempted but failed
            if (result.successCount > 0) {
              showToast(`Sent ${result.successCount} message${result.successCount !== 1 ? 's' : ''}. Some messages may have failed.`, 'info');
            } else {
              showToast('Failed to send messages. Please check your connection and try again.', 'error');
            }
          } else {
            // No results available or no friends found
            showToast('No messages were sent. No friends found in the logged-in accounts.', 'info');
          }
        }
      }
    });
  }
}

// Initialize
updateDelayDisplay();
setupSendMessageProgressListener();
