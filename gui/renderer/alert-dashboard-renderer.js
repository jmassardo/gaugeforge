/**
 * Alert Dashboard - Renderer Version
 * 
 * Browser-compatible version for the renderer process.
 * Comprehensive user interface for the Advanced Alert Manager.
 * Provides visual management, configuration, and monitoring of alerts.
 * 
 * Features:
 * - Real-time alert display
 * - Alert rule configuration
 * - Alert history browser
 * - Statistics and analytics
 * - Notification management
 * - Bulk operations
 * - Export/import functionality
 * 
 * @author GaugeForge Team
 * @version 1.0.0
 */

class AlertDashboard {
    constructor(alertManager, containerId = 'alert-dashboard-container') {
        this.alertManager = alertManager;
        this.containerId = containerId;
        this.container = null;
        
        // UI state management
        this.currentView = 'overview';
        this.selectedAlerts = new Set();
        this.filters = {
            level: 'all',
            status: 'all',
            timeframe: '24h'
        };
        this.sortBy = 'timestamp';
        this.sortOrder = 'desc';
        
        // Update intervals
        this.updateInterval = null;
        this.refreshRate = 1000; // 1 second
        
        // Event handlers
        this.eventHandlers = new Map();
        
        this.init();
    }
    
    /**
     * Initialize the dashboard
     */
    init() {
        this.createContainer();
        this.setupEventListeners();
        this.render();
        this.startAutoRefresh();
        
        console.log('📊 Alert Dashboard (Renderer) initialized');
    }
    
    /**
     * Create the main container
     */
    createContainer() {
        // Find or create container
        this.container = document.getElementById(this.containerId);
        
        if (!this.container) {
            this.container = document.createElement('div');
            this.container.id = this.containerId;
            this.container.className = 'alert-dashboard hidden';
            document.body.appendChild(this.container);
        }
    }
    
    /**
     * Setup event listeners
     */
    setupEventListeners() {
        if (this.alertManager) {
            // Listen to alert system events
            this.alertManager.on('alertTriggered', this.onAlertTriggered.bind(this));
            this.alertManager.on('alertCleared', this.onAlertCleared.bind(this));
            this.alertManager.on('conditionAdded', this.onConditionAdded.bind(this));
            this.alertManager.on('conditionRemoved', this.onConditionRemoved.bind(this));
        }
        
        // Window resize handler
        this.resizeHandler = this.handleResize.bind(this);
        window.addEventListener('resize', this.resizeHandler);
    }
    
