/**
 * UI Controller - Handles DOM manipulation and user interface logic
 * Extracted from massive script.js file for better maintainability
 */

class UIController {
    constructor() {
        this.activeSection = 'configuration';
        this.components = new Map();
        this.eventListeners = [];
        this.updateCallbacks = new Map();
        
        this.init();
    }
    
    /**
     * Initialize UI controller
     */
    init() {
        this.setupNavigation();
        this.setupGlobalEventListeners();
        this.registerComponents();
        this.setupKeyboardShortcuts();
    }
    
    /**
     * Setup navigation between sections
     */
    setupNavigation() {
        const navLinks = document.querySelectorAll('.nav-link');
        const sections = document.querySelectorAll('.config-section');
        
        navLinks.forEach(link => {
            const clickHandler = (e) => {
                e.preventDefault();
                this.navigateToSection(link.dataset.section, link);
            };
            
            link.addEventListener('click', clickHandler);
            this.eventListeners.push({ element: link, event: 'click', handler: clickHandler });
        });
        
        // Initialize first section as active
        const firstLink = navLinks[0];
        if (firstLink) {
            this.navigateToSection(firstLink.dataset.section, firstLink);
        }
    }
    
    /**
     * Navigate to a specific section
     */
    navigateToSection(sectionId, linkElement) {
        const navLinks = document.querySelectorAll('.nav-link');
        const sections = document.querySelectorAll('.config-section');
        
        // Remove active classes
        navLinks.forEach(l => l.classList.remove('active'));
        sections.forEach(s => s.classList.remove('active'));
        
        // Add active class to current link and section
        if (linkElement) {
            linkElement.classList.add('active');
        }
        
        const section = document.getElementById(sectionId);
        if (section) {
            section.classList.add('active');
            this.activeSection = sectionId;
            
            // Trigger section-specific initialization
            this.initializeSection(sectionId);
            
            // Notify section change
            this.notifySectionChanged(sectionId);
        }
    }
    
    /**
     * Initialize section-specific functionality
     */
    initializeSection(sectionId) {
        switch (sectionId) {
            case 'calculated-pids':
                this.initializeCalculatedPidsSection();
                break;
            case 'live-data':
                this.initializeLiveDataSection();
                break;
            case 'diagnostics':
                this.initializeDiagnosticsSection();
                break;
            case 'performance':
                this.initializePerformanceSection();
                break;
        }
    }
    
    /**
     * Setup global event listeners
     */
    setupGlobalEventListeners() {
        // Listen for configuration changes
        window.addEventListener('gaugeforge:configChanged', (event) => {
            this.handleConfigurationChanged(event.detail);
        });
        
        // Listen for unsaved changes
        window.addEventListener('gaugeforge:unsavedChanges', (event) => {
            this.updateSaveStatus(event.detail.hasUnsavedChanges);
        });
        
        // Listen for window resize
        const resizeHandler = () => this.handleWindowResize();
        window.addEventListener('resize', resizeHandler);
        this.eventListeners.push({ element: window, event: 'resize', handler: resizeHandler });
        
        // Listen for theme changes
        if (window.matchMedia) {
            const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
            const themeHandler = (e) => this.handleThemeChange(e.matches ? 'dark' : 'light');
            mediaQuery.addListener(themeHandler);
            this.eventListeners.push({ element: mediaQuery, event: 'change', handler: themeHandler });
        }
    }
    
    /**
     * Setup keyboard shortcuts
     */
    setupKeyboardShortcuts() {
        const keyHandler = (event) => {
            // Ctrl/Cmd + S for save
            if ((event.ctrlKey || event.metaKey) && event.key === 's') {
                event.preventDefault();
                this.triggerSave();
            }
            
            // Ctrl/Cmd + O for open
            if ((event.ctrlKey || event.metaKey) && event.key === 'o') {
                event.preventDefault();
                this.triggerOpen();
            }
            
            // Ctrl/Cmd + N for new
            if ((event.ctrlKey || event.metaKey) && event.key === 'n') {
                event.preventDefault();
                this.triggerNew();
            }
            
            // Escape to close modals
            if (event.key === 'Escape') {
                this.closeAllModals();
            }
        };
        
        document.addEventListener('keydown', keyHandler);
        this.eventListeners.push({ element: document, event: 'keydown', handler: keyHandler });
    }
    
