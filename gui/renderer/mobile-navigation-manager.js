/**
 * Mobile Navigation Manager - Touch-based navigation and mobile UI patterns
 * Handles swipe navigation, bottom sheets, mobile toolbar, and responsive layouts
 */

class MobileNavigationManager {
    constructor(options = {}) {
        this.options = {
            enableSwipeNavigation: options.enableSwipeNavigation !== false,
            enableBottomSheets: options.enableBottomSheets !== false,
            enableMobileToolbar: options.enableMobileToolbar !== false,
            swipeThreshold: options.swipeThreshold || 100,
            animationDuration: options.animationDuration || 300,
            ...options
        };
        
        this.panels = [];
        this.currentPanelIndex = 0;
        this.bottomSheets = new Map();
        this.toolbar = null;
        this.gestureManager = null;
        this.isNavigating = false;
        
        this.init();
    }
    
    /**
     * Initialize mobile navigation system
     */
    init() {
        console.log('[MobileNav] Initializing mobile navigation manager...');
        
        // Detect mobile environment
        this.isMobile = this.detectMobileEnvironment();
        
        if (this.isMobile) {
            // Initialize mobile-specific features
            this.initializePanels();
            
            if (this.options.enableSwipeNavigation) {
                this.setupSwipeNavigation();
            }
            
            if (this.options.enableMobileToolbar) {
                this.createMobileToolbar();
            }
            
            // Set up responsive layout handlers
            this.setupResponsiveLayout();
            
            // Handle orientation changes
            this.setupOrientationHandling();
            
            console.log('[MobileNav] Mobile navigation initialized');
        } else {
            console.log('[MobileNav] Desktop environment detected, mobile nav not enabled');
        }
    }
    
    /**
     * Detect if running in mobile environment
     */
    detectMobileEnvironment() {
        const userAgent = navigator.userAgent.toLowerCase();
        const isMobileDevice = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent);
        const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        const isSmallScreen = window.innerWidth <= 768;
        const isPWA = window.matchMedia('(display-mode: standalone)').matches;
        
