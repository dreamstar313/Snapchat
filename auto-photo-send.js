// Auto Photo Send Script
// This script automatically sends photos to selected friends using the camera workflow
// It opens camera once, takes a photo, and sends to multiple friends via the Send To modal

const AUTO_PHOTO_SEND_SCRIPT = `
(async function(imagesBase64, selectedFriends) {
  'use strict';
  
  const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const delayMs = 500; // Fixed delay of 500ms for camera operations
  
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
        
        // Helper function to perform a realistic click (without x,y coordinates)
        const performRealisticClick = (element) => {
          if (!element) return false;
          
          // Focus the element first
          if (element.focus) {
            try {
              element.focus();
            } catch (e) {}
          }
          
          // Try simple click() method first (works for most elements)
          try {
            if (element.click && typeof element.click === 'function') {
              element.click();
              return true;
            }
          } catch (e) {
            // click() failed, continue with event dispatch
          }
          
          // Create and dispatch mouse events in sequence (without x,y coordinates)
          const mouseDownEvent = new MouseEvent('mousedown', {
            view: window,
            bubbles: true,
            cancelable: true,
            button: 0,
            buttons: 1
          });
          
          const mouseUpEvent = new MouseEvent('mouseup', {
            view: window,
            bubbles: true,
            cancelable: true,
            button: 0,
            buttons: 0
          });
          
          const clickEvent = new MouseEvent('click', {
            view: window,
            bubbles: true,
            cancelable: true,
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
          await delay(10);
    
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
  
  // Helper function to close camera modal using back/close buttons
  const closeCameraModal = async () => {
    // Try close button of camera view modal: <button type="button" class="AJ_5h" title="Turn off camera">
    let closeCameraButton = null;
    for (let i = 0; i < 5; i++) {
      closeCameraButton = document.querySelector('button.AJ_5h[title*="Turn off camera"]');
      if (!closeCameraButton) {
        closeCameraButton = document.querySelector('button.AJ_5h');
      }
      if (closeCameraButton && closeCameraButton.offsetParent !== null) {
        break;
      }
      await delay(20);
    }
    
    if (closeCameraButton && closeCameraButton.offsetParent !== null) {
      performRealisticClick(closeCameraButton);
      await delay(100);
      return true;
    }
    
    // Try back button of photo view modal: <button type="button" class="xHw7V T0LP0 STlkX" title="Close snap preview and return to camera.">
    let photoViewBackButton = null;
    for (let i = 0; i < 5; i++) {
      photoViewBackButton = document.querySelector('button.xHw7V.T0LP0.STlkX[title*="Close snap preview"]');
      if (!photoViewBackButton) {
        photoViewBackButton = document.querySelector('button.xHw7V.T0LP0.STlkX');
      }
      if (!photoViewBackButton) {
        photoViewBackButton = document.querySelector('button.xHw7V');
      }
      if (photoViewBackButton && photoViewBackButton.offsetParent !== null) {
        break;
      }
      await delay(20);
    }
    
    if (photoViewBackButton && photoViewBackButton.offsetParent !== null) {
      performRealisticClick(photoViewBackButton);
      await delay(100);
      // After closing photo view, try to close camera modal again
      closeCameraButton = document.querySelector('button.AJ_5h[title*="Turn off camera"]');
      if (!closeCameraButton) {
        closeCameraButton = document.querySelector('button.AJ_5h');
      }
      if (closeCameraButton && closeCameraButton.offsetParent !== null) {
        performRealisticClick(closeCameraButton);
        await delay(100);
      }
      return true;
    }
    
    return false;
  };
  
  // Helper function to close check friend modal using back button
  const closeCheckFriendModal = async () => {
    // Back button of check friend modal: <button class="tTyKn DjPBk eKaL7 Bnaur" type="button">…</button>
    let backButton = null;
    for (let i = 0; i < 5; i++) {
      backButton = document.querySelector('button.tTyKn.DjPBk.eKaL7.Bnaur');
      if (!backButton) {
        backButton = document.querySelector('button.tTyKn.DjPBk');
      }
      if (!backButton) {
        backButton = document.querySelector('button.tTyKn');
      }
      if (backButton && backButton.offsetParent !== null) {
        break;
      }
      await delay(20);
    }
    
    if (backButton && backButton.offsetParent !== null) {
      performRealisticClick(backButton);
      await delay(100);
      return true;
    }
    
    return false;
  };
  
  try {
    // Step 1: Load chosen users from "Auto Send Photo" modal (already loaded via selectedFriends parameter)
    if (!selectedFriends || !Array.isArray(selectedFriends) || selectedFriends.length === 0) {
      const errorMsg = 'No friends selected. Please select at least one friend in the Auto Send Photo modal.';
      showToast(errorMsg, 6000);
      return { success: false, error: errorMsg };
    }
    
    // Display toast with count of selectedFriends (reduced duration for speed)
    const friendsCount = selectedFriends.length;
    const toastMessage = \`Starting auto photo send workflow for \${friendsCount} friend\${friendsCount !== 1 ? 's' : ''}\`;
    showToast(toastMessage, 2000);
    
    // Step 3: Find "camera view" section
    // Camera view: <div class="G3Z4U Xg7U0">…</div>
    // Full path: #root > div.Fpg8t > div.Vbjsg.WJjwl > div > div > div
    let cameraView = null;
    for (let i = 0; i < 10; i++) {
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
            await delay(20);
          }
    
    // If camera view doesn't exist, click any friend item to toggle it
    if (!cameraView || window.getComputedStyle(cameraView).display === 'none') {
      
      // Find friend list
      let friendList = null;
      for (let i = 0; i < 10; i++) {
        friendList = document.querySelector('div.ReactVirtualized__Grid__innerScrollContainer[role="list"]');
        if (friendList) break;
        await delay(20);
      }
      
      if (friendList) {
        // Find any friend item
        // Friend item: <div role="listitem" style="height: 74px; left: 0px; position: absolute; top: 74px; width: 100%;">…</div>
        let friendItem = null;
        for (let i = 0; i < 10; i++) {
          const items = friendList.querySelectorAll('div[role="listitem"]');
          if (items.length > 0) {
            friendItem = items[0];
            break;
          }
          await delay(20);
        }
        
        if (friendItem) {
          performRealisticClick(friendItem);
          await delay(100);
          
          // Check again for camera view
          for (let i = 0; i < 10; i++) {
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
            await delay(20);
          }
        }
      }
    }
    
    if (!cameraView || window.getComputedStyle(cameraView).display === 'none') {
      return { success: false, error: 'Camera view section not found or not visible' };
    }
    
    // Step 2: Check if Photo Preview is already open (not first round)
    // Photo Preview indicators: <img class="VcjuA"> or <button class="xHw7V T0LP0 STlkX" title="Close snap preview">
    let photoPreviewOpen = false;
    for (let i = 0; i < 5; i++) {
      const photoImg = document.querySelector('img.VcjuA');
      const photoViewBackButton = document.querySelector('button.xHw7V.T0LP0.STlkX[title*="Close snap preview"]');
      if ((photoImg && photoImg.offsetParent !== null) || (photoViewBackButton && photoViewBackButton.offsetParent !== null)) {
        photoPreviewOpen = true;
        break;
      }
      await delay(20);
    }
    
    // If Photo Preview is already open (not first round), stop round and perform recovery
    // Back-workflow: Go back from Photo Preview to Camera to start new round
    if (photoPreviewOpen) {
      // Show message: Recovery starting
      showToast('Photo Preview detected. Performing recovery...', 2000);
      
      // Go back from Photo Preview to Camera to start new round
      // Photo View Back Button: <button type="button" class="xHw7V T0LP0 STlkX" title="Close snap preview and return to camera.">
      let photoViewBackButton = null;
      for (let i = 0; i < 5; i++) {
        photoViewBackButton = document.querySelector('button.xHw7V.T0LP0.STlkX[title*="Close snap preview"]');
        if (!photoViewBackButton) {
          photoViewBackButton = document.querySelector('button.xHw7V.T0LP0.STlkX');
        }
        if (!photoViewBackButton) {
          photoViewBackButton = document.querySelector('button.xHw7V');
        }
        if (photoViewBackButton && photoViewBackButton.offsetParent !== null) {
          break;
        }
        await delay(20);
      }
      
      if (photoViewBackButton && photoViewBackButton.offsetParent !== null) {
        performRealisticClick(photoViewBackButton);
        await delay(100);
      }
      
      // Show message: Recovery complete
      showToast('Recovery complete. Starting next round...', 2000);
      
      // Stop this round - return early so next round can start fresh
      return {
        success: true,
        recovery: true,
        message: 'Recovery performed. Round stopped to allow next round to start fresh.'
      };
    }
    
    // Step 4: Check if camera modal is already open
    // Camera modal: <div class="Nuu9e">
    let cameraModal = null;
    for (let i = 0; i < 5; i++) {
      cameraModal = document.querySelector('div.Nuu9e');
      if (cameraModal) {
        const style = window.getComputedStyle(cameraModal);
        if (style.opacity !== '0' && cameraModal.offsetParent !== null && style.display !== 'none') {
          break;
        }
      }
      await delay(20);
    }
    
    // Only click "open camera button" if camera modal is not already open
    if (!cameraModal || window.getComputedStyle(cameraModal).opacity === '0' || cameraModal.offsetParent === null || window.getComputedStyle(cameraModal).display === 'none') {
      // Camera modal is not open, so click "open camera button" to load camera
      // Open camera button: <button type="button" class="FBYjn gK0xL W5dIq"></button>
      // Full path: #root > div.Fpg8t > div.Vbjsg.WJjwl > div > div > div > div.L3KxA > div.IiObz.VvubJ > div > div > div > div > div > div > div > div > div > div > button.FBYjn.gK0xL.W5dIq
      let openCameraButton = null;
      for (let i = 0; i < 10; i++) {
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
        await delay(20);
      }
      
      if (!openCameraButton || openCameraButton.offsetParent === null) {
        return { success: false, error: 'Open camera button not found' };
      }
      
      performRealisticClick(openCameraButton);
      await delay(100 + delayMs); // 100ms base + 500ms delay = 600ms total
          
      // Wait for camera to load
      cameraModal = null;
          for (let i = 0; i < 10; i++) {
            cameraModal = document.querySelector('div.Nuu9e');
            if (cameraModal) {
              const style = window.getComputedStyle(cameraModal);
          if (style.opacity !== '0' && cameraModal.offsetParent !== null && style.display !== 'none') {
                break;
              }
            }
            await delay(20);
          }
          
      if (!cameraModal) {
        return { success: false, error: 'Camera modal did not appear' };
          }
    }
        
        // Wait for camera video stream to load (reduced iterations and delay)
        for (let i = 0; i < 5; i++) {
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
          await delay(10);
        }
          await delay(10);
        
    // Step 4: Click "shot camera button" and display photo
    // Shot camera button: <button type="button" class="fE2D5"> or <button type="button" class="FBYjn gK0xL W5dIq">
        let shotButton = null;
        for (let i = 0; i < 8; i++) {
          // Try multiple selectors for shot button
          shotButton = cameraModal.querySelector('button.fE2D5');
          if (!shotButton) {
            shotButton = cameraModal.querySelector('button.FBYjn.gK0xL.W5dIq');
          }
          if (!shotButton) {
            shotButton = cameraModal.querySelector('button.FBYjn');
          }
          if (shotButton && shotButton.offsetParent !== null) {
            break;
          }
          await delay(10);
        }
        
    // If shot button not found, try to close camera modal and retry
    if (!shotButton || shotButton.offsetParent === null) {
      const closed = await closeCameraModal();
      if (closed) {
        await delay(200);
        // Retry: click open camera button again
        openCameraButton = null;
        for (let i = 0; i < 5; i++) {
          if (cameraView) {
            openCameraButton = cameraView.querySelector('button.FBYjn.gK0xL.W5dIq');
          }
          if (!openCameraButton) {
            openCameraButton = document.querySelector('button.FBYjn.gK0xL.W5dIq');
          }
          if (!openCameraButton) {
            openCameraButton = document.querySelector('button.FBYjn');
          }
          if (openCameraButton && openCameraButton.offsetParent !== null) {
            break;
          }
          await delay(20);
        }
        
        if (openCameraButton && openCameraButton.offsetParent !== null) {
          performRealisticClick(openCameraButton);
          await delay(100 + delayMs);
          
          // Wait for camera modal again
          cameraModal = null;
          for (let i = 0; i < 10; i++) {
            cameraModal = document.querySelector('div.Nuu9e');
            if (cameraModal) {
              const style = window.getComputedStyle(cameraModal);
              if (style.opacity !== '0' && cameraModal.offsetParent !== null && style.display !== 'none') {
                break;
              }
            }
            await delay(20);
          }
          
          if (cameraModal) {
            await delay(50);
            // Try to find shot button again
            for (let i = 0; i < 8; i++) {
              shotButton = cameraModal.querySelector('button.fE2D5');
              if (!shotButton) {
                shotButton = cameraModal.querySelector('button.FBYjn.gK0xL.W5dIq');
              }
              if (!shotButton) {
                shotButton = cameraModal.querySelector('button.FBYjn');
              }
              if (shotButton && shotButton.offsetParent !== null) {
                break;
              }
              await delay(20);
            }
          }
        }
      }
      
      // If still not found after retry, return error
      if (!shotButton || shotButton.offsetParent === null) {
        return { success: false, error: 'Shot camera button not found after recovery attempt' };
      }
    }
    
    // Enhanced click function for shot button (no x,y coordinates)
    const clickShotButton = async (button) => {
      if (!button) return false;
      
      // Method 1: Ensure element is visible and ready
      button.focus();
      // Removed delay for faster click
      
      // Method 2: Try native click() multiple times
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          if (button.click && typeof button.click === 'function') {
            button.click();
            await delay(10);
            // Check if photo appeared (indicates success)
            const photoImg = document.querySelector('img.VcjuA');
            if (photoImg && photoImg.src) {
              return true;
            }
          }
        } catch (e) {
          // Continue to next method
        }
      }
      
      // Method 3: Try React onClick handler directly
      try {
        const reactKey = Object.keys(button).find(key => 
          key.startsWith('__reactFiber') || 
          key.startsWith('__reactInternalInstance') ||
          key.startsWith('__reactContainer')
        );
        
        if (reactKey && button[reactKey]) {
          const reactFiber = button[reactKey];
          let onClickHandler = null;
          
          // Search for onClick in various React structures
          if (reactFiber && reactFiber.memoizedProps && reactFiber.memoizedProps.onClick) {
            onClickHandler = reactFiber.memoizedProps.onClick;
          } else if (reactFiber && reactFiber.return && reactFiber.return.memoizedProps && reactFiber.return.memoizedProps.onClick) {
            onClickHandler = reactFiber.return.memoizedProps.onClick;
          } else if (reactFiber && reactFiber.stateNode && reactFiber.stateNode.props && reactFiber.stateNode.props.onClick) {
            onClickHandler = reactFiber.stateNode.props.onClick;
          }
          
          // Also check child elements
          if (!onClickHandler) {
            const innerButton = button.querySelector('div[role="button"][tabindex="0"]');
            if (innerButton) {
              const innerReactKey = Object.keys(innerButton).find(key => 
                key.startsWith('__reactFiber') || 
                key.startsWith('__reactInternalInstance')
              );
              if (innerReactKey && innerButton[innerReactKey]) {
                const innerFiber = innerButton[innerReactKey];
                if (innerFiber && innerFiber.memoizedProps && innerFiber.memoizedProps.onClick) {
                  onClickHandler = innerFiber.memoizedProps.onClick;
                }
              }
            }
          }
          
          if (onClickHandler) {
            const syntheticEvent = {
              target: button,
              currentTarget: button,
              bubbles: true,
              cancelable: true,
              defaultPrevented: false,
              eventPhase: 3,
              isTrusted: false,
              preventDefault: () => {},
              stopPropagation: () => {},
              type: 'click',
              persist: () => {},
              button: 0,
              buttons: 0
            };
            onClickHandler(syntheticEvent);
            await delay(10);
            const photoImg = document.querySelector('img.VcjuA');
            if (photoImg && photoImg.src) {
              return true;
            }
          }
        }
      } catch (e) {
        // React handler failed, continue
      }
      
      // Method 4: Try clicking inner element if exists
      const innerButton = button.querySelector('div[role="button"][tabindex="0"]');
      if (innerButton) {
        try {
          if (innerButton.click && typeof innerButton.click === 'function') {
            innerButton.click();
            await delay(10);
            const photoImg = document.querySelector('img.VcjuA');
            if (photoImg && photoImg.src) {
              return true;
            }
          }
        } catch (e) {}
      }
      
      // Method 5: Comprehensive event sequence (without coordinates)
      try {
        const pointerDownEvent = new PointerEvent('pointerdown', {
          view: window,
          bubbles: true,
          cancelable: true,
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
          button: 0,
          buttons: 1,
          detail: 0
        });
        
        const mouseUpEvent = new MouseEvent('mouseup', {
          view: window,
          bubbles: true,
          cancelable: true,
          button: 0,
          buttons: 0,
          detail: 1
        });
        
        const clickEvent = new MouseEvent('click', {
          view: window,
          bubbles: true,
          cancelable: true,
          button: 0,
          buttons: 0,
          detail: 1
        });
        
        // Dispatch to both button and inner element
        const targetElement = innerButton || button;
        targetElement.dispatchEvent(pointerDownEvent);
        targetElement.dispatchEvent(mouseDownEvent);
        // Removed delay for faster click
        targetElement.dispatchEvent(pointerUpEvent);
        targetElement.dispatchEvent(mouseUpEvent);
        targetElement.dispatchEvent(clickEvent);
        
        // Also dispatch to main button
        if (innerButton) {
          button.dispatchEvent(pointerDownEvent);
          button.dispatchEvent(mouseDownEvent);
          // Removed delay for faster click
          button.dispatchEvent(pointerUpEvent);
          button.dispatchEvent(mouseUpEvent);
          button.dispatchEvent(clickEvent);
        }
        
        await delay(10);
        const photoImg = document.querySelector('img.VcjuA');
        if (photoImg && photoImg.src) {
          return true;
        }
      } catch (e) {
        // Event dispatch failed
      }
      
      // Method 6: Try performRealisticClick as last resort
      performRealisticClick(button);
      await delay(10);
      
      return true;
    };
    
    // Execute enhanced click
    await clickShotButton(shotButton);
    await delay(20);
        
    // Wait for photo to appear and replace with prepared image
    // Photo tag: <img class="VcjuA" src="blob:https://www.snapchat.com/...">
        const imageBase64 = getRandomImage();
    if (imageBase64) {
          let photoImg = null;
          for (let i = 0; i < 10; i++) {
        photoImg = document.querySelector('img.VcjuA');
              if (photoImg && photoImg.src) {
                break;
            }
            await delay(10);
          }
          
          // If photo didn't appear, try recovery
          if (!photoImg || !photoImg.src) {
            // Try closing camera modal and retrying
            const closed = await closeCameraModal();
            if (closed) {
              await delay(200);
              // Retry: click open camera button again
              let retryOpenCameraButton = null;
              if (cameraView) {
                retryOpenCameraButton = cameraView.querySelector('button.FBYjn.gK0xL.W5dIq');
              }
              if (!retryOpenCameraButton) {
                retryOpenCameraButton = document.querySelector('button.FBYjn.gK0xL.W5dIq');
              }
              if (!retryOpenCameraButton) {
                retryOpenCameraButton = document.querySelector('button.FBYjn');
              }
              
              if (retryOpenCameraButton && retryOpenCameraButton.offsetParent !== null) {
                performRealisticClick(retryOpenCameraButton);
                await delay(100 + delayMs);
                
                // Wait for camera modal again
                cameraModal = null;
                for (let i = 0; i < 10; i++) {
                  cameraModal = document.querySelector('div.Nuu9e');
                  if (cameraModal) {
                    const style = window.getComputedStyle(cameraModal);
                    if (style.opacity !== '0' && cameraModal.offsetParent !== null && style.display !== 'none') {
                      break;
                    }
                  }
                  await delay(20);
                }
                
                if (cameraModal) {
                  await delay(50);
                  // Try to find and click shot button again
                  let retryShotButton = null;
                  for (let i = 0; i < 8; i++) {
                    retryShotButton = cameraModal.querySelector('button.fE2D5');
                    if (!retryShotButton) {
                      retryShotButton = cameraModal.querySelector('button.FBYjn.gK0xL.W5dIq');
                    }
                    if (!retryShotButton) {
                      retryShotButton = cameraModal.querySelector('button.FBYjn');
                    }
                    if (retryShotButton && retryShotButton.offsetParent !== null) {
                      break;
                    }
                    await delay(20);
                  }
                  
                  if (retryShotButton && retryShotButton.offsetParent !== null) {
                    await clickShotButton(retryShotButton);
                    await delay(50);
                    
                    // Wait for photo again
                    for (let i = 0; i < 10; i++) {
                      photoImg = document.querySelector('img.VcjuA');
                      if (photoImg && photoImg.src) {
                        break;
                      }
                      await delay(15);
                    }
                  }
                }
              }
            }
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
              await delay(50);
          }
        }
        
    // Step 5: Click "Send To" button to display "check friend modal form"
    // Send To button: <button class="YatIx fGS78 eKaL7 Bnaur" type="button">…</button>
        let sendToButton = null;
        for (let i = 0; i < 10; i++) {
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
      await delay(20);
          }
          
    if (!sendToButton || sendToButton.offsetParent === null) {
      return { success: false, error: 'Send To button not found' };
    }
    
    performRealisticClick(sendToButton);
    await delay(50);
    
    // Wait for check friend modal form to appear
    // Check friend modal form: <form class="tvul8 pebzM">
    let checkFriendModal = null;
    for (let i = 0; i < 8; i++) {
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
          await delay(20);
        }
    
    // If check friend modal not found, retry clicking Send To button
    if (!checkFriendModal) {
      // Retry: click Send To button again
      sendToButton = null;
      for (let i = 0; i < 5; i++) {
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
        await delay(20);
      }
      
      if (sendToButton && sendToButton.offsetParent !== null) {
        performRealisticClick(sendToButton);
        await delay(50);
        
        // Wait for check friend modal again
        for (let i = 0; i < 8; i++) {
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
          await delay(20);
        }
      }
    }
        
    if (!checkFriendModal) {
      return { success: false, error: 'Check friend modal form not found after recovery attempt' };
    }
    
    // Step 6-8: Process each selected friend
    // Friend filter input: <input dir="auto" class="dmsdi" type="text" role="searchbox" ...>
    // Filtered friend list: <ul class="s7loS">…</ul>
    // Filtered friend item: <div class="Ewflr">…</div>
    // Filtered friend username: <div class="RBx9s nonIntl">Harry p</div>
    // Clear button filtering: <svg width="20" height="21" ... class="pG8Jq">…</svg>
    
    let friendFilterInput = null;
    for (let i = 0; i < 10; i++) {
      friendFilterInput = checkFriendModal.querySelector('input.dmsdi[type="text"][role="searchbox"]');
      if (friendFilterInput && friendFilterInput.offsetParent !== null) {
        break;
      }
            await delay(20);
          }
    
    // If friend filter input not found, try to close modal and retry
    if (!friendFilterInput) {
      const closed = await closeCheckFriendModal();
      if (closed) {
        await delay(200);
        // Retry: click Send To button again
        sendToButton = null;
        for (let i = 0; i < 5; i++) {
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
          await delay(20);
        }
        
        if (sendToButton && sendToButton.offsetParent !== null) {
          performRealisticClick(sendToButton);
          await delay(50);
          
          // Wait for check friend modal again
          checkFriendModal = null;
          for (let i = 0; i < 8; i++) {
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
            await delay(20);
          }
          
          if (checkFriendModal) {
            await delay(50);
            // Try to find friend filter input again
            for (let i = 0; i < 10; i++) {
              friendFilterInput = checkFriendModal.querySelector('input.dmsdi[type="text"][role="searchbox"]');
              if (friendFilterInput && friendFilterInput.offsetParent !== null) {
                break;
              }
              await delay(20);
            }
          }
        }
      }
      
      // If still not found after retry, return error
      if (!friendFilterInput) {
        return { success: false, error: 'Friend filter input not found after recovery attempt' };
      }
    }
    
    let selectedCount = 0;
    let notFoundCount = 0;
    
    for (let i = 0; i < selectedFriends.length; i++) {
      const selectedFriend = selectedFriends[i];
      
      // Clear input first
      friendFilterInput.focus();
      await delay(5);
      friendFilterInput.value = '';
      friendFilterInput.dispatchEvent(new Event('input', { bubbles: true }));
      friendFilterInput.dispatchEvent(new Event('change', { bubbles: true }));
      await delay(10);
      
      // Enter friend name in filter input
      await setInputValue(friendFilterInput, selectedFriend);
      
      // Wait for filtered friend list to update (combined delay)
      await delay(50);
      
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
                  if (clickableElement.click) {
                    clickableElement.click();
                  } else {
                    performRealisticClick(clickableElement);
                  }
                  await delay(20);
                }
              }
              // Skip this friend (already selected)
              notFoundCount++;
              await delay(10);
            } else {
              // Friend is not already selected, proceed with clicking
              // Click the friend item
              if (friendItem.click) {
                friendItem.click();
              } else {
                performRealisticClick(friendItem);
              }
              
              selectedCount++;
              await delay(20);
            }
          } else {
            notFoundCount++;
            await delay(10);
          }
        } else {
          // Only 1 child (Results heading) - no friend found
          notFoundCount++;
          await delay(10);
        }
      } else {
        // Filtered list not found
        notFoundCount++;
        await delay(10);
      }
    }
    
    
    // Step 9: After filtering all friends, check for Send button and click it
    // Send button: <button class="TYX6O eKaL7 Bnaur" type="submit">…</button>
    let sendButton = null;
    for (let i = 0; i < 10; i++) {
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
              await delay(20);
            }
            
            if (sendButton) {
      // Send button exists, click it (button is fixed at modal bottom, no need to scroll)
      performRealisticClick(sendButton);
      
      // Wait for confirmation that Send button was clicked and processed
      // Check if the checkFriendModal disappears (indicating successful send)
      let modalClosed = false;
      for (let i = 0; i < 15; i++) {
        const style = window.getComputedStyle(checkFriendModal);
        if (style.display === 'none' || style.opacity === '0' || checkFriendModal.offsetParent === null) {
          modalClosed = true;
          break;
        }
        await delay(50);
      }
      
      // If modal didn't close after clicking Send, it might be stuck - try recovery
      if (!modalClosed) {
        // Wait a bit more in case it's just slow
        await delay(500);
        
        // Check again if modal closed
        const style = window.getComputedStyle(checkFriendModal);
        if (style.display === 'none' || style.opacity === '0' || checkFriendModal.offsetParent === null) {
          modalClosed = true;
        } else {
          // Still stuck, try clicking Send button again
          sendButton = checkFriendModal.querySelector('button.TYX6O.eKaL7.Bnaur[type="submit"]');
          if (!sendButton) {
            sendButton = checkFriendModal.querySelector('button.TYX6O.eKaL7.Bnaur');
          }
          if (!sendButton) {
            sendButton = checkFriendModal.querySelector('button.TYX6O');
          }
          if (sendButton && sendButton.offsetParent !== null) {
            performRealisticClick(sendButton);
            await delay(200);
            
            // Check one more time
            for (let i = 0; i < 10; i++) {
              const style = window.getComputedStyle(checkFriendModal);
              if (style.display === 'none' || style.opacity === '0' || checkFriendModal.offsetParent === null) {
                modalClosed = true;
                break;
              }
              await delay(50);
            }
          }
        }
      }
      
      // Additional delay to ensure send is fully processed
      await delay(100 + delayMs);
      
      // Show success message after confirming Send button was clicked
      const successMessage = \`Successfully sent photo to \${selectedCount} friend\${selectedCount !== 1 ? 's' : ''}. \${notFoundCount > 0 ? notFoundCount + ' friend' + (notFoundCount !== 1 ? 's' : '') + ' not found.' : ''}\`;
      showToast(successMessage, 2000);
      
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
      // Send button not found, go back and close
      
      // Back button of check friend modal: <button class="tTyKn DjPBk eKaL7 Bnaur" type="button">…</button>
      let backButton = null;
      for (let i = 0; i < 10; i++) {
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
        await delay(20);
      }
      
      if (backButton && backButton.offsetParent !== null) {
        performRealisticClick(backButton);
        await delay(100);
      }
      
      // Back button of photo view modal: <button type="button" class="xHw7V T0LP0 STlkX" title="Close snap preview and return to camera.">…</button>
      let photoViewBackButton = null;
      for (let i = 0; i < 10; i++) {
        photoViewBackButton = document.querySelector('button.xHw7V.T0LP0.STlkX[title*="Close snap preview"]');
        if (!photoViewBackButton) {
          photoViewBackButton = document.querySelector('button.xHw7V.T0LP0.STlkX');
        }
        if (photoViewBackButton && photoViewBackButton.offsetParent !== null) {
          break;
        }
        await delay(20);
        }
        
      if (photoViewBackButton && photoViewBackButton.offsetParent !== null) {
        performRealisticClick(photoViewBackButton);
        await delay(100);
      }
      
      // Close button of camera view modal: <button type="button" class="AJ_5h" title="Turn off camera">
      let closeCameraButton = null;
      for (let i = 0; i < 10; i++) {
        closeCameraButton = document.querySelector('button.AJ_5h[title*="Turn off camera"]');
        if (!closeCameraButton) {
          closeCameraButton = document.querySelector('button.AJ_5h');
        }
        if (closeCameraButton && closeCameraButton.offsetParent !== null) {
          break;
        }
        await delay(20);
          }
      
      if (closeCameraButton && closeCameraButton.offsetParent !== null) {
        performRealisticClick(closeCameraButton);
        await delay(100);
    }
    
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