    /**
     * Register UI components
     */
    registerComponents() {
        // Status display component
        this.components.set('status', {
            element: document.querySelector('.status-bar'),
            update: (message, type = 'info') => this.updateStatus(message, type)
        });
        
        // Save status component
        this.components.set('saveStatus', {
            element: document.querySelector('.save-status'),
            update: (hasChanges) => this.updateSaveStatus(hasChanges)
        });
        
        // File name display component
        this.components.set('fileName', {
            element: document.querySelector('.current-file-name'),
            update: (fileName) => this.updateFileName(fileName)
        });
        
        // Loading indicator component
        this.components.set('loading', {
            element: document.querySelector('.loading-indicator'),
            show: () => this.showLoading(),
            hide: () => this.hideLoading()
        });
    }
    
    /**
     * Update status display
     */
    updateStatus(message, type = 'info') {
        const statusElement = this.components.get('status')?.element;
        if (!statusElement) return;
        
        // Remove existing type classes
        statusElement.classList.remove('info', 'success', 'warning', 'error');
        
        // Add new type class
        statusElement.classList.add(type);
        
        // Update text content
        statusElement.textContent = message;
        
        // Auto-clear after delay for non-error messages
        if (type !== 'error') {
            setTimeout(() => {
                if (statusElement.textContent === message) {
                    statusElement.textContent = 'Ready';
                    statusElement.classList.remove(type);
                    statusElement.classList.add('info');
                }
            }, 3000);
        }
    }
    
    /**
     * Update save status indicator
     */
    updateSaveStatus(hasUnsavedChanges) {
        const saveButton = document.getElementById('save-config-btn');
        const discardButton = document.getElementById('discard-changes-btn');
        const unsavedIndicator = document.getElementById('unsaved-indicator');
        
        if (saveButton) {
            saveButton.classList.toggle('has-changes', hasUnsavedChanges);
            saveButton.disabled = !hasUnsavedChanges;
        }
        
        if (discardButton) {
            discardButton.style.display = hasUnsavedChanges ? 'inline-block' : 'none';
        }
        
        if (unsavedIndicator) {
            unsavedIndicator.classList.toggle('hidden', !hasUnsavedChanges);
        }
        
        // Update window title
        const title = document.title;
        const hasIndicator = title.startsWith('*');
        
        if (hasUnsavedChanges && !hasIndicator) {
            document.title = `* ${title}`;
        } else if (!hasUnsavedChanges && hasIndicator) {
            document.title = title.substring(2);
        }
    }
    
    /**
     * Update file name display
     */
    updateFileName(filePath) {
        const fileNameElement = this.components.get('fileName')?.element;
        if (!fileNameElement) return;
        
        if (filePath) {
            const fileName = filePath.split(/[\\/]/).pop();
            fileNameElement.textContent = fileName;
            fileNameElement.title = filePath;
        } else {
            fileNameElement.textContent = 'Untitled Configuration';
            fileNameElement.title = 'No file loaded';
        }
    }
    
    /**
     * Show loading indicator
     */
    showLoading(message = 'Loading...') {
        const loadingElement = this.components.get('loading')?.element;
        if (!loadingElement) return;
        
        const messageElement = loadingElement.querySelector('.loading-message');
        if (messageElement) {
            messageElement.textContent = message;
        }
        
        loadingElement.classList.remove('hidden');
    }
    
    /**
     * Hide loading indicator
     */
    hideLoading() {
        const loadingElement = this.components.get('loading')?.element;
        if (!loadingElement) return;
        
        loadingElement.classList.add('hidden');
    }
    
    /**
     * Show modal dialog
     */
    showModal(modalId, options = {}) {
        const modal = document.getElementById(modalId);
        if (!modal) {
            console.error(`Modal not found: ${modalId}`);
            return;
        }
        
        // Set modal content if provided
        if (options.title) {
            const titleElement = modal.querySelector('.modal-title');
            if (titleElement) titleElement.textContent = options.title;
        }
        
        if (options.content) {
            const contentElement = modal.querySelector('.modal-content');
            if (contentElement) contentElement.innerHTML = options.content;
        }
        
        // Show modal
        modal.classList.add('show');
        document.body.classList.add('modal-open');
        
        // Focus management
        const firstInput = modal.querySelector('input, button, select, textarea');
        if (firstInput) {
            setTimeout(() => firstInput.focus(), 100);
        }
    }
    
