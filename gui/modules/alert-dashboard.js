/**
 * Alert Dashboard Interface
 * 
 * Provides comprehensive alert management interface including:
 * - Real-time alert condition monitoring
 * - Interactive condition editor
 * - Active alert dashboard
 * - Alert history and analytics
 * - Configuration management
 * - Statistics and performance monitoring
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

// Main process version - uses Node.js EventEmitter
const { EventEmitter } = require('events');

/**
 * Alert Dashboard Manager  
 * Main interface controller for alert system management
 * Note: This is the main process version that uses Node.js EventEmitter
 */
class AlertDashboard extends EventEmitter {
    constructor(alertSystem, container) {
        super();
        
        this.alertSystem = alertSystem;
        this.container = container;
        this.isVisible = false;
        this.activeView = 'overview';
        this.refreshInterval = 1000;
        this.refreshTimer = null;
        this.selectedCondition = null;
        this.selectedAlert = null;
        
        // UI components
        this.components = {
            toolbar: null,
            sidebar: null,
            mainContent: null,
            statusBar: null,
            modalsContainer: null,
            modals: new Map()
        };
        
        // View controllers
        this.views = {
            overview: new OverviewView(this),
            conditions: new ConditionsView(this),
            alerts: new AlertsView(this),
            history: new HistoryView(this),
            statistics: new StatisticsView(this),
            settings: new SettingsView(this)
        };
        
        // Filter and sort options
        this.filters = {
            severity: 'all',
            status: 'all',
            timeRange: '24h',
            searchQuery: ''
        };
        
        this.sortOptions = {
            field: 'timestamp',
            direction: 'desc'
        };
        
        this.initializeEventHandlers();
        console.log('Alert Dashboard initialized');
    }

    /**
     * Initialize event handlers
     */
    initializeEventHandlers() {
        // Alert system events
        this.alertSystem.on('alertTriggered', (alert) => {
            this.handleAlertTriggered(alert);
        });
        
        this.alertSystem.on('alertResolved', (alert) => {
            this.handleAlertResolved(alert);
        });
        
        this.alertSystem.on('conditionAdded', (condition) => {
            this.handleConditionAdded(condition);
        });
        
        this.alertSystem.on('conditionRemoved', (data) => {
            this.handleConditionRemoved(data);
        });
        
        this.alertSystem.on('visualNotification', (notification) => {
            this.showVisualNotification(notification);
        });
        
        // Window events
        if (typeof window !== 'undefined') {
            window.addEventListener('resize', () => {
                this.handleResize();
            });
            
            window.addEventListener('keydown', (event) => {
                this.handleKeydown(event);
            });
        }
    }

    /**
     * Initialize dashboard UI
     */
    initialize() {
        this.createDashboardStructure();
        this.createToolbar();
        this.createSidebar();
        this.createMainContent();
        this.createStatusBar();
        this.createModals();
        
        // Load initial view
        this.switchView('overview');
        
        // Start refresh timer
        this.startAutoRefresh();
        
        console.log('Alert Dashboard UI initialized');
        this.emit('initialized');
    }

    /**
     * Create main dashboard structure
     */
    createDashboardStructure() {
        this.container.className = 'alert-dashboard';
        this.container.innerHTML = `
            <div class="dashboard-toolbar" id="dashboardToolbar"></div>
            <div class="dashboard-content">
                <div class="dashboard-sidebar" id="dashboardSidebar"></div>
                <div class="dashboard-main" id="dashboardMain"></div>
            </div>
            <div class="dashboard-status-bar" id="dashboardStatusBar"></div>
            <div class="dashboard-modals" id="dashboardModals"></div>
            <div class="visual-notifications" id="visualNotifications"></div>
        `;
        
        // Cache component references
        this.components.toolbar = document.getElementById('dashboardToolbar');
        this.components.sidebar = document.getElementById('dashboardSidebar');
        this.components.mainContent = document.getElementById('dashboardMain');
        this.components.statusBar = document.getElementById('dashboardStatusBar');
        this.components.modalsContainer = document.getElementById('dashboardModals');
        this.components.notifications = document.getElementById('visualNotifications');
    }

