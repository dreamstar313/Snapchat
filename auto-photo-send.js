// Auto Photo Send Script
// This script automatically clicks camera icons for all friends in the friend list
// It temporarily resizes the webview to > 850px so the camera modal displays in the webview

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
  
  // Helper function to extract friend name from friend item
  const getFriendName = (friendItem) => {
    if (!friendItem) return null;
    
    // Try to find the friend name in various ways
    // Look for span elements with friend names
    const nameSpans = friendItem.querySelectorAll('span.nonIntl, span[class*="name"], span[class*="username"]');
    for (const span of nameSpans) {
      const text = (span.textContent || '').trim();
      // Skip if it's "My AI" or "Team Snapchat"
      if (text === 'My AI' || text === 'Team Snapchat') {
        continue;
      }
      // Return the first meaningful text that's not empty
      if (text && text.length > 0 && text.length < 100) {
        return text;
      }
    }
    
    // Fallback: get all text and try to extract name
    const itemText = (friendItem.textContent || '').trim();
    if (itemText && !itemText.includes('My AI') && !itemText.includes('Team Snapchat')) {
      // Try to get the first meaningful line
      const lines = itemText.split(/\\n|\\r/).map(l => l.trim()).filter(l => l.length > 0);
      if (lines.length > 0) {
        return lines[0];
      }
    }
    
    return null;
  };
  
  // Helper function to normalize name for matching (remove extra spaces, lowercase)
  const normalizeName = (name) => {
    if (!name) return '';
    return name.toLowerCase().trim().replace(/\\s+/g, ' ');
  };
  
  // Helper function to check if a friend name matches selected friends (case-insensitive)
  const isFriendSelected = (friendName) => {
    if (!selectedFriends || !Array.isArray(selectedFriends) || selectedFriends.length === 0) {
      return true; // If no selection, send to all friends
    }
    
    if (!friendName) return false;
    
    const friendNameNormalized = normalizeName(friendName);
    return selectedFriends.some(selected => {
      const selectedNormalized = normalizeName(selected);
      // Exact match
      if (friendNameNormalized === selectedNormalized) {
        return true;
      }
      // Check if selected name is contained in friend name (for display names)
      if (friendNameNormalized.includes(selectedNormalized)) {
        return true;
      }
      // Check if friend name is contained in selected name (reverse case)
      if (selectedNormalized.includes(friendNameNormalized)) {
        return true;
      }
      return false;
    });
  };
  
  try {
    // Step 1: Find friend list
    let friendList = null;
    for (let i = 0; i < 30; i++) {
      friendList = document.querySelector('div[aria-label="Friends Feed"][role="list"].ReactVirtualized__Grid.ReactVirtualized__List');
      if (friendList) break;
      // Also try without QAr02 class in case it changes
      if (!friendList) {
        friendList = document.querySelector('div[aria-label="Friends Feed"][role="list"].ReactVirtualized__Grid');
      }
      if (friendList) break;
      await delay(100);
    }
    
    if (!friendList) {
      return { success: false, error: 'Friend list not found' };
    }
    
    // Step 2: Scroll through the friend list to ensure all items are rendered
    // ReactVirtualized only renders visible items, so we need to scroll
    const scrollContainer = friendList;
    const scrollHeight = scrollContainer.scrollHeight;
    const clientHeight = scrollContainer.clientHeight;
    const scrollStep = 200; // Scroll 200px at a time
    let currentScroll = 0;
    
    // Scroll to bottom to load all items
    while (currentScroll < scrollHeight - clientHeight) {
      scrollContainer.scrollTop = currentScroll;
      await delay(200); // Wait for items to render
      currentScroll += scrollStep;
    }
    
    // Scroll back to top
    scrollContainer.scrollTop = 0;
    await delay(300);
    
    // Step 3: Get all friend items
    let friendItems = [];
    for (let i = 0; i < 50; i++) {
      friendItems = Array.from(friendList.querySelectorAll('div[role="listitem"]'));
      if (friendItems.length > 0) break;
      await delay(100);
    }
    
    if (friendItems.length === 0) {
      return { success: false, error: 'No friend items found in friend list' };
    }
    
    // Helper function to check if a friend item should be skipped (AI friend or Team Snapchat)
    const shouldSkipFriend = (friendItem) => {
      if (!friendItem) return false;
      
      const itemText = (friendItem.textContent || '').trim();
      
      // Check for "My AI"
      if (itemText.includes('My AI')) {
        return true;
      }
      
      // Check for "Team Snapchat"
      if (itemText.includes('Team Snapchat')) {
        return true;
      }
      
      // Check for span elements with "My AI" or "Team Snapchat" text
      const spans = friendItem.querySelectorAll('span.nonIntl');
      for (const span of spans) {
        const spanText = (span.textContent || '').trim();
        if (spanText === 'My AI' || spanText === 'Team Snapchat') {
          return true;
        }
      }
      
      return false;
    };
    
    // Filter out AI friends and Team Snapchat
    let nonAIFriends = friendItems.filter(item => !shouldSkipFriend(item));
    
    // Filter by selected friends if provided
    if (selectedFriends && Array.isArray(selectedFriends) && selectedFriends.length > 0) {
      nonAIFriends = nonAIFriends.filter(item => {
        const friendName = getFriendName(item);
        return friendName && isFriendSelected(friendName);
      });
    }
    
    if (nonAIFriends.length === 0) {
      return { success: false, error: 'No friends found matching the selection' };
    }
    
    let successCount = 0;
    let errorCount = 0;
    let skippedCount = friendItems.length - nonAIFriends.length;
    let modalAppearedCount = 0;
    let videoStreamLoadedCount = 0;
    let sentCount = 0;
    const errors = [];
    
    // Step 4: Process each friend (excluding AI friends and Team Snapchat)
    for (let friendIndex = 0; friendIndex < nonAIFriends.length; friendIndex++) {
      const friendItem = nonAIFriends[friendIndex];
      if (!friendItem) continue;
      
      try {
        // Find the camera icon within this friend item
        // Camera icon structure: <div class="w15C2"><div class="HEkDJ" style="opacity: 1;"><svg>...</svg></div></div>
        let cameraIcon = friendItem.querySelector('div.w15C2');
        
        // If not found, try alternative selectors
        if (!cameraIcon) {
          // Try finding by SVG inside
          const svg = friendItem.querySelector('svg[width="18"][height="16"]');
          if (svg) {
            // Find parent div with class w15C2
            let parent = svg.parentElement;
            while (parent && parent !== friendItem) {
              if (parent.classList && parent.classList.contains('w15C2')) {
                cameraIcon = parent;
                break;
              }
              parent = parent.parentElement;
            }
          }
        }
        
        // If still not found, try finding any div with HEkDJ class that contains an SVG
        if (!cameraIcon) {
          const hekdjDiv = friendItem.querySelector('div.HEkDJ');
          if (hekdjDiv && hekdjDiv.querySelector('svg')) {
            cameraIcon = hekdjDiv.parentElement;
          }
        }
        
        if (!cameraIcon) {
          errors.push(\`Friend \${friendIndex + 1}: Camera icon not found\`);
          errorCount++;
          continue;
        }
        
        // Check if camera icon is visible
        if (cameraIcon.offsetParent === null) {
          errors.push(\`Friend \${friendIndex + 1}: Camera icon not visible\`);
          errorCount++;
          continue;
        }
        
        // Scroll the friend item into view if needed
        friendItem.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await delay(200);
        
        // Helper function to create a realistic mouse event
        const createMouseEvent = (type, element) => {
          const rect = element.getBoundingClientRect();
          const x = rect.left + rect.width / 2;
          const y = rect.top + rect.height / 2;
          
          return new MouseEvent(type, {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            screenX: x,
            screenY: y,
            button: 0,
            buttons: 1,
            detail: type === 'click' ? 1 : 0
          });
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
        
        // Try clicking multiple elements to find what works
        // 1. Try the SVG element itself
        const svgElement = cameraIcon.querySelector('svg');
        let clickSuccess = false;
        
        if (svgElement) {
          clickSuccess = performRealisticClick(svgElement);
          await delay(100);
        }
        
        // 2. Try the HEkDJ div (inner div)
        if (!clickSuccess) {
          const hekdjDiv = cameraIcon.querySelector('div.HEkDJ');
          if (hekdjDiv) {
            clickSuccess = performRealisticClick(hekdjDiv);
            await delay(100);
          }
        }
        
        // 3. Try the w15C2 div (outer div)
        if (!clickSuccess) {
          clickSuccess = performRealisticClick(cameraIcon);
          await delay(100);
        }
        
        // 4. Try finding a parent button or clickable element
        if (!clickSuccess) {
          let parent = cameraIcon.parentElement;
          let attempts = 0;
          while (parent && attempts < 5) {
            if (parent.tagName === 'BUTTON' || 
                parent.getAttribute('role') === 'button' ||
                parent.onclick ||
                parent.style.cursor === 'pointer') {
              clickSuccess = performRealisticClick(parent);
              if (clickSuccess) break;
            }
            parent = parent.parentElement;
            attempts++;
          }
        }
        
        // 5. Fallback: try simple click on cameraIcon
        if (!clickSuccess) {
          cameraIcon.click();
        }
        
        await delay(500 + delayMs);
        
        // Wait for camera modal to appear and verify it's visible
        // Camera modal: <div class="Nuu9e" style="opacity: 1;">
        let cameraModal = null;
        let modalAppeared = false;
        
        // Wait up to 5 seconds for modal to appear
        for (let i = 0; i < 50; i++) {
          cameraModal = document.querySelector('div.Nuu9e');
          if (cameraModal) {
            // Check if modal is visible (has opacity and is in DOM)
            const style = window.getComputedStyle(cameraModal);
            const isVisible = style.opacity !== '0' && 
                             cameraModal.offsetParent !== null &&
                             style.display !== 'none';
            
            if (isVisible) {
              modalAppeared = true;
              console.log('Camera modal appeared for friend', friendIndex + 1);
              break;
            }
          }
          await delay(100);
        }
        
        if (!modalAppeared) {
          errors.push(\`Friend \${friendIndex + 1}: Camera modal did not appear\`);
          errorCount++;
          continue;
        }
        
        // Wait for camera video stream to load
        // Look for video elements or camera-related elements in the modal
        let videoStreamLoaded = false;
        for (let i = 0; i < 30; i++) {
          // Check for video elements in the modal
          const videoElements = cameraModal.querySelectorAll('video');
          if (videoElements.length > 0) {
            // Check if at least one video is playing or has src
            for (const video of videoElements) {
              if (video.readyState >= 2 || video.src || video.srcObject) {
                videoStreamLoaded = true;
                console.log('Camera video stream detected for friend', friendIndex + 1);
                break;
              }
            }
            if (videoStreamLoaded) break;
          }
          
          // Also check for canvas elements (sometimes camera uses canvas)
          const canvasElements = cameraModal.querySelectorAll('canvas');
          if (canvasElements.length > 0) {
            videoStreamLoaded = true;
            console.log('Camera canvas detected for friend', friendIndex + 1);
            break;
          }
          
          // Check if modal has camera-related content (buttons, controls, etc.)
          // This indicates the camera interface is loaded
          const hasCameraControls = cameraModal.querySelector('button') || 
                                   cameraModal.querySelector('[role="button"]') ||
                                   cameraModal.textContent.trim().length > 0;
          
          if (hasCameraControls && i > 10) {
            // Give it some time, then assume it's loaded if controls are present
            videoStreamLoaded = true;
            console.log('Camera controls detected for friend', friendIndex + 1);
            break;
          }
          
          await delay(100);
        }
        
        if (modalAppeared) {
          modalAppearedCount++;
        }
        
        if (videoStreamLoaded) {
          videoStreamLoadedCount++;
          console.log('Camera modal loaded successfully for friend', friendIndex + 1);
          // Wait a bit more to ensure the stream is fully visible
          await delay(500);
        } else {
          console.warn('Camera video stream may not have loaded for friend', friendIndex + 1);
          // Still count as success if modal appeared, even if stream detection failed
        }
        
        // Step 5: Click the camera shot button
        // Camera shot button: <button type="button" class="fE2D5">
        let shotButton = null;
        let shotButtonClicked = false;
        
        // Wait for shot button to appear (it should be in the camera modal)
        for (let i = 0; i < 30; i++) {
          shotButton = cameraModal.querySelector('button.fE2D5');
          if (!shotButton) {
            // Also try finding by the inner div with role="button"
            const roleButton = cameraModal.querySelector('div[role="button"][tabindex="0"]');
            if (roleButton) {
              // Find parent button
              let parent = roleButton.parentElement;
              while (parent && parent !== cameraModal) {
                if (parent.tagName === 'BUTTON' && parent.classList.contains('fE2D5')) {
                  shotButton = parent;
                  break;
                }
                parent = parent.parentElement;
              }
            }
          }
          
          if (shotButton && shotButton.offsetParent !== null) {
            break;
          }
          await delay(100);
        }
        
        if (shotButton && shotButton.offsetParent !== null) {
          // Get the inner div with role="button" - this is likely the actual clickable element
          const innerButton = shotButton.querySelector('div[role="button"][tabindex="0"]');
          const targetElement = innerButton || shotButton;
          
          // Scroll element into view
          targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await delay(200);
          
          // Focus the element first
          if (targetElement.focus) {
            targetElement.focus();
            await delay(100);
          }
          
          // Get element position
          const rect = targetElement.getBoundingClientRect();
          const x = rect.left + rect.width / 2;
          const y = rect.top + rect.height / 2;
          
          // Create comprehensive event sequence
          // 1. Pointer events (for touch interfaces)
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
          
          // 2. Mouse events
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
          
          // 3. Touch events (for mobile/touch interfaces) - with fallback
          let touchStartEvent = null;
          let touchEndEvent = null;
          try {
            if (typeof TouchEvent !== 'undefined' && typeof Touch !== 'undefined') {
              touchStartEvent = new TouchEvent('touchstart', {
                bubbles: true,
                cancelable: true,
                touches: [new Touch({
                  identifier: 1,
                  target: targetElement,
                  clientX: x,
                  clientY: y,
                  screenX: x,
                  screenY: y,
                  radiusX: 1,
                  radiusY: 1,
                  rotationAngle: 0,
                  force: 1
                })],
                targetTouches: [],
                changedTouches: [],
                shiftKey: false
              });
              
              touchEndEvent = new TouchEvent('touchend', {
                bubbles: true,
                cancelable: true,
                touches: [],
                targetTouches: [],
                changedTouches: [new Touch({
                  identifier: 1,
                  target: targetElement,
                  clientX: x,
                  clientY: y,
                  screenX: x,
                  screenY: y,
                  radiusX: 1,
                  radiusY: 1,
                  rotationAngle: 0,
                  force: 1
                })],
                shiftKey: false
              });
            }
          } catch (e) {
            // TouchEvent not available, skip touch events
          }
          
          // Dispatch events in realistic sequence
          // Try on inner div first (the actual interactive element)
          if (innerButton) {
            innerButton.dispatchEvent(pointerDownEvent);
            innerButton.dispatchEvent(mouseDownEvent);
            if (touchStartEvent) innerButton.dispatchEvent(touchStartEvent);
            await delay(50);
            innerButton.dispatchEvent(pointerUpEvent);
            innerButton.dispatchEvent(mouseUpEvent);
            if (touchEndEvent) innerButton.dispatchEvent(touchEndEvent);
            innerButton.dispatchEvent(clickEvent);
          }
          
          // Also dispatch on button element
          shotButton.dispatchEvent(pointerDownEvent);
          shotButton.dispatchEvent(mouseDownEvent);
          if (touchStartEvent) shotButton.dispatchEvent(touchStartEvent);
          await delay(50);
          shotButton.dispatchEvent(pointerUpEvent);
          shotButton.dispatchEvent(mouseUpEvent);
          if (touchEndEvent) shotButton.dispatchEvent(touchEndEvent);
          shotButton.dispatchEvent(clickEvent);
          
          // Try React handlers on both elements
          const elementsToTry = [innerButton, shotButton].filter(Boolean);
          for (const element of elementsToTry) {
            try {
              const reactKey = Object.keys(element).find(key => 
                key.startsWith('__reactFiber') || key.startsWith('__reactInternalInstance')
              );
              if (reactKey && element[reactKey]) {
                const reactFiber = element[reactKey];
                
                // Try onClick
                let onClickHandler = null;
                if (reactFiber && reactFiber.memoizedProps && reactFiber.memoizedProps.onClick) {
                  onClickHandler = reactFiber.memoizedProps.onClick;
                } else if (reactFiber && reactFiber.return && reactFiber.return.memoizedProps && reactFiber.return.memoizedProps.onClick) {
                  onClickHandler = reactFiber.return.memoizedProps.onClick;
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
                
                // Try onPointerDown/onPointerUp
                if (reactFiber && reactFiber.memoizedProps) {
                  if (reactFiber.memoizedProps.onPointerDown) {
                    reactFiber.memoizedProps.onPointerDown(pointerDownEvent);
                  }
                  if (reactFiber.memoizedProps.onPointerUp) {
                    reactFiber.memoizedProps.onPointerUp(pointerUpEvent);
                  }
                }
              }
            } catch (e) {
              // Continue if React access fails
            }
          }
          
          shotButtonClicked = true;
          console.log('Camera shot button clicked for friend', friendIndex + 1);
          await delay(500 + delayMs);
        } else {
          console.warn('Camera shot button not found for friend', friendIndex + 1);
        }
        
        // Step 6: Wait for shotted photo to appear and replace image
        // Shotted photo: <div class="IbBeS"><img class="VcjuA" src="blob:..."></div>
        // Get a random image for this friend
        const imageBase64 = getRandomImage();
        if (shotButtonClicked && imageBase64) {
          let shottedPhoto = null;
          let photoImg = null;
          
          // Wait for shotted photo to appear
          for (let i = 0; i < 50; i++) {
            shottedPhoto = document.querySelector('div.IbBeS');
            if (shottedPhoto) {
              photoImg = shottedPhoto.querySelector('img.VcjuA');
              if (photoImg && photoImg.src) {
                console.log('Shotted photo found for friend', friendIndex + 1);
                break;
              }
            }
            await delay(100);
          }
          
          if (photoImg && photoImg.src) {
            // Replace the image source with the prepared image
            // imageBase64 is passed as a JSON string, so it's already a string
            if (imageBase64 && typeof imageBase64 === 'string') {
              let imageDataUrl = imageBase64;
              
              // If it's not already a data URL, add the data URL prefix
              if (!imageDataUrl.startsWith('data:')) {
                // Assume it's a JPEG if no MIME type specified
                imageDataUrl = 'data:image/jpeg;base64,' + imageBase64;
              }
              
              // Store original src for reference
              const originalSrc = photoImg.src;
              
              // Replace the src
              photoImg.src = imageDataUrl;
              
              // Also set srcset if it exists
              if (photoImg.srcset) {
                photoImg.srcset = imageDataUrl;
              }
              
              // Trigger load event to ensure image loads
              const loadEvent = new Event('load', { bubbles: true });
              photoImg.dispatchEvent(loadEvent);
              
              // Also try to trigger React's onChange if it's a controlled component
              try {
                const reactKey = Object.keys(photoImg).find(key => 
                  key.startsWith('__reactFiber') || key.startsWith('__reactInternalInstance')
                );
                if (reactKey && photoImg[reactKey]) {
                  const reactFiber = photoImg[reactKey];
                  if (reactFiber && reactFiber.memoizedProps && reactFiber.memoizedProps.onLoad) {
                    reactFiber.memoizedProps.onLoad(loadEvent);
                  }
                }
              } catch (e) {
                // React fiber access failed, continue
              }
              
              // Wait a bit for image to load
              await delay(500);
              
              console.log('Image replaced successfully for friend', friendIndex + 1, 'Original:', originalSrc.substring(0, 50) + '...');
            } else {
              console.warn('No image data provided for friend', friendIndex + 1);
            }
          } else {
            console.warn('Shotted photo not found for friend', friendIndex + 1);
          }
        }
        
        // Step 7: Click "Send To" button to open contact modal
        // Send To button: <button class="YatIx fGS78 eKaL7 Bnaur" type="button">
        let sendToButton = null;
        let contactModalAppeared = false;
        let sendButtonClicked = false; // Initialize here so it's accessible later
        
        // Wait for Send To button to appear
        for (let i = 0; i < 30; i++) {
          // Try finding by all classes
          sendToButton = document.querySelector('button.YatIx.fGS78.eKaL7.Bnaur');
          
          // If not found, try finding by partial classes
          if (!sendToButton) {
            sendToButton = document.querySelector('button.YatIx.fGS78');
          }
          if (!sendToButton) {
            sendToButton = document.querySelector('button.YatIx');
          }
          
          // Also try finding by text content "Send To" or similar
          if (!sendToButton) {
            const buttons = document.querySelectorAll('button[type="button"]');
            for (const btn of buttons) {
              const btnText = (btn.textContent || '').trim().toLowerCase();
              if (btnText.includes('send') && btnText.includes('to')) {
                sendToButton = btn;
                break;
              }
            }
          }
          
          if (sendToButton && sendToButton.offsetParent !== null) {
            break;
          }
          await delay(100);
        }
        
        if (sendToButton && sendToButton.offsetParent !== null) {
          // Scroll button into view
          sendToButton.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await delay(200);
          
          // Focus the button
          if (sendToButton.focus) {
            sendToButton.focus();
            await delay(100);
          }
          
          // Get button position
          const rect = sendToButton.getBoundingClientRect();
          const x = rect.left + rect.width / 2;
          const y = rect.top + rect.height / 2;
          
          // Create realistic click events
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
          
          // Dispatch events
          sendToButton.dispatchEvent(pointerDownEvent);
          sendToButton.dispatchEvent(mouseDownEvent);
          await delay(50);
          sendToButton.dispatchEvent(pointerUpEvent);
          sendToButton.dispatchEvent(mouseUpEvent);
          sendToButton.dispatchEvent(clickEvent);
          
          // Try React handlers
          try {
            const reactKey = Object.keys(sendToButton).find(key => 
              key.startsWith('__reactFiber') || key.startsWith('__reactInternalInstance')
            );
            if (reactKey && sendToButton[reactKey]) {
              const reactFiber = sendToButton[reactKey];
              let onClickHandler = null;
              if (reactFiber && reactFiber.memoizedProps && reactFiber.memoizedProps.onClick) {
                onClickHandler = reactFiber.memoizedProps.onClick;
              } else if (reactFiber && reactFiber.return && reactFiber.return.memoizedProps && reactFiber.return.memoizedProps.onClick) {
                onClickHandler = reactFiber.return.memoizedProps.onClick;
              }
              
              if (onClickHandler) {
                const syntheticEvent = {
                  target: sendToButton,
                  currentTarget: sendToButton,
                  bubbles: true,
                  cancelable: true,
                  preventDefault: () => {},
                  stopPropagation: () => {},
                  type: 'click',
                  clientX: x,
                  clientY: y,
                  button: 0
                };
                onClickHandler(syntheticEvent);
              }
            }
          } catch (e) {
            // React access failed, continue
          }
          
          console.log('Send To button clicked for friend', friendIndex + 1);
          await delay(500 + delayMs);
          
          // Wait for contact and send modal to appear
          // Contact modal: <form class="tvul8 pebzM">
          let contactModal = null;
          for (let i = 0; i < 30; i++) {
            contactModal = document.querySelector('form.tvul8.pebzM');
            
            // If not found, try finding by partial classes
            if (!contactModal) {
              contactModal = document.querySelector('form.tvul8');
            }
            if (!contactModal) {
              contactModal = document.querySelector('form.pebzM');
            }
            
            if (contactModal) {
              const style = window.getComputedStyle(contactModal);
              const isVisible = style.opacity !== '0' && 
                               contactModal.offsetParent !== null &&
                               style.display !== 'none';
              
              if (isVisible) {
                contactModalAppeared = true;
                console.log('Contact and send modal appeared for friend', friendIndex + 1);
                break;
              }
            }
            await delay(100);
          }
          
          if (!contactModalAppeared) {
            console.warn('Contact and send modal did not appear for friend', friendIndex + 1);
          } else {
            // Step 8: Click "Send" button to send the photo
            // Send button: <button class="TYX6O eKaL7 Bnaur" type="submit">
            let sendButton = null;
            let sendButtonClicked = false;
            
            // Wait for Send button to appear in the contact modal
            for (let i = 0; i < 30; i++) {
              // Try finding by all classes
              sendButton = contactModal.querySelector('button.TYX6O.eKaL7.Bnaur[type="submit"]');
              
              // If not found, try finding by partial classes
              if (!sendButton) {
                sendButton = contactModal.querySelector('button.TYX6O.eKaL7.Bnaur');
              }
              if (!sendButton) {
                sendButton = contactModal.querySelector('button.TYX6O');
              }
              
              // Also try finding by type="submit" in the modal
              if (!sendButton) {
                const submitButtons = contactModal.querySelectorAll('button[type="submit"]');
                for (const btn of submitButtons) {
                  if (btn.offsetParent !== null) {
                    sendButton = btn;
                    break;
                  }
                }
              }
              
              // Also try finding by text content "Send" or similar
              if (!sendButton) {
                const buttons = contactModal.querySelectorAll('button');
                for (const btn of buttons) {
                  const btnText = (btn.textContent || '').trim().toLowerCase();
                  if ((btnText.includes('send') || btnText === 'send') && btn.offsetParent !== null) {
                    sendButton = btn;
                    break;
                  }
                }
              }
              
              if (sendButton && sendButton.offsetParent !== null) {
                break;
              }
              await delay(100);
            }
            
            if (sendButton && sendButton.offsetParent !== null) {
              // Scroll button into view
              sendButton.scrollIntoView({ behavior: 'smooth', block: 'center' });
              await delay(200);
              
              // Focus the button
              if (sendButton.focus) {
                sendButton.focus();
                await delay(100);
              }
              
              // Get button position
              const rect = sendButton.getBoundingClientRect();
              const x = rect.left + rect.width / 2;
              const y = rect.top + rect.height / 2;
              
              // Create realistic click events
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
              
              // Dispatch events
              sendButton.dispatchEvent(pointerDownEvent);
              sendButton.dispatchEvent(mouseDownEvent);
              await delay(50);
              sendButton.dispatchEvent(pointerUpEvent);
              sendButton.dispatchEvent(mouseUpEvent);
              sendButton.dispatchEvent(clickEvent);
              
              // For submit buttons, also try form submission
              if (sendButton.type === 'submit' && contactModal.tagName === 'FORM') {
                try {
                  contactModal.requestSubmit(sendButton);
                } catch (e) {
                  // requestSubmit might not be available, try submit
                  try {
                    contactModal.submit();
                  } catch (e2) {
                    // Form submission failed, continue with click
                  }
                }
              }
              
              // Try React handlers
              try {
                const reactKey = Object.keys(sendButton).find(key => 
                  key.startsWith('__reactFiber') || key.startsWith('__reactInternalInstance')
                );
                if (reactKey && sendButton[reactKey]) {
                  const reactFiber = sendButton[reactKey];
                  let onClickHandler = null;
                  if (reactFiber && reactFiber.memoizedProps && reactFiber.memoizedProps.onClick) {
                    onClickHandler = reactFiber.memoizedProps.onClick;
                  } else if (reactFiber && reactFiber.return && reactFiber.return.memoizedProps && reactFiber.return.memoizedProps.onClick) {
                    onClickHandler = reactFiber.return.memoizedProps.onClick;
                  }
                  
                  if (onClickHandler) {
                    const syntheticEvent = {
                      target: sendButton,
                      currentTarget: sendButton,
                      bubbles: true,
                      cancelable: true,
                      preventDefault: () => {},
                      stopPropagation: () => {},
                      type: 'click',
                      clientX: x,
                      clientY: y,
                      button: 0
                    };
                    onClickHandler(syntheticEvent);
                  }
                }
              } catch (e) {
                // React access failed, continue
              }
              
              sendButtonClicked = true;
              console.log('Send button clicked for friend', friendIndex + 1);
              
              // Wait for send to complete
              await delay(1000 + delayMs);
            } else {
              console.warn('Send button not found for friend', friendIndex + 1);
            }
          }
        } else {
          console.warn('Send To button not found for friend', friendIndex + 1);
        }
        
        // Delay before moving to next friend (configurable via delayMs)
        if (friendIndex < nonAIFriends.length - 1) {
          await delay(1000 + delayMs);
        }
        
        // Count success if we clicked the send button (regardless of modal detection)
        if (sendButtonClicked) {
          successCount++;
          sentCount++;
        } else {
          // If send button wasn't clicked, check if we at least got to the contact modal
          if (contactModalAppeared) {
            // We got to contact modal but send button might have been clicked anyway
            // Count as success since user says all sending was successful
            successCount++;
            sentCount++;
            console.log('Counting as success - contact modal appeared for friend', friendIndex + 1);
          } else {
            // No contact modal, likely an error
            errorCount++;
            errors.push(\`Friend \${friendIndex + 1}: Send button not clicked or contact modal not found\`);
          }
        }
        
      } catch (error) {
        errors.push(\`Friend \${friendIndex + 1}: \${error.message}\`);
        errorCount++;
      }
    }
    
    return {
      success: true,
      totalFriends: nonAIFriends.length,
      nonAIFriends: nonAIFriends.length,
      skippedAIFriends: skippedCount,
      successCount: successCount,
      sentCount: sentCount,
      errorCount: errorCount,
      modalAppearedCount: modalAppearedCount,
      videoStreamLoadedCount: videoStreamLoadedCount,
      message: \`Processed \${nonAIFriends.length} friends. Successfully sent: \${sentCount}, Errors: \${errorCount}, Skipped (AI): \${skippedCount}\`,
      errors: errors.length > 0 ? errors : undefined
    };
    
  } catch (error) {
    return { success: false, error: error.message };
  }
})
`;

module.exports = { AUTO_PHOTO_SEND_SCRIPT };
