/**
 * Alert System Integration for GaugeForge Renderer
 * 
 * Provides a high-level interface for integrating the advanced alert system
 * with the main GaugeForge application interface.
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

class AlertSystemIntegration {
    constructor() {
        this.alertDashboard = null;
        this.isMonitoring = false;
        this.activeAlerts = new Map();
        this.alertHistory = [];
        this.conditions = new Map();
        this.eventListeners = new Map();
        
        // UI Elements
        this.alertButton = null;
        this.alertBadge = null;
        this.alertNotifications = null;
        
        this.init();
    }

    /**
     * Initialize the alert system integration
     */
    init() {
        console.log('🚨 Initializing Alert System Integration...');
        
        this.setupUI();
        this.setupEventListeners();
        this.loadInitialData();
        
        console.log('✅ Alert System Integration initialized');
    }

    /**
     * Setup UI elements for alert system
     */
    setupUI() {
        // Create alert button in navigation
        this.createAlertButton();
        
        // Create alert notifications container
        this.createNotificationsContainer();
        
        // Setup alert dashboard container
        this.setupDashboardContainer();
    }

    /**
     * Create alert button in the navigation
     */
    createAlertButton() {
        let nav = document.querySelector('.nav-tabs') || document.querySelector('.navigation');
        
        // If no navigation found, try to find or create a suitable container
        if (!nav) {
            nav = document.querySelector('.header-content .toolbar');
            if (!nav) {
                // Create a simple navigation container as fallback
                const header = document.querySelector('header') || document.body;
                nav = document.createElement('div');
                nav.className = 'alert-navigation-fallback';
                nav.style.cssText = 'position: fixed; top: 10px; right: 10px; z-index: 9999;';
                header.appendChild(nav);
                console.info('✅ Created fallback navigation for alert button');
            }
        }

        // Create alert button (adjust structure based on container type)
        const isToolbar = nav.classList.contains('toolbar') || nav.classList.contains('alert-navigation-fallback');
        
        if (isToolbar) {
            // Create toolbar-style button
            const alertBtn = document.createElement('button');
            alertBtn.id = 'alertSystemBtn';
            alertBtn.className = 'toolbar-btn alert-system-btn';
            alertBtn.title = 'Alert System';
            alertBtn.innerHTML = `
                🔔 <span class="alert-badge" id="alertBadge" style="display: none;">0</span>
            `;
            nav.appendChild(alertBtn);
            this.alertButton = alertBtn;
        } else {
            // Create nav-tab style button
            const alertTab = document.createElement('li');
            alertTab.className = 'nav-item';
            alertTab.innerHTML = `
                <button class="nav-link alert-system-btn" id="alertSystemBtn" type="button" 
                        title="Alert System" aria-label="Alert System">
                    <i class="fas fa-bell"></i>
                    <span class="alert-badge" id="alertBadge" style="display: none;">0</span>
                    <span class="nav-text d-none d-md-inline">Alerts</span>
                </button>
            `;
            nav.appendChild(alertTab);
            this.alertButton = alertTab.querySelector('button');
        }

        nav.appendChild(alertTab);

        this.alertButton = document.getElementById('alertSystemBtn');
        this.alertBadge = document.getElementById('alertBadge');

        // Add click handler
        this.alertButton.addEventListener('click', () => {
            this.showDashboard();
        });

        // Add monitoring status indicator
        this.updateMonitoringStatus(false);
    }

    /**
     * Create notifications container
     */
    createNotificationsContainer() {
        const container = document.createElement('div');
        container.id = 'alertNotifications';
        container.className = 'alert-notifications-container';
        container.innerHTML = `
            <div class="alert-notifications-wrapper">
                <!-- Visual notifications will be inserted here -->
            </div>
        `;

        // Add to body
        document.body.appendChild(container);
        this.alertNotifications = container.querySelector('.alert-notifications-wrapper');

        // Add styles
        this.addNotificationStyles();
    }

    /**
     * Setup dashboard container
     */
    setupDashboardContainer() {
        // Create dashboard container that will be shown/hidden
        const dashboardContainer = document.createElement('div');
        dashboardContainer.id = 'alertDashboardContainer';
        dashboardContainer.className = 'alert-dashboard-container';
        dashboardContainer.style.display = 'none';
        
        document.body.appendChild(dashboardContainer);
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        if (!window.gaugeForgeAPI?.on) {
            console.warn('GaugeForge API not available for alert events');
            return;
        }

        // Alert triggered
        window.gaugeForgeAPI.on.alertTriggered((alert) => {
            this.handleAlertTriggered(alert);
        });

        // Alert acknowledged
        window.gaugeForgeAPI.on.alertAcknowledged((alert) => {
            this.handleAlertAcknowledged(alert);
        });

        // Alert resolved
        window.gaugeForgeAPI.on.alertResolved((alert) => {
            this.handleAlertResolved(alert);
        });

        // Monitoring status changed
        window.gaugeForgeAPI.on.alertMonitoringStatus((status) => {
            this.updateMonitoringStatus(status.active);
        });

        // Show dashboard request
        window.gaugeForgeAPI.on.showAlertDashboard(() => {
            this.showDashboard();
        });
    }

    /**
     * Load initial alert data
     */
    async loadInitialData() {
        try {
            // Load conditions
            const conditionsResult = await window.gaugeForgeAPI.alerts.getConditions();
            if (conditionsResult.success) {
                this.conditions.clear();
                conditionsResult.conditions.forEach(condition => {
                    this.conditions.set(condition.id, condition);
                });
            }

            // Load active alerts
            const activeResult = await window.gaugeForgeAPI.alerts.getActiveAlerts();
            if (activeResult.success) {
                this.activeAlerts.clear();
                activeResult.activeAlerts.forEach(alert => {
                    this.activeAlerts.set(alert.id, alert);
                });
                this.updateAlertBadge();
            }

            // Load alert history
            const historyResult = await window.gaugeForgeAPI.alerts.getAlertHistory({ limit: 50 });
            if (historyResult.success) {
                this.alertHistory = historyResult.history;
            }

        } catch (error) {
            console.error('Failed to load initial alert data:', error);
        }
    }

    /**
     * Handle alert triggered event
     */
    handleAlertTriggered(alert) {
        console.log('🚨 Alert triggered:', alert.name);
        
        // Add to active alerts
        this.activeAlerts.set(alert.id, alert);
        this.updateAlertBadge();
        
        // Show visual notification
        this.showVisualNotification(alert);
        
        // Update dashboard if open
        if (this.alertDashboard && this.alertDashboard.isVisible) {
            this.alertDashboard.refresh();
        }
    }

    /**
     * Handle alert acknowledged event
     */
    handleAlertAcknowledged(alert) {
        console.log('✅ Alert acknowledged:', alert.name);
        
        // Update active alert
        if (this.activeAlerts.has(alert.id)) {
            this.activeAlerts.set(alert.id, alert);
        }
        
        // Update dashboard if open
        if (this.alertDashboard && this.alertDashboard.isVisible) {
            this.alertDashboard.refresh();
        }
    }

    /**
     * Handle alert resolved event
     */
    handleAlertResolved(alert) {
        console.log('✅ Alert resolved:', alert.name);
        
        // Remove from active alerts
        this.activeAlerts.delete(alert.id);
        this.updateAlertBadge();
        
        // Add to history
        this.alertHistory.unshift(alert);
        if (this.alertHistory.length > 100) {
            this.alertHistory = this.alertHistory.slice(0, 100);
        }
        
        // Update dashboard if open
        if (this.alertDashboard && this.alertDashboard.isVisible) {
            this.alertDashboard.refresh();
        }
    }

    /**
     * Update monitoring status
     */
    updateMonitoringStatus(isActive) {
        this.isMonitoring = isActive;
        
        if (this.alertButton) {
            if (isActive) {
                this.alertButton.classList.add('monitoring-active');
                this.alertButton.title = 'Alert System (Monitoring Active)';
            } else {
                this.alertButton.classList.remove('monitoring-active');
                this.alertButton.title = 'Alert System (Monitoring Stopped)';
            }
        }
    }

    /**
     * Update alert badge with current count
     */
    updateAlertBadge() {
        const count = this.activeAlerts.size;
        
        if (this.alertBadge) {
            if (count > 0) {
                this.alertBadge.textContent = count;
                this.alertBadge.style.display = 'block';
                this.alertButton.classList.add('has-alerts');
            } else {
                this.alertBadge.style.display = 'none';
                this.alertButton.classList.remove('has-alerts');
            }
        }
    }

    /**
     * Show visual notification
     */
    showVisualNotification(alert) {
        if (!this.alertNotifications) return;

        const notification = document.createElement('div');
        notification.className = `alert-notification severity-${alert.severity}`;
        notification.innerHTML = `
            <div class="notification-header">
                <i class="fas fa-${this.getSeverityIcon(alert.severity)}"></i>
                <strong>${alert.name}</strong>
                <button class="close-btn" aria-label="Close">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="notification-body">
                ${alert.message}
            </div>
            <div class="notification-footer">
                <small>${new Date(alert.triggeredAt).toLocaleTimeString()}</small>
                <div class="notification-actions">
                    <button class="btn btn-sm btn-outline-primary acknowledge-btn">
                        Acknowledge
                    </button>
                </div>
            </div>
        `;

        // Add event listeners
        const closeBtn = notification.querySelector('.close-btn');
        const acknowledgeBtn = notification.querySelector('.acknowledge-btn');

        closeBtn.addEventListener('click', () => {
            this.hideNotification(notification);
        });

        acknowledgeBtn.addEventListener('click', async () => {
            await this.acknowledgeAlert(alert.id);
            this.hideNotification(notification);
        });

        // Add to container
        this.alertNotifications.appendChild(notification);

        // Auto-hide after delay (except critical alerts)
        if (alert.severity !== 'critical') {
            setTimeout(() => {
                if (notification.parentNode) {
                    this.hideNotification(notification);
                }
            }, 5000);
        }

        // Animate in
        setTimeout(() => {
            notification.classList.add('show');
        }, 10);
    }

    /**
     * Hide notification
     */
    hideNotification(notification) {
        notification.classList.add('hiding');
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }

    /**
     * Get severity icon
     */
    getSeverityIcon(severity) {
        const icons = {
            info: 'info-circle',
            warning: 'exclamation-triangle',
            critical: 'exclamation-circle',
            error: 'times-circle'
        };
        return icons[severity] || 'bell';
    }

    /**
     * Show alert dashboard
     */
    async showDashboard() {
        try {
            if (!this.alertDashboard) {
                // Dynamically import alert dashboard if not already loaded
                const { AlertDashboard } = await import('./modules/alert-dashboard.js');
                
                const container = document.getElementById('alertDashboardContainer');
                this.alertDashboard = new AlertDashboard(null, container);
                this.alertDashboard.initialize();
            }

            // Show dashboard
            const container = document.getElementById('alertDashboardContainer');
            if (container) {
                container.style.display = 'block';
                this.alertDashboard.show();
                this.alertDashboard.refresh();
            }

        } catch (error) {
            console.error('Failed to show alert dashboard:', error);
            
            // Fallback: request dashboard from main process
            await window.gaugeForgeAPI.alerts.showDashboard();
        }
    }

    /**
     * Hide alert dashboard
     */
    hideDashboard() {
        if (this.alertDashboard) {
            this.alertDashboard.hide();
        }

        const container = document.getElementById('alertDashboardContainer');
        if (container) {
            container.style.display = 'none';
        }
    }

    /**
     * Start alert monitoring
     */
    async startMonitoring() {
        try {
            const result = await window.gaugeForgeAPI.alerts.startMonitoring();
            if (result.success) {
                console.log('✅ Alert monitoring started');
                return true;
            }
        } catch (error) {
            console.error('Failed to start alert monitoring:', error);
        }
        return false;
    }

    /**
     * Stop alert monitoring
     */
    async stopMonitoring() {
        try {
            const result = await window.gaugeForgeAPI.alerts.stopMonitoring();
            if (result.success) {
                console.log('⏹️ Alert monitoring stopped');
                return true;
            }
        } catch (error) {
            console.error('Failed to stop alert monitoring:', error);
        }
        return false;
    }

    /**
     * Acknowledge alert
     */
    async acknowledgeAlert(alertId, user = 'user') {
        try {
            const result = await window.gaugeForgeAPI.alerts.acknowledgeAlert(alertId, user);
            return result.success;
        } catch (error) {
            console.error('Failed to acknowledge alert:', error);
            return false;
        }
    }

    /**
     * Resolve alert
     */
    async resolveAlert(alertId) {
        try {
            const result = await window.gaugeForgeAPI.alerts.resolveAlert(alertId);
            return result.success;
        } catch (error) {
            console.error('Failed to resolve alert:', error);
            return false;
        }
    }

    /**
     * Create alert condition
     */
    async createCondition(conditionConfig) {
        try {
            const result = await window.gaugeForgeAPI.alerts.createCondition(conditionConfig);
            if (result.success) {
                await this.loadInitialData(); // Refresh data
                return result.conditionId;
            }
        } catch (error) {
            console.error('Failed to create alert condition:', error);
        }
        return null;
    }

    /**
     * Get statistics
     */
    async getStatistics() {
        try {
            const result = await window.gaugeForgeAPI.alerts.getStatistics();
            if (result.success) {
                return result.statistics;
            }
        } catch (error) {
            console.error('Failed to get alert statistics:', error);
        }
        return null;
    }

    /**
     * Add notification styles
     */
    addNotificationStyles() {
        if (document.getElementById('alertNotificationStyles')) return;

        const style = document.createElement('style');
        style.id = 'alertNotificationStyles';
        style.textContent = `
            .alert-notifications-container {
                position: fixed;
                top: 20px;
                right: 20px;
                z-index: 10000;
                pointer-events: none;
            }

            .alert-notifications-wrapper {
                display: flex;
                flex-direction: column;
                gap: 10px;
            }

            .alert-notification {
                background: white;
                border-radius: 8px;
                box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
                min-width: 350px;
                max-width: 400px;
                opacity: 0;
                transform: translateX(100%);
                transition: all 0.3s ease;
                pointer-events: auto;
                border-left: 4px solid;
                overflow: hidden;
            }

            .alert-notification.show {
                opacity: 1;
                transform: translateX(0);
            }

            .alert-notification.hiding {
                opacity: 0;
                transform: translateX(100%);
            }

            .alert-notification.severity-info {
                border-left-color: #17a2b8;
            }

            .alert-notification.severity-warning {
                border-left-color: #ffc107;
            }

            .alert-notification.severity-critical {
                border-left-color: #dc3545;
            }

            .alert-notification.severity-error {
                border-left-color: #dc3545;
            }

            .notification-header {
                padding: 12px 16px 8px;
                display: flex;
                align-items: center;
                gap: 8px;
                font-weight: 600;
                color: #495057;
            }

            .notification-header i {
                font-size: 16px;
            }

            .notification-header .close-btn {
                margin-left: auto;
                background: none;
                border: none;
                color: #6c757d;
                cursor: pointer;
                padding: 4px;
                border-radius: 4px;
                transition: background-color 0.2s;
            }

            .notification-header .close-btn:hover {
                background-color: #f8f9fa;
                color: #495057;
            }

            .notification-body {
                padding: 0 16px;
                color: #6c757d;
                line-height: 1.4;
            }

            .notification-footer {
                padding: 8px 16px 12px;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }

            .notification-footer small {
                color: #adb5bd;
                font-size: 11px;
            }

            .notification-actions {
                display: flex;
                gap: 8px;
            }

            .acknowledge-btn {
                font-size: 11px;
                padding: 4px 8px;
            }

            .alert-system-btn {
                position: relative;
            }

            .alert-system-btn.monitoring-active::after {
                content: '';
                position: absolute;
                top: 5px;
                right: 5px;
                width: 8px;
                height: 8px;
                background: #28a745;
                border-radius: 50%;
                border: 2px solid white;
            }

            .alert-system-btn.has-alerts {
                color: #dc3545 !important;
            }

            .alert-badge {
                position: absolute;
                top: -5px;
                right: -5px;
                background: #dc3545;
                color: white;
                border-radius: 10px;
                padding: 2px 6px;
                font-size: 10px;
                font-weight: bold;
                min-width: 18px;
                text-align: center;
            }

            .alert-dashboard-container {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                z-index: 9999;
                background: rgba(0, 0, 0, 0.8);
            }
        `;

        document.head.appendChild(style);
    }

    /**
     * Clean up resources
     */
    destroy() {
        if (this.alertDashboard) {
            this.alertDashboard.destroy();
        }

        // Remove UI elements
        const alertBtn = document.getElementById('alertSystemBtn');
        if (alertBtn) {
            alertBtn.parentElement.remove();
        }

        const notificationsContainer = document.getElementById('alertNotifications');
        if (notificationsContainer) {
            notificationsContainer.remove();
        }

        const dashboardContainer = document.getElementById('alertDashboardContainer');
        if (dashboardContainer) {
            dashboardContainer.remove();
        }

        const styles = document.getElementById('alertNotificationStyles');
        if (styles) {
            styles.remove();
        }
    }
}

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.alertSystemIntegration = new AlertSystemIntegration();
    });
} else {
    window.alertSystemIntegration = new AlertSystemIntegration();
}

// Export for manual initialization if needed
window.AlertSystemIntegration = AlertSystemIntegration;