    /**
     * Render the dashboard
     */
    render() {
        if (!this.container) return;
        
        this.container.innerHTML = `
            <div class="alert-dashboard-header">
                <div class="dashboard-title">
                    <h2>🚨 Alert Dashboard</h2>
                    <div class="alert-stats">
                        <span class="stat-item" id="active-alerts-count">
                            <span class="stat-value">0</span>
                            <span class="stat-label">Active</span>
                        </span>
                        <span class="stat-item" id="total-alerts-count">
                            <span class="stat-value">0</span>
                            <span class="stat-label">Total</span>
                        </span>
                    </div>
                </div>
                <div class="dashboard-controls">
                    <div class="view-selector">
                        <button class="view-btn active" data-view="overview">Overview</button>
                        <button class="view-btn" data-view="alerts">Alerts</button>
                        <button class="view-btn" data-view="conditions">Rules</button>
                        <button class="view-btn" data-view="history">History</button>
                        <button class="view-btn" data-view="settings">Settings</button>
                    </div>
                    <div class="dashboard-actions">
                        <button id="clear-all-alerts" class="btn btn-warning">Clear All</button>
                        <button id="refresh-dashboard" class="btn btn-primary">Refresh</button>
                        <button id="close-dashboard" class="btn btn-secondary">✕</button>
                    </div>
                </div>
            </div>
            <div class="alert-dashboard-content">
                <div class="dashboard-view" id="overview-view" data-view="overview">
                    <div class="overview-grid">
                        <div class="overview-card alerts-summary">
                            <h3>Active Alerts</h3>
                            <div id="active-alerts-list" class="alerts-list"></div>
                        </div>
                        <div class="overview-card statistics-summary">
                            <h3>Statistics</h3>
                            <div id="statistics-content" class="statistics-grid"></div>
                        </div>
                        <div class="overview-card recent-activity">
                            <h3>Recent Activity</h3>
                            <div id="recent-activity-list" class="activity-list"></div>
                        </div>
                    </div>
                </div>
                <div class="dashboard-view hidden" id="alerts-view" data-view="alerts">
                    <div class="alerts-header">
                        <div class="alerts-filters">
                            <select id="level-filter">
                                <option value="all">All Levels</option>
                                <option value="critical">Critical</option>
                                <option value="high">High</option>
                                <option value="medium">Medium</option>
                                <option value="low">Low</option>
                                <option value="info">Info</option>
                            </select>
                            <select id="status-filter">
                                <option value="all">All Status</option>
                                <option value="active">Active</option>
                                <option value="cleared">Cleared</option>
                            </select>
                        </div>
                        <div class="alerts-actions">
                            <button id="select-all-alerts" class="btn btn-sm">Select All</button>
                            <button id="clear-selected-alerts" class="btn btn-sm btn-warning">Clear Selected</button>
                        </div>
                    </div>
                    <div id="alerts-table" class="alerts-table"></div>
                </div>
                <div class="dashboard-view hidden" id="conditions-view" data-view="conditions">
                    <div class="conditions-header">
                        <h3>Alert Conditions</h3>
                        <button id="add-condition" class="btn btn-primary">Add Rule</button>
                    </div>
                    <div id="conditions-list" class="conditions-list"></div>
                </div>
                <div class="dashboard-view hidden" id="history-view" data-view="history">
                    <div class="history-header">
                        <h3>Alert History</h3>
                        <div class="history-controls">
                            <select id="timeframe-filter">
                                <option value="1h">Last Hour</option>
                                <option value="24h" selected>Last 24 Hours</option>
                                <option value="7d">Last 7 Days</option>
                                <option value="30d">Last 30 Days</option>
                            </select>
                            <button id="export-history" class="btn btn-sm">Export</button>
                        </div>
                    </div>
                    <div id="history-chart" class="history-chart"></div>
                    <div id="history-table" class="history-table"></div>
                </div>
                <div class="dashboard-view hidden" id="settings-view" data-view="settings">
                    <div class="settings-header">
                        <h3>Dashboard Settings</h3>
                    </div>
                    <div class="settings-content">
                        <div class="setting-group">
                            <label for="refresh-rate">Refresh Rate (ms)</label>
                            <input type="number" id="refresh-rate" value="${this.refreshRate}" min="100" max="10000">
                        </div>
                        <div class="setting-group">
                            <label for="max-history">Max History Items</label>
                            <input type="number" id="max-history" value="1000" min="10" max="10000">
                        </div>
                        <div class="setting-group">
                            <label>
                                <input type="checkbox" id="auto-refresh" checked>
                                Auto Refresh
                            </label>
                        </div>
                        <div class="setting-actions">
                            <button id="save-settings" class="btn btn-primary">Save Settings</button>
                            <button id="reset-settings" class="btn btn-secondary">Reset to Defaults</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        this.setupUIEventHandlers();
        this.updateContent();
    }
    
    /**
     * Setup UI event handlers
     */
    setupUIEventHandlers() {
        // View switching
        this.container.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const view = e.target.dataset.view;
                this.switchView(view);
            });
        });
        
        // Dashboard actions
        const clearAllBtn = this.container.querySelector('#clear-all-alerts');
        if (clearAllBtn) {
            clearAllBtn.addEventListener('click', () => this.clearAllAlerts());
        }
        
        const refreshBtn = this.container.querySelector('#refresh-dashboard');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.refresh());
        }
        
        const closeBtn = this.container.querySelector('#close-dashboard');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.hide());
        }
        
        // Settings
        const saveSettingsBtn = this.container.querySelector('#save-settings');
        if (saveSettingsBtn) {
            saveSettingsBtn.addEventListener('click', () => this.saveSettings());
        }
        
        // Filters
        const levelFilter = this.container.querySelector('#level-filter');
        if (levelFilter) {
            levelFilter.addEventListener('change', (e) => {
                this.filters.level = e.target.value;
                this.updateContent();
            });
        }
        
        const statusFilter = this.container.querySelector('#status-filter');
        if (statusFilter) {
            statusFilter.addEventListener('change', (e) => {
                this.filters.status = e.target.value;
                this.updateContent();
            });
        }
    }
    
    /**
     * Switch dashboard view
     */
    switchView(viewName) {
        // Update current view
        this.currentView = viewName;
        
        // Update view buttons
        this.container.querySelectorAll('.view-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === viewName);
        });
        
        // Update view content
        this.container.querySelectorAll('.dashboard-view').forEach(view => {
            view.classList.toggle('hidden', view.dataset.view !== viewName);
        });
        
        // Update content for the new view
        this.updateContent();
    }
    
    /**
     * Update dashboard content
     */
    updateContent() {
        if (!this.alertManager) return;
        
        const stats = this.alertManager.getStatistics();
        const activeAlerts = this.alertManager.getActiveAlerts();
        const history = this.alertManager.getHistory();
        
        // Update header stats
        this.updateHeaderStats(stats, activeAlerts);
        
        // Update view-specific content
        switch (this.currentView) {
            case 'overview':
                this.updateOverviewView(stats, activeAlerts, history);
                break;
            case 'alerts':
                this.updateAlertsView(activeAlerts);
                break;
            case 'conditions':
                this.updateConditionsView();
                break;
            case 'history':
                this.updateHistoryView(history);
                break;
        }
    }
    
    /**
     * Update header statistics
     */
    updateHeaderStats(stats, activeAlerts) {
        const activeCount = this.container.querySelector('#active-alerts-count .stat-value');
        const totalCount = this.container.querySelector('#total-alerts-count .stat-value');
        
        if (activeCount) activeCount.textContent = activeAlerts.length;
        if (totalCount) totalCount.textContent = stats.totalAlerts;
    }
    
    /**
     * Update overview view
     */
    updateOverviewView(stats, activeAlerts, history) {
        // Update active alerts list
        const activeAlertsList = this.container.querySelector('#active-alerts-list');
        if (activeAlertsList) {
            if (activeAlerts.length === 0) {
                activeAlertsList.innerHTML = '<div class="no-alerts">No active alerts</div>';
            } else {
                activeAlertsList.innerHTML = activeAlerts.map(alert => `
                    <div class="alert-item ${alert.level}">
                        <div class="alert-message">${alert.message}</div>
                        <div class="alert-time">${this.formatTime(alert.triggeredAt)}</div>
                    </div>
                `).join('');
            }
        }
        
        // Update statistics
        const statsContent = this.container.querySelector('#statistics-content');
        if (statsContent) {
            statsContent.innerHTML = `
                <div class="stat-item">
                    <span class="stat-label">Total Conditions</span>
                    <span class="stat-value">${stats.totalConditions || 0}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Enabled Conditions</span>
                    <span class="stat-value">${stats.enabledConditions || 0}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Resolved Alerts</span>
                    <span class="stat-value">${stats.resolvedAlerts || 0}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Avg Resolution Time</span>
                    <span class="stat-value">${this.formatDuration(stats.averageResolutionTime || 0)}</span>
                </div>
            `;
        }
        
        // Update recent activity
        const recentActivity = this.container.querySelector('#recent-activity-list');
        if (recentActivity) {
            const recentItems = history.slice(0, 5);
            if (recentItems.length === 0) {
                recentActivity.innerHTML = '<div class="no-activity">No recent activity</div>';
            } else {
                recentActivity.innerHTML = recentItems.map(item => `
                    <div class="activity-item">
                        <div class="activity-message">${item.message}</div>
                        <div class="activity-time">${this.formatTime(item.timestamp)}</div>
                    </div>
                `).join('');
            }
        }
    }
    
    /**
     * Show the dashboard
     */
    show() {
        if (this.container) {
            this.container.classList.remove('hidden');
            this.updateContent();
        }
    }
    
    /**
     * Hide the dashboard
     */
    hide() {
        if (this.container) {
            this.container.classList.add('hidden');
        }
    }
    
    /**
     * Start auto-refresh
     */
    startAutoRefresh() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }
        
        this.updateInterval = setInterval(() => {
            if (!this.container.classList.contains('hidden')) {
                this.updateContent();
            }
        }, this.refreshRate);
    }
    
    /**
     * Stop auto-refresh
     */
    stopAutoRefresh() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }
    }
    
    /**
     * Format timestamp for display
     */
    formatTime(timestamp) {
        return new Date(timestamp).toLocaleTimeString();
    }
    
    /**
     * Format duration in milliseconds for display
     */
    formatDuration(ms) {
        if (ms < 1000) return `${ms}ms`;
        if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
        if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
        return `${(ms / 3600000).toFixed(1)}h`;
    }
    
    /**
     * Handle window resize
     */
    handleResize() {
        // Adjust dashboard layout if needed
        if (this.container && !this.container.classList.contains('hidden')) {
            this.updateContent();
        }
    }
    
    /**
     * Event handlers
     */
    onAlertTriggered(alert) {
        this.updateContent();
    }
    
    onAlertCleared(alert) {
        this.updateContent();
    }
    
    onConditionAdded(data) {
        this.updateContent();
    }
    
    onConditionRemoved(data) {
        this.updateContent();
    }
    
    /**
     * Clear all alerts
     */
    clearAllAlerts() {
        if (this.alertManager) {
            const count = this.alertManager.clearAllAlerts();
            console.log(`✅ Cleared ${count} alerts`);
        }
    }
    
    /**
     * Refresh dashboard
     */
    refresh() {
        this.updateContent();
    }
    
    /**
     * Save settings
     */
    saveSettings() {
        const refreshRateInput = this.container.querySelector('#refresh-rate');
        if (refreshRateInput) {
            const newRate = parseInt(refreshRateInput.value);
            if (newRate >= 100 && newRate <= 10000) {
                this.refreshRate = newRate;
                this.startAutoRefresh();
            }
        }
        
        console.log('💾 Dashboard settings saved');
    }
    
    /**
     * Stub methods for other views (to be implemented)
     */
    updateAlertsView(activeAlerts) {
        // Implementation for alerts table view
    }
    
    updateConditionsView() {
        // Implementation for conditions management view
    }
    
    updateHistoryView(history) {
        // Implementation for history view with charts
    }
    
    /**
     * Cleanup and destroy
     */
    destroy() {
        this.stopAutoRefresh();
        
        if (this.resizeHandler) {
            window.removeEventListener('resize', this.resizeHandler);
        }
        
        if (this.container && this.container.parentNode) {
            this.container.parentNode.removeChild(this.container);
        }
        
        this.eventHandlers.clear();
    }
}

// Export for both module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AlertDashboard };
} else {
    window.AlertDashboard = AlertDashboard;
}

console.log('📊 Alert Dashboard (Renderer Version) loaded');