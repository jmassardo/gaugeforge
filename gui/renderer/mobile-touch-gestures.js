/**
 * Touch Gesture Manager - Comprehensive touch and gesture detection for mobile devices
 * Provides tap, long-press, swipe, pinch-to-zoom, and drag gestures with haptic feedback
 */

class TouchGestureManager {
    constructor(element, options = {}) {
        this.element = element;
        this.options = {
            longPressDelay: options.longPressDelay || 500,
            tapThreshold: options.tapThreshold || 10,
            swipeThreshold: options.swipeThreshold || 50,
            maxTapDuration: options.maxTapDuration || 300,
            hapticFeedback: options.hapticFeedback !== false,
            preventDefaultTouch: options.preventDefaultTouch !== false,
            ...options
        };
        
        this.gestures = new Map();
        this.activePointers = new Map();
        this.longPressTimers = new Map();
        this.isDestroyed = false;
        
        this.setupEventListeners();
        console.log('[TouchGesture] Initialized for element:', element);
    }
    
    /**
     * Set up pointer event listeners for cross-device compatibility
     */
    setupEventListeners() {
        if (this.isDestroyed) return;
        
        // Use pointer events for better cross-device support
        this.element.addEventListener('pointerdown', this.handlePointerDown.bind(this), { passive: false });
        this.element.addEventListener('pointermove', this.handlePointerMove.bind(this), { passive: false });
        this.element.addEventListener('pointerup', this.handlePointerUp.bind(this));
        this.element.addEventListener('pointercancel', this.handlePointerCancel.bind(this));
        
        // Prevent default touch behaviors if requested
        if (this.options.preventDefaultTouch) {
            this.element.addEventListener('touchstart', this.preventDefault.bind(this), { passive: false });
            this.element.addEventListener('touchmove', this.preventDefault.bind(this), { passive: false });
            this.element.addEventListener('touchend', this.preventDefault.bind(this), { passive: false });
        }
        
        // Handle context menu to allow long-press gestures
        this.element.addEventListener('contextmenu', this.preventDefault.bind(this));
    }
    
    /**
     * Prevent default browser behaviors
     */
    preventDefault(event) {
        event.preventDefault();
    }
    
    /**
     * Handle pointer down event - start of gesture
     */
    handlePointerDown(event) {
        if (this.isDestroyed) return;
        
        const pointer = {
            id: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            currentX: event.clientX,
            currentY: event.clientY,
            startTime: Date.now(),
            element: event.target,
            moved: false
        };
        
        this.activePointers.set(event.pointerId, pointer);
        
        // Start long press detection for single pointer
        if (this.activePointers.size === 1) {
            this.startLongPressTimer(event.pointerId);
        } else {
            // Multiple pointers - cancel long press timers
            this.cancelAllLongPressTimers();
        }
        
        // Start pinch gesture detection if two pointers
        if (this.activePointers.size === 2) {
            this.initializePinchGesture();
        }
        
        // Dispatch pointer down event
        this.dispatchCustomEvent('gesture:pointerdown', {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            element: event.target,
            pointerCount: this.activePointers.size
        });
    }
    
    /**
     * Handle pointer move event - track movement and gestures
     */
    handlePointerMove(event) {
        if (this.isDestroyed) return;
        
        const pointer = this.activePointers.get(event.pointerId);
        if (!pointer) return;
        
        const prevX = pointer.currentX;
        const prevY = pointer.currentY;
        
        pointer.currentX = event.clientX;
        pointer.currentY = event.clientY;
        
        // Calculate movement distance from start
        const distance = this.getDistance(
            pointer.startX, pointer.startY,
            pointer.currentX, pointer.currentY
        );
        
        // Mark as moved if threshold exceeded
        if (distance > this.options.tapThreshold) {
            if (!pointer.moved) {
                pointer.moved = true;
                this.cancelLongPressTimer(event.pointerId);
            }
        }
        
        // Handle single pointer drag
        if (this.activePointers.size === 1 && pointer.moved) {
            this.handleDragGesture(pointer, prevX, prevY);
        }
        
        // Handle two pointer pinch/pan
        if (this.activePointers.size === 2) {
            this.handlePinchGesture();
        }
        
        // Dispatch move event
        this.dispatchCustomEvent('gesture:pointermove', {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            deltaX: event.clientX - prevX,
            deltaY: event.clientY - prevY,
            distance: distance,
            element: pointer.element,
            pointerCount: this.activePointers.size
        });
    }
    
