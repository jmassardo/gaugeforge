/**
 * Diagnostic Dashboard Interface for GaugeForge
 * GUI interface for diagnostic trouble code system
 * 
 * Features:
 * - Real-time DTC scanning and display
 * - Diagnostic trouble code browser
 * - Freeze frame data viewer
 * - Emissions readiness dashboard
 * - Monitor status display
 * - DTC clearing and management
 * - Export diagnostic reports
 * - Diagnostic recommendations
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

class DiagnosticDashboardInterface {
    constructor(dtcSystem) {
        this.dtcSystem = dtcSystem;
        this.isVisible = false;
        this.currentView = 'summary';
        this.autoRefresh = false;
        this.refreshInterval = null;
        this.selectedDTC = null;
        
        this.views = {
            summary: 'Diagnostic Summary',
            dtcs: 'Active DTCs',
            monitors: 'System Monitors', 
            freeze: 'Freeze Frame Data',
            readiness: 'Emissions Readiness',
            reports: 'Diagnostic Reports'
        };
        
        this.init();
    }

    /**
     * Initialize diagnostic dashboard
     */
    init() {
        this.createDashboardHTML();
        this.bindEventListeners();
        this.updateDashboard();
        
        // Listen for diagnostic events
        if (typeof window !== 'undefined') {
            window.addEventListener('gaugeforge:diagnostic', (event) => {
                this.handleDiagnosticEvent(event.detail);
            });
        }
        
        console.log('Diagnostic Dashboard Interface initialized');
    }

    /**
     * Create diagnostic dashboard HTML
     */
    createDashboardHTML() {
        const dashboardHTML = `
            <div id="diagnosticDashboard" class="modal diagnostic-modal">
                <div class="modal-content diagnostic-content">
                    <div class="diagnostic-header">
                        <div class="diagnostic-title">
                            <h2><i class="fas fa-stethoscope"></i> Vehicle Diagnostics</h2>
                            <div class="diagnostic-status">
                                <span id="diagnosticStatusIndicator" class="status-indicator"></span>
                                <span id="diagnosticStatusText">Checking...</span>
                            </div>
                        </div>
                        <div class="diagnostic-controls">
                            <button id="diagnosticRefresh" class="btn btn-primary">
                                <i class="fas fa-sync"></i> Scan Now
                            </button>
                            <button id="diagnosticAutoRefresh" class="btn btn-secondary">
                                <i class="fas fa-play"></i> Auto Refresh
                            </button>
                            <button id="diagnosticClearCodes" class="btn btn-warning">
                                <i class="fas fa-trash"></i> Clear DTCs
                            </button>
                            <button id="diagnosticExport" class="btn btn-info">
                                <i class="fas fa-download"></i> Export Report
                            </button>
                            <span class="close diagnostic-close">&times;</span>
                        </div>
                    </div>

                    <div class="diagnostic-nav">
                        <nav class="diagnostic-tabs">
                            <button class="tab-button active" data-view="summary">
                                <i class="fas fa-chart-pie"></i> Summary
                            </button>
                            <button class="tab-button" data-view="dtcs">
                                <i class="fas fa-exclamation-triangle"></i> DTCs
                                <span id="dtcCountBadge" class="badge">0</span>
                            </button>
                            <button class="tab-button" data-view="monitors">
                                <i class="fas fa-eye"></i> Monitors
                            </button>
                            <button class="tab-button" data-view="freeze">
                                <i class="fas fa-snowflake"></i> Freeze Frames
                            </button>
                            <button class="tab-button" data-view="readiness">
                                <i class="fas fa-leaf"></i> Emissions
                            </button>
                            <button class="tab-button" data-view="reports">
                                <i class="fas fa-file-alt"></i> Reports
                            </button>
                        </nav>
                    </div>

                    <div class="diagnostic-body">
                        <!-- Summary View -->
                        <div id="summaryView" class="diagnostic-view active">
                            <div class="summary-grid">
                                <div class="summary-card">
                                    <div class="card-icon critical">
                                        <i class="fas fa-exclamation-circle"></i>
                                    </div>
                                    <div class="card-content">
                                        <h3 id="criticalDTCCount">0</h3>
                                        <p>Critical DTCs</p>
                                    </div>
                                </div>
                                <div class="summary-card">
                                    <div class="card-icon warning">
                                        <i class="fas fa-exclamation-triangle"></i>
                                    </div>
                                    <div class="card-content">
                                        <h3 id="highDTCCount">0</h3>
                                        <p>High Priority DTCs</p>
                                    </div>
                                </div>
                                <div class="summary-card">
                                    <div class="card-icon info">
                                        <i class="fas fa-info-circle"></i>
                                    </div>
                                    <div class="card-content">
                                        <h3 id="mediumDTCCount">0</h3>
                                        <p>Medium Priority DTCs</p>
                                    </div>
                                </div>
                                <div class="summary-card">
                                    <div class="card-icon success">
                                        <i class="fas fa-leaf"></i>
                                    </div>
                                    <div class="card-content">
                                        <h3 id="emissionsReadiness">0%</h3>
                                        <p>Emissions Readiness</p>
                                    </div>
                                </div>
                            </div>

                            <div class="summary-details">
                                <div class="detail-section">
                                    <h4>System Status</h4>
                                    <div class="system-status" id="systemStatus">
                                        <div class="status-item">
                                            <span class="status-label">Overall Status:</span>
                                            <span id="overallStatus" class="status-value">Healthy</span>
                                        </div>
                                        <div class="status-item">
                                            <span class="status-label">MIL (Check Engine Light):</span>
                                            <span id="milStatus" class="status-value">Off</span>
                                        </div>
                                        <div class="status-item">
                                            <span class="status-label">Last Scan:</span>
                                            <span id="lastScanTime" class="status-value">Never</span>
                                        </div>
                                    </div>
                                </div>

                                <div class="detail-section">
                                    <h4>Quick Recommendations</h4>
                                    <div id="quickRecommendations" class="recommendations-list">
                                        <div class="recommendation-item success">
                                            <i class="fas fa-check-circle"></i>
                                            <span>No immediate action required</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- DTCs View -->
                        <div id="dtcsView" class="diagnostic-view">
                            <div class="dtc-controls">
                                <input type="text" id="dtcSearch" placeholder="Search DTCs..." class="search-input">
                                <select id="dtcFilter" class="filter-select">
                                    <option value="all">All DTCs</option>
                                    <option value="critical">Critical</option>
                                    <option value="high">High Priority</option>
                                    <option value="medium">Medium Priority</option>
                                    <option value="low">Low Priority</option>
                                </select>
                                <select id="dtcSystemFilter" class="filter-select">
                                    <option value="all">All Systems</option>
                                    <option value="engine">Engine</option>
                                    <option value="fuel">Fuel System</option>
                                    <option value="emissions">Emissions</option>
                                    <option value="ignition">Ignition</option>
                                    <option value="transmission">Transmission</option>
                                </select>
                            </div>

                            <div id="dtcsList" class="dtcs-list">
                                <div class="no-dtcs">
                                    <i class="fas fa-check-circle"></i>
                                    <h3>No Active DTCs</h3>
                                    <p>Your vehicle has no diagnostic trouble codes at this time.</p>
                                </div>
                            </div>

                            <div id="dtcDetails" class="dtc-details-panel">
                                <h4>DTC Details</h4>
                                <div class="dtc-detail-content">
                                    <p>Select a DTC to view detailed information</p>
                                </div>
                            </div>
                        </div>

                        <!-- Monitors View -->
                        <div id="monitorsView" class="diagnostic-view">
                            <div class="monitors-grid" id="monitorsGrid">
                                <!-- Monitor cards will be dynamically generated -->
                            </div>
                        </div>

                        <!-- Freeze Frame View -->
                        <div id="freezeView" class="diagnostic-view">
                            <div class="freeze-frame-list" id="freezeFrameList">
                                <!-- Freeze frame data will be dynamically generated -->
                            </div>
                        </div>

                        <!-- Readiness View -->
                        <div id="readinessView" class="diagnostic-view">
                            <div class="readiness-dashboard">
                                <div class="readiness-header">
                                    <h3>Emissions Readiness Status</h3>
                                    <div class="readiness-circle" id="readinessCircle">
                                        <div class="readiness-percentage" id="readinessPercentage">0%</div>
                                    </div>
                                </div>

                                <div class="readiness-details">
                                    <div class="readiness-stats">
                                        <div class="stat-item">
                                            <label>Monitors Ready:</label>
                                            <span id="monitorsReadyCount">0/0</span>
                                        </div>
                                        <div class="stat-item">
                                            <label>Distance Since Codes Cleared:</label>
                                            <span id="distanceSinceCleared">0 km</span>
                                        </div>
                                        <div class="stat-item">
                                            <label>Tests Since Codes Cleared:</label>
                                            <span id="testsSinceCleared">0</span>
                                        </div>
                                        <div class="stat-item">
                                            <label>Warm-ups Since Codes Cleared:</label>
                                            <span id="warmUpsSinceCleared">0</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Reports View -->
                        <div id="reportsView" class="diagnostic-view">
                            <div class="reports-controls">
                                <h3>Diagnostic Reports</h3>
                                <div class="export-options">
                                    <label>Export Format:</label>
                                    <select id="exportFormat">
                                        <option value="json">JSON</option>
                                        <option value="csv">CSV</option>
                                        <option value="txt">Text Report</option>
                                    </select>
                                    <button id="generateReport" class="btn btn-primary">
                                        <i class="fas fa-file-export"></i> Generate Report
                                    </button>
                                </div>
                            </div>

                            <div class="report-preview" id="reportPreview">
                                <h4>Report Preview</h4>
                                <div class="preview-content">
                                    <p>Click "Generate Report" to create a diagnostic report</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Add to DOM
        document.body.insertAdjacentHTML('beforeend', dashboardHTML);
    }

    /**
     * Bind event listeners
     */
    bindEventListeners() {
        // Modal controls
        document.getElementById('diagnosticDashboard').querySelector('.diagnostic-close')
            .addEventListener('click', () => this.hide());

        // Dashboard controls
        document.getElementById('diagnosticRefresh')
            .addEventListener('click', () => this.performScan());
        
        document.getElementById('diagnosticAutoRefresh')
            .addEventListener('click', () => this.toggleAutoRefresh());

        document.getElementById('diagnosticClearCodes')
            .addEventListener('click', () => this.confirmClearCodes());

        document.getElementById('diagnosticExport')
            .addEventListener('click', () => this.exportDiagnosticReport());

        // Tab navigation
        document.querySelectorAll('.tab-button').forEach(button => {
            button.addEventListener('click', (e) => {
                this.switchView(e.target.dataset.view);
            });
        });

        // DTC search and filter
        document.getElementById('dtcSearch')
            .addEventListener('input', (e) => this.filterDTCs());
        
        document.getElementById('dtcFilter')
            .addEventListener('change', (e) => this.filterDTCs());

        document.getElementById('dtcSystemFilter')
            .addEventListener('change', (e) => this.filterDTCs());

        // Reports
        document.getElementById('generateReport')
            .addEventListener('click', () => this.generateReport());

        // Click outside to close
        document.getElementById('diagnosticDashboard')
            .addEventListener('click', (e) => {
                if (e.target.id === 'diagnosticDashboard') {
                    this.hide();
                }
            });
    }

    /**
     * Show diagnostic dashboard
     */
    show() {
        document.getElementById('diagnosticDashboard').style.display = 'block';
        this.isVisible = true;
        this.updateDashboard();
    }

    /**
     * Hide diagnostic dashboard
     */
    hide() {
        document.getElementById('diagnosticDashboard').style.display = 'none';
        this.isVisible = false;
        
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
            this.refreshInterval = null;
            this.autoRefresh = false;
        }
    }

    /**
     * Switch view
     */
    switchView(viewName) {
        if (!this.views[viewName]) return;

        // Update tab buttons
        document.querySelectorAll('.tab-button').forEach(button => {
            button.classList.toggle('active', button.dataset.view === viewName);
        });

        // Update view panels
        document.querySelectorAll('.diagnostic-view').forEach(view => {
            view.classList.toggle('active', view.id === `${viewName}View`);
        });

        this.currentView = viewName;
        this.updateCurrentView();
    }

    /**
     * Update dashboard
     */
    async updateDashboard() {
        if (!this.isVisible) return;

        try {
            const summary = this.dtcSystem.getDiagnosticSummary();
            this.updateSummaryView(summary);
            this.updateDTCsBadge(summary.totalDTCs);
            this.updateStatusIndicator(summary.systemStatus);
            this.updateCurrentView();
        } catch (error) {
            console.error('Failed to update diagnostic dashboard:', error);
            this.showError('Failed to update dashboard');
        }
    }

    /**
     * Update summary view
     */
    updateSummaryView(summary) {
        // Update summary cards
        document.getElementById('criticalDTCCount').textContent = summary.criticalDTCs;
        document.getElementById('highDTCCount').textContent = summary.highDTCs;
        document.getElementById('mediumDTCCount').textContent = summary.mediumDTCs;
        document.getElementById('emissionsReadiness').textContent = `${summary.emissionsReadiness}%`;

        // Update system status
        document.getElementById('overallStatus').textContent = 
            summary.systemStatus.charAt(0).toUpperCase() + summary.systemStatus.slice(1);
        document.getElementById('overallStatus').className = `status-value ${summary.systemStatus}`;

        document.getElementById('milStatus').textContent = summary.milStatus ? 'On' : 'Off';
        document.getElementById('milStatus').className = `status-value ${summary.milStatus ? 'warning' : 'success'}`;

        document.getElementById('lastScanTime').textContent = 
            summary.lastScan ? new Date(summary.lastScan).toLocaleString() : 'Never';

        // Update recommendations
        this.updateQuickRecommendations(summary);
    }

    /**
     * Update quick recommendations
     */
    updateQuickRecommendations(summary) {
        const container = document.getElementById('quickRecommendations');
        container.innerHTML = '';

        if (summary.totalDTCs === 0 && summary.systemStatus === 'healthy') {
            container.innerHTML = `
                <div class="recommendation-item success">
                    <i class="fas fa-check-circle"></i>
                    <span>No immediate action required</span>
                </div>
            `;
            return;
        }

        const report = this.dtcSystem.generateDiagnosticReport();
        report.recommendations.slice(0, 3).forEach(rec => {
            const item = document.createElement('div');
            item.className = `recommendation-item ${rec.priority}`;
            item.innerHTML = `
                <i class="fas fa-${this.getRecommendationIcon(rec.priority)}"></i>
                <span>${rec.action}: ${rec.description}</span>
            `;
            container.appendChild(item);
        });
    }

    /**
     * Get recommendation icon
     */
    getRecommendationIcon(priority) {
        switch (priority) {
            case 'critical': return 'exclamation-circle';
            case 'high': return 'exclamation-triangle';
            case 'medium': return 'info-circle';
            default: return 'check-circle';
        }
    }

    /**
     * Update DTCs badge
     */
    updateDTCsBadge(count) {
        const badge = document.getElementById('dtcCountBadge');
        badge.textContent = count;
        badge.style.display = count > 0 ? 'inline' : 'none';
    }

    /**
     * Update status indicator
     */
    updateStatusIndicator(status) {
        const indicator = document.getElementById('diagnosticStatusIndicator');
        const text = document.getElementById('diagnosticStatusText');
        
        indicator.className = `status-indicator ${status}`;
        
        const statusText = {
            healthy: 'System Healthy',
            attention: 'Needs Attention', 
            warning: 'Warning',
            critical: 'Critical Issues'
        };
        
        text.textContent = statusText[status] || 'Unknown Status';
    }

    /**
     * Update current view
     */
    updateCurrentView() {
        switch (this.currentView) {
            case 'dtcs':
                this.updateDTCsView();
                break;
            case 'monitors':
                this.updateMonitorsView();
                break;
            case 'freeze':
                this.updateFreezeFrameView();
                break;
            case 'readiness':
                this.updateReadinessView();
                break;
        }
    }

    /**
     * Update DTCs view
     */
    updateDTCsView() {
        const container = document.getElementById('dtcsList');
        const activeDTCs = Array.from(this.dtcSystem.activeDTCs.values());

        if (activeDTCs.length === 0) {
            container.innerHTML = `
                <div class="no-dtcs">
                    <i class="fas fa-check-circle"></i>
                    <h3>No Active DTCs</h3>
                    <p>Your vehicle has no diagnostic trouble codes at this time.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = '';
        activeDTCs.forEach(dtc => {
            const dtcCard = this.createDTCCard(dtc);
            container.appendChild(dtcCard);
        });
    }

    /**
     * Create DTC card element
     */
    createDTCCard(dtc) {
        const card = document.createElement('div');
        card.className = `dtc-card severity-${dtc.severity}`;
        card.dataset.dtcCode = dtc.code;
        
        card.innerHTML = `
            <div class="dtc-header">
                <div class="dtc-code">${dtc.code}</div>
                <div class="dtc-severity ${dtc.severity}">${dtc.severity.toUpperCase()}</div>
            </div>
            <div class="dtc-description">${dtc.description}</div>
            <div class="dtc-info">
                <span class="dtc-system">System: ${dtc.system}</span>
                <span class="dtc-detected">Detected: ${new Date(dtc.detectedAt).toLocaleString()}</span>
            </div>
            <div class="dtc-actions">
                <button class="btn-small" onclick="diagnosticDashboard.showDTCDetails('${dtc.code}')">
                    <i class="fas fa-info"></i> Details
                </button>
                ${dtc.freezeFrame ? `
                    <button class="btn-small" onclick="diagnosticDashboard.showFreezeFrame('${dtc.code}')">
                        <i class="fas fa-snowflake"></i> Freeze Frame
                    </button>
                ` : ''}
            </div>
        `;

        return card;
    }

    /**
     * Update monitors view
     */
    updateMonitorsView() {
        const container = document.getElementById('monitorsGrid');
        container.innerHTML = '';

        for (const [name, monitor] of this.dtcSystem.diagnosticMonitors) {
            const monitorCard = this.createMonitorCard(name, monitor);
            container.appendChild(monitorCard);
        }
    }

    /**
     * Create monitor card element
     */
    createMonitorCard(name, monitor) {
        const card = document.createElement('div');
        card.className = `monitor-card ${monitor.status}`;
        
        const statusIcon = {
            ready: 'check-circle',
            not_ready: 'clock',
            error: 'exclamation-circle',
            not_applicable: 'minus-circle'
        };

        card.innerHTML = `
            <div class="monitor-header">
                <i class="fas fa-${statusIcon[monitor.status] || 'question-circle'}"></i>
                <h4>${monitor.name}</h4>
            </div>
            <div class="monitor-status ${monitor.status}">
                ${monitor.status.replace('_', ' ').toUpperCase()}
            </div>
            <div class="monitor-info">
                <div class="monitor-enabled">
                    ${monitor.enabled ? 'Enabled' : 'Disabled'}
                </div>
                <div class="monitor-last-check">
                    Last Check: ${monitor.lastCheck ? 
                        new Date(monitor.lastCheck).toLocaleString() : 'Never'}
                </div>
            </div>
        `;

        return card;
    }

    /**
     * Update freeze frame view
     */
    updateFreezeFrameView() {
        const container = document.getElementById('freezeFrameList');
        const freezeFrames = Array.from(this.dtcSystem.freezeFrameData.values());

        if (freezeFrames.length === 0) {
            container.innerHTML = `
                <div class="no-freeze-frames">
                    <i class="fas fa-snowflake"></i>
                    <h3>No Freeze Frame Data</h3>
                    <p>No freeze frame data is available at this time.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = '';
        freezeFrames.forEach(frame => {
            const frameCard = this.createFreezeFrameCard(frame);
            container.appendChild(frameCard);
        });
    }

    /**
     * Create freeze frame card element
     */
    createFreezeFrameCard(frame) {
        const card = document.createElement('div');
        card.className = 'freeze-frame-card';
        
        card.innerHTML = `
            <div class="freeze-frame-header">
                <h4>DTC: ${frame.dtc}</h4>
                <span class="freeze-frame-timestamp">
                    ${new Date(frame.timestamp).toLocaleString()}
                </span>
            </div>
            <div class="freeze-frame-data">
                ${Object.entries(frame.data).map(([key, value]) => `
                    <div class="data-item">
                        <label>${this.formatParameterName(key)}:</label>
                        <span>${value !== null ? value : 'N/A'}</span>
                    </div>
                `).join('')}
            </div>
        `;

        return card;
    }

    /**
     * Format parameter name for display
     */
    formatParameterName(name) {
        return name.replace(/([A-Z])/g, ' $1')
                  .replace(/^./, str => str.toUpperCase());
    }

    /**
     * Update readiness view
     */
    updateReadinessView() {
        const readiness = this.dtcSystem.emissionsReadiness;
        const percentage = this.dtcSystem.calculateEmissionsReadinessPercentage();

        // Update readiness circle
        document.getElementById('readinessPercentage').textContent = `${percentage}%`;
        const circle = document.getElementById('readinessCircle');
        circle.className = `readiness-circle ${this.getReadinessClass(percentage)}`;

        // Update readiness stats
        document.getElementById('monitorsReadyCount').textContent = 
            `${readiness.monitorsReady}/${readiness.monitorsSupported}`;
        document.getElementById('distanceSinceCleared').textContent = 
            `${readiness.distanceSinceCodesCleared} km`;
        document.getElementById('testsSinceCleared').textContent = 
            readiness.testsSinceCodesCleared;
        document.getElementById('warmUpsSinceCleared').textContent = 
            readiness.warmUpsSinceCodesCleared;
    }

    /**
     * Get readiness class based on percentage
     */
    getReadinessClass(percentage) {
        if (percentage >= 90) return 'excellent';
        if (percentage >= 70) return 'good';
        if (percentage >= 50) return 'fair';
        return 'poor';
    }

    /**
     * Perform diagnostic scan
     */
    async performScan() {
        const button = document.getElementById('diagnosticRefresh');
        const originalText = button.innerHTML;
        
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Scanning...';
        button.disabled = true;

        try {
            await this.dtcSystem.performInitialScan();
            this.updateDashboard();
            this.showSuccess('Diagnostic scan completed successfully');
        } catch (error) {
            console.error('Diagnostic scan failed:', error);
            this.showError('Diagnostic scan failed: ' + error.message);
        } finally {
            button.innerHTML = originalText;
            button.disabled = false;
        }
    }

    /**
     * Toggle auto refresh
     */
    toggleAutoRefresh() {
        const button = document.getElementById('diagnosticAutoRefresh');
        
        if (this.autoRefresh) {
            this.stopAutoRefresh();
            button.innerHTML = '<i class="fas fa-play"></i> Auto Refresh';
            button.classList.remove('active');
        } else {
            this.startAutoRefresh();
            button.innerHTML = '<i class="fas fa-pause"></i> Auto Refresh';
            button.classList.add('active');
        }
    }

    /**
     * Start auto refresh
     */
    startAutoRefresh() {
        this.autoRefresh = true;
        this.refreshInterval = setInterval(() => {
            this.updateDashboard();
        }, 30000); // 30 seconds
    }

    /**
     * Stop auto refresh
     */
    stopAutoRefresh() {
        this.autoRefresh = false;
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
            this.refreshInterval = null;
        }
    }

    /**
     * Confirm clear codes
     */
    confirmClearCodes() {
        if (confirm('Are you sure you want to clear all diagnostic trouble codes? This action cannot be undone.')) {
            this.clearCodes();
        }
    }

    /**
     * Clear diagnostic codes
     */
    async clearCodes() {
        const button = document.getElementById('diagnosticClearCodes');
        const originalText = button.innerHTML;
        
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Clearing...';
        button.disabled = true;

        try {
            await this.dtcSystem.clearDTCs();
            this.updateDashboard();
            this.showSuccess('Diagnostic trouble codes cleared successfully');
        } catch (error) {
            console.error('Failed to clear DTCs:', error);
            this.showError('Failed to clear DTCs: ' + error.message);
        } finally {
            button.innerHTML = originalText;
            button.disabled = false;
        }
    }

    /**
     * Export diagnostic report
     */
    exportDiagnosticReport() {
        try {
            const format = document.getElementById('exportFormat').value || 'json';
            const exportData = this.dtcSystem.exportDiagnosticData(format);
            
            // Create download link
            const blob = new Blob([exportData.data], { type: exportData.mimeType });
            const url = URL.createObjectURL(blob);
            
            const link = document.createElement('a');
            link.href = url;
            link.download = exportData.filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            URL.revokeObjectURL(url);
            this.showSuccess('Diagnostic report exported successfully');
        } catch (error) {
            console.error('Export failed:', error);
            this.showError('Export failed: ' + error.message);
        }
    }

    /**
     * Generate report preview
     */
    generateReport() {
        try {
            const format = document.getElementById('exportFormat').value;
            const report = this.dtcSystem.generateDiagnosticReport();
            const preview = document.getElementById('reportPreview').querySelector('.preview-content');
            
            if (format === 'json') {
                preview.innerHTML = `<pre>${JSON.stringify(report, null, 2)}</pre>`;
            } else if (format === 'txt') {
                const textReport = this.dtcSystem.exportDiagnosticData('txt');
                preview.innerHTML = `<pre>${textReport.data}</pre>`;
            } else {
                preview.innerHTML = `<p>Report preview not available for ${format.toUpperCase()} format</p>`;
            }
        } catch (error) {
            console.error('Failed to generate report preview:', error);
            this.showError('Failed to generate report preview');
        }
    }

    /**
     * Filter DTCs
     */
    filterDTCs() {
        const searchTerm = document.getElementById('dtcSearch').value.toLowerCase();
        const severityFilter = document.getElementById('dtcFilter').value;
        const systemFilter = document.getElementById('dtcSystemFilter').value;
        
        const dtcCards = document.querySelectorAll('.dtc-card');
        
        dtcCards.forEach(card => {
            const code = card.dataset.dtcCode;
            const dtc = this.dtcSystem.activeDTCs.get(code);
            
            if (!dtc) return;
            
            let visible = true;
            
            // Apply search filter
            if (searchTerm && !code.toLowerCase().includes(searchTerm) && 
                !dtc.description.toLowerCase().includes(searchTerm)) {
                visible = false;
            }
            
            // Apply severity filter
            if (severityFilter !== 'all' && dtc.severity !== severityFilter) {
                visible = false;
            }
            
            // Apply system filter
            if (systemFilter !== 'all' && dtc.system !== systemFilter) {
                visible = false;
            }
            
            card.style.display = visible ? 'block' : 'none';
        });
    }

    /**
     * Show DTC details
     */
    showDTCDetails(code) {
        const dtc = this.dtcSystem.activeDTCs.get(code);
        if (!dtc) return;
        
        const detailPanel = document.getElementById('dtcDetails');
        const content = detailPanel.querySelector('.dtc-detail-content');
        
        content.innerHTML = `
            <div class="dtc-detail-header">
                <h4>${dtc.code}</h4>
                <span class="severity-badge ${dtc.severity}">${dtc.severity.toUpperCase()}</span>
            </div>
            <div class="dtc-detail-info">
                <p><strong>Description:</strong> ${dtc.description}</p>
                <p><strong>System:</strong> ${dtc.system}</p>
                <p><strong>Manufacturer:</strong> ${dtc.manufacturer}</p>
                <p><strong>Detected At:</strong> ${new Date(dtc.detectedAt).toLocaleString()}</p>
                <p><strong>Status:</strong> ${dtc.status}</p>
            </div>
            ${dtc.freezeFrame ? `
                <div class="dtc-freeze-frame">
                    <h5>Freeze Frame Data Available</h5>
                    <button class="btn btn-primary" onclick="diagnosticDashboard.showFreezeFrame('${code}')">
                        View Freeze Frame
                    </button>
                </div>
            ` : ''}
        `;
        
        detailPanel.style.display = 'block';
    }

    /**
     * Show freeze frame
     */
    showFreezeFrame(code) {
        this.switchView('freeze');
        // Highlight the specific freeze frame for this DTC
        setTimeout(() => {
            const freezeCards = document.querySelectorAll('.freeze-frame-card');
            freezeCards.forEach(card => {
                const cardDTC = card.querySelector('h4').textContent.replace('DTC: ', '');
                if (cardDTC === code) {
                    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    card.classList.add('highlighted');
                    setTimeout(() => card.classList.remove('highlighted'), 3000);
                }
            });
        }, 100);
    }

    /**
     * Handle diagnostic event
     */
    handleDiagnosticEvent(detail) {
        switch (detail.eventType) {
            case 'scan_completed':
                this.updateDashboard();
                break;
            case 'new_dtcs_detected':
                this.showWarning(`New DTCs detected: ${detail.data.newDTCs.length} codes found`);
                this.updateDashboard();
                break;
            case 'dtcs_cleared':
                this.showSuccess('Diagnostic trouble codes have been cleared');
                this.updateDashboard();
                break;
        }
    }

    /**
     * Show success message
     */
    showSuccess(message) {
        this.showNotification(message, 'success');
    }

    /**
     * Show error message
     */
    showError(message) {
        this.showNotification(message, 'error');
    }

    /**
     * Show warning message
     */
    showWarning(message) {
        this.showNotification(message, 'warning');
    }

    /**
     * Show notification
     */
    showNotification(message, type = 'info') {
        // This could integrate with the main app's notification system
        console.log(`${type.toUpperCase()}: ${message}`);
        
        // Simple toast notification
        const toast = document.createElement('div');
        toast.className = `diagnostic-toast ${type}`;
        toast.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check' : type === 'error' ? 'times' : 'info'}-circle"></i>
            <span>${message}</span>
        `;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.classList.add('show');
        }, 100);
        
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                document.body.removeChild(toast);
            }, 300);
        }, 3000);
    }
}

// Export for use in main application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DiagnosticDashboardInterface;
} else if (typeof window !== 'undefined') {
    window.DiagnosticDashboardInterface = DiagnosticDashboardInterface;
}