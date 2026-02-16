// Auto Photo Send Script
// This script automatically sends photos to selected friends using the camera workflow
// It opens camera once, takes a photo, and sends to multiple friends via the Send To modal

const AUTO_PHOTO_SEND_SCRIPT = `
(async function(imagesBase64, selectedFriends, delayMs) {
  'use strict';
  
  const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  // Delay slider is for display only - not used in workflow
  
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
    
    // Focus the input (ultra-fast - no delay needed)
    input.focus();
    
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
  
  // Cleanup function to prevent DOM bloat - call at start of each round
  const cleanupOldElements = () => {
    try {
      // Remove old success messages (keep only the most recent visible one)
      const allSuccessDivs = document.querySelectorAll('div.tPHQ9.BqyU7');
      let foundVisible = false;
      for (let i = allSuccessDivs.length - 1; i >= 0; i--) {
        const div = allSuccessDivs[i];
        const style = window.getComputedStyle(div);
        const isVisible = style.display !== 'none' && div.offsetParent !== null && style.opacity !== '0';
        
        if (isVisible && !foundVisible) {
          foundVisible = true;
          // Keep the first visible one we find (most recent)
        } else {
          // Remove old/hidden success messages
          try {
            div.remove();
          } catch (e) {
            // Ignore removal errors
          }
        }
      }
      
      // Clean up hidden modals and overlays that might accumulate
      try {
        // More aggressive cleanup - remove all hidden modals
        const allModals = document.querySelectorAll('div.Nuu9e, div.tvul8, form.tvul8');
        for (let i = 0; i < allModals.length; i++) {
          try {
            const modal = allModals[i];
            if (modal.parentNode) {
              const modalStyle = window.getComputedStyle(modal);
              if (modalStyle.display === 'none' || modalStyle.opacity === '0' || !modal.offsetParent) {
                modal.remove();
              }
            }
          } catch (e) {
            // Ignore cleanup errors
          }
        }
      } catch (e) {
        // Ignore if query fails
      }
      
      // Clean up old toast notifications
      try {
        const oldToasts = document.querySelectorAll('#snapify-auto-send-toast');
        for (let i = 0; i < oldToasts.length - 1; i++) {
          try {
            oldToasts[i].remove();
          } catch (e) {}
        }
      } catch (e) {}
      
      // Clean up orphaned elements (elements without parent)
      try {
        const orphanedElements = document.querySelectorAll('div[class*="Nuu9e"], div[class*="tvul8"]');
        for (let i = 0; i < orphanedElements.length; i++) {
          try {
            const el = orphanedElements[i];
            if (!el.parentNode || !el.isConnected) {
              el.remove();
            }
          } catch (e) {}
        }
      } catch (e) {}
    } catch (e) {
      // Ignore cleanup errors to prevent breaking the workflow
    }
  };
  
  try {
    // Clean up old elements at start of each round to prevent DOM accumulation
    cleanupOldElements();
    
    // Step 1: Load chosen users from "Auto Send Photo" modal (already loaded via selectedFriends parameter)
    if (!selectedFriends || !Array.isArray(selectedFriends) || selectedFriends.length === 0) {
      const errorMsg = 'No friends selected. Please select at least one friend in the Auto Send Photo modal.';
      showToast(errorMsg, 6000);
      return { success: false, error: errorMsg };
    }

    // Step 2: Check if we're already at photo preview step (modal closed during previous round)
    // Photo tag: <img class="VcjuA" src="blob:https://www.snapchat.com/...">
    let photoImg = document.querySelector('img.VcjuA');
    let skipToSendTo = false;
    if (photoImg && photoImg.src) {
      // We're at photo preview step - skip camera workflow and go directly to "Send To" button
      // This handles the case where modal closed while filtering friends in previous round
      skipToSendTo = true;
    }

    // Step 3: Check if camera modal is already open (skip if already at photo preview)
    if (!skipToSendTo) {
    // Camera modal: <div class="Nuu9e">
    // For new rounds (not first round), camera modal should already be open
    // Cache camera modal query
    let cameraModal = null;
    for (let i = 0; i < 3; i++) {
      cameraModal = document.querySelector('div.Nuu9e');
      if (cameraModal) {
        const style = window.getComputedStyle(cameraModal);
        if (style.opacity !== '0' && cameraModal.offsetParent !== null && style.display !== 'none') {
          break;
        }
      }
      await delay(1); // Reduced from 2ms
    }
    
    // Only click "open camera button" if camera modal is not already open
    // For new rounds, camera modal should already be open, so this will be skipped
    if (!cameraModal || window.getComputedStyle(cameraModal).opacity === '0' || cameraModal.offsetParent === null || window.getComputedStyle(cameraModal).display === 'none') {
      // Camera modal is not open, so click "open camera button" to load camera
      // Open camera button: <button type="button" class="FBYjn gK0xL W5dIq"></button>
      // Full path: #root > div.Fpg8t > div.Vbjsg.WJjwl > div > div > div > div.L3KxA > div.IiObz.VvubJ > div > div > div > div > div > div > div > div > div > div > button.FBYjn.gK0xL.W5dIq
      let openCameraButton = null;
      for (let i = 0; i < 4; i++) { // Reduced retries from 6 to 4
        // Try document-wide search
        openCameraButton = document.querySelector('button.FBYjn.gK0xL.W5dIq');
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
        await delay(1); // Reduced from 2ms
      }
      
      if (!openCameraButton || openCameraButton.offsetParent === null) {
        return { success: false, error: 'Open camera button not found' };
      }
      
      performRealisticClick(openCameraButton);
      await delay(20); // Reduced from 25ms
          
      // Wait for camera to load
      cameraModal = null;
          for (let i = 0; i < 4; i++) { // Reduced retries from 6 to 4
            cameraModal = document.querySelector('div.Nuu9e');
            if (cameraModal) {
              const style = window.getComputedStyle(cameraModal);
          if (style.opacity !== '0' && cameraModal.offsetParent !== null && style.display !== 'none') {
                break;
              }
            }
            await delay(1); // Reduced from 2ms
          }
          
      if (!cameraModal) {
        return { success: false, error: 'Camera modal did not appear' };
          }
    }
        
        // Wait for camera video stream to load (optimized - minimal wait)
        for (let i = 0; i < 2; i++) {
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
          await delay(10); // Reduced from 15ms
        }
          await delay(15); // Reduced from 20ms
        
    // Step 4: Click shot camera button and display photo
    // Shot camera button: <button type="button" class="fE2D5"> or <button type="button" class="FBYjn gK0xL W5dIq">
        let shotButton = null;
        for (let i = 0; i < 3; i++) { // Reduced retries from 4 to 3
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
          await delay(1); // Reduced from 2ms
        }
        
    // If shot button not found, wait a bit more and retry finding it
    if (!shotButton || shotButton.offsetParent === null) {
      // Wait a bit more for camera to fully load
      await delay(3); // Reduced from 5ms
      
      // Retry finding shot button
      for (let i = 0; i < 3; i++) { // Reduced retries from 4 to 3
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
        await delay(1); // Reduced from 2ms
      }
      
      // If still not found after retry, return error
      if (!shotButton || shotButton.offsetParent === null) {
        return { success: false, error: 'Shot camera button not found' };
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
            await delay(1); // Optimized from 2ms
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
      
      // Method 3: Try React onClick handler directly (reduced delay)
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
            await delay(1);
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
            await delay(1);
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
        
        await delay(1);
        const photoImg = document.querySelector('img.VcjuA');
        if (photoImg && photoImg.src) {
          return true;
        }
      } catch (e) {
        // Event dispatch failed
      }
      
      // Method 6: Try performRealisticClick as last resort
      performRealisticClick(button);
      await delay(1);
      
      return true;
    };
    
    // Execute enhanced click
    await clickShotButton(shotButton);
    await delay(2); // Reduced from 3ms
        
    // Wait for photo to appear (using actual captured photo)
    // Photo tag: <img class="VcjuA" src="blob:https://www.snapchat.com/...">
    photoImg = null; // Reset photoImg for camera workflow
    for (let i = 0; i < 3; i++) { // Reduced retries from 4 to 3
      photoImg = document.querySelector('img.VcjuA');
      if (photoImg && photoImg.src) {
        break;
      }
      await delay(1); // Reduced from 2ms
    }
    
    // If photo didn't appear, wait a bit more and retry clicking shot button
    if (!photoImg || !photoImg.src) {
      // Wait a bit more for photo to appear
      await delay(2); // Reduced from 3ms
      
      // Retry finding photo
      for (let i = 0; i < 3; i++) { // Reduced retries from 4 to 3
        photoImg = document.querySelector('img.VcjuA');
        if (photoImg && photoImg.src) {
          break;
        }
        await delay(1); // Reduced from 2ms
      }
      
      // If still no photo, try clicking shot button again
      if (!photoImg || !photoImg.src) {
        let retryShotButton = null;
        for (let i = 0; i < 3; i++) { // Reduced retries from 4 to 3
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
          await delay(1); // Reduced from 2ms
        }
        
        if (retryShotButton && retryShotButton.offsetParent !== null) {
          await clickShotButton(retryShotButton);
          await delay(2); // Reduced from 3ms
          
          // Wait for photo again
          for (let i = 0; i < 3; i++) { // Reduced retries from 4 to 3
            photoImg = document.querySelector('img.VcjuA');
            if (photoImg && photoImg.src) {
              break;
            }
            await delay(2); // Reduced from 3ms
          }
        }
      }
    }
    
    // Wait for photo to be ready before proceeding
    if (photoImg && photoImg.src) {
      await delay(2); // Reduced from 3ms
    }
    } // End of skipToSendTo condition - camera workflow complete
    
    // Step 5: Click Send To button to display check friend modal form
    // (This step runs whether we skipped camera workflow or completed it)
    // Send To button: <button class="YatIx fGS78 eKaL7 Bnaur" type="button">…</button>
    // Wait longer for Photo Preview to fully render before looking for button
    await delay(3); // Reduced from 5ms
    
        let sendToButton = null;
        for (let i = 0; i < 4; i++) { // Reduced retries from 6 to 4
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
      await delay(2); // Reduced from 3ms
          }
          
    if (!sendToButton || sendToButton.offsetParent === null) {
      return { success: false, error: 'Send To button not found' };
    }
    
    performRealisticClick(sendToButton);
    await delay(3); // Reduced from 5ms
    
    // Wait for check friend modal form to appear
    // Check friend modal form: <form class="tvul8 pebzM">
    let checkFriendModal = null;
    for (let i = 0; i < 3; i++) { // Reduced retries from 4 to 3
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
          await delay(1); // Reduced from 2ms
        }
    
    // If check friend modal not found, retry clicking Send To button
    if (!checkFriendModal) {
      // Retry: click Send To button again
      sendToButton = null;
      for (let i = 0; i < 2; i++) { // Reduced retries from 3 to 2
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
        await delay(1); // Reduced from 2ms
      }
      
      if (sendToButton && sendToButton.offsetParent !== null) {
        performRealisticClick(sendToButton);
        await delay(1); // Reduced from 2ms
        
        // Wait for check friend modal again
        for (let i = 0; i < 3; i++) { // Reduced retries from 4 to 3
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
          await delay(1); // Reduced from 2ms
        }
      }
    }
        
    if (!checkFriendModal) {
      return { success: false, error: 'Check friend modal form not found after recovery attempt' };
    }
    
    // Step 6-7: Process each selected friend (OPTIMIZED - Cached Map Search)
    // Friend list: <ul class="s7loS">…</ul>
    // Friend item: <li><div class="Ewflr cDeBk">…</div></li>
    // Friend name: <div class="RBx9s nonIntl">Claudia Moyer</div>
    // 
    // OPTIMIZED: Build friend name map once for O(1) lookups instead of O(n*m) search
    
    // Wait for modal to be fully loaded and visible
    await delay(10); // Reduced from 15ms
    
    // Find the friend list directly (no search input needed)
    let friendList = null;
    for (let i = 0; i < 4; i++) { // Reduced retries from 6 to 4
      friendList = checkFriendModal.querySelector('ul.s7loS');
      if (!friendList) {
        // Try document-wide search as fallback
        friendList = document.querySelector('ul.s7loS');
      }
      
      if (friendList) {
        const style = window.getComputedStyle(friendList);
        if (style.display !== 'none' && friendList.offsetParent !== null && style.opacity !== '0') {
          break;
        }
      }
      await delay(3 + (i * 1)); // Reduced delay
    }
    
    // If friend list not found, return error
    if (!friendList || friendList.offsetParent === null) {
      return { success: false, error: 'Friend list (ul.s7loS) not found after extended wait' };
    }
    
    // OPTIMIZATION: Build friend name map once (O(n) instead of O(n*m))
    const friendMap = new Map();
    const allListItems = friendList.querySelectorAll('li');
    
    for (const listItem of allListItems) {
      // Find the friend name div: <div class="RBx9s nonIntl">Claudia Moyer</div>
      let friendNameDiv = listItem.querySelector('div.RBx9s.nonIntl');
      if (!friendNameDiv) {
        // Try without nonIntl class
        const nameDivs = listItem.querySelectorAll('div.RBx9s');
        for (const div of nameDivs) {
          if (div.classList.contains('nonIntl') || div.textContent) {
            friendNameDiv = div;
            break;
          }
        }
      }
      
      if (friendNameDiv) {
        const nameText = (friendNameDiv.textContent || '').trim().toLowerCase();
        if (nameText) {
          // Store both the listItem and friendItem for quick access
          let friendItem = listItem.querySelector('div.Ewflr');
          if (!friendItem) {
            friendItem = listItem.querySelector('div.Ewflr.cDeBk');
          }
          if (!friendItem) {
            friendItem = listItem.querySelector('div') || listItem;
          }
          
          friendMap.set(nameText, {
            listItem: listItem,
            friendItem: friendItem,
            nameDiv: friendNameDiv
          });
        }
      }
    }
    
    let selectedCount = 0;
    let notFoundCount = 0;
    let alreadySelectedCount = 0;
    
    // Process each selected friend using cached map (O(1) lookup per friend)
    for (let i = 0; i < selectedFriends.length; i++) {
      const selectedFriend = selectedFriends[i];
      const friendKey = selectedFriend.toLowerCase();
      
      // O(1) lookup instead of O(n) search
      const friendData = friendMap.get(friendKey);
      
      if (friendData) {
        const { listItem, friendItem } = friendData;
        
        if (friendItem) {
          // Check if friend item is already selected/checked
          const friendItemText = friendItem.textContent || '';
          const hasAlreadySelected = friendItemText.toLowerCase().includes('already selected');
          
          // Check for checked state
          const checkedCheckbox = friendItem.querySelector('input[type="checkbox"]:checked');
          const hasCheckedState = friendItem.classList.contains('selected') || 
                                 friendItem.getAttribute('aria-selected') === 'true' ||
                                 listItem.classList.contains('selected') ||
                                 listItem.getAttribute('aria-selected') === 'true' ||
                                 checkedCheckbox !== null;
          
          // If friend is already selected or checked, skip
          if (hasAlreadySelected || hasCheckedState) {
            alreadySelectedCount++;
          } else {
            // Friend is not selected, click it to check
            if (friendItem.click) {
              friendItem.click();
            } else if (listItem.click) {
              listItem.click();
            } else {
              performRealisticClick(friendItem);
            }
            
            selectedCount++;
            // Minimal delay for friend selection (DOM update)
            await delay(1); // Reduced from 2ms
          }
        } else {
          notFoundCount++;
        }
      } else {
        // Friend not found in list
        notFoundCount++;
      }
    }
    
    
    // Step 8: After filtering all friends, check for Send button and click it
    // Send button: <button class="TYX6O eKaL7 Bnaur" type="submit">…</button>
    let sendButton = null;
    for (let i = 0; i < 4; i++) { // Reduced retries from 6 to 4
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
              await delay(1); // Reduced from 2ms
            }
            
            if (sendButton) {
      // Send button exists, click it (button is fixed at modal bottom, no need to scroll)
      performRealisticClick(sendButton);
      
      // Clean up old elements before proceeding (prevent DOM bloat)
      cleanupOldElements();
      
      // Wait for modal to close (rounds 2+ start immediately after modal closes)
      // Check if modal closed with timeout to detect rate limiting
      // Use MutationObserver for faster detection instead of polling
      const maxWaitTime = 2000; // Reduced from 3000ms
      const checkInterval = 30; // Reduced from 50ms for faster checks
      const startTime = Date.now();
      let modalClosed = false;
      
      // Try MutationObserver first for instant detection
      const observer = new MutationObserver(() => {
        const style = window.getComputedStyle(checkFriendModal);
        if (style.display === 'none' || style.opacity === '0' || checkFriendModal.offsetParent === null) {
          modalClosed = true;
          observer.disconnect();
        }
      });
      
      observer.observe(checkFriendModal, {
        attributes: true,
        attributeFilter: ['style', 'class'],
        childList: false,
        subtree: false
      });
      
      // Fallback to polling if MutationObserver doesn't catch it
      while (Date.now() - startTime < maxWaitTime && !modalClosed) {
        const style = window.getComputedStyle(checkFriendModal);
        if (style.display === 'none' || style.opacity === '0' || checkFriendModal.offsetParent === null) {
          modalClosed = true;
          observer.disconnect();
          break;
        }
        await delay(checkInterval);
      }
      
      observer.disconnect();
      
      // Only count as sent if modal closed successfully
      const actualSentCount = modalClosed ? selectedCount : 0;
      
      // If modal didn't close within timeout, likely rate limited
      if (!modalClosed) {
        return {
          success: false,
          sentCount: actualSentCount,
          errorCount: notFoundCount,
          selectedFriends: selectedFriends.length,
          foundCount: selectedCount,
          notFoundCount: notFoundCount,
          alreadySelectedCount: alreadySelectedCount,
          message: \`Timeout: Modal did not close within 3 seconds. Likely rate limited.\`,
          rateLimited: true
        };
      }
      
      // Modal closed - return success immediately (next round starts right away)
      return {
        success: true,
        sentCount: actualSentCount,
        errorCount: notFoundCount,
        selectedFriends: selectedFriends.length,
        foundCount: selectedCount,
        notFoundCount: notFoundCount,
        alreadySelectedCount: alreadySelectedCount,
        message: \`Sent photo to \${actualSentCount} friend\${actualSentCount !== 1 ? 's' : ''}.\`
      };
    } else {
      // Send button not found - return error without going back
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