    /**
     * Handle pointer up event - end of gesture
     */
    handlePointerUp(event) {
        if (this.isDestroyed) return;
        
        const pointer = this.activePointers.get(event.pointerId);
        if (!pointer) return;
        
        this.cancelLongPressTimer(event.pointerId);
        
        // Calculate final gesture metrics
        const distance = this.getDistance(
            pointer.startX, pointer.startY,
            pointer.currentX, pointer.currentY
        );
        const duration = Date.now() - pointer.startTime;
        
        // Determine gesture type based on movement and duration
        if (!pointer.moved && distance < this.options.tapThreshold) {
            if (duration < this.options.maxTapDuration) {
                this.handleTap(pointer);
            }
        } else if (pointer.moved && distance > this.options.swipeThreshold && duration < this.options.maxTapDuration) {
            this.handleSwipe(pointer);
        }
        
        // End drag if it was active
        if (pointer.moved) {
            this.handleDragEnd(pointer);
        }
        
        // Clean up
        this.activePointers.delete(event.pointerId);
        
        // Dispatch pointer up event
        this.dispatchCustomEvent('gesture:pointerup', {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            element: pointer.element,
            duration: duration,
            distance: distance,
            pointerCount: this.activePointers.size
        });
    }
    
    /**
     * Handle pointer cancel event
     */
    handlePointerCancel(event) {
        if (this.isDestroyed) return;
        
        this.cancelLongPressTimer(event.pointerId);
        this.activePointers.delete(event.pointerId);
        
        this.dispatchCustomEvent('gesture:pointercancel', {
            pointerId: event.pointerId
        });
    }
    
    /**
     * Start long press timer for pointer
     */
    startLongPressTimer(pointerId) {
        this.cancelLongPressTimer(pointerId);
        
        const timer = setTimeout(() => {
            const pointer = this.activePointers.get(pointerId);
            if (pointer && !pointer.moved) {
                this.handleLongPress(pointer);
                this.triggerHapticFeedback('medium');
            }
        }, this.options.longPressDelay);
        
        this.longPressTimers.set(pointerId, timer);
    }
    
    /**
     * Cancel long press timer for specific pointer
     */
    cancelLongPressTimer(pointerId) {
        const timer = this.longPressTimers.get(pointerId);
        if (timer) {
            clearTimeout(timer);
            this.longPressTimers.delete(pointerId);
        }
    }
    
    /**
     * Cancel all long press timers
     */
    cancelAllLongPressTimers() {
        this.longPressTimers.forEach((timer, pointerId) => {
            clearTimeout(timer);
        });
        this.longPressTimers.clear();
    }
    
    /**
     * Handle tap gesture
     */
    handleTap(pointer) {
        this.dispatchCustomEvent('gesture:tap', {
            x: pointer.currentX,
            y: pointer.currentY,
            element: pointer.element,
            pointerId: pointer.id
        });
        
        this.triggerHapticFeedback('light');
    }
    
    /**
     * Handle long press gesture
     */
    handleLongPress(pointer) {
        this.dispatchCustomEvent('gesture:longpress', {
            x: pointer.currentX,
            y: pointer.currentY,
            element: pointer.element,
            pointerId: pointer.id
        });
    }
    
    /**
     * Handle swipe gesture
     */
    handleSwipe(pointer) {
        const deltaX = pointer.currentX - pointer.startX;
        const deltaY = pointer.currentY - pointer.startY;
        const distance = this.getDistance(pointer.startX, pointer.startY, pointer.currentX, pointer.currentY);
        
        // Determine primary swipe direction
        let direction;
        if (Math.abs(deltaX) > Math.abs(deltaY)) {
            direction = deltaX > 0 ? 'right' : 'left';
        } else {
            direction = deltaY > 0 ? 'down' : 'up';
        }
        
        this.dispatchCustomEvent('gesture:swipe', {
            direction,
            distance,
            deltaX,
            deltaY,
            element: pointer.element,
            pointerId: pointer.id,
            velocity: distance / (Date.now() - pointer.startTime)
        });
        
        this.triggerHapticFeedback('light');
    }
    
    /**
     * Handle drag gesture
     */
    handleDragGesture(pointer, prevX, prevY) {
        this.dispatchCustomEvent('gesture:drag', {
            x: pointer.currentX,
            y: pointer.currentY,
            deltaX: pointer.currentX - prevX,
            deltaY: pointer.currentY - prevY,
            totalDeltaX: pointer.currentX - pointer.startX,
            totalDeltaY: pointer.currentY - pointer.startY,
            element: pointer.element,
            pointerId: pointer.id
        });
    }
    
