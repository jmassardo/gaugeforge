/**
 * GaugeForge Alert Dashboard UI
 * 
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

// Use existing EventEmitter if available, otherwise create browser-compatible version
const AlertDashboardEventEmitter = window.EventEmitter || class EventEmitter {
    constructor() {
        this.events = new Map();
    }
    
    on(event, listener) {
        if (!this.events.has(event)) {
            this.events.set(event, []);
        }
        this.events.get(event).push(listener);
        return this;
    }
    
    emit(event, ...args) {
        if (this.events.has(event)) {
            this.events.get(event).forEach(listener => listener(...args));
        }
        return this;
    }
    
    off(event, listener) {
        if (this.events.has(event)) {
            const listeners = this.events.get(event);
            const index = listeners.indexOf(listener);
            if (index > -1) {
                listeners.splice(index, 1);
            }
        }
        return this;
    }
};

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
            type: 'all',
            status: 'all'
        };
        
        // Update intervals
        this.updateInterval = null;
        this.updateFrequency = 2000; // 2 seconds
        
        // Templates for different components
        this.templates = {
            alertCard: null,
            alertRule: null,
            statisticsCard: null
        };
        
        this.initialize();
    }
    
    /**
     * Initialize the dashboard
     */
    initialize() {
        this.createContainer();
        this.setupTemplates();
        this.render();
        this.setupEventListeners();
        this.startAutoUpdate();
        
        // Register notification callbacks
        this.alertManager.registerNotificationCallback('visual', (alert) => {
            this.showNotification(alert);
        });
        
        console.log('AlertDashboard initialized');
    }
    
    /**
     * Create main container
     */
    createContainer() {
        let container = document.getElementById(this.containerId);
        if (!container) {
            container = document.createElement('div');
            container.id = this.containerId;
            container.className = 'alert-dashboard-container';
            document.body.appendChild(container);
        }
        this.container = container;
    }
    
    /**
     * Setup HTML templates
     */
    setupTemplates() {
        // Alert card template
        this.templates.alertCard = `
            <div class="alert-card alert-{level} {priorityClass}" data-alert-id="{alertId}">
                <div class="alert-header">
                    <span class="alert-level">{levelText}</span>
                    <span class="alert-time">{timeText}</span>
                    <div class="alert-actions">
                        <button class="alert-action-btn acknowledge-btn" title="Acknowledge">
                            <span class="icon">✓</span>
                        </button>
                        <button class="alert-action-btn resolve-btn" title="Resolve">
                            <span class="icon">✗</span>
                        </button>
                    </div>
                </div>
                <div class="alert-body">
                    <div class="alert-message">{message}</div>
                    <div class="alert-context">
                        {contextInfo}
                    </div>
                </div>
                <div class="alert-footer">
                    <span class="alert-type">{type}</span>
                    <span class="alert-priority">{priority}</span>
                    {statusBadges}
                </div>
            </div>
        `;
        
        // Alert rule template
        this.templates.alertRule = `
            <div class="alert-rule" data-rule-id="{ruleId}">
                <div class="rule-header">
                    <div class="rule-title">
                        <span class="rule-name">{ruleName}</span>
                        <span class="rule-enabled-toggle">
                            <input type="checkbox" {enabledChecked} onchange="alertDashboard.toggleRule('{ruleId}')">
                        </span>
                    </div>
                    <div class="rule-actions">
                        <button onclick="alertDashboard.editRule('{ruleId}')" title="Edit Rule">✏</button>
                        <button onclick="alertDashboard.deleteRule('{ruleId}')" title="Delete Rule">🗑</button>
                    </div>
                </div>
                <div class="rule-body">
                    <div class="rule-description">{description}</div>
                    <div class="rule-conditions">
                        {conditionsHTML}
                    </div>
                    <div class="rule-stats">
                        <span>Triggered: {triggerCount} times</span>
                        <span>Last: {lastTriggered}</span>
                    </div>
                </div>
            </div>
        `;
        
        // Statistics card template
        this.templates.statisticsCard = `
            <div class="stats-card">
                <h3>{title}</h3>
                <div class="stats-value">{value}</div>
                <div class="stats-description">{description}</div>
            </div>
        `;
    }
    
    /**
     * Render the dashboard
     */
    render() {
        const mainHTML = `
            <div class="alert-dashboard">
                <div class="alert-dashboard-header">
                    <h2>Alert Dashboard</h2>
                    <div class="dashboard-controls">
                        <button id="create-alert-btn" class="primary-btn">Create Alert</button>
                        <button id="export-config-btn" class="secondary-btn">Export Config</button>
                        <button id="import-config-btn" class="secondary-btn">Import Config</button>
                        <input type="file" id="config-file-input" accept=".json" style="display: none;">
                    </div>
                </div>
                
                <div class="alert-dashboard-nav">
                    <button class="nav-btn active" data-view="overview">Overview</button>
                    <button class="nav-btn" data-view="active">Active Alerts</button>
                    <button class="nav-btn" data-view="rules">Alert Rules</button>
                    <button class="nav-btn" data-view="history">History</button>
                    <button class="nav-btn" data-view="statistics">Statistics</button>
                    <button class="nav-btn" data-view="settings">Settings</button>
                </div>
                
                <div class="alert-dashboard-content">
                    <div id="overview-view" class="dashboard-view active">
                        <div class="overview-stats">
                            <div id="overview-statistics"></div>
                        </div>
                        <div class="overview-alerts">
                            <h3>Recent Alerts</h3>
                            <div id="recent-alerts-container"></div>
                        </div>
                    </div>
                    
                    <div id="active-view" class="dashboard-view">
                        <div class="view-header">
                            <h3>Active Alerts</h3>
                            <div class="view-filters">
                                <select id="level-filter">
                                    <option value="all">All Levels</option>
                                    <option value="critical">Critical</option>
                                    <option value="warning">Warning</option>
                                    <option value="info">Info</option>
                                </select>
                                <select id="type-filter">
                                    <option value="all">All Types</option>
                                    <option value="pid_value">PID Values</option>
                                    <option value="system">System</option>
                                </select>
                                <div class="bulk-actions">
                                    <button id="bulk-acknowledge" disabled>Acknowledge Selected</button>
                                    <button id="bulk-resolve" disabled>Resolve Selected</button>
                                </div>
                            </div>
                        </div>
                        <div id="active-alerts-container"></div>
                    </div>
                    
                    <div id="rules-view" class="dashboard-view">
                        <div class="view-header">
                            <h3>Alert Rules</h3>
                            <button id="add-rule-btn" class="primary-btn">Add New Rule</button>
                        </div>
                        <div id="alert-rules-container"></div>
                    </div>
                    
                    <div id="history-view" class="dashboard-view">
                        <div class="view-header">
                            <h3>Alert History</h3>
                            <div class="history-controls">
                                <input type="date" id="history-start-date">
                                <input type="date" id="history-end-date">
                                <button id="filter-history-btn">Filter</button>
                                <button id="export-history-btn">Export</button>
                            </div>
                        </div>
                        <div id="alert-history-container"></div>
                    </div>
                    
                    <div id="statistics-view" class="dashboard-view">
                        <div class="view-header">
                            <h3>Alert Statistics</h3>
                            <button id="refresh-stats-btn">Refresh</button>
                        </div>
                        <div id="statistics-container"></div>
                    </div>
                    
                    <div id="settings-view" class="dashboard-view">
                        <div class="view-header">
                            <h3>Alert Settings</h3>
                            <button id="save-settings-btn" class="primary-btn">Save Settings</button>
                        </div>
                        <div id="settings-container"></div>
                    </div>
                </div>
            </div>
            
            <!-- Alert Creation Modal -->
            <div id="alert-modal" class="modal">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>Create Alert Rule</h3>
                        <span class="close">&times;</span>
                    </div>
                    <div class="modal-body">
                        <form id="alert-rule-form">
                            <!-- Alert rule form fields will be populated dynamically -->
                        </form>
                    </div>
                </div>
            </div>
        `;
        
        this.container.innerHTML = mainHTML;
        
        // Render initial content
        this.renderOverview();
    }
    
    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Navigation
        this.container.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchView(e.target.dataset.view);
            });
        });
        
        // Main controls
        document.getElementById('create-alert-btn')?.addEventListener('click', () => {
            this.showCreateAlertModal();
        });
        
        document.getElementById('export-config-btn')?.addEventListener('click', () => {
            this.exportConfiguration();
        });
        
        document.getElementById('import-config-btn')?.addEventListener('click', () => {
            document.getElementById('config-file-input').click();
        });
        
        document.getElementById('config-file-input')?.addEventListener('change', (e) => {
            this.importConfiguration(e.target.files[0]);
        });
        
        // Filters
        document.getElementById('level-filter')?.addEventListener('change', (e) => {
            this.filters.level = e.target.value;
            this.applyFilters();
        });
        
        document.getElementById('type-filter')?.addEventListener('change', (e) => {
            this.filters.type = e.target.value;
            this.applyFilters();
        });
        
        // Bulk actions
        document.getElementById('bulk-acknowledge')?.addEventListener('click', () => {
            this.bulkAction('acknowledge');
        });
        
        document.getElementById('bulk-resolve')?.addEventListener('click', () => {
            this.bulkAction('resolve');
        });
        
        // Modal close
        document.querySelector('#alert-modal .close')?.addEventListener('click', () => {
            this.hideCreateAlertModal();
        });
        
        // Click outside modal to close
        document.getElementById('alert-modal')?.addEventListener('click', (e) => {
            if (e.target.id === 'alert-modal') {
                this.hideCreateAlertModal();
            }
        });
    }
    
    /**
     * Switch dashboard view
     */
    switchView(viewName) {
        // Update navigation
        this.container.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        this.container.querySelector(`[data-view="${viewName}"]`).classList.add('active');
        
        // Update content
        this.container.querySelectorAll('.dashboard-view').forEach(view => {
            view.classList.remove('active');
        });
        document.getElementById(`${viewName}-view`).classList.add('active');
        
        this.currentView = viewName;
        
        // Load view-specific content
        switch (viewName) {
            case 'overview':
                this.renderOverview();
                break;
            case 'active':
                this.renderActiveAlerts();
                break;
            case 'rules':
                this.renderAlertRules();
                break;
            case 'history':
                this.renderAlertHistory();
                break;
            case 'statistics':
                this.renderStatistics();
                break;
            case 'settings':
                this.renderSettings();
                break;
        }
    }
    
    /**
     * Render overview section
     */
    renderOverview() {
        const stats = this.alertManager.getStatistics();
        const statsContainer = document.getElementById('overview-statistics');
        const recentContainer = document.getElementById('recent-alerts-container');
        
        if (statsContainer) {
            const statsHTML = `
                <div class="stats-grid">
                    ${this.createStatsCard('Total Alerts', stats.totalAlerts, 'All-time alert count')}
                    ${this.createStatsCard('Active Alerts', stats.activeAlerts, 'Currently active alerts')}
                    ${this.createStatsCard('Muted Alerts', stats.mutedAlerts, 'Temporarily muted rules')}
                    ${this.createStatsCard('Critical Alerts', stats.alertsByPriority.critical || 0, 'High priority alerts')}
                </div>
            `;
            statsContainer.innerHTML = statsHTML;
        }
        
        if (recentContainer) {
            const recentAlerts = this.alertManager.getActiveAlerts().slice(0, 5);
            if (recentAlerts.length > 0) {
                recentContainer.innerHTML = recentAlerts.map(alert => 
                    this.createAlertCard(alert)
                ).join('');
            } else {
                recentContainer.innerHTML = '<div class="no-alerts">No recent alerts</div>';
            }
        }
    }
    
    /**
     * Render active alerts
     */
    renderActiveAlerts() {
        const container = document.getElementById('active-alerts-container');
        if (!container) return;
        
        const activeAlerts = this.alertManager.getActiveAlerts(this.filters);
        
        if (activeAlerts.length > 0) {
            container.innerHTML = activeAlerts.map(alert => 
                this.createAlertCard(alert, true)
            ).join('');
            
            // Setup selection handlers
            this.setupAlertSelection();
        } else {
            container.innerHTML = '<div class="no-alerts">No active alerts</div>';
        }
    }
    
    /**
     * Create stats card HTML
     */
    createStatsCard(title, value, description) {
        return this.templates.statisticsCard
            .replace('{title}', title)
            .replace('{value}', value.toString())
            .replace('{description}', description);
    }
    
    /**
     * Create alert card HTML
     */
    createAlertCard(alert, includeCheckbox = false) {
        const timeText = this.formatTime(alert.timestamp);
        const levelText = alert.level.toUpperCase();
        const priorityClass = `priority-${alert.priority}`;
        
        let contextInfo = '';
        if (alert.context) {
            if (alert.context.pidCode) {
                contextInfo = `PID: ${alert.context.pidCode} | Value: ${alert.context.value}`;
            }
        }
        
        let statusBadges = '';
        if (alert.acknowledged) {
            statusBadges += '<span class="status-badge acknowledged">Acknowledged</span>';
        }
        if (alert.resolved) {
            statusBadges += '<span class="status-badge resolved">Resolved</span>';
        }
        
        let cardHTML = this.templates.alertCard
            .replace('{alertId}', alert.id)
            .replace('{level}', alert.level)
            .replace('{levelText}', levelText)
            .replace('{priorityClass}', priorityClass)
            .replace('{timeText}', timeText)
            .replace('{message}', alert.message)
            .replace('{contextInfo}', contextInfo)
            .replace('{type}', alert.type.replace('_', ' '))
            .replace('{priority}', alert.priority)
            .replace('{statusBadges}', statusBadges);
        
        if (includeCheckbox) {
            cardHTML = cardHTML.replace(
                '<div class="alert-card',
                '<div class="alert-card selectable'
            );
        }
        
        return cardHTML;
    }
    
    /**
     * Setup alert selection handlers
     */
    setupAlertSelection() {
        this.container.querySelectorAll('.alert-card.selectable').forEach(card => {
            card.addEventListener('click', (e) => {
                if (!e.target.closest('.alert-action-btn')) {
                    this.toggleAlertSelection(card.dataset.alertId);
                }
            });
            
            // Acknowledge button
            card.querySelector('.acknowledge-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.acknowledgeAlert(card.dataset.alertId);
            });
            
            // Resolve button
            card.querySelector('.resolve-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.resolveAlert(card.dataset.alertId);
            });
        });
    }
    
    /**
     * Toggle alert selection
     */
    toggleAlertSelection(alertId) {
        const card = this.container.querySelector(`[data-alert-id="${alertId}"]`);
        if (this.selectedAlerts.has(alertId)) {
            this.selectedAlerts.delete(alertId);
            card.classList.remove('selected');
        } else {
            this.selectedAlerts.add(alertId);
            card.classList.add('selected');
        }
        
        this.updateBulkActionButtons();
    }
    
    /**
     * Update bulk action button states
     */
    updateBulkActionButtons() {
        const hasSelection = this.selectedAlerts.size > 0;
        document.getElementById('bulk-acknowledge').disabled = !hasSelection;
        document.getElementById('bulk-resolve').disabled = !hasSelection;
    }
    
    /**
     * Acknowledge alert
     */
    acknowledgeAlert(alertId) {
        if (this.alertManager.acknowledgeAlert(alertId)) {
            this.updateCurrentView();
            this.showSuccessMessage('Alert acknowledged');
        }
    }
    
    /**
     * Resolve alert
     */
    resolveAlert(alertId) {
        if (this.alertManager.resolveAlert(alertId)) {
            this.updateCurrentView();
            this.showSuccessMessage('Alert resolved');
        }
    }
    
    /**
     * Bulk action on selected alerts
     */
    bulkAction(action) {
        const alertIds = Array.from(this.selectedAlerts);
        const results = this.alertManager.bulkOperation(alertIds, action);
        
        const successful = results.filter(r => r.success).length;
        this.showSuccessMessage(`${successful} alerts ${action}d`);
        
        this.selectedAlerts.clear();
        this.updateCurrentView();
    }
    
    /**
     * Apply filters to current view
     */
    applyFilters() {
        if (this.currentView === 'active') {
            this.renderActiveAlerts();
        }
    }
    
    /**
     * Show create alert modal
     */
    showCreateAlertModal() {
        const modal = document.getElementById('alert-modal');
        const form = document.getElementById('alert-rule-form');
        
        // Populate form
        form.innerHTML = `
            <div class="form-group">
                <label for="alert-type">Alert Type:</label>
                <select id="alert-type" required>
                    <option value="pid_value">PID Value</option>
                    <option value="system">System</option>
                </select>
            </div>
            
            <div class="form-group">
                <label for="alert-description">Description:</label>
                <input type="text" id="alert-description" required>
            </div>
            
            <div id="pid-specific-fields" class="form-group">
                <label for="pid-code">PID Code:</label>
                <input type="text" id="pid-code" placeholder="e.g., 010C">
                
                <label for="warning-threshold">Warning Threshold:</label>
                <input type="number" id="warning-threshold" step="0.01">
                
                <label for="critical-threshold">Critical Threshold:</label>
                <input type="number" id="critical-threshold" step="0.01">
            </div>
            
            <div class="form-group">
                <label for="alert-priority">Priority:</label>
                <select id="alert-priority">
                    <option value="low">Low</option>
                    <option value="normal" selected>Normal</option>
                    <option value="high">High</option>
                </select>
            </div>
            
            <div class="form-actions">
                <button type="button" id="save-alert-rule" class="primary-btn">Create Alert</button>
                <button type="button" id="cancel-alert-rule" class="secondary-btn">Cancel</button>
            </div>
        `;
        
        // Setup form handlers
        document.getElementById('save-alert-rule').addEventListener('click', () => {
            this.saveAlertRule();
        });
        
        document.getElementById('cancel-alert-rule').addEventListener('click', () => {
            this.hideCreateAlertModal();
        });
        
        modal.style.display = 'block';
    }
    
    /**
     * Hide create alert modal
     */
    hideCreateAlertModal() {
        document.getElementById('alert-modal').style.display = 'none';
    }
    
    /**
     * Save new alert rule
     */
    saveAlertRule() {
        const type = document.getElementById('alert-type').value;
        const description = document.getElementById('alert-description').value;
        const priority = document.getElementById('alert-priority').value;
        
        if (type === 'pid_value') {
            const pidCode = document.getElementById('pid-code').value;
            const warningThreshold = parseFloat(document.getElementById('warning-threshold').value);
            const criticalThreshold = parseFloat(document.getElementById('critical-threshold').value);
            
            if (!pidCode) {
                this.showErrorMessage('PID Code is required');
                return;
            }
            
            this.alertManager.createPIDAlert(pidCode, {
                description: description,
                warningThreshold: warningThreshold || null,
                criticalThreshold: criticalThreshold || null,
                priority: priority
            });
        } else if (type === 'system') {
            this.alertManager.createSystemAlert('custom', {
                description: description,
                priority: priority
            });
        }
        
        this.hideCreateAlertModal();
        this.showSuccessMessage('Alert rule created successfully');
        
        if (this.currentView === 'rules') {
            this.renderAlertRules();
        }
    }
    
    /**
     * Render alert rules
     */
    renderAlertRules() {
        const container = document.getElementById('alert-rules-container');
        if (!container) return;
        
        const rules = Array.from(this.alertManager.alertRules.values());
        
        if (rules.length > 0) {
            container.innerHTML = rules.map(rule => this.createRuleCard(rule)).join('');
        } else {
            container.innerHTML = '<div class="no-rules">No alert rules configured</div>';
        }
    }
    
    /**
     * Create rule card HTML
     */
    createRuleCard(rule) {
        const enabledChecked = rule.enabled ? 'checked' : '';
        const lastTriggered = rule.metadata.lastTriggered ? 
            this.formatTime(rule.metadata.lastTriggered) : 'Never';
        
        let conditionsHTML = '';
        if (rule.type === 'pid_value') {
            conditionsHTML = `
                <div class="condition">
                    PID: ${rule.pidCode}
                    ${rule.thresholds.warning ? `| Warning: ${rule.thresholds.warning}` : ''}
                    ${rule.thresholds.critical ? `| Critical: ${rule.thresholds.critical}` : ''}
                </div>
            `;
        }
        
        return this.templates.alertRule
            .replace('{ruleId}', rule.id)
            .replace(/{ruleId}/g, rule.id)
            .replace('{ruleName}', rule.description)
            .replace('{enabledChecked}', enabledChecked)
            .replace('{description}', rule.description)
            .replace('{conditionsHTML}', conditionsHTML)
            .replace('{triggerCount}', rule.metadata.triggerCount.toString())
            .replace('{lastTriggered}', lastTriggered);
    }
    
    /**
     * Show notification
     */
    showNotification(alert) {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${alert.level}`;
        notification.innerHTML = `
            <div class="notification-content">
                <div class="notification-title">${alert.level.toUpperCase()} Alert</div>
                <div class="notification-message">${alert.message}</div>
                <button class="notification-close">&times;</button>
            </div>
        `;
        
        // Add to page
        document.body.appendChild(notification);
        
        // Auto-remove after timeout
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, this.alertManager.config.notificationTimeout);
        
        // Manual close
        notification.querySelector('.notification-close').addEventListener('click', () => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        });
        
        // Animate in
        setTimeout(() => {
            notification.classList.add('show');
        }, 10);
    }
    
    /**
     * Show success message
     */
    showSuccessMessage(message) {
        this.showMessage(message, 'success');
    }
    
    /**
     * Show error message
     */
    showErrorMessage(message) {
        this.showMessage(message, 'error');
    }
    
    /**
     * Show generic message
     */
    showMessage(message, type = 'info') {
        // Simple toast notification
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.classList.add('show');
        }, 10);
        
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 3000);
    }
    
    /**
     * Format timestamp for display
     */
    formatTime(timestamp) {
        return new Date(timestamp).toLocaleString();
    }
    
    /**
     * Update current view
     */
    updateCurrentView() {
        this.switchView(this.currentView);
    }
    
    /**
     * Start auto-update
     */
    startAutoUpdate() {
        this.updateInterval = setInterval(() => {
            if (this.currentView === 'overview' || this.currentView === 'active') {
                this.updateCurrentView();
            }
        }, this.updateFrequency);
    }
    
    /**
     * Stop auto-update
     */
    stopAutoUpdate() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }
    }
    
    /**
     * Export configuration
     */
    exportConfiguration() {
        const config = this.alertManager.exportConfiguration();
        const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `gaugeforge-alerts-${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        this.showSuccessMessage('Configuration exported');
    }
    
    /**
     * Import configuration
     */
    importConfiguration(file) {
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const config = JSON.parse(e.target.result);
                if (this.alertManager.importConfiguration(config)) {
                    this.showSuccessMessage('Configuration imported successfully');
                    this.updateCurrentView();
                } else {
                    this.showErrorMessage('Failed to import configuration');
                }
            } catch (error) {
                this.showErrorMessage('Invalid configuration file');
            }
        };
        reader.readAsText(file);
    }
    
    /**
     * Cleanup dashboard
     */
    destroy() {
        this.stopAutoUpdate();
        if (this.container) {
            this.container.innerHTML = '';
        }
    }
}

// Export for Node.js and browser environments
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AlertDashboard;
} else if (typeof window !== 'undefined') {
    window.AlertDashboard = AlertDashboard;
}