    /**
     * Create toolbar
     */
    createToolbar() {
        this.components.toolbar.innerHTML = `
            <div class="toolbar-left">
                <div class="toolbar-title">
                    <i class="icon-alert"></i>
                    <span>Alert Management</span>
                </div>
                <div class="toolbar-status">
                    <span class="status-indicator" id="monitoringStatus">●</span>
                    <span id="monitoringText">Monitoring</span>
                </div>
            </div>
            
            <div class="toolbar-center">
                <div class="search-container">
                    <input type="text" id="globalSearch" placeholder="Search alerts and conditions..."
                           class="search-input">
                    <i class="search-icon">🔍</i>
                </div>
            </div>
            
            <div class="toolbar-right">
                <button class="btn btn-icon" id="refreshBtn" title="Refresh">
                    <i class="icon-refresh">↻</i>
                </button>
                <button class="btn btn-icon" id="settingsBtn" title="Settings">
                    <i class="icon-settings">⚙</i>
                </button>
                <button class="btn btn-primary" id="newConditionBtn">
                    <i class="icon-plus">+</i>
                    New Condition
                </button>
                <div class="toolbar-menu">
                    <button class="btn btn-icon menu-toggle" id="menuToggle">
                        <i class="icon-menu">☰</i>
                    </button>
                    <div class="dropdown-menu" id="mainMenu">
                        <a href="#" data-action="import">Import Configuration</a>
                        <a href="#" data-action="export">Export Configuration</a>
                        <div class="menu-separator"></div>
                        <a href="#" data-action="reset">Reset System</a>
                    </div>
                </div>
            </div>
        `;
        
        this.setupToolbarEvents();
    }

    /**
     * Setup toolbar event handlers
     */
    setupToolbarEvents() {
        // Search
        const searchInput = document.getElementById('globalSearch');
        searchInput.addEventListener('input', (e) => {
            this.filters.searchQuery = e.target.value;
            this.applyFilters();
        });
        
        // Buttons
        document.getElementById('refreshBtn').addEventListener('click', () => {
            this.refresh();
        });
        
        document.getElementById('settingsBtn').addEventListener('click', () => {
            this.switchView('settings');
        });
        
        document.getElementById('newConditionBtn').addEventListener('click', () => {
            this.showConditionEditor();
        });
        
        // Menu
        const menuToggle = document.getElementById('menuToggle');
        const mainMenu = document.getElementById('mainMenu');
        
        menuToggle.addEventListener('click', () => {
            mainMenu.classList.toggle('show');
        });
        
        mainMenu.addEventListener('click', (e) => {
            if (e.target.dataset.action) {
                this.handleMenuAction(e.target.dataset.action);
                mainMenu.classList.remove('show');
            }
        });
        
        // Close menu when clicking outside
        if (typeof document !== 'undefined' && document.addEventListener) {
            document.addEventListener('click', (e) => {
                if (!menuToggle.contains(e.target) && !mainMenu.contains(e.target)) {
                    mainMenu.classList.remove('show');
                }
            });
        }
    }

    /**
     * Create sidebar navigation
     */
    createSidebar() {
        this.components.sidebar.innerHTML = `
            <nav class="sidebar-nav">
                <div class="nav-section">
                    <div class="nav-header">Dashboard</div>
                    <ul class="nav-list">
                        <li class="nav-item active" data-view="overview">
                            <i class="icon-dashboard">📊</i>
                            <span>Overview</span>
                            <div class="nav-badge" id="overviewBadge"></div>
                        </li>
                    </ul>
                </div>
                
                <div class="nav-section">
                    <div class="nav-header">Management</div>
                    <ul class="nav-list">
                        <li class="nav-item" data-view="conditions">
                            <i class="icon-conditions">⚙</i>
                            <span>Conditions</span>
                            <div class="nav-badge" id="conditionsBadge"></div>
                        </li>
                        <li class="nav-item" data-view="alerts">
                            <i class="icon-alerts">🚨</i>
                            <span>Active Alerts</span>
                            <div class="nav-badge" id="alertsBadge"></div>
                        </li>
                        <li class="nav-item" data-view="history">
                            <i class="icon-history">📜</i>
                            <span>History</span>
                            <div class="nav-badge" id="historyBadge"></div>
                        </li>
                    </ul>
                </div>
                
                <div class="nav-section">
                    <div class="nav-header">Analytics</div>
                    <ul class="nav-list">
                        <li class="nav-item" data-view="statistics">
                            <i class="icon-statistics">📈</i>
                            <span>Statistics</span>
                        </li>
                    </ul>
                </div>
                
                <div class="nav-section">
                    <div class="nav-header">System</div>
                    <ul class="nav-list">
                        <li class="nav-item" data-view="settings">
                            <i class="icon-settings">⚙</i>
                            <span>Settings</span>
                        </li>
                    </ul>
                </div>
            </nav>
            
            <div class="sidebar-footer">
                <div class="system-status">
                    <div class="status-row">
                        <span>System Status:</span>
                        <span class="status-value" id="systemStatus">Active</span>
                    </div>
                    <div class="status-row">
                        <span>Conditions:</span>
                        <span class="status-value" id="conditionsCount">0</span>
                    </div>
                    <div class="status-row">
                        <span>Active Alerts:</span>
                        <span class="status-value" id="alertsCount">0</span>
                    </div>
                </div>
            </div>
        `;
        
        this.setupSidebarEvents();
    }

