/**
 * Mobile Gauge Controller - Touch-based gauge interactions for mobile devices
 * Handles gauge selection, positioning, configuration, and touch-friendly workflows
 */

class MobileGaugeController {
    constructor(gaugeContainer, options = {}) {
        this.container = gaugeContainer;
        this.options = {
            enableDragDrop: options.enableDragDrop !== false,
            enablePinchZoom: options.enablePinchZoom !== false,
            enableContextMenus: options.enableContextMenus !== false,
            snapToGrid: options.snapToGrid || false,
            gridSize: options.gridSize || 20,
            constrainToBounds: options.constrainToBounds !== false,
            ...options
        };
        
        this.gestureManager = null;
        this.selectedGauges = new Set();
        this.dragState = null;
        this.contextMenu = null;
        this.zoomLevel = 1.0;
        this.panOffset = { x: 0, y: 0 };
        
        this.setupMobileInteractions();
        console.log('[MobileGauge] Mobile gauge controller initialized');
    }
    
    /**
     * Set up mobile touch interactions for gauge manipulation
     */
    setupMobileInteractions() {
        if (!this.container) {
            console.error('[MobileGauge] Container element not found');
            return;
        }
        
        // Initialize gesture manager
        this.gestureManager = new TouchGestureManager(this.container, {
            hapticFeedback: true,
            preventDefaultTouch: true
        });
        
        // Set up gesture event handlers
        this.setupGestureHandlers();
        
        // Set up gauge-specific interactions
        this.setupGaugeInteractions();
        
        // Set up container-level interactions
        this.setupContainerInteractions();
        
        // Create mobile UI elements
        this.createMobileUI();
    }
    
    /**
     * Set up core gesture event handlers
     */
    setupGestureHandlers() {
        // Tap handling - gauge selection and interaction
        this.gestureManager.on('tap', (event) => {
            this.handleGaugeTap(event.detail);
        });
        
        // Long press - context menus
        this.gestureManager.on('longpress', (event) => {
            if (this.options.enableContextMenus) {
                this.handleGaugeLongPress(event.detail);
            }
        });
        
        // Pinch gestures - zooming
        if (this.options.enablePinchZoom) {
            this.gestureManager.on('pinchstart', (event) => {
                this.handlePinchStart(event.detail);
            });
            
            this.gestureManager.on('pinch', (event) => {
                this.handlePinchZoom(event.detail);
            });
        }
        
        // Drag gestures - gauge positioning
        if (this.options.enableDragDrop) {
            this.gestureManager.on('drag', (event) => {
                this.handleDragGesture(event.detail);
            });
            
            this.gestureManager.on('dragend', (event) => {
                this.handleDragEnd(event.detail);
            });
        }
        
        // Swipe gestures - navigation or actions
        this.gestureManager.on('swipe', (event) => {
            this.handleSwipeGesture(event.detail);
        });
    }
    
    /**
     * Set up gauge-specific interaction handlers
     */
    setupGaugeInteractions() {
        // Find all gauge elements and enhance them for mobile
        const gauges = this.container.querySelectorAll('.gauge-element, .gauge-item, [data-gauge]');
        
        gauges.forEach(gauge => {
            this.enhanceGaugeForMobile(gauge);
        });
        
        // Monitor for new gauges added to the container
        if (window.MutationObserver) {
            const observer = new MutationObserver((mutations) => {
                mutations.forEach(mutation => {
                    mutation.addedNodes.forEach(node => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            const newGauges = node.matches?.('.gauge-element, .gauge-item, [data-gauge]') 
                                ? [node] 
                                : Array.from(node.querySelectorAll?.('.gauge-element, .gauge-item, [data-gauge]') || []);
                            
                            newGauges.forEach(gauge => {
                                this.enhanceGaugeForMobile(gauge);
                            });
                        }
                    });
                });
            });
            
            observer.observe(this.container, {
                childList: true,
                subtree: true
            });
            
            this.mutationObserver = observer;
        }
    }
    
    /**
     * Enhance individual gauge for mobile interactions
     */
    enhanceGaugeForMobile(gauge) {
        if (gauge.dataset.mobileEnhanced === 'true') return;
        
        // Mark as enhanced
        gauge.dataset.mobileEnhanced = 'true';
        
        // Add mobile-friendly classes
        gauge.classList.add('mobile-interactive');
        
        // Add touch feedback styles
        gauge.style.transition = 'transform 0.1s ease, box-shadow 0.2s ease';
        
        // Store original position for drag operations
        const computedStyle = window.getComputedStyle(gauge);
        gauge.dataset.originalLeft = computedStyle.left;
        gauge.dataset.originalTop = computedStyle.top;
        
        console.log('[MobileGauge] Enhanced gauge for mobile:', gauge);
    }
    
    /**
     * Set up container-level interactions
     */
    setupContainerInteractions() {
        // Container background taps - deselect all
        this.container.addEventListener('click', (event) => {
            if (event.target === this.container) {
                this.deselectAllGauges();
                this.hideMobileMenu();
            }
        });
    }
    
    /**
     * Create mobile-specific UI elements
     */
    createMobileUI() {
        // Create floating action button for adding gauges
        this.createFloatingActionButton();
        
        // Create mobile selection indicator
        this.createSelectionIndicator();
        
        // Create zoom controls
        if (this.options.enablePinchZoom) {
            this.createZoomControls();
        }
    }
    
    /**
     * Create floating action button
     */
    createFloatingActionButton() {
        const fab = document.createElement('button');
        fab.className = 'mobile-fab';
        fab.innerHTML = `
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
        `;
        fab.title = 'Add Gauge';
        
        fab.addEventListener('click', () => {
            this.showAddGaugeMenu();
        });
        
        document.body.appendChild(fab);
        this.fab = fab;
    }
    
    /**
     * Create selection indicator overlay
     */
    createSelectionIndicator() {
        const indicator = document.createElement('div');
        indicator.className = 'mobile-selection-indicator';
        indicator.style.display = 'none';
        document.body.appendChild(indicator);
        this.selectionIndicator = indicator;
    }
    
    /**
     * Create zoom controls
     */
    createZoomControls() {
        const controls = document.createElement('div');
        controls.className = 'mobile-zoom-controls';
        controls.innerHTML = `
            <button class="zoom-btn zoom-out" title="Zoom Out">−</button>
            <span class="zoom-level">${Math.round(this.zoomLevel * 100)}%</span>
            <button class="zoom-btn zoom-in" title="Zoom In">+</button>
            <button class="zoom-btn zoom-reset" title="Reset Zoom">⌂</button>
        `;
        
        // Event handlers
        controls.querySelector('.zoom-in').addEventListener('click', () => {
            this.setZoomLevel(Math.min(this.zoomLevel * 1.2, 3.0));
        });
        
        controls.querySelector('.zoom-out').addEventListener('click', () => {
            this.setZoomLevel(Math.max(this.zoomLevel / 1.2, 0.5));
        });
        
        controls.querySelector('.zoom-reset').addEventListener('click', () => {
            this.resetZoom();
        });
        
        document.body.appendChild(controls);
        this.zoomControls = controls;
    }
    
    /**
     * Handle tap gesture on gauge or container
     */
    handleGaugeTap(detail) {
        const gauge = this.findGaugeElement(detail.element);
        
        if (gauge) {
            // Tap on gauge - select/deselect
            this.toggleGaugeSelection(gauge);
            this.showMobileGaugeMenu(gauge, detail.x, detail.y);
        } else {
            // Tap on container background - deselect all
            this.deselectAllGauges();
            this.hideMobileMenu();
        }
    }
    
    /**
     * Handle long press gesture
     */
    handleGaugeLongPress(detail) {
        const gauge = this.findGaugeElement(detail.element);
        
        if (gauge) {
            this.selectGauge(gauge);
            this.showContextMenu(gauge, detail.x, detail.y);
        } else {
            // Long press on container - show container menu
            this.showContainerMenu(detail.x, detail.y);
        }
    }
    
    /**
     * Handle pinch start
     */
    handlePinchStart(detail) {
        this.hideMobileMenu();
        this.container.classList.add('zooming');
    }
    
    /**
     * Handle pinch zoom gesture
     */
    handlePinchZoom(detail) {
        const newZoomLevel = Math.max(0.5, Math.min(3.0, detail.scale));
        this.setZoomLevel(newZoomLevel, detail.centerX, detail.centerY);
    }
    
    /**
     * Handle drag gesture for gauge positioning
     */
    handleDragGesture(detail) {
        if (!this.dragState) {
            // Initialize drag if target is a gauge
            const gauge = this.findGaugeElement(detail.element);
            if (gauge && this.isGaugeSelected(gauge)) {
                this.initializeDrag(gauge, detail);
            }
            return;
        }
        
        // Continue existing drag
        this.updateDragPosition(detail);
    }
    
    /**
     * Initialize drag operation
     */
    initializeDrag(gauge, detail) {
        const rect = gauge.getBoundingClientRect();
        const containerRect = this.container.getBoundingClientRect();
        
        this.dragState = {
            gauge: gauge,
            startX: detail.x,
            startY: detail.y,
            offsetX: detail.x - rect.left,
            offsetY: detail.y - rect.top,
            initialLeft: rect.left - containerRect.left,
            initialTop: rect.top - containerRect.top
        };
        
        // Visual feedback
        gauge.classList.add('dragging');
        this.container.classList.add('drag-active');
        
        // Show drop zones or grid
        this.showDragFeedback();
        
        console.log('[MobileGauge] Started dragging gauge:', gauge);
    }
    
    /**
     * Update drag position
     */
    updateDragPosition(detail) {
        if (!this.dragState) return;
        
        const deltaX = detail.x - this.dragState.startX;
        const deltaY = detail.y - this.dragState.startY;
        
        let newLeft = this.dragState.initialLeft + deltaX;
        let newTop = this.dragState.initialTop + deltaY;
        
        // Apply constraints
        if (this.options.constrainToBounds) {
            const bounds = this.getContainerBounds();
            const gaugeRect = this.dragState.gauge.getBoundingClientRect();
            
            newLeft = Math.max(0, Math.min(bounds.width - gaugeRect.width, newLeft));
            newTop = Math.max(0, Math.min(bounds.height - gaugeRect.height, newTop));
        }
        
        // Apply grid snapping
        if (this.options.snapToGrid) {
            newLeft = Math.round(newLeft / this.options.gridSize) * this.options.gridSize;
            newTop = Math.round(newTop / this.options.gridSize) * this.options.gridSize;
        }
        
        // Update position
        this.dragState.gauge.style.left = newLeft + 'px';
        this.dragState.gauge.style.top = newTop + 'px';
        
        // Update drag feedback
        this.updateDragFeedback(detail.x, detail.y);
    }
    
    /**
     * Handle end of drag operation
     */
    handleDragEnd(detail) {
        if (!this.dragState) return;
        
        // Clean up visual feedback
        this.dragState.gauge.classList.remove('dragging');
        this.container.classList.remove('drag-active');
        this.hideDragFeedback();
        
        // Check for drop targets
        const dropTarget = this.findDropTarget(detail.x, detail.y);
        if (dropTarget) {
            this.handleDrop(this.dragState.gauge, dropTarget);
        }
        
        // Save new position
        this.saveGaugePosition(this.dragState.gauge);
        
        // Success feedback
        this.gestureManager.triggerHapticFeedback('success');
        
        this.dragState = null;
        console.log('[MobileGauge] Drag operation completed');
    }
    
    /**
     * Handle swipe gestures
     */
    handleSwipeGesture(detail) {
        if (detail.direction === 'up' && detail.distance > 100) {
            // Swipe up - show gauge library or add menu
            this.showAddGaugeMenu();
        } else if (detail.direction === 'down' && detail.distance > 100) {
            // Swipe down - hide menus or minimize
            this.hideMobileMenu();
        } else if (detail.direction === 'left' || detail.direction === 'right') {
            // Horizontal swipes - navigate or switch panels
            this.handleNavigationSwipe(detail.direction);
        }
    }
    
    /**
     * Show mobile gauge menu
     */
    showMobileGaugeMenu(gauge, x, y) {
        this.hideMobileMenu();
        
        const menu = document.createElement('div');
        menu.className = 'mobile-gauge-menu';
        
        const gaugeType = this.getGaugeType(gauge);
        const isConfigurable = this.isGaugeConfigurable(gauge);
        
        menu.innerHTML = `
            <div class="menu-header">
                <h4>${this.getGaugeName(gauge) || 'Gauge'}</h4>
                <button class="menu-close">✕</button>
            </div>
            <div class="menu-content">
                ${isConfigurable ? `
                    <button class="menu-item" data-action="configure">
                        <i class="icon-settings"></i>
                        <span>Configure</span>
                    </button>
                ` : ''}
                <button class="menu-item" data-action="test">
                    <i class="icon-play"></i>
                    <span>Test Gauge</span>
                </button>
                <button class="menu-item" data-action="duplicate">
                    <i class="icon-copy"></i>
                    <span>Duplicate</span>
                </button>
                <button class="menu-item" data-action="move">
                    <i class="icon-move"></i>
                    <span>Reposition</span>
                </button>
                <hr>
                <button class="menu-item danger" data-action="delete">
                    <i class="icon-trash"></i>
                    <span>Delete</span>
                </button>
            </div>
        `;
        
        // Position menu
        this.positionMobileMenu(menu, x, y);
        
        // Set up event handlers
        this.setupMenuEventHandlers(menu, gauge);
        
        document.body.appendChild(menu);
        this.contextMenu = menu;
        
        // Auto-hide after delay
        this.autoHideMenu();
    }
    
    /**
     * Show context menu for long press
     */
    showContextMenu(gauge, x, y) {
        // For now, use the same menu as tap
        this.showMobileGaugeMenu(gauge, x, y);
    }
    
    /**
     * Show container menu
     */
    showContainerMenu(x, y) {
        this.hideMobileMenu();
        
        const menu = document.createElement('div');
        menu.className = 'mobile-container-menu';
        menu.innerHTML = `
            <div class="menu-header">
                <h4>Gauge Container</h4>
                <button class="menu-close">✕</button>
            </div>
            <div class="menu-content">
                <button class="menu-item" data-action="add-gauge">
                    <i class="icon-plus"></i>
                    <span>Add Gauge</span>
                </button>
                <button class="menu-item" data-action="paste">
                    <i class="icon-paste"></i>
                    <span>Paste</span>
                </button>
                <button class="menu-item" data-action="select-all">
                    <i class="icon-select-all"></i>
                    <span>Select All</span>
                </button>
                <hr>
                <button class="menu-item" data-action="zoom-fit">
                    <i class="icon-zoom-fit"></i>
                    <span>Zoom to Fit</span>
                </button>
                <button class="menu-item" data-action="reset-layout">
                    <i class="icon-refresh"></i>
                    <span>Reset Layout</span>
                </button>
            </div>
        `;
        
        this.positionMobileMenu(menu, x, y);
        this.setupMenuEventHandlers(menu, null);
        
        document.body.appendChild(menu);
        this.contextMenu = menu;
        
        this.autoHideMenu();
    }
    
    /**
     * Position mobile menu on screen
     */
    positionMobileMenu(menu, x, y) {
        menu.style.position = 'fixed';
        menu.style.zIndex = '10000';
        
        // Position initially to measure
        menu.style.left = x + 'px';
        menu.style.top = y + 'px';
        menu.style.visibility = 'hidden';
        
        // Measure menu size
        const rect = menu.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        
        // Adjust position to keep menu on screen
        let finalX = x;
        let finalY = y;
        
        if (x + rect.width > viewportWidth) {
            finalX = viewportWidth - rect.width - 10;
        }
        
        if (y + rect.height > viewportHeight) {
            finalY = y - rect.height - 10;
        }
        
        menu.style.left = Math.max(10, finalX) + 'px';
        menu.style.top = Math.max(10, finalY) + 'px';
        menu.style.visibility = 'visible';
        
        // Add entrance animation
        menu.style.opacity = '0';
        menu.style.transform = 'scale(0.9)';
        menu.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
        
        requestAnimationFrame(() => {
            menu.style.opacity = '1';
            menu.style.transform = 'scale(1)';
        });
    }
    
    /**
     * Set up menu event handlers
     */
    setupMenuEventHandlers(menu, gauge) {
        // Close button
        const closeBtn = menu.querySelector('.menu-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                this.hideMobileMenu();
            });
        }
        
        // Menu items
        menu.addEventListener('click', (event) => {
            const item = event.target.closest('.menu-item');
            if (!item) return;
            
            const action = item.dataset.action;
            this.executeGaugeAction(gauge, action, menu);
        });
        
        // Click outside to close
        const closeOnOutsideClick = (event) => {
            if (!menu.contains(event.target)) {
                this.hideMobileMenu();
                document.removeEventListener('click', closeOnOutsideClick);
            }
        };
        
        // Delay adding the listener to prevent immediate closing
        setTimeout(() => {
            document.addEventListener('click', closeOnOutsideClick);
        }, 100);
    }
    
    /**
     * Execute gauge action from menu
     */
    executeGaugeAction(gauge, action, menu) {
        this.hideMobileMenu();
        
        switch (action) {
            case 'configure':
                this.openGaugeConfiguration(gauge);
                break;
            case 'test':
                this.testGauge(gauge);
                break;
            case 'duplicate':
                this.duplicateGauge(gauge);
                break;
            case 'move':
                this.enterMoveMode(gauge);
                break;
            case 'delete':
                this.deleteGauge(gauge);
                break;
            case 'add-gauge':
                this.showAddGaugeMenu();
                break;
            case 'paste':
                this.pasteGauge();
                break;
            case 'select-all':
                this.selectAllGauges();
                break;
            case 'zoom-fit':
                this.zoomToFit();
                break;
            case 'reset-layout':
                this.resetLayout();
                break;
        }
        
        console.log('[MobileGauge] Executed action:', action, gauge);
    }
    
    /**
     * Hide mobile menu
     */
    hideMobileMenu() {
        if (this.contextMenu) {
            this.contextMenu.style.opacity = '0';
            this.contextMenu.style.transform = 'scale(0.9)';
            
            setTimeout(() => {
                if (this.contextMenu && this.contextMenu.parentNode) {
                    this.contextMenu.parentNode.removeChild(this.contextMenu);
                }
                this.contextMenu = null;
            }, 200);
        }
    }
    
    /**
     * Auto-hide menu after timeout
     */
    autoHideMenu() {
        if (this.menuTimeout) {
            clearTimeout(this.menuTimeout);
        }
        
        this.menuTimeout = setTimeout(() => {
            this.hideMobileMenu();
        }, 8000); // 8 seconds
    }
    
    // Additional utility methods would be implemented here...
    // (gauge selection, drag feedback, zoom controls, etc.)
    
    /**
     * Find gauge element from event target
     */
    findGaugeElement(element) {
        return element.closest('.gauge-element, .gauge-item, [data-gauge]');
    }
    
    /**
     * Toggle gauge selection
     */
    toggleGaugeSelection(gauge) {
        if (this.selectedGauges.has(gauge)) {
            this.deselectGauge(gauge);
        } else {
            this.selectGauge(gauge);
        }
    }
    
    /**
     * Select gauge
     */
    selectGauge(gauge) {
        this.selectedGauges.add(gauge);
        gauge.classList.add('selected');
        this.updateSelectionIndicator();
    }
    
    /**
     * Deselect gauge
     */
    deselectGauge(gauge) {
        this.selectedGauges.delete(gauge);
        gauge.classList.remove('selected');
        this.updateSelectionIndicator();
    }
    
    /**
     * Deselect all gauges
     */
    deselectAllGauges() {
        this.selectedGauges.forEach(gauge => {
            gauge.classList.remove('selected');
        });
        this.selectedGauges.clear();
        this.updateSelectionIndicator();
    }
    
    /**
     * Check if gauge is selected
     */
    isGaugeSelected(gauge) {
        return this.selectedGauges.has(gauge);
    }
    
    /**
     * Update selection indicator
     */
    updateSelectionIndicator() {
        if (this.selectedGauges.size > 0) {
            this.selectionIndicator.style.display = 'block';
            this.selectionIndicator.textContent = `${this.selectedGauges.size} selected`;
        } else {
            this.selectionIndicator.style.display = 'none';
        }
    }
    
    /**
     * Set zoom level
     */
    setZoomLevel(level, centerX, centerY) {
        this.zoomLevel = Math.max(0.5, Math.min(3.0, level));
        
        // Apply zoom transform
        this.container.style.transform = `scale(${this.zoomLevel})`;
        this.container.style.transformOrigin = centerX && centerY 
            ? `${centerX}px ${centerY}px` 
            : 'center center';
        
        // Update zoom controls display
        if (this.zoomControls) {
            const levelDisplay = this.zoomControls.querySelector('.zoom-level');
            if (levelDisplay) {
                levelDisplay.textContent = `${Math.round(this.zoomLevel * 100)}%`;
            }
        }
    }
    
    /**
     * Reset zoom to 100%
     */
    resetZoom() {
        this.setZoomLevel(1.0);
        this.panOffset = { x: 0, y: 0 };
    }
    
    /**
     * Clean up and destroy controller
     */
    destroy() {
        if (this.gestureManager) {
            this.gestureManager.destroy();
        }
        
        if (this.mutationObserver) {
            this.mutationObserver.disconnect();
        }
        
        // Clean up UI elements
        [this.fab, this.selectionIndicator, this.zoomControls].forEach(element => {
            if (element && element.parentNode) {
                element.parentNode.removeChild(element);
            }
        });
        
        this.hideMobileMenu();
        
        console.log('[MobileGauge] Mobile gauge controller destroyed');
    }
    
    // Placeholder methods for gauge operations - to be implemented based on existing gauge system
    openGaugeConfiguration(gauge) { console.log('Configure gauge:', gauge); }
    testGauge(gauge) { console.log('Test gauge:', gauge); }
    duplicateGauge(gauge) { console.log('Duplicate gauge:', gauge); }
    deleteGauge(gauge) { console.log('Delete gauge:', gauge); }
    getGaugeType(gauge) { return gauge.dataset.type || 'analog'; }
    getGaugeName(gauge) { return gauge.dataset.name || gauge.querySelector('.gauge-name')?.textContent; }
    isGaugeConfigurable(gauge) { return true; }
    saveGaugePosition(gauge) { console.log('Save position:', gauge); }
    showDragFeedback() { }
    hideDragFeedback() { }
    updateDragFeedback(x, y) { }
    findDropTarget(x, y) { return null; }
    handleDrop(gauge, target) { }
    getContainerBounds() { return this.container.getBoundingClientRect(); }
    showAddGaugeMenu() { console.log('Show add gauge menu'); }
    enterMoveMode(gauge) { this.selectGauge(gauge); }
    pasteGauge() { console.log('Paste gauge'); }
    selectAllGauges() { 
        const gauges = this.container.querySelectorAll('.gauge-element, .gauge-item, [data-gauge]');
        gauges.forEach(gauge => this.selectGauge(gauge));
    }
    zoomToFit() { this.resetZoom(); }
    resetLayout() { console.log('Reset layout'); }
    handleNavigationSwipe(direction) { console.log('Navigate:', direction); }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MobileGaugeController;
}