    /**
     * Hide modal dialog
     */
    hideModal(modalId) {
        const modal = document.getElementById(modalId);
        if (!modal) return;
        
        modal.classList.remove('show');
        document.body.classList.remove('modal-open');
    }
    
    /**
     * Close all modals
     */
    closeAllModals() {
        const modals = document.querySelectorAll('.modal.show');
        modals.forEach(modal => {
            modal.classList.remove('show');
        });
        document.body.classList.remove('modal-open');
    }
    
    /**
     * Create and show notification
     */
    showNotification(message, type = 'info', duration = 5000) {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <span class="notification-message">${message}</span>
                <button class="notification-close">&times;</button>
            </div>
        `;
        
        // Add to container
        let container = document.querySelector('.notifications-container');
        if (!container) {
            container = document.createElement('div');
            container.className = 'notifications-container';
            document.body.appendChild(container);
        }
        
        container.appendChild(notification);
        
        // Auto-remove after duration
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, duration);
        
        // Close button handler
        const closeButton = notification.querySelector('.notification-close');
        if (closeButton) {
            closeButton.addEventListener('click', () => {
                notification.remove();
            });
        }
        
        return notification;
    }
    
    /**
     * Handle configuration changed
     */
    handleConfigurationChanged(detail) {
        const { config, filePath } = detail;
        
        // Update file name display
        this.updateFileName(filePath);
        
        // Update status
        this.updateStatus('Configuration loaded', 'success');
        
        // Trigger component updates
        this.updateCallbacks.forEach((callback, componentName) => {
            try {
                callback(config);
            } catch (error) {
                console.error(`Error updating component ${componentName}:`, error);
            }
        });
    }
    
    /**
     * Handle window resize
     */
    handleWindowResize() {
        // Responsive layout adjustments
        const viewportWidth = window.innerWidth;
        
        // Mobile layout threshold
        if (viewportWidth < 768) {
            document.body.classList.add('mobile-layout');
        } else {
            document.body.classList.remove('mobile-layout');
        }
        
        // Tablet layout threshold
        if (viewportWidth >= 768 && viewportWidth < 1024) {
            document.body.classList.add('tablet-layout');
        } else {
            document.body.classList.remove('tablet-layout');
        }
    }
    
    /**
     * Handle theme change
     */
    handleThemeChange(theme) {
        document.body.classList.remove('theme-light', 'theme-dark');
        document.body.classList.add(`theme-${theme}`);
        
        // Save theme preference
        localStorage.setItem('gaugeforge-theme', theme);
    }
    
    /**
     * Initialize section-specific functionality
     */
    initializeCalculatedPidsSection() {
        // Initialize calculated PIDs interface
        console.log('Initializing calculated PIDs section');
    }
    
    initializeLiveDataSection() {
        // Initialize live data dashboard
        console.log('Initializing live data section');
    }
    
    initializeDiagnosticsSection() {
        // Initialize diagnostics interface
        console.log('Initializing diagnostics section');
    }
    
    initializePerformanceSection() {
        // Initialize performance monitoring
        console.log('Initializing performance section');
    }
    
    /**
     * Trigger actions
     */
    triggerSave() {
        const event = new CustomEvent('gaugeforge:triggerSave');
        window.dispatchEvent(event);
    }
    
    triggerOpen() {
        const event = new CustomEvent('gaugeforge:triggerOpen');
        window.dispatchEvent(event);
    }
    
    triggerNew() {
        const event = new CustomEvent('gaugeforge:triggerNew');
        window.dispatchEvent(event);
    }
    
    /**
     * Register update callback for components
     */
    registerUpdateCallback(componentName, callback) {
        this.updateCallbacks.set(componentName, callback);
    }
    
    /**
     * Notify section change
     */
    notifySectionChanged(sectionId) {
        const event = new CustomEvent('gaugeforge:sectionChanged', {
            detail: { sectionId }
        });
        window.dispatchEvent(event);
    }
    
    /**
     * Cleanup event listeners
     */
    destroy() {
        this.eventListeners.forEach(({ element, event, handler }) => {
            element.removeEventListener(event, handler);
        });
        this.eventListeners = [];
        this.components.clear();
        this.updateCallbacks.clear();
    }
}

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = UIController;
} else {
    // Global assignment for browser
    window.UIController = UIController;
}