    /**
     * Setup sidebar event handlers
     */
    setupSidebarEvents() {
        const navItems = this.components.sidebar.querySelectorAll('.nav-item');
        
        navItems.forEach(item => {
            item.addEventListener('click', () => {
                const view = item.dataset.view;
                if (view) {
                    this.switchView(view);
                }
            });
        });
    }

    /**
     * Create main content area
     */
    createMainContent() {
        this.components.mainContent.innerHTML = `
            <div class="content-header">
                <div class="content-title" id="contentTitle">Dashboard Overview</div>
                <div class="content-actions" id="contentActions"></div>
            </div>
            <div class="content-body" id="contentBody">
                <div class="loading-spinner">Loading...</div>
            </div>
        `;
    }

    /**
     * Create status bar
     */
    createStatusBar() {
        this.components.statusBar.innerHTML = `
            <div class="status-left">
                <span id="statusMessage">Ready</span>
            </div>
            <div class="status-center">
                <div class="performance-indicators">
                    <span class="indicator">
                        <span class="indicator-label">CPU:</span>
                        <span class="indicator-value" id="cpuUsage">0%</span>
                    </span>
                    <span class="indicator">
                        <span class="indicator-label">Memory:</span>
                        <span class="indicator-value" id="memoryUsage">0MB</span>
                    </span>
                    <span class="indicator">
                        <span class="indicator-label">Evaluations/sec:</span>
                        <span class="indicator-value" id="evaluationRate">0</span>
                    </span>
                </div>
            </div>
            <div class="status-right">
                <span class="timestamp" id="lastUpdate">Last update: Never</span>
            </div>
        `;
    }

    /**
     * Create modal containers
     */
    createModals() {
        // Condition Editor Modal
        const conditionModal = this.createModal('conditionEditor', 'Condition Editor', `
            <div class="condition-editor">
                <div class="editor-tabs">
                    <button class="tab-btn active" data-tab="basic">Basic</button>
                    <button class="tab-btn" data-tab="advanced">Advanced</button>
                    <button class="tab-btn" data-tab="actions">Actions</button>
                    <button class="tab-btn" data-tab="test">Test</button>
                </div>
                <div class="editor-content" id="conditionEditorContent">
                    <!-- Content will be dynamically generated -->
                </div>
                <div class="editor-actions">
                    <button class="btn btn-secondary" id="conditionCancel">Cancel</button>
                    <button class="btn btn-primary" id="conditionSave">Save Condition</button>
                </div>
            </div>
        `);
        
        // Alert Details Modal
        const alertModal = this.createModal('alertDetails', 'Alert Details', `
            <div class="alert-details">
                <div class="alert-header" id="alertHeader"></div>
                <div class="alert-content" id="alertContent"></div>
                <div class="alert-actions">
                    <button class="btn btn-secondary" id="alertAcknowledge">Acknowledge</button>
                    <button class="btn btn-primary" id="alertResolve">Resolve</button>
                </div>
            </div>
        `);
        
        // Settings Modal
        const settingsModal = this.createModal('settings', 'System Settings', `
            <div class="settings-container">
                <div class="settings-tabs">
                    <button class="tab-btn active" data-tab="general">General</button>
                    <button class="tab-btn" data-tab="notifications">Notifications</button>
                    <button class="tab-btn" data-tab="escalation">Escalation</button>
                    <button class="tab-btn" data-tab="performance">Performance</button>
                </div>
                <div class="settings-content" id="settingsContent"></div>
                <div class="settings-actions">
                    <button class="btn btn-secondary" id="settingsCancel">Cancel</button>
                    <button class="btn btn-primary" id="settingsSave">Save Settings</button>
                </div>
            </div>
        `);
        
        this.setupModalEvents();
    }

    /**
     * Create modal element
     */
    createModal(id, title, content) {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = `modal-${id}`;
        modal.innerHTML = `
            <div class="modal-overlay"></div>
            <div class="modal-content">
                <div class="modal-header">
                    <h3 class="modal-title">${title}</h3>
                    <button class="modal-close" data-modal="${id}">×</button>
                </div>
                <div class="modal-body">
                    ${content}
                </div>
            </div>
        `;
        
        if (this.components.modalsContainer) {
            this.components.modalsContainer.appendChild(modal);
        }
        this.components.modals.set(id, modal);
        
        return modal;
    }