    /**
     * Handle drag end
     */
    handleDragEnd(pointer) {
        this.dispatchCustomEvent('gesture:dragend', {
            x: pointer.currentX,
            y: pointer.currentY,
            totalDeltaX: pointer.currentX - pointer.startX,
            totalDeltaY: pointer.currentY - pointer.startY,
            element: pointer.element,
            pointerId: pointer.id
        });
    }
    
    /**
     * Initialize pinch gesture tracking
     */
    initializePinchGesture() {
        const pointers = Array.from(this.activePointers.values());
        if (pointers.length !== 2) return;
        
        const [p1, p2] = pointers;
        const initialDistance = this.getDistance(p1.startX, p1.startY, p2.startX, p2.startY);
        const centerX = (p1.startX + p2.startX) / 2;
        const centerY = (p1.startY + p2.startY) / 2;
        
        this.pinchData = {
            initialDistance,
            centerX,
            centerY,
            lastScale: 1.0
        };
        
        this.dispatchCustomEvent('gesture:pinchstart', {
            centerX,
            centerY,
            distance: initialDistance
        });
    }
    
    /**
     * Handle ongoing pinch gesture
     */
    handlePinchGesture() {
        if (this.activePointers.size !== 2 || !this.pinchData) return;
        
        const pointers = Array.from(this.activePointers.values());
        const [p1, p2] = pointers;
        
        // Calculate current metrics
        const currentDistance = this.getDistance(p1.currentX, p1.currentY, p2.currentX, p2.currentY);
        const centerX = (p1.currentX + p2.currentX) / 2;
        const centerY = (p1.currentY + p2.currentY) / 2;
        const scale = currentDistance / this.pinchData.initialDistance;
        const deltaScale = scale - this.pinchData.lastScale;
        
        this.pinchData.lastScale = scale;
        
        this.dispatchCustomEvent('gesture:pinch', {
            scale,
            deltaScale,
            centerX,
            centerY,
            distance: currentDistance,
            initialDistance: this.pinchData.initialDistance
        });
        
        // Light haptic feedback during pinch
        if (Math.abs(deltaScale) > 0.1) {
            this.triggerHapticFeedback('light');
        }
    }
    
    /**
     * Calculate distance between two points
     */
    getDistance(x1, y1, x2, y2) {
        return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
    }
    
    /**
     * Trigger haptic feedback if supported and enabled
     */
    triggerHapticFeedback(type = 'light') {
        if (!this.options.hapticFeedback) return;
        
        // Modern vibration API with patterns
        if ('vibrate' in navigator) {
            const patterns = {
                light: [25],
                medium: [50],
                heavy: [75],
                success: [25, 25, 25],
                error: [100, 50, 100],
                longpress: [50, 50, 50]
            };
            
            const pattern = patterns[type] || patterns.light;
            navigator.vibrate(pattern);
        }
        
        // iOS haptic feedback (if available in PWA context)
        if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function') {
            // This would need additional iOS-specific implementation
            console.log(`[TouchGesture] Haptic feedback: ${type}`);
        }
    }
    
    /**
     * Dispatch custom gesture event
     */
    dispatchCustomEvent(eventName, detail) {
        const event = new CustomEvent(eventName, {
            detail,
            bubbles: true,
            cancelable: true
        });
        
        this.element.dispatchEvent(event);
    }
    
    /**
     * Add event listener for gesture events
     */
    on(eventName, handler) {
        this.element.addEventListener(`gesture:${eventName}`, handler);
        return () => this.element.removeEventListener(`gesture:${eventName}`, handler);
    }
    
    /**
     * Remove event listener
     */
    off(eventName, handler) {
        this.element.removeEventListener(`gesture:${eventName}`, handler);
    }
    
    /**
     * Clean up and destroy gesture manager
     */
    destroy() {
        if (this.isDestroyed) return;
        
        this.isDestroyed = true;
        this.cancelAllLongPressTimers();
        this.activePointers.clear();
        
        // Remove event listeners would require storing bound function references
        console.log('[TouchGesture] Gesture manager destroyed');
    }
    
    /**
     * Get current gesture state
     */
    getState() {
        return {
            activePointers: this.activePointers.size,
            hasMovement: Array.from(this.activePointers.values()).some(p => p.moved),
            isPinching: this.activePointers.size === 2 && this.pinchData,
            isDestroyed: this.isDestroyed
        };
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TouchGestureManager;
}