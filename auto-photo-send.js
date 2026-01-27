// Auto Photo Send Script
// This script automatically sends photos to selected friends using the camera workflow
// It opens camera once, takes a photo, and sends to multiple friends via the Send To modal

const AUTO_PHOTO_SEND_SCRIPT = `
(async function(delayMs, imagesBase64, selectedFriends) {
  'use strict';
  
  const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  
  // Helper function to get a random image from the array
  const getRandomImage = () => {
    if (!imagesBase64 || !Array.isArray(imagesBase64) || imagesBase64.length === 0) {
      return null;
    }
    const randomIndex = Math.floor(Math.random() * imagesBase64.length);
    return imagesBase64[randomIndex];
  };
  
  // Helper function to show a toast notification in the webview
  const showToast = (message, duration = 3000) => {
    try {
      // Remove any existing toast
      const existingToast = document.getElementById('snapify-auto-send-toast');
      if (existingToast) {
        existingToast.remove();
      }
      
      // Create toast element
      const toast = document.createElement('div');
      toast.id = 'snapify-auto-send-toast';
      toast.style.cssText = \`
        position: fixed;
        top: 20px;
        right: 20px;
        background: rgba(0, 0, 0, 0.85);
        color: #fff;
        padding: 12px 20px;
        border-radius: 8px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 14px;
        font-weight: 500;
        z-index: 999999;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        animation: slideIn 0.3s ease-out;
        max-width: 400px;
        word-wrap: break-word;
      \`;
      toast.textContent = message;
      
      // Add animation
      const style = document.createElement('style');
      style.textContent = \`
        @keyframes slideIn {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        @keyframes slideOut {
          from {
            transform: translateX(0);
            opacity: 1;
          }
          to {
            transform: translateX(100%);
            opacity: 0;
          }
        }
      \`;
      if (!document.getElementById('snapify-toast-styles')) {
        style.id = 'snapify-toast-styles';
        document.head.appendChild(style);
      }
      
      document.body.appendChild(toast);
      
      // Remove toast after duration
      setTimeout(() => {
        if (toast.parentNode) {
          toast.style.animation = 'slideOut 0.3s ease-out';
          setTimeout(() => {
            if (toast.parentNode) {
              toast.remove();
            }
          }, 300);
        }
      }, duration);
    } catch (e) {
      // Fallback if DOM manipulation fails
    }
  };
        
        // Helper function to perform a realistic click
        const performRealisticClick = (element) => {
          if (!element) return false;
          
          // Focus the element first
          if (element.focus) {
            try {
              element.focus();
            } catch (e) {}
          }
          
          // Get element position for accurate mouse events
          const rect = element.getBoundingClientRect();
          const x = rect.left + rect.width / 2;
          const y = rect.top + rect.height / 2;
          
          // Create and dispatch mouse events in sequence
          const mouseDownEvent = new MouseEvent('mousedown', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            screenX: x,
            screenY: y,
            button: 0,
            buttons: 1
          });
          
          const mouseUpEvent = new MouseEvent('mouseup', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            screenX: x,
            screenY: y,
            button: 0,
            buttons: 0
          });
          
          const clickEvent = new MouseEvent('click', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            screenX: x,
            screenY: y,
            button: 0,
            buttons: 0,
            detail: 1
          });
          
          // Dispatch events in the correct order
          element.dispatchEvent(mouseDownEvent);
          element.dispatchEvent(mouseUpEvent);
          element.dispatchEvent(clickEvent);
          
          // Also try React fiber handlers if available
          try {
            const reactKey = Object.keys(element).find(key => 
              key.startsWith('__reactFiber') || 
              key.startsWith('__reactInternalInstance') ||
              key.startsWith('__reactContainer')
            );
            
            if (reactKey && element[reactKey]) {
              const reactFiber = element[reactKey];
              
              // Try to find onClick handler
              let onClickHandler = null;
              if (reactFiber && reactFiber.memoizedProps && reactFiber.memoizedProps.onClick) {
                onClickHandler = reactFiber.memoizedProps.onClick;
              } else if (reactFiber && reactFiber.return && reactFiber.return.memoizedProps && reactFiber.return.memoizedProps.onClick) {
                onClickHandler = reactFiber.return.memoizedProps.onClick;
              } else if (reactFiber && reactFiber.stateNode && reactFiber.stateNode.props && reactFiber.stateNode.props.onClick) {
                onClickHandler = reactFiber.stateNode.props.onClick;
              }
              
              if (onClickHandler) {
                const syntheticEvent = {
                  target: element,
                  currentTarget: element,
                  bubbles: true,
                  cancelable: true,
                  defaultPrevented: false,
                  eventPhase: 3,
                  isTrusted: false,
                  nativeEvent: clickEvent,
                  preventDefault: () => {},
                  stopPropagation: () => {},
                  type: 'click',
                  persist: () => {},
                  clientX: x,
                  clientY: y,
                  button: 0,
                  buttons: 0
                };
                onClickHandler(syntheticEvent);
              }
            }
          } catch (e) {
            // React fiber access failed, continue with normal events
          }
          
          return true;
        };
        
  // Helper function to set input value and trigger events (async)
  const setInputValue = async (input, value) => {
    if (!input) return false;
    
    // Focus the input
    input.focus();
          await delay(50);
    
    // Set value
    input.value = value;
    
    // Trigger input events
    const inputEvent = new Event('input', { bubbles: true, cancelable: true });
    const changeEvent = new Event('change', { bubbles: true, cancelable: true });
    
    input.dispatchEvent(inputEvent);
    input.dispatchEvent(changeEvent);
    
    // Try React handlers
    try {
      const reactKey = Object.keys(input).find(key => 
        key.startsWith('__reactFiber') || key.startsWith('__reactInternalInstance')
      );
      if (reactKey && input[reactKey]) {
        const reactFiber = input[reactKey];
        if (reactFiber && reactFiber.memoizedProps) {
          if (reactFiber.memoizedProps.onChange) {
            const syntheticEvent = {
              target: input,
              currentTarget: input,
              value: value,
              bubbles: true,
              cancelable: true
            };
            reactFiber.memoizedProps.onChange(syntheticEvent);
          }
          if (reactFiber.memoizedProps.onInput) {
            const syntheticEvent = {
              target: input,
              currentTarget: input,
              value: value,
              bubbles: true,
              cancelable: true
            };
            reactFiber.memoizedProps.onInput(syntheticEvent);
          }
        }
      }
    } catch (e) {
      // React access failed, continue
    }
    
    return true;
  };
  
  // Helper function to check if a modal is visible/opened
  const isModalVisible = (element) => {
    if (!element) return false;
    const style = window.getComputedStyle(element);
    return style.display !== 'none' && 
           style.opacity !== '0' && 
           element.offsetParent !== null;
  };
  
  // Helper function to check if all modals are closed
  const areAllModalsClosed = () => {
    // Check for camera modal (div.Nuu9e)
    const cameraModal = document.querySelector('div.Nuu9e');
    if (isModalVisible(cameraModal)) {
      return false;
    }
    
    // Check for check friend modal (form.tvul8.pebzM)
    const checkFriendModal = document.querySelector('form.tvul8.pebzM') || 
                             document.querySelector('form.tvul8') || 
                             document.querySelector('form.pebzM');
    if (isModalVisible(checkFriendModal)) {
      return false;
    }
    
    // Check for photo view modal (button with class xHw7V.T0LP0.STlkX indicates photo view is open)
    const photoViewBackButton = document.querySelector('button.xHw7V.T0LP0.STlkX[title*="Close snap preview"]') ||
                                 document.querySelector('button.xHw7V.T0LP0.STlkX');
    if (photoViewBackButton && isModalVisible(photoViewBackButton)) {
      return false;
    }
    
    return true;
  };
  
  // Helper function to try closing any remaining modals
  const tryCloseAllModals = async () => {
    // Try to close check friend modal first (if still open)
    let checkFriendModal = document.querySelector('form.tvul8.pebzM') || 
                           document.querySelector('form.tvul8') || 
                           document.querySelector('form.pebzM');
    if (isModalVisible(checkFriendModal)) {
      // Try back button
      let backButton = checkFriendModal.querySelector('button.tTyKn.DjPBk.eKaL7.Bnaur') ||
                       checkFriendModal.querySelector('button.tTyKn.DjPBk') ||
                       checkFriendModal.querySelector('button.tTyKn');
      if (backButton && backButton.offsetParent !== null) {
        performRealisticClick(backButton);
        await delay(200);
      }
    }
    
    // Try to close photo view modal (if still open)
    let photoViewBackButton = document.querySelector('button.xHw7V.T0LP0.STlkX[title*="Close snap preview"]') ||
                              document.querySelector('button.xHw7V.T0LP0.STlkX');
    if (photoViewBackButton && isModalVisible(photoViewBackButton)) {
      performRealisticClick(photoViewBackButton);
      await delay(200);
    }
    
    // Try to close camera modal (if still open)
    let cameraModal = document.querySelector('div.Nuu9e');
    if (isModalVisible(cameraModal)) {
      let closeCameraButton = document.querySelector('button.AJ_5h[title*="Turn off camera"]') ||
                              document.querySelector('button.AJ_5h');
      if (closeCameraButton && closeCameraButton.offsetParent !== null) {
        performRealisticClick(closeCameraButton);
        await delay(200);
      }
    }
  };
  
  try {
    // Step 1: Load chosen users from "Auto Send Photo" modal (already loaded via selectedFriends parameter)
    if (!selectedFriends || !Array.isArray(selectedFriends) || selectedFriends.length === 0) {
      const errorMsg = 'No friends selected. Please select at least one friend in the Auto Send Photo modal.';
      showToast(errorMsg, 6000);
      return { success: false, error: errorMsg };
    }
    
    // Display toast with count of selectedFriends
    const friendsCount = selectedFriends.length;
    const toastMessage = \`Starting auto photo send workflow for \${friendsCount} friend\${friendsCount !== 1 ? 's' : ''}\`;
    showToast(toastMessage, 6000);
    
    // Step 2: Find "camera view" section
    // Camera view: <div class="G3Z4U Xg7U0">…</div>
    // Full path: #root > div.Fpg8t > div.Vbjsg.WJjwl > div > div > div
    let cameraView = null;
    for (let i = 0; i < 20; i++) {
      // Try class-based selector first (more maintainable)
      cameraView = document.querySelector('div.G3Z4U.Xg7U0');
      // Fallback: try full path if class selector doesn't work
      if (!cameraView) {
        cameraView = document.querySelector('#root > div.Fpg8t > div.Vbjsg.WJjwl > div > div > div.G3Z4U.Xg7U0');
      }
        if (cameraView) {
          const style = window.getComputedStyle(cameraView);
          if (style.display !== 'none' && cameraView.offsetParent !== null) {
            break;
          }
        }
            await delay(50);
          }
    
    // If camera view doesn't exist, click any friend item to toggle it
    if (!cameraView || window.getComputedStyle(cameraView).display === 'none') {
      
      // Find friend list
      let friendList = null;
      for (let i = 0; i < 20; i++) {
        friendList = document.querySelector('div.ReactVirtualized__Grid__innerScrollContainer[role="list"]');
        if (friendList) break;
        await delay(50);
      }
      
      if (friendList) {
        // Find any friend item
        // Friend item: <div role="listitem" style="height: 74px; left: 0px; position: absolute; top: 74px; width: 100%;">…</div>
        let friendItem = null;
        for (let i = 0; i < 20; i++) {
          const items = friendList.querySelectorAll('div[role="listitem"]');
          if (items.length > 0) {
            friendItem = items[0];
            break;
          }
          await delay(50);
        }
        
        if (friendItem) {
          friendItem.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await delay(100);
          performRealisticClick(friendItem);
          await delay(300);
          
          // Check again for camera view
          for (let i = 0; i < 20; i++) {
            cameraView = document.querySelector('div.G3Z4U.Xg7U0');
            if (!cameraView) {
              cameraView = document.querySelector('#root > div.Fpg8t > div.Vbjsg.WJjwl > div > div > div.G3Z4U.Xg7U0');
            }
            if (cameraView) {
              const style = window.getComputedStyle(cameraView);
              if (style.display !== 'none' && cameraView.offsetParent !== null) {
                break;
              }
            }
            await delay(50);
          }
        }
      }
    }
    
    if (!cameraView || window.getComputedStyle(cameraView).display === 'none') {
      return { success: false, error: 'Camera view section not found or not visible' };
    }
    
    // Step 3: Click "open camera button" to load camera
    // Open camera button: <button type="button" class="FBYjn gK0xL W5dIq"></button>
    // Full path: #root > div.Fpg8t > div.Vbjsg.WJjwl > div > div > div > div.L3KxA > div.IiObz.VvubJ > div > div > div > div > div > div > div > div > div > div > button.FBYjn.gK0xL.W5dIq
    let openCameraButton = null;
    for (let i = 0; i < 20; i++) {
      // First, try to find button within the camera view section (more specific)
      if (cameraView) {
        openCameraButton = cameraView.querySelector('button.FBYjn.gK0xL.W5dIq');
      }
      // Fallback: try document-wide search
      if (!openCameraButton) {
        openCameraButton = document.querySelector('button.FBYjn.gK0xL.W5dIq');
      }
      // Fallback: try full path selector
      if (!openCameraButton) {
        openCameraButton = document.querySelector('#root > div.Fpg8t > div.Vbjsg.WJjwl > div > div > div > div.L3KxA > div.IiObz.VvubJ > div > div > div > div > div > div > div > div > div > div > button.FBYjn.gK0xL.W5dIq');
      }
      if (!openCameraButton) {
        // Try finding by partial classes
        openCameraButton = document.querySelector('button.FBYjn.gK0xL');
      }
      if (!openCameraButton) {
        openCameraButton = document.querySelector('button.FBYjn');
        }
      if (openCameraButton && openCameraButton.offsetParent !== null) {
        break;
      }
      await delay(50);
    }
    
    if (!openCameraButton || openCameraButton.offsetParent === null) {
      return { success: false, error: 'Open camera button not found' };
    }
    
    openCameraButton.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await delay(50);
    performRealisticClick(openCameraButton);
    await delay(200 + delayMs);
        
    // Wait for camera to load
    let cameraModal = null;
        for (let i = 0; i < 20; i++) {
          cameraModal = document.querySelector('div.Nuu9e');
          if (cameraModal) {
            const style = window.getComputedStyle(cameraModal);
        if (style.opacity !== '0' && cameraModal.offsetParent !== null && style.display !== 'none') {
              break;
            }
          }
          await delay(30);
        }
        
    if (!cameraModal) {
      return { success: false, error: 'Camera modal did not appear' };
        }
        
        // Wait for camera video stream to load (reduced iterations and delay)
        for (let i = 0; i < 15; i++) {
          const videoElements = cameraModal.querySelectorAll('video');
          if (videoElements.length > 0) {
            let videoReady = false;
            for (const video of videoElements) {
              if (video.readyState >= 2 || video.src || video.srcObject) {
                videoReady = true;
                break;
              }
            }
            if (videoReady) break;
          }
          await delay(30);
        }
          await delay(100);
        
    // Step 4: Click "shot camera button" and display photo
    // Shot camera button: <button type="button" class="fE2D5">
        let shotButton = null;
        for (let i = 0; i < 15; i++) {
          shotButton = cameraModal.querySelector('button.fE2D5');
          if (shotButton && shotButton.offsetParent !== null) {
            break;
          }
          await delay(30);
        }
        
    if (!shotButton || shotButton.offsetParent === null) {
      return { success: false, error: 'Shot camera button not found' };
    }
    
    shotButton.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await delay(100);
          
          // Get element position
    const rect = shotButton.getBoundingClientRect();
          const x = rect.left + rect.width / 2;
          const y = rect.top + rect.height / 2;
          
          // Create comprehensive event sequence
          const pointerDownEvent = new PointerEvent('pointerdown', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            pointerId: 1,
            pointerType: 'mouse',
            button: 0,
            buttons: 1,
            isPrimary: true
          });
          
          const pointerUpEvent = new PointerEvent('pointerup', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            pointerId: 1,
            pointerType: 'mouse',
            button: 0,
            buttons: 0,
            isPrimary: true
          });
          
          const mouseDownEvent = new MouseEvent('mousedown', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            screenX: x,
            screenY: y,
            button: 0,
            buttons: 1,
            detail: 0
          });
          
          const mouseUpEvent = new MouseEvent('mouseup', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            screenX: x,
            screenY: y,
            button: 0,
            buttons: 0,
            detail: 1
          });
          
          const clickEvent = new MouseEvent('click', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            screenX: x,
            screenY: y,
            button: 0,
            buttons: 0,
            detail: 1
          });
          
    // Get inner div if exists
    const innerButton = shotButton.querySelector('div[role="button"][tabindex="0"]');
    const targetElement = innerButton || shotButton;
    
    targetElement.dispatchEvent(pointerDownEvent);
    targetElement.dispatchEvent(mouseDownEvent);
            await delay(30);
    targetElement.dispatchEvent(pointerUpEvent);
    targetElement.dispatchEvent(mouseUpEvent);
    targetElement.dispatchEvent(clickEvent);
          shotButton.dispatchEvent(pointerDownEvent);
          shotButton.dispatchEvent(mouseDownEvent);
          await delay(30);
          shotButton.dispatchEvent(pointerUpEvent);
          shotButton.dispatchEvent(mouseUpEvent);
          shotButton.dispatchEvent(clickEvent);
          
          await delay(300 + delayMs);
        
    // Wait for photo to appear and replace with prepared image
    // Photo tag: <img class="VcjuA" src="blob:https://www.snapchat.com/...">
        const imageBase64 = getRandomImage();
    if (imageBase64) {
          let photoImg = null;
          for (let i = 0; i < 30; i++) {
        photoImg = document.querySelector('img.VcjuA');
              if (photoImg && photoImg.src) {
                break;
            }
            await delay(50);
          }
          
          if (photoImg && photoImg.src) {
              let imageDataUrl = imageBase64;
              if (!imageDataUrl.startsWith('data:')) {
                imageDataUrl = 'data:image/jpeg;base64,' + imageBase64;
              }
              
              photoImg.src = imageDataUrl;
              if (photoImg.srcset) {
                photoImg.srcset = imageDataUrl;
              }
              
              const loadEvent = new Event('load', { bubbles: true });
              photoImg.dispatchEvent(loadEvent);
              await delay(200);
          }
        }
        
    // Step 5: Click "Send To" button to display "check friend modal form"
    // Send To button: <button class="YatIx fGS78 eKaL7 Bnaur" type="button">…</button>
        let sendToButton = null;
        for (let i = 0; i < 20; i++) {
          sendToButton = document.querySelector('button.YatIx.fGS78.eKaL7.Bnaur');
          if (!sendToButton) {
            sendToButton = document.querySelector('button.YatIx.fGS78');
          }
          if (!sendToButton) {
            sendToButton = document.querySelector('button.YatIx');
          }
      if (sendToButton && sendToButton.offsetParent !== null) {
                break;
              }
      await delay(50);
          }
          
    if (!sendToButton || sendToButton.offsetParent === null) {
      return { success: false, error: 'Send To button not found' };
    }
    
    sendToButton.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await delay(100);
    performRealisticClick(sendToButton);
    await delay(300 + delayMs);
    
    // Wait for check friend modal form to appear
    // Check friend modal form: <form class="tvul8 pebzM">
    let checkFriendModal = null;
    for (let i = 0; i < 20; i++) {
      checkFriendModal = document.querySelector('form.tvul8.pebzM');
      if (!checkFriendModal) {
        checkFriendModal = document.querySelector('form.tvul8');
      }
      if (!checkFriendModal) {
        checkFriendModal = document.querySelector('form.pebzM');
      }
      if (checkFriendModal) {
        const style = window.getComputedStyle(checkFriendModal);
        if (style.opacity !== '0' && checkFriendModal.offsetParent !== null && style.display !== 'none') {
            break;
        }
          }
          await delay(50);
        }
        
    if (!checkFriendModal) {
      return { success: false, error: 'Check friend modal form not found' };
    }
    
    // Step 6-8: Process each selected friend
    // Friend filter input: <input dir="auto" class="dmsdi" type="text" role="searchbox" ...>
    // Filtered friend list: <ul class="s7loS">…</ul>
    // Filtered friend item: <div class="Ewflr">…</div>
    // Filtered friend username: <div class="RBx9s nonIntl">Harry p</div>
    // Clear button filtering: <svg width="20" height="21" ... class="pG8Jq">…</svg>
    
    let friendFilterInput = null;
    for (let i = 0; i < 20; i++) {
      friendFilterInput = checkFriendModal.querySelector('input.dmsdi[type="text"][role="searchbox"]');
      if (friendFilterInput && friendFilterInput.offsetParent !== null) {
        break;
      }
            await delay(50);
          }
          
    if (!friendFilterInput) {
      return { success: false, error: 'Friend filter input not found' };
    }
    
    let selectedCount = 0;
    let notFoundCount = 0;
    
    for (let i = 0; i < selectedFriends.length; i++) {
      const selectedFriend = selectedFriends[i];
      
      // Show toast to indicate we're processing this friend
      showToast(\`Processing friend \${i + 1}/\${selectedFriends.length}: \${selectedFriend}\`, 2000);
      
      // Clear input first
      friendFilterInput.focus();
      await delay(50);
      friendFilterInput.value = '';
      friendFilterInput.dispatchEvent(new Event('input', { bubbles: true }));
      friendFilterInput.dispatchEvent(new Event('change', { bubbles: true }));
      await delay(100);
      
      // Enter friend name in filter input
      await setInputValue(friendFilterInput, selectedFriend);
      
      // Wait for filtered friend list to update (combined delay)
      await delay(300);
      
      // Find filtered friend list
      let filteredFriendList = checkFriendModal.querySelector('ul.s7loS');
      
      if (filteredFriendList) {
        // Get all <li> children
        const listItems = filteredFriendList.querySelectorAll('li');
        
        // If 2 or more children, the 2nd child (index 1) is the friend item
        if (listItems.length >= 2) {
          // Get the 2nd child <li> element
          const friendListItem = listItems[1];
          
          // Find the friend item div inside it
          const friendItem = friendListItem.querySelector('div.Ewflr');
          
          if (friendItem) {
            // Check if friend item has "Already Selected" text
            const friendItemText = friendItem.textContent || '';
            const hasAlreadySelected = friendItemText.toLowerCase().includes('already selected');
            
            // Check if friend item is already checked (look for checked checkbox or selected state)
            const checkedCheckbox = friendItem.querySelector('input[type="checkbox"]:checked');
            const hasCheckedState = friendItem.classList.contains('selected') || 
                                   friendItem.getAttribute('aria-selected') === 'true' ||
                                   checkedCheckbox !== null;
            
            // If friend is already selected or checked, clear filter and skip
            if (hasAlreadySelected || hasCheckedState) {
              // Find and click the clear filter button (SVG with class "pG8Jq")
              const clearFilterButton = checkFriendModal.querySelector('svg.pG8Jq');
              if (clearFilterButton) {
                // Find the parent button or clickable element
                let clickableElement = clearFilterButton.closest('button');
                if (!clickableElement) {
                  clickableElement = clearFilterButton.parentElement;
                }
                if (clickableElement) {
                  clickableElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  await delay(100);
                  if (clickableElement.click) {
                    clickableElement.click();
                  } else {
                    performRealisticClick(clickableElement);
                  }
                  await delay(150);
                }
              }
              // Skip this friend (already selected)
              notFoundCount++;
              await delay(100);
            } else {
              // Friend is not already selected, proceed with clicking
              friendItem.scrollIntoView({ behavior: 'smooth', block: 'center' });
              await delay(100);
              
              // Click the friend item
              if (friendItem.click) {
                friendItem.click();
              } else {
                performRealisticClick(friendItem);
              }
              
              selectedCount++;
              await delay(150);
            }
          } else {
            notFoundCount++;
            await delay(100);
          }
        } else {
          // Only 1 child (Results heading) - no friend found
          notFoundCount++;
          await delay(100);
        }
      } else {
        // Filtered list not found
        notFoundCount++;
        await delay(100);
      }
    }
    
    
    // Step 9: After filtering all friends, check for Send button and click it
    // Send button: <button class="TYX6O eKaL7 Bnaur" type="submit">…</button>
    let sendButton = null;
    for (let i = 0; i < 20; i++) {
      sendButton = checkFriendModal.querySelector('button.TYX6O.eKaL7.Bnaur[type="submit"]');
              if (!sendButton) {
        sendButton = checkFriendModal.querySelector('button.TYX6O.eKaL7.Bnaur');
      }
      if (!sendButton) {
        sendButton = checkFriendModal.querySelector('button.TYX6O');
                  }
              if (sendButton) {
                break;
              }
              await delay(50);
            }
            
            if (sendButton) {
      // Send button exists, click it (button is fixed at modal bottom, no need to scroll)
      performRealisticClick(sendButton);
      
      // Wait for confirmation that Send button was clicked and processed
      // Check if the checkFriendModal disappears (indicating successful send)
      let modalClosed = false;
      for (let i = 0; i < 30; i++) {
        const style = window.getComputedStyle(checkFriendModal);
        if (style.display === 'none' || style.opacity === '0' || checkFriendModal.offsetParent === null) {
          modalClosed = true;
          break;
        }
        await delay(100);
      }
      
      // Additional delay to ensure send is fully processed
      await delay(300 + delayMs);
      
      // CRITICAL: Wait for ALL modals to close before returning success
      // This ensures the next round doesn't start until all steps are complete
      let allModalsClosed = false;
      let attempts = 0;
      const maxAttempts = 50; // Wait up to 5 seconds (50 * 100ms)
      
      while (attempts < maxAttempts && !allModalsClosed) {
        allModalsClosed = areAllModalsClosed();
        
        if (!allModalsClosed) {
          // Try to close any remaining modals
          await tryCloseAllModals();
          await delay(100);
          attempts++;
        }
      }
      
      // If modals still aren't closed after max attempts, return error
      if (!allModalsClosed) {
        const errorMsg = 'Modals did not close after sending. Cannot start next round.';
        showToast(errorMsg, 5000);
        return {
          success: false,
          sentCount: selectedCount,
          errorCount: notFoundCount + 1,
          selectedFriends: selectedFriends.length,
          foundCount: selectedCount,
          notFoundCount: notFoundCount,
          error: errorMsg,
          message: \`Sent to \${selectedCount} friend\${selectedCount !== 1 ? 's' : ''}, but modals did not close properly.\`
        };
      }
      
      // All modals are closed, safe to return success
      const successMessage = \`Successfully sent photo to \${selectedCount} friend\${selectedCount !== 1 ? 's' : ''}. \${notFoundCount > 0 ? notFoundCount + ' friend' + (notFoundCount !== 1 ? 's' : '') + ' not found.' : ''}\`;
      showToast(successMessage, 5000);
      
      return {
        success: true,
        sentCount: selectedCount, // Number of friends successfully sent to
        errorCount: notFoundCount,
        selectedFriends: selectedFriends.length,
        foundCount: selectedCount,
        notFoundCount: notFoundCount,
        message: successMessage
      };
    } else {
      // Send button not found, go back and close all modals
      
      // Back button of check friend modal: <button class="tTyKn DjPBk eKaL7 Bnaur" type="button">…</button>
      let backButton = null;
      for (let i = 0; i < 20; i++) {
        backButton = checkFriendModal.querySelector('button.tTyKn.DjPBk.eKaL7.Bnaur');
        if (!backButton) {
          backButton = checkFriendModal.querySelector('button.tTyKn.DjPBk');
                  }
        if (!backButton) {
          backButton = checkFriendModal.querySelector('button.tTyKn');
        }
        if (backButton && backButton.offsetParent !== null) {
          break;
        }
        await delay(50);
      }
      
      if (backButton && backButton.offsetParent !== null) {
        performRealisticClick(backButton);
        await delay(200);
      }
      
      // Back button of photo view modal: <button type="button" class="xHw7V T0LP0 STlkX" title="Close snap preview and return to camera.">…</button>
      let photoViewBackButton = null;
      for (let i = 0; i < 20; i++) {
        photoViewBackButton = document.querySelector('button.xHw7V.T0LP0.STlkX[title*="Close snap preview"]');
        if (!photoViewBackButton) {
          photoViewBackButton = document.querySelector('button.xHw7V.T0LP0.STlkX');
        }
        if (photoViewBackButton && photoViewBackButton.offsetParent !== null) {
          break;
        }
        await delay(50);
        }
        
      if (photoViewBackButton && photoViewBackButton.offsetParent !== null) {
        performRealisticClick(photoViewBackButton);
        await delay(200);
      }
      
      // Close button of camera view modal: <button type="button" class="AJ_5h" title="Turn off camera">
      let closeCameraButton = null;
      for (let i = 0; i < 20; i++) {
        closeCameraButton = document.querySelector('button.AJ_5h[title*="Turn off camera"]');
        if (!closeCameraButton) {
          closeCameraButton = document.querySelector('button.AJ_5h');
        }
        if (closeCameraButton && closeCameraButton.offsetParent !== null) {
          break;
        }
        await delay(50);
          }
      
      if (closeCameraButton && closeCameraButton.offsetParent !== null) {
        performRealisticClick(closeCameraButton);
        await delay(200);
    }
    
    // CRITICAL: Wait for ALL modals to close before returning
    // This ensures the next round doesn't start until all steps are complete
    let allModalsClosed = false;
    let attempts = 0;
    const maxAttempts = 50; // Wait up to 5 seconds (50 * 100ms)
    
    while (attempts < maxAttempts && !allModalsClosed) {
      allModalsClosed = areAllModalsClosed();
      
      if (!allModalsClosed) {
        // Try to close any remaining modals
        await tryCloseAllModals();
        await delay(100);
        attempts++;
      }
    }
    
    // Return error (modals should be closed by now, but we still return error for Send button not found)
    return {
        success: false,
        sentCount: 0,
        errorCount: 1,
        selectedFriends: selectedFriends.length,
        foundCount: selectedCount,
        notFoundCount: notFoundCount,
        error: 'Send button did not appear.',
        message: \`Processed \${selectedFriends.length} friends: \${selectedCount} found, \${notFoundCount} not found. Send button did not appear.\`
      };
    }
    
  } catch (error) {
    return { success: false, error: error.message };
  }
})
`;

module.exports = { AUTO_PHOTO_SEND_SCRIPT };