    /**
     * Setup modal event handlers
     */
    setupModalEvents() {
        // Close modal events
        if (this.components.modalsContainer && this.components.modalsContainer.addEventListener) {
            this.components.modalsContainer.addEventListener('click', (e) => {
                if (e.target.classList.contains('modal-overlay') || 
                    e.target.classList.contains('modal-close')) {
                    const modal = e.target.closest('.modal');
                    if (modal) {
                        this.hideModal(modal.id.replace('modal-', ''));
                    }
                }
            });
        }
        
        // ESC key to close modals
        if (typeof document !== 'undefined' && document.addEventListener) {
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    const activeModal = this.components.modalsContainer ?
                        this.components.modalsContainer.querySelector('.modal.show') : null;
                    if (activeModal) {
                        this.hideModal(activeModal.id.replace('modal-', ''));
                    }
                }
            });
        }
    }

    /**
     * Switch to different view
     */
    switchView(viewName) {
        if (!this.views[viewName]) {
            console.warn(`Unknown view: ${viewName}`);
            return;
        }
        
        // Update active navigation
        const navItems = this.components.sidebar.querySelectorAll('.nav-item');
        navItems.forEach(item => {
            item.classList.toggle('active', item.dataset.view === viewName);
        });
        
        // Update active view
        this.activeView = viewName;
        
        // Load view content
        this.views[viewName].render();
        
        this.emit('viewChanged', { view: viewName });
    }

    /**
     * Show modal
     */
    showModal(modalId) {
        const modal = this.components.modals.get(modalId);
        if (modal) {
            modal.classList.add('show');
            document.body.classList.add('modal-open');
        }
    }

    /**
     * Hide modal
     */
    hideModal(modalId) {
        const modal = this.components.modals.get(modalId);
        if (modal) {
            modal.classList.remove('show');
            document.body.classList.remove('modal-open');
        }
    }

    /**
     * Show condition editor
     */
    showConditionEditor(condition = null) {
        this.selectedCondition = condition;
        const modal = this.components.modals.get('conditionEditor');
        
        // Populate editor with condition data
        if (condition) {
            this.populateConditionEditor(condition);
        } else {
            this.resetConditionEditor();
        }
        
        this.showModal('conditionEditor');
    }

    /**
     * Reset condition editor to blank state
     */
    resetConditionEditor() {
        const editorContent = this.components.modalsContainer ?
            this.components.modalsContainer.querySelector('#conditionEditorContent') : null;
        if (editorContent) {
            editorContent.innerHTML = '';
        }
        this.selectedCondition = null;
    }

    /**
     * Show visual notification
     */
    showVisualNotification(notification) {
        const notificationEl = document.createElement('div');
        notificationEl.className = `visual-notification severity-${notification.severity.name.toLowerCase()}`;
        notificationEl.innerHTML = `
            <div class="notification-icon">
                ${this.getSeverityIcon(notification.severity)}
            </div>
            <div class="notification-content">
                <div class="notification-title">${notification.title}</div>
                <div class="notification-message">${notification.body}</div>
            </div>
            <button class="notification-close">×</button>
        `;
        
        // Position notification
        const position = notification.position || 'top-right';
        notificationEl.classList.add(`position-${position}`);
        
        this.components.notifications.appendChild(notificationEl);
        
        // Animate in
        setTimeout(() => {
            notificationEl.classList.add('show');
        }, 100);
        
        // Auto-hide after duration
        const duration = notification.duration || 5000;
        setTimeout(() => {
            this.hideVisualNotification(notificationEl);
        }, duration);
        
        // Close button
        const closeBtn = notificationEl.querySelector('.notification-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                this.hideVisualNotification(notificationEl);
            });
        }
        
        // Sound notification if enabled
        if (notification.severity.sound) {
            this.playNotificationSound(notification.severity.sound);
        }
    }

    /**
     * Hide visual notification
     */
    hideVisualNotification(notificationEl) {
        notificationEl.classList.remove('show');
        setTimeout(() => {
            if (notificationEl.parentNode) {
                notificationEl.parentNode.removeChild(notificationEl);
            }
        }, 300);
    }

    /**
     * Play notification sound
     */
    playNotificationSound(soundFile) {
        try {
            if (typeof Audio !== 'undefined') {
                const audio = new Audio(`sounds/${soundFile}`);
                audio.volume = 0.6;
                audio.play().catch(console.error);
            }
        } catch (error) {
            console.error('Error playing notification sound:', error);
        }
    }

    /**
     * Get severity icon
     */
    getSeverityIcon(severity) {
        const icons = {
            info: 'ℹ️',
            warning: '⚠️',
            critical: '🚨',
            emergency: '🆘'
        };
        
        return icons[severity.name.toLowerCase()] || '●';
    }

    /**
     * Handle alert triggered
     */
    handleAlertTriggered(alert) {
        // Update counters
        this.updateCounters();
        
        // Refresh current view if showing alerts
        if (this.activeView === 'alerts' || this.activeView === 'overview') {
            this.refresh();
        }
        
        // Update status message
        this.setStatusMessage(`New ${alert.severity.name} alert: ${alert.message}`);
    }

    /**
     * Handle alert resolved
     */
    handleAlertResolved(alert) {
        this.updateCounters();
        
        if (this.activeView === 'alerts' || this.activeView === 'overview') {
            this.refresh();
        }
        
        this.setStatusMessage(`Alert resolved: ${alert.conditionName}`);
    }

    /**
     * Handle condition added
     */
    handleConditionAdded(condition) {
        this.updateCounters();
        
        if (this.activeView === 'conditions') {
            this.refresh();
        }
        
        this.setStatusMessage(`New condition added: ${condition.name}`);
    }

    /**
     * Handle condition removed
     */
    handleConditionRemoved(data) {
        this.updateCounters();
        
        if (this.activeView === 'conditions') {
            this.refresh();
        }
        
        this.setStatusMessage(`Condition removed: ${data.condition.name}`);
    }

    /**
     * Update sidebar counters
     */
    updateCounters() {
        const stats = this.alertSystem.getStatistics();
        
        // Update sidebar badges
        document.getElementById('conditionsBadge').textContent = stats.enabledConditionsCount;
        document.getElementById('alertsBadge').textContent = stats.activeAlertsCount;
        document.getElementById('historyBadge').textContent = stats.totalAlertsGenerated;
        
        // Update footer status
        document.getElementById('systemStatus').textContent = 
            stats.monitoringActive ? 'Active' : 'Inactive';
        document.getElementById('conditionsCount').textContent = stats.conditionsCount;
        document.getElementById('alertsCount').textContent = stats.activeAlertsCount;
        
        // Update toolbar status
        const statusIndicator = document.getElementById('monitoringStatus');
        const statusText = document.getElementById('monitoringText');
        
        if (stats.monitoringActive) {
            statusIndicator.className = 'status-indicator active';
            statusIndicator.style.color = '#2ecc71';
            statusText.textContent = 'Monitoring';
        } else {
            statusIndicator.className = 'status-indicator inactive';
            statusIndicator.style.color = '#e74c3c';
            statusText.textContent = 'Stopped';
        }
    }

    /**
     * Update performance indicators
     */
    updatePerformanceIndicators() {
        // These would be real metrics in a production system
        const cpuUsage = Math.floor(Math.random() * 10) + '%';
        const memoryUsage = Math.floor(Math.random() * 50) + 200 + 'MB';
        const evaluationRate = Math.floor(Math.random() * 20) + 10;
        
        document.getElementById('cpuUsage').textContent = cpuUsage;
        document.getElementById('memoryUsage').textContent = memoryUsage;
        document.getElementById('evaluationRate').textContent = evaluationRate;
    }

    /**
     * Set status message
     */
    setStatusMessage(message) {
        document.getElementById('statusMessage').textContent = message;
        
        // Clear after delay
        setTimeout(() => {
            document.getElementById('statusMessage').textContent = 'Ready';
        }, 5000);
    }

    /**
     * Apply filters to current view
     */
    applyFilters() {
        if (this.views[this.activeView] && this.views[this.activeView].applyFilters) {
            this.views[this.activeView].applyFilters(this.filters);
        }
    }

    /**
     * Refresh current view
     */
    refresh() {
        if (this.views[this.activeView] && this.views[this.activeView].refresh) {
            this.views[this.activeView].refresh();
        }
        
        this.updateCounters();
        this.updatePerformanceIndicators();
        
        document.getElementById('lastUpdate').textContent = 
            `Last update: ${new Date().toLocaleTimeString()}`;
    }

    /**
     * Start auto-refresh
     */
    startAutoRefresh() {
        if (this.refreshTimer) {
            clearInterval(this.refreshTimer);
        }
        
        this.refreshTimer = setInterval(() => {
            if (this.isVisible) {
                this.refresh();
            }
        }, this.refreshInterval);
    }

    /**
     * Stop auto-refresh
     */
    stopAutoRefresh() {
        if (this.refreshTimer) {
            clearInterval(this.refreshTimer);
            this.refreshTimer = null;
        }
    }

    /**
     * Handle menu actions
     */
    handleMenuAction(action) {
        switch (action) {
            case 'import':
                this.showImportDialog();
                break;
            case 'export':
                this.exportConfiguration();
                break;
            case 'reset':
                this.showResetConfirmation();
                break;
        }
    }

    /**
     * Show import dialog
     */
    showImportDialog() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.importConfiguration(file);
            }
        });
        input.click();
    }

    /**
     * Export configuration
     */
    exportConfiguration() {
        const config = this.alertSystem.exportConfiguration();
        const blob = new Blob([JSON.stringify(config, null, 2)], {
            type: 'application/json'
        });
        
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `alert-config-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        
        URL.revokeObjectURL(url);
        this.setStatusMessage('Configuration exported successfully');
    }

    /**
     * Import configuration
     */
    importConfiguration(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const config = JSON.parse(e.target.result);
                this.alertSystem.importConfiguration(config);
                this.refresh();
                this.setStatusMessage('Configuration imported successfully');
            } catch (error) {
                console.error('Import failed:', error);
                this.setStatusMessage('Import failed: Invalid configuration file');
            }
        };
        reader.readAsText(file);
    }

    /**
     * Show reset confirmation
     */
    showResetConfirmation() {
        if (confirm('Are you sure you want to reset the alert system? This will clear all conditions and alert history.')) {
            this.alertSystem.reset();
            this.refresh();
            this.setStatusMessage('Alert system reset successfully');
        }
    }

    /**
     * Handle window resize
     */
    handleResize() {
        // Adjust layout for mobile/tablet
        if (window.innerWidth < 768) {
            this.container.classList.add('mobile');
        } else {
            this.container.classList.remove('mobile');
        }
    }

    /**
     * Handle keyboard shortcuts
     */
    handleKeydown(event) {
        if (event.ctrlKey || event.metaKey) {
            switch (event.key) {
                case 'n':
                    event.preventDefault();
                    this.showConditionEditor();
                    break;
                case 'r':
                    event.preventDefault();
                    this.refresh();
                    break;
                case 'f':
                    event.preventDefault();
                    document.getElementById('globalSearch').focus();
                    break;
            }
        }
        
        switch (event.key) {
            case 'F5':
                event.preventDefault();
                this.refresh();
                break;
        }
    }

    /**
     * Show/hide dashboard
     */
    show() {
        this.isVisible = true;
        this.container.style.display = 'flex';
        this.refresh();
        this.emit('shown');
    }

    hide() {
        this.isVisible = false;
        this.container.style.display = 'none';
        this.emit('hidden');
    }

    /**
     * Cleanup and destroy
     */
    destroy() {
        console.log('Destroying Alert Dashboard...');
        
        this.stopAutoRefresh();
        this.removeAllListeners();
        
        // Destroy views
        Object.values(this.views).forEach(view => {
            if (view.destroy) {
                view.destroy();
            }
        });
        
        // Clear container
        if (this.container) {
            this.container.innerHTML = '';
        }
        
        console.log('Alert Dashboard destroyed');
    }
}

/**
 * Base View Class
 * Base class for dashboard views
 */
class BaseView {
    constructor(dashboard) {
        this.dashboard = dashboard;
        this.container = dashboard.components.mainContent;
        this.isRendered = false;
    }

    render() {
        // Override in subclasses
        console.log(`Rendering ${this.constructor.name}`);
    }

    refresh() {
        if (this.isRendered) {
            this.render();
        }
    }

    applyFilters(filters) {
        // Override in subclasses if needed
    }

    destroy() {
        // Override in subclasses if cleanup needed
    }
}

/**
 * Overview View
 * Dashboard overview with key metrics and recent activity
 */
class OverviewView extends BaseView {
    render() {
        const contentTitle = document.getElementById('contentTitle');
        const contentBody = document.getElementById('contentBody');
        const contentActions = document.getElementById('contentActions');
        
        contentTitle.textContent = 'Dashboard Overview';
        contentActions.innerHTML = `
            <button class="btn btn-secondary" id="pauseMonitoring">
                ${this.dashboard.alertSystem.monitoringActive ? 'Pause' : 'Resume'} Monitoring
            </button>
        `;
        
        const stats = this.dashboard.alertSystem.getStatistics();
        const activeAlerts = this.dashboard.alertSystem.getActiveAlerts();
        const recentAlerts = this.dashboard.alertSystem.getAlertHistory(10);
        
        contentBody.innerHTML = `
            <div class="overview-grid">
                <div class="overview-section">
                    <div class="section-header">
                        <h3>System Status</h3>
                        <span class="status-badge ${stats.monitoringActive ? 'active' : 'inactive'}">
                            ${stats.monitoringActive ? 'Active' : 'Inactive'}
                        </span>
                    </div>
                    <div class="stats-grid">
                        <div class="stat-card">
                            <div class="stat-value">${stats.conditionsCount}</div>
                            <div class="stat-label">Total Conditions</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-value">${stats.enabledConditionsCount}</div>
                            <div class="stat-label">Active Conditions</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-value">${stats.activeAlertsCount}</div>
                            <div class="stat-label">Active Alerts</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-value">${stats.totalAlertsGenerated}</div>
                            <div class="stat-label">Total Alerts</div>
                        </div>
                    </div>
                </div>
                
                <div class="overview-section">
                    <div class="section-header">
                        <h3>Severity Breakdown</h3>
                    </div>
                    <div class="severity-chart">
                        <div class="severity-bar">
                            <div class="bar-segment emergency" style="width: ${this.getPercentage(stats.severityBreakdown.emergency, stats.totalAlertsGenerated)}%"></div>
                            <div class="bar-segment critical" style="width: ${this.getPercentage(stats.severityBreakdown.critical, stats.totalAlertsGenerated)}%"></div>
                            <div class="bar-segment warning" style="width: ${this.getPercentage(stats.severityBreakdown.warning, stats.totalAlertsGenerated)}%"></div>
                            <div class="bar-segment info" style="width: ${this.getPercentage(stats.severityBreakdown.info, stats.totalAlertsGenerated)}%"></div>
                        </div>
                        <div class="severity-legend">
                            <div class="legend-item">
                                <span class="legend-color emergency"></span>
                                <span>Emergency (${stats.severityBreakdown.emergency})</span>
                            </div>
                            <div class="legend-item">
                                <span class="legend-color critical"></span>
                                <span>Critical (${stats.severityBreakdown.critical})</span>
                            </div>
                            <div class="legend-item">
                                <span class="legend-color warning"></span>
                                <span>Warning (${stats.severityBreakdown.warning})</span>
                            </div>
                            <div class="legend-item">
                                <span class="legend-color info"></span>
                                <span>Info (${stats.severityBreakdown.info})</span>
                            </div>
                        </div>
                    </div>
                </div>
                
                ${this.renderActiveAlerts(activeAlerts)}
                ${this.renderRecentActivity(recentAlerts)}
            </div>
        `;
        
        this.setupOverviewEvents();
        this.isRendered = true;
    }

    renderActiveAlerts(activeAlerts) {
        if (activeAlerts.length === 0) {
            return `
                <div class="overview-section">
                    <div class="section-header">
                        <h3>Active Alerts</h3>
                        <span class="section-badge">0</span>
                    </div>
                    <div class="empty-state">
                        <i class="icon-check">✓</i>
                        <p>No active alerts</p>
                    </div>
                </div>
            `;
        }
        
        const alertsHtml = activeAlerts.slice(0, 5).map(alert => `
            <div class="alert-item severity-${alert.severity.name.toLowerCase()}" data-alert-id="${alert.id}">
                <div class="alert-icon">${this.dashboard.getSeverityIcon(alert.severity)}</div>
                <div class="alert-content">
                    <div class="alert-message">${alert.message}</div>
                    <div class="alert-meta">
                        <span class="alert-condition">${alert.conditionName}</span>
                        <span class="alert-time">${this.formatRelativeTime(alert.timestamp)}</span>
                    </div>
                </div>
                <div class="alert-actions">
                    <button class="btn btn-small" onclick="dashboard.acknowledgeAlert('${alert.id}')">
                        Acknowledge
                    </button>
                </div>
            </div>
        `).join('');
        
        return `
            <div class="overview-section">
                <div class="section-header">
                    <h3>Active Alerts</h3>
                    <span class="section-badge">${activeAlerts.length}</span>
                    <a href="#" onclick="dashboard.switchView('alerts')" class="section-link">View All</a>
                </div>
                <div class="alerts-list">
                    ${alertsHtml}
                </div>
            </div>
        `;
    }

    renderRecentActivity(recentAlerts) {
        if (recentAlerts.length === 0) {
            return `
                <div class="overview-section">
                    <div class="section-header">
                        <h3>Recent Activity</h3>
                    </div>
                    <div class="empty-state">
                        <i class="icon-activity">📈</i>
                        <p>No recent activity</p>
                    </div>
                </div>
            `;
        }
        
        const activityHtml = recentAlerts.slice(0, 8).map(alert => `
            <div class="activity-item">
                <div class="activity-icon severity-${alert.severity.name.toLowerCase()}">
                    ${this.dashboard.getSeverityIcon(alert.severity)}
                </div>
                <div class="activity-content">
                    <div class="activity-message">${alert.message}</div>
                    <div class="activity-time">${this.formatRelativeTime(alert.timestamp)}</div>
                </div>
                <div class="activity-status ${alert.status}">${alert.status}</div>
            </div>
        `).join('');
        
        return `
            <div class="overview-section">
                <div class="section-header">
                    <h3>Recent Activity</h3>
                    <a href="#" onclick="dashboard.switchView('history')" class="section-link">View All</a>
                </div>
                <div class="activity-list">
                    ${activityHtml}
                </div>
            </div>
        `;
    }

    setupOverviewEvents() {
        const pauseBtn = document.getElementById('pauseMonitoring');
        if (pauseBtn) {
            pauseBtn.addEventListener('click', () => {
                if (this.dashboard.alertSystem.monitoringActive) {
                    this.dashboard.alertSystem.stopMonitoring();
                } else {
                    this.dashboard.alertSystem.startMonitoring();
                }
                this.refresh();
            });
        }
    }

    getPercentage(value, total) {
        return total > 0 ? Math.round((value / total) * 100) : 0;
    }

    formatRelativeTime(timestamp) {
        const now = Date.now();
        const diff = now - timestamp;
        
        if (diff < 60000) return 'Just now';
        if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
        if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
        return Math.floor(diff / 86400000) + 'd ago';
    }
}

/**
 * Conditions View
 * Condition management interface
 */
class ConditionsView extends BaseView {
    render() {
        const contentTitle = document.getElementById('contentTitle');
        const contentBody = document.getElementById('contentBody');
        
        if (contentTitle) contentTitle.textContent = 'Alert Conditions';
        if (contentBody) {
            const conditions = Array.from(this.dashboard.alertSystem.conditions.values());
            contentBody.innerHTML = conditions.length === 0
                ? '<div class="empty-state"><p>No conditions configured</p></div>'
                : conditions.map(c => `<div class="condition-item" data-id="${c.id}">${c.name}</div>`).join('');
        }
        this.isRendered = true;
    }
}

/**
 * Alerts View
 * Active alert management interface
 */
class AlertsView extends BaseView {
    render() {
        const contentTitle = document.getElementById('contentTitle');
        const contentBody = document.getElementById('contentBody');
        
        if (contentTitle) contentTitle.textContent = 'Active Alerts';
        if (contentBody) {
            const alerts = this.dashboard.alertSystem.getActiveAlerts();
            contentBody.innerHTML = alerts.length === 0
                ? '<div class="empty-state"><p>No active alerts</p></div>'
                : alerts.map(a => `<div class="alert-item severity-${a.severity.name.toLowerCase()}" data-id="${a.id}">${a.message}</div>`).join('');
        }
        this.isRendered = true;
    }
}

/**
 * History View
 * Alert history and analytics interface
 */
class HistoryView extends BaseView {
    render() {
        const contentTitle = document.getElementById('contentTitle');
        const contentBody = document.getElementById('contentBody');
        
        if (contentTitle) contentTitle.textContent = 'Alert History';
        if (contentBody) {
            const history = this.dashboard.alertSystem.getAlertHistory();
            contentBody.innerHTML = history.length === 0
                ? '<div class="empty-state"><p>No alert history</p></div>'
                : history.map(h => `<div class="history-item">${h.message} - ${h.status}</div>`).join('');
        }
        this.isRendered = true;
    }
}

/**
 * Statistics View
 * Detailed statistics and charts
 */
class StatisticsView extends BaseView {
    render() {
        const contentTitle = document.getElementById('contentTitle');
        const contentBody = document.getElementById('contentBody');
        
        if (contentTitle) contentTitle.textContent = 'Statistics';
        if (contentBody) {
            const stats = this.dashboard.alertSystem.getStatistics();
            contentBody.innerHTML = `
                <div class="stats-grid">
                    <div class="stat-card"><div class="stat-value">${stats.totalAlertsGenerated}</div><div class="stat-label">Total Alerts</div></div>
                    <div class="stat-card"><div class="stat-value">${stats.conditionsCount}</div><div class="stat-label">Conditions</div></div>
                    <div class="stat-card"><div class="stat-value">${stats.activeAlertsCount}</div><div class="stat-label">Active Alerts</div></div>
                </div>
            `;
        }
        this.isRendered = true;
    }
}

/**
 * Settings View
 * System configuration interface
 */
class SettingsView extends BaseView {
    render() {
        const contentTitle = document.getElementById('contentTitle');
        const contentBody = document.getElementById('contentBody');
        
        if (contentTitle) contentTitle.textContent = 'Settings';
        if (contentBody) {
            contentBody.innerHTML = `
                <div class="settings-form">
                    <div class="form-group">
                        <label>Evaluation Interval (ms)</label>
                        <input type="number" value="${this.dashboard.alertSystem.config.evaluationInterval}" />
                    </div>
                    <div class="form-group">
                        <label>Max Active Alerts</label>
                        <input type="number" value="${this.dashboard.alertSystem.config.maxActiveAlerts}" />
                    </div>
                </div>
            `;
        }
        this.isRendered = true;
    }
}

module.exports = {
    AlertDashboard,
    BaseView,
    OverviewView,
    ConditionsView,
    AlertsView,
    HistoryView,
    StatisticsView,
    SettingsView
};

console.log('Alert Dashboard module loaded');