        return isMobileDevice || (isTouchDevice && isSmallScreen) || isPWA;
    }
    
    /**
     * Initialize navigation panels
     */
    initializePanels() {
        // Find all potential panels
        const panelSelectors = [
            '.panel',
            '.tab-panel',
            '.view',
            '.page',
            '[data-panel]'
        ];
        
        panelSelectors.forEach(selector => {
            const elements = document.querySelectorAll(selector);
            elements.forEach(element => {
                if (!this.panels.find(p => p.element === element)) {
                    this.registerPanel(element);
                }
            });
        });
        
        // If no panels found, create default structure
        if (this.panels.length === 0) {
            this.createDefaultPanelStructure();
        }
        
        // Set initial panel
        this.showPanel(0, false);
        
        console.log(`[MobileNav] Registered ${this.panels.length} panels`);
    }
    
    /**
     * Register a panel for navigation
     */
    registerPanel(element, options = {}) {
        const panel = {
            element: element,
            id: options.id || element.id || `panel-${this.panels.length}`,
            title: options.title || element.dataset.title || element.querySelector('h1, h2, h3')?.textContent || 'Panel',
            icon: options.icon || element.dataset.icon,
            visible: false,
            index: this.panels.length
        };
        
        this.panels.push(panel);
        
        // Add mobile classes
        element.classList.add('mobile-panel');
        element.dataset.panelIndex = panel.index;
        
        return panel;
    }
    
    /**
     * Create default panel structure if none exists
     */
    createDefaultPanelStructure() {
        const mainContent = document.querySelector('#app, main, .main-content');
        if (!mainContent) return;
        
        // Create panels for different sections
        const sections = [
            { id: 'configuration', title: 'Configuration', selector: '.config-panel, .configuration' },
            { id: 'gauges', title: 'Gauges', selector: '.gauge-container, .gauges' },
            { id: 'diagnostics', title: 'Diagnostics', selector: '.diagnostics, .diag-panel' },
            { id: 'settings', title: 'Settings', selector: '.settings, .preferences' }
        ];
        
        sections.forEach((section, index) => {
            let element = document.querySelector(section.selector);
            
            if (!element) {
                // Create placeholder panel
                element = document.createElement('div');
                element.id = section.id;
                element.className = 'mobile-panel';
                element.innerHTML = `
                    <div class="panel-header">
                        <h2>${section.title}</h2>
                    </div>
                    <div class="panel-content">
                        <p>This panel will contain ${section.title.toLowerCase()} content.</p>
                    </div>
                `;
                mainContent.appendChild(element);
            }
            
            this.registerPanel(element, {
                id: section.id,
                title: section.title
            });
        });
    }
    
    /**
     * Set up swipe navigation between panels
     */
    setupSwipeNavigation() {
        const container = document.querySelector('#app, main, .main-content') || document.body;
        
        this.gestureManager = new TouchGestureManager(container, {
            hapticFeedback: true,
            preventDefaultTouch: false // Allow scrolling within panels
        });
        
        // Handle horizontal swipe gestures for panel navigation
        this.gestureManager.on('swipe', (event) => {
            const detail = event.detail;
            
            // Only handle horizontal swipes that are long enough
            if (Math.abs(detail.deltaX) > Math.abs(detail.deltaY) && detail.distance > this.options.swipeThreshold) {
                if (detail.direction === 'left') {
                    this.navigateToNextPanel();
                } else if (detail.direction === 'right') {
                    this.navigateToPreviousPanel();
                }
            }
            
            // Vertical swipes for special actions
            if (Math.abs(detail.deltaY) > Math.abs(detail.deltaX) && detail.distance > this.options.swipeThreshold) {
                if (detail.direction === 'up') {
                    this.handleSwipeUp(detail);
                } else if (detail.direction === 'down') {
                    this.handleSwipeDown(detail);
                }
            }
        });
        
        console.log('[MobileNav] Swipe navigation enabled');
    }
    
    /**
     * Navigate to next panel
     */
    navigateToNextPanel() {
        if (this.isNavigating || this.panels.length <= 1) return;
        
        const nextIndex = (this.currentPanelIndex + 1) % this.panels.length;
        this.showPanel(nextIndex, true);
        
        // Haptic feedback
        if ('vibrate' in navigator) {
            navigator.vibrate(25);
        }
    }
    
    /**
     * Navigate to previous panel
     */
    navigateToPreviousPanel() {
        if (this.isNavigating || this.panels.length <= 1) return;
        
        const prevIndex = (this.currentPanelIndex - 1 + this.panels.length) % this.panels.length;
        this.showPanel(prevIndex, true);
        
        // Haptic feedback
        if ('vibrate' in navigator) {
            navigator.vibrate(25);
        }
    }
    
    /**
     * Show specific panel
     */
    showPanel(index, animated = true) {
        if (index < 0 || index >= this.panels.length || index === this.currentPanelIndex) {
            return;
        }
        
        this.isNavigating = true;
        
        const currentPanel = this.panels[this.currentPanelIndex];
        const targetPanel = this.panels[index];
        
        if (animated) {
            this.animatePanelTransition(currentPanel, targetPanel, index > this.currentPanelIndex);
        } else {
            // Instant transition
            if (currentPanel) {
                currentPanel.element.style.display = 'none';
                currentPanel.visible = false;
            }
            
            targetPanel.element.style.display = 'block';
            targetPanel.visible = true;
            
            this.isNavigating = false;
        }
        
        this.currentPanelIndex = index;
        this.updateNavigationIndicators();
        this.updateToolbar();
        
        // Dispatch navigation event
        this.dispatchNavigationEvent('panelchange', {
            from: currentPanel,
            to: targetPanel,
            index: index
        });
        
        console.log(`[MobileNav] Navigated to panel: ${targetPanel.title}`);
    }
    
    /**
     * Animate panel transition
     */
    animatePanelTransition(fromPanel, toPanel, isForward) {
        const duration = this.options.animationDuration;
        const direction = isForward ? 1 : -1;
        
        // Set initial positions
        toPanel.element.style.display = 'block';
        toPanel.element.style.transform = `translateX(${direction * 100}%)`;
        toPanel.element.style.transition = `transform ${duration}ms ease-out`;
        
        if (fromPanel) {
            fromPanel.element.style.transform = 'translateX(0)';
            fromPanel.element.style.transition = `transform ${duration}ms ease-out`;
        }
        
        // Trigger animation
        requestAnimationFrame(() => {
            toPanel.element.style.transform = 'translateX(0)';
            
            if (fromPanel) {
                fromPanel.element.style.transform = `translateX(${-direction * 100}%)`;
            }
        });
        
        // Clean up after animation
        setTimeout(() => {
            if (fromPanel) {
                fromPanel.element.style.display = 'none';
                fromPanel.element.style.transform = '';
                fromPanel.element.style.transition = '';
                fromPanel.visible = false;
            }
            
            toPanel.element.style.transform = '';
            toPanel.element.style.transition = '';
            toPanel.visible = true;
            
            this.isNavigating = false;
        }, duration);
    }
    
    /**
     * Handle swipe up gesture
     */
    handleSwipeUp(detail) {
        // Show quick actions or panel selector
        this.showPanelSelector();
    }
    
    /**
     * Handle swipe down gesture
     */
    handleSwipeDown(detail) {
        // Hide overlays or show status
        this.hideAllBottomSheets();
    }
    
    /**
     * Create mobile toolbar
     */
    createMobileToolbar() {
        if (this.toolbar) return;
        
        const toolbar = document.createElement('div');
        toolbar.className = 'mobile-toolbar';
        toolbar.innerHTML = `
            <div class="toolbar-section left">
                <button class="toolbar-btn" data-action="menu" title="Menu">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="3" y1="6" x2="21" y2="6"></line>
                        <line x1="3" y1="12" x2="21" y2="12"></line>
                        <line x1="3" y1="18" x2="21" y2="18"></line>
                    </svg>
                </button>
                <button class="toolbar-btn panel-nav-btn" data-action="prev-panel" title="Previous Panel">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="15,18 9,12 15,6"></polyline>
                    </svg>
                </button>
            </div>
            
            <div class="toolbar-section center">
                <span class="panel-title">${this.panels[this.currentPanelIndex]?.title || 'GaugeForge'}</span>
                <div class="panel-indicators"></div>
            </div>
            
            <div class="toolbar-section right">
                <button class="toolbar-btn panel-nav-btn" data-action="next-panel" title="Next Panel">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="9,18 15,12 9,6"></polyline>
                    </svg>
                </button>
                <button class="toolbar-btn" data-action="actions" title="Actions">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="3"></circle>
                        <path d="M12 1v6m0 10v6m11-7h-6m-10 0H1m15.5-6.5l-4.5 4.5M6.5 17.5l4.5-4.5m0-9l4.5 4.5m-9 9l4.5-4.5"></path>
                    </svg>
                </button>
            </div>
        `;
        
        // Add to page
        document.body.appendChild(toolbar);
        this.toolbar = toolbar;
        
        // Set up event handlers
        this.setupToolbarActions();
        
        // Update indicators
        this.updateNavigationIndicators();
        
        console.log('[MobileNav] Mobile toolbar created');
    }
    
    /**
     * Set up toolbar event handlers
     */
    setupToolbarActions() {
        if (!this.toolbar) return;
        
        this.toolbar.addEventListener('click', (event) => {
            const btn = event.target.closest('.toolbar-btn');
            if (!btn) return;
            
            const action = btn.dataset.action;
            
            switch (action) {
                case 'menu':
                    this.showMainMenu();
                    break;
                case 'prev-panel':
                    this.navigateToPreviousPanel();
                    break;
                case 'next-panel':
                    this.navigateToNextPanel();
                    break;
                case 'actions':
                    this.showActionsMenu();
                    break;
            }
        });
        
        // Panel title click to show panel selector
        const panelTitle = this.toolbar.querySelector('.panel-title');
        if (panelTitle) {
            panelTitle.addEventListener('click', () => {
                this.showPanelSelector();
            });
        }
    }
    
    /**
     * Update navigation indicators in toolbar
     */
    updateNavigationIndicators() {
        if (!this.toolbar) return;
        
        const indicators = this.toolbar.querySelector('.panel-indicators');
        const title = this.toolbar.querySelector('.panel-title');
        
        if (indicators) {
            indicators.innerHTML = '';
            
            this.panels.forEach((panel, index) => {
                const indicator = document.createElement('div');
                indicator.className = 'panel-indicator';
                if (index === this.currentPanelIndex) {
                    indicator.classList.add('active');
                }
                indicators.appendChild(indicator);
            });
        }
        
        if (title && this.panels[this.currentPanelIndex]) {
            title.textContent = this.panels[this.currentPanelIndex].title;
        }
        
        // Update navigation button states
        const prevBtn = this.toolbar.querySelector('[data-action="prev-panel"]');
        const nextBtn = this.toolbar.querySelector('[data-action="next-panel"]');
        
        if (prevBtn && nextBtn) {
            prevBtn.disabled = this.panels.length <= 1;
            nextBtn.disabled = this.panels.length <= 1;
        }
    }
    
    /**
     * Update toolbar for current context
     */
    updateToolbar() {
        this.updateNavigationIndicators();
    }
    
    /**
     * Show main menu as bottom sheet
     */
    showMainMenu() {
        const content = `
            <div class="bottom-sheet-header">
                <h3>Menu</h3>
                <button class="close-btn">&times;</button>
            </div>
            
            <div class="bottom-sheet-content">
                <div class="menu-grid">
                    <button class="menu-card" data-action="new-config">
                        <div class="menu-icon">📝</div>
                        <h4>New Configuration</h4>
                        <p>Create a new gauge setup</p>
                    </button>
                    
                    <button class="menu-card" data-action="open-config">
                        <div class="menu-icon">📂</div>
                        <h4>Open Configuration</h4>
                        <p>Load existing setup</p>
                    </button>
                    
                    <button class="menu-card" data-action="save-config">
                        <div class="menu-icon">💾</div>
                        <h4>Save Configuration</h4>
                        <p>Save current setup</p>
                    </button>
                    
                    <button class="menu-card" data-action="live-data">
                        <div class="menu-icon">📊</div>
                        <h4>Live Data</h4>
                        <p>Monitor real-time data</p>
                    </button>
                    
                    <button class="menu-card" data-action="templates">
                        <div class="menu-icon">📋</div>
                        <h4>Templates</h4>
                        <p>Browse gauge templates</p>
                    </button>
                    
                    <button class="menu-card" data-action="settings">
                        <div class="menu-icon">⚙️</div>
                        <h4>Settings</h4>
                        <p>App preferences</p>
                    </button>
                </div>
            </div>
        `;
        
        this.showBottomSheet('main-menu', content, {
            onAction: (action) => this.handleMenuAction(action)
        });
    }
    
    /**
     * Show actions menu
     */
    showActionsMenu() {
        const currentPanel = this.panels[this.currentPanelIndex];
        const content = `
            <div class="bottom-sheet-header">
                <h3>${currentPanel.title} Actions</h3>
                <button class="close-btn">&times;</button>
            </div>
            
            <div class="bottom-sheet-content">
                <div class="action-list">
                    <button class="action-item" data-action="refresh">
                        <i class="icon-refresh"></i>
                        <span>Refresh</span>
                    </button>
                    <button class="action-item" data-action="export">
                        <i class="icon-download"></i>
                        <span>Export</span>
                    </button>
                    <button class="action-item" data-action="share">
                        <i class="icon-share"></i>
                        <span>Share</span>
                    </button>
                    <button class="action-item" data-action="help">
                        <i class="icon-help"></i>
                        <span>Help</span>
                    </button>
                </div>
            </div>
        `;
        
        this.showBottomSheet('actions-menu', content);
    }
    
    /**
     * Show panel selector
     */
    showPanelSelector() {
        const panelCards = this.panels.map((panel, index) => `
            <button class="panel-card ${index === this.currentPanelIndex ? 'active' : ''}" 
                    data-action="select-panel" data-panel="${index}">
                ${panel.icon ? `<div class="panel-icon">${panel.icon}</div>` : ''}
                <h4>${panel.title}</h4>
                <div class="panel-preview"></div>
            </button>
        `).join('');
        
        const content = `
            <div class="bottom-sheet-header">
                <h3>Select Panel</h3>
                <button class="close-btn">&times;</button>
            </div>
            
            <div class="bottom-sheet-content">
                <div class="panel-grid">
                    ${panelCards}
                </div>
            </div>
        `;
        
        this.showBottomSheet('panel-selector', content, {
            onAction: (action, data) => {
                if (action === 'select-panel') {
                    const panelIndex = parseInt(data.panel);
                    this.showPanel(panelIndex, true);
                }
            }
        });
    }
    
    /**
     * Show bottom sheet
     */
    showBottomSheet(id, content, options = {}) {
        if (!this.options.enableBottomSheets) return;
        
        // Hide existing bottom sheet with same ID
        this.hideBottomSheet(id);
        
        const overlay = document.createElement('div');
        overlay.className = 'bottom-sheet-overlay';
        overlay.dataset.sheetId = id;
        
        const sheet = document.createElement('div');
        sheet.className = 'bottom-sheet';
        sheet.innerHTML = content;
        
        overlay.appendChild(sheet);
        document.body.appendChild(overlay);
        
        // Store reference
        this.bottomSheets.set(id, { overlay, sheet, options });
        
        // Set up event handlers
        this.setupBottomSheetHandlers(overlay, sheet, options);
        
        // Animate in
        requestAnimationFrame(() => {
            overlay.classList.add('visible');
        });
        
        return overlay;
    }
    
    /**
     * Set up bottom sheet event handlers
     */
    setupBottomSheetHandlers(overlay, sheet, options) {
        // Close button
        const closeBtn = sheet.querySelector('.close-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                this.hideBottomSheet(overlay.dataset.sheetId);
            });
        }
        
        // Click outside to dismiss
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) {
                this.hideBottomSheet(overlay.dataset.sheetId);
            }
        });
        
        // Action handlers
        sheet.addEventListener('click', (event) => {
            const actionElement = event.target.closest('[data-action]');
            if (actionElement) {
                const action = actionElement.dataset.action;
                const data = { ...actionElement.dataset };
                
                if (options.onAction) {
                    options.onAction(action, data);
                }
                
                this.handleBottomSheetAction(action, data);
                
                // Auto-close unless specified otherwise
                if (options.autoClose !== false) {
                    this.hideBottomSheet(overlay.dataset.sheetId);
                }
            }
        });
        
        // Swipe to dismiss
        const gestureManager = new TouchGestureManager(sheet, {
            hapticFeedback: false
        });
        
        gestureManager.on('swipe', (event) => {
            if (event.detail.direction === 'down' && event.detail.distance > 100) {
                this.hideBottomSheet(overlay.dataset.sheetId);
            }
        });
    }
    
    /**
     * Hide bottom sheet
     */
    hideBottomSheet(id) {
        const sheetData = this.bottomSheets.get(id);
        if (!sheetData) return;
        
        const { overlay } = sheetData;
        
        overlay.classList.remove('visible');
        
        setTimeout(() => {
            if (overlay.parentNode) {
                overlay.parentNode.removeChild(overlay);
            }
            this.bottomSheets.delete(id);
        }, this.options.animationDuration);
    }
    
    /**
     * Hide all bottom sheets
     */
    hideAllBottomSheets() {
        this.bottomSheets.forEach((data, id) => {
            this.hideBottomSheet(id);
        });
    }
    
    /**
     * Handle bottom sheet actions
     */
    handleBottomSheetAction(action, data) {
        // Default action handlers - can be overridden
        console.log('[MobileNav] Bottom sheet action:', action, data);
    }
    
    /**
     * Handle menu actions
     */
    handleMenuAction(action) {
        // Placeholder for menu action handling
        console.log('[MobileNav] Menu action:', action);
        
        // Dispatch event for other components to handle
        this.dispatchNavigationEvent('menuaction', { action });
    }
    
    /**
     * Set up responsive layout handling
     */
    setupResponsiveLayout() {
        // Handle viewport size changes
        window.addEventListener('resize', () => {
            this.handleViewportChange();
        });
        
        // Handle viewport height changes (mobile address bar)
        this.setupViewportHeightHandling();
    }
    
    /**
     * Set up viewport height handling for mobile browsers
     */
    setupViewportHeightHandling() {
        // Set CSS custom property for actual viewport height
        const setViewportHeight = () => {
            const vh = window.innerHeight * 0.01;
            document.documentElement.style.setProperty('--vh', `${vh}px`);
        };
        
        setViewportHeight();
        window.addEventListener('resize', setViewportHeight);
        window.addEventListener('orientationchange', () => {
            setTimeout(setViewportHeight, 100);
        });
    }
    
    /**
     * Set up orientation change handling
     */
    setupOrientationHandling() {
        window.addEventListener('orientationchange', () => {
            // Handle orientation changes
            setTimeout(() => {
                this.handleOrientationChange();
            }, 100);
        });
    }
    
    /**
     * Handle viewport changes
     */
    handleViewportChange() {
        // Update mobile detection
        const wasMobile = this.isMobile;
        this.isMobile = this.detectMobileEnvironment();
        
        if (wasMobile !== this.isMobile) {
            // Mobile state changed
            if (this.isMobile && !this.toolbar) {
                this.createMobileToolbar();
            } else if (!this.isMobile && this.toolbar) {
                this.destroyMobileToolbar();
            }
        }
    }
    
    /**
     * Handle orientation changes
     */
    handleOrientationChange() {
        // Update layout for new orientation
        this.dispatchNavigationEvent('orientationchange', {
            orientation: screen.orientation?.angle || window.orientation
        });
    }
    
    /**
     * Dispatch navigation event
     */
    dispatchNavigationEvent(eventName, detail) {
        const event = new CustomEvent(`mobilenav:${eventName}`, {
            detail,
            bubbles: true
        });
        
        document.dispatchEvent(event);
    }
    
    /**
     * Destroy mobile toolbar
     */
    destroyMobileToolbar() {
        if (this.toolbar && this.toolbar.parentNode) {
            this.toolbar.parentNode.removeChild(this.toolbar);
            this.toolbar = null;
        }
    }
    
    /**
     * Get current panel
     */
    getCurrentPanel() {
        return this.panels[this.currentPanelIndex];
    }
    
    /**
     * Get all panels
     */
    getPanels() {
        return [...this.panels];
    }
    
    /**
     * Check if mobile mode is active
     */
    isMobileMode() {
        return this.isMobile;
    }
    
    /**
     * Clean up and destroy navigation manager
     */
    destroy() {
        if (this.gestureManager) {
            this.gestureManager.destroy();
        }
        
        this.hideAllBottomSheets();
        this.destroyMobileToolbar();
        
        // Remove event listeners
        window.removeEventListener('resize', this.handleViewportChange);
        window.removeEventListener('orientationchange', this.handleOrientationChange);
        
        console.log('[MobileNav] Mobile navigation manager destroyed');
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MobileNavigationManager;
}