/**
 * Performance Dashboard UI Component
 * 
 * Provides a real-time performance monitoring interface for the GaugeForge application.
 * Displays performance metrics, charts, alerts, and system health information.
 * 
 * Features:
 * - Real-time metrics dashboard with live charts
 * - PID query performance tracking
 * - Gauge update performance monitoring
 * - System resource usage display
 * - Performance alerts and notifications
 * - Historical performance trends
 * - Performance report generation
 * - Optimization recommendations
 * 
 * @author GaugeForge Team
 * @version 1.0.0
 */

class PerformanceDashboard {
    constructor(performanceMonitor, parentContainer) {
        this.performanceMonitor = performanceMonitor;
        this.parentContainer = parentContainer;
        this.isVisible = false;
        this.charts = new Map();
        this.updateInterval = null;
        this.alertContainer = null;
        
        // Chart configuration
        this.chartConfig = {
            updateInterval: 1000,  // Update charts every 1 second
            dataPoints: 60,        // Show 60 data points (1 minute at 1s intervals)
            colors: {
                primary: '#007bff',
                success: '#28a745',
                warning: '#ffc107',
                danger: '#dc3545',
                info: '#17a2b8'
            }
        };

        // Initialize dashboard
        this.createDashboard();
        this.setupEventListeners();
        
        console.log('PerformanceDashboard initialized');
    }

    /**
     * Create the main dashboard structure
     */
    createDashboard() {
        // Create main dashboard container
        this.dashboardElement = document.createElement('div');
        this.dashboardElement.className = 'performance-dashboard';
        this.dashboardElement.style.display = 'none';

        // Create dashboard header
        const header = this.createHeader();
        this.dashboardElement.appendChild(header);

        // Create metrics overview
        const overview = this.createMetricsOverview();
        this.dashboardElement.appendChild(overview);

        // Create charts section
        const chartsSection = this.createChartsSection();
        this.dashboardElement.appendChild(chartsSection);

        // Create detailed stats section
        const detailsSection = this.createDetailsSection();
        this.dashboardElement.appendChild(detailsSection);

        // Create alerts section
        const alertsSection = this.createAlertsSection();
        this.dashboardElement.appendChild(alertsSection);

        // Create controls section
        const controlsSection = this.createControlsSection();
        this.dashboardElement.appendChild(controlsSection);

        // Add to parent container
        this.parentContainer.appendChild(this.dashboardElement);
    }

    /**
     * Create dashboard header
     */
    createHeader() {
        const header = document.createElement('div');
        header.className = 'performance-header';
        header.innerHTML = `
            <div class="header-content">
                <h2 class="dashboard-title">
                    <i class="fas fa-tachometer-alt"></i>
                    Performance Monitor
                </h2>
                <div class="header-controls">
                    <button id="perf-toggle-monitoring" class="btn btn-success">
                        <i class="fas fa-play"></i>
                        Start Monitoring
                    </button>
                    <button id="perf-reset-data" class="btn btn-warning">
                        <i class="fas fa-refresh"></i>
                        Reset Data
                    </button>
                    <button id="perf-export-report" class="btn btn-info">
                        <i class="fas fa-download"></i>
                        Export Report
                    </button>
                    <button id="perf-close-dashboard" class="btn btn-secondary">
                        <i class="fas fa-times"></i>
                        Close
                    </button>
                </div>
            </div>
            <div class="monitoring-status">
                <span class="status-indicator" id="perf-status-indicator"></span>
                <span class="status-text" id="perf-status-text">Monitoring Stopped</span>
            </div>
        `;
        return header;
    }

    /**
     * Create metrics overview cards
     */
    createMetricsOverview() {
        const overview = document.createElement('div');
        overview.className = 'metrics-overview';

        const metrics = [
            { key: 'pid_response_time', title: 'PID Response', unit: 'ms', icon: 'clock', color: 'primary' },
            { key: 'pid_success_rate', title: 'Success Rate', unit: '%', icon: 'check-circle', color: 'success' },
            { key: 'gauge_update_rate', title: 'Gauge Updates', unit: '/sec', icon: 'gauge', color: 'info' },
            { key: 'memory_usage', title: 'Memory Usage', unit: 'MB', icon: 'memory', color: 'warning' },
            { key: 'active_gauges', title: 'Active Gauges', unit: '', icon: 'tachometer', color: 'secondary' },
            { key: 'pid_query_rate', title: 'Query Rate', unit: '/sec', icon: 'sync', color: 'primary' }
        ];

        metrics.forEach(metric => {
            const card = document.createElement('div');
            card.className = `metric-card metric-card-${metric.color}`;
            card.innerHTML = `
                <div class="metric-icon">
                    <i class="fas fa-${metric.icon}"></i>
                </div>
                <div class="metric-content">
                    <div class="metric-title">${metric.title}</div>
                    <div class="metric-value" id="metric-${metric.key}">0${metric.unit}</div>
                    <div class="metric-trend" id="trend-${metric.key}">
                        <i class="fas fa-minus"></i>
                        <span>--</span>
                    </div>
                </div>
            `;
            overview.appendChild(card);
        });

        return overview;
    }

    /**
     * Create charts section
     */
    createChartsSection() {
        const section = document.createElement('div');
        section.className = 'charts-section';

        const chartConfigs = [
            { id: 'pid-performance-chart', title: 'PID Performance', metrics: ['pid_response_time', 'pid_success_rate'] },
            { id: 'gauge-performance-chart', title: 'Gauge Performance', metrics: ['gauge_update_rate', 'gauge_render_time'] },
            { id: 'system-resources-chart', title: 'System Resources', metrics: ['memory_usage', 'cpu_usage'] },
            { id: 'communication-chart', title: 'Communication', metrics: ['serial_tx_rate', 'serial_rx_rate'] }
        ];

        chartConfigs.forEach(config => {
            const chartContainer = document.createElement('div');
            chartContainer.className = 'chart-container';
            chartContainer.innerHTML = `
                <h3 class="chart-title">${config.title}</h3>
                <canvas id="${config.id}" class="performance-chart"></canvas>
                <div class="chart-legend" id="${config.id}-legend"></div>
            `;
            section.appendChild(chartContainer);

            // Initialize chart
            this.initializeChart(config.id, config.metrics);
        });

        return section;
    }

    /**
     * Create detailed statistics section
     */
    createDetailsSection() {
        const section = document.createElement('div');
        section.className = 'details-section';
        section.innerHTML = `
            <div class="details-tabs">
                <button class="tab-button active" data-tab="pid-details">PID Statistics</button>
                <button class="tab-button" data-tab="gauge-details">Gauge Statistics</button>
                <button class="tab-button" data-tab="system-details">System Information</button>
            </div>
            <div class="tab-content">
                <div class="tab-pane active" id="pid-details">
                    <div class="stats-table">
                        <table class="table table-striped">
                            <thead>
                                <tr>
                                    <th>PID</th>
                                    <th>Queries</th>
                                    <th>Avg Response</th>
                                    <th>Success Rate</th>
                                    <th>Last Query</th>
                                </tr>
                            </thead>
                            <tbody id="pid-stats-tbody">
                                <tr><td colspan="5" class="text-center">No PID data available</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
                <div class="tab-pane" id="gauge-details">
                    <div class="stats-table">
                        <table class="table table-striped">
                            <thead>
                                <tr>
                                    <th>Gauge ID</th>
                                    <th>Updates</th>
                                    <th>Avg Render Time</th>
                                    <th>Processing Time</th>
                                    <th>Last Update</th>
                                </tr>
                            </thead>
                            <tbody id="gauge-stats-tbody">
                                <tr><td colspan="5" class="text-center">No gauge data available</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
                <div class="tab-pane" id="system-details">
                    <div class="system-info">
                        <div class="info-grid">
                            <div class="info-item">
                                <label>Memory Usage:</label>
                                <span id="system-memory">0 MB</span>
                            </div>
                            <div class="info-item">
                                <label>Render FPS:</label>
                                <span id="system-fps">0 fps</span>
                            </div>
                            <div class="info-item">
                                <label>Event Queue:</label>
                                <span id="system-events">0 events</span>
                            </div>
                            <div class="info-item">
                                <label>Uptime:</label>
                                <span id="system-uptime">0s</span>
                            </div>
                        </div>
                        <div class="recommendations">
                            <h4>Performance Recommendations</h4>
                            <div id="recommendations-list">
                                <p class="text-muted">No recommendations available</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        return section;
    }

    /**
     * Create alerts section
     */
    createAlertsSection() {
        const section = document.createElement('div');
        section.className = 'alerts-section';
        section.innerHTML = `
            <h3 class="section-title">Performance Alerts</h3>
            <div class="alerts-container" id="performance-alerts">
                <div class="no-alerts">
                    <i class="fas fa-check-circle text-success"></i>
                    <p>No performance alerts</p>
                </div>
            </div>
        `;

        this.alertContainer = section.querySelector('#performance-alerts');
        return section;
    }

    /**
     * Create controls section
     */
    createControlsSection() {
        const section = document.createElement('div');
        section.className = 'controls-section';
        section.innerHTML = `
            <div class="controls-grid">
                <div class="control-group">
                    <label for="perf-update-interval">Update Interval (ms):</label>
                    <input type="number" id="perf-update-interval" class="form-control" 
                           value="${this.chartConfig.updateInterval}" min="500" max="10000" step="500">
                </div>
                <div class="control-group">
                    <label for="perf-history-duration">History Duration (minutes):</label>
                    <input type="number" id="perf-history-duration" class="form-control" 
                           value="5" min="1" max="60" step="1">
                </div>
                <div class="control-group">
                    <label for="perf-alert-threshold">Alert Sensitivity:</label>
                    <select id="perf-alert-threshold" class="form-control">
                        <option value="low">Low</option>
                        <option value="medium" selected>Medium</option>
                        <option value="high">High</option>
                    </select>
                </div>
            </div>
        `;

        return section;
    }

    /**
     * Initialize a performance chart
     */
    initializeChart(chartId, metrics) {
        const canvas = document.getElementById(chartId);
        const ctx = canvas.getContext('2d');
        
        // Simple chart implementation (you could use Chart.js for more advanced charts)
        const chart = {
            canvas: canvas,
            ctx: ctx,
            metrics: metrics,
            data: new Map(),
            maxDataPoints: this.chartConfig.dataPoints
        };

        // Initialize data arrays for each metric
        metrics.forEach(metric => {
            chart.data.set(metric, []);
        });

        this.charts.set(chartId, chart);
    }

    /**
     * Update a chart with new data
     */
    updateChart(chartId) {
        if (!this.charts.has(chartId)) return;

        const chart = this.charts.get(chartId);
        const ctx = chart.ctx;
        const canvas = chart.canvas;

        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Get current data for all metrics
        chart.metrics.forEach((metric, index) => {
            const value = this.performanceMonitor.getMetricValue(metric);
            const data = chart.data.get(metric);

            // Add new data point
            data.push(value);
            
            // Keep only the latest data points
            if (data.length > chart.maxDataPoints) {
                data.shift();
            }

            // Draw the line chart
            this.drawLine(ctx, data, canvas, index, chart.metrics.length);
        });

        // Draw chart axes and labels
        this.drawChartAxes(ctx, canvas);
    }

    /**
     * Draw a line on the chart
     */
    drawLine(ctx, data, canvas, colorIndex, totalLines) {
        if (data.length < 2) return;

        const colors = Object.values(this.chartConfig.colors);
        const color = colors[colorIndex % colors.length];
        
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();

        const stepX = canvas.width / (data.length - 1);
        const maxValue = Math.max(...data) || 1;
        const minValue = Math.min(...data) || 0;
        const range = maxValue - minValue || 1;

        data.forEach((value, index) => {
            const x = index * stepX;
            const y = canvas.height - ((value - minValue) / range) * (canvas.height * 0.8);
            
            if (index === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        });

        ctx.stroke();
    }

    /**
     * Draw chart axes and labels
     */
    drawChartAxes(ctx, canvas) {
        ctx.strokeStyle = '#ddd';
        ctx.lineWidth = 1;

        // Draw Y axis
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, canvas.height);
        ctx.stroke();

        // Draw X axis
        ctx.beginPath();
        ctx.moveTo(0, canvas.height);
        ctx.lineTo(canvas.width, canvas.height);
        ctx.stroke();
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        // Toggle monitoring button
        document.addEventListener('click', (e) => {
            if (e.target.closest('#perf-toggle-monitoring')) {
                this.toggleMonitoring();
            } else if (e.target.closest('#perf-reset-data')) {
                this.resetData();
            } else if (e.target.closest('#perf-export-report')) {
                this.exportReport();
            } else if (e.target.closest('#perf-close-dashboard')) {
                this.hide();
            }
        });

        // Tab switching
        document.addEventListener('click', (e) => {
            const tabButton = e.target.closest('.tab-button');
            if (tabButton) {
                this.switchTab(tabButton.dataset.tab);
            }
        });

        // Performance monitor callbacks
        this.performanceMonitor.onAlert((level, key, value, message) => {
            this.showAlert(level, key, value, message);
        });

        // Settings changes
        document.addEventListener('change', (e) => {
            if (e.target.id === 'perf-update-interval') {
                this.updateInterval = parseInt(e.target.value);
                this.restartUpdates();
            }
        });
    }

    /**
     * Show the performance dashboard
     */
    show() {
        this.isVisible = true;
        this.dashboardElement.style.display = 'block';
        this.startUpdates();
        
        // Update monitoring status
        this.updateMonitoringStatus();
    }

    /**
     * Hide the performance dashboard
     */
    hide() {
        this.isVisible = false;
        this.dashboardElement.style.display = 'none';
        this.stopUpdates();
    }

    /**
     * Toggle monitoring on/off
     */
    toggleMonitoring() {
        if (this.performanceMonitor.isMonitoring) {
            this.performanceMonitor.stopMonitoring();
        } else {
            this.performanceMonitor.startMonitoring();
        }
        this.updateMonitoringStatus();
    }

    /**
     * Update monitoring status display
     */
    updateMonitoringStatus() {
        const indicator = document.getElementById('perf-status-indicator');
        const text = document.getElementById('perf-status-text');
        const button = document.getElementById('perf-toggle-monitoring');

        if (this.performanceMonitor.isMonitoring) {
            indicator.className = 'status-indicator status-active';
            text.textContent = 'Monitoring Active';
            button.innerHTML = '<i class="fas fa-stop"></i> Stop Monitoring';
            button.className = 'btn btn-danger';
        } else {
            indicator.className = 'status-indicator status-inactive';
            text.textContent = 'Monitoring Stopped';
            button.innerHTML = '<i class="fas fa-play"></i> Start Monitoring';
            button.className = 'btn btn-success';
        }
    }

    /**
     * Start dashboard updates
     */
    startUpdates() {
        this.stopUpdates(); // Stop any existing updates

        this.updateInterval = setInterval(() => {
            this.updateDashboard();
        }, this.chartConfig.updateInterval);
    }

    /**
     * Stop dashboard updates
     */
    stopUpdates() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }
    }

    /**
     * Restart updates with new interval
     */
    restartUpdates() {
        if (this.isVisible) {
            this.startUpdates();
        }
    }

    /**
     * Update the entire dashboard
     */
    updateDashboard() {
        this.updateMetricCards();
        this.updateCharts();
        this.updateDetailsTables();
        this.updateSystemInfo();
        this.updateRecommendations();
    }

    /**
     * Update metric cards
     */
    updateMetricCards() {
        const metrics = [
            'pid_response_time', 'pid_success_rate', 'gauge_update_rate',
            'memory_usage', 'active_gauges', 'pid_query_rate'
        ];

        metrics.forEach(metricKey => {
            const value = this.performanceMonitor.getMetricValue(metricKey);
            const metric = this.performanceMonitor.metrics.get(metricKey);
            
            const element = document.getElementById(`metric-${metricKey}`);
            if (element && metric) {
                element.textContent = `${this.formatValue(value)}${metric.unit}`;
                
                // Update trend (simplified)
                const trendElement = document.getElementById(`trend-${metricKey}`);
                if (trendElement) {
                    // You could implement actual trend calculation here
                    trendElement.innerHTML = '<i class="fas fa-minus"></i><span>--</span>';
                }
            }
        });
    }

    /**
     * Update all charts
     */
    updateCharts() {
        this.charts.forEach((chart, chartId) => {
            this.updateChart(chartId);
        });
    }

    /**
     * Update details tables
     */
    updateDetailsTables() {
        this.updatePidStatsTable();
        this.updateGaugeStatsTable();
    }

    /**
     * Update PID statistics table
     */
    updatePidStatsTable() {
        const tbody = document.getElementById('pid-stats-tbody');
        if (!tbody) return;

        const pidStats = this.performanceMonitor.getAllPidStats();
        
        if (Object.keys(pidStats).length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center">No PID data available</td></tr>';
            return;
        }

        const rows = Object.entries(pidStats).map(([pid, stats]) => `
            <tr>
                <td>${pid}</td>
                <td>${stats.count}</td>
                <td>${this.formatValue(stats.averageTime)}ms</td>
                <td>${this.formatValue((stats.successCount / stats.count) * 100)}%</td>
                <td>${this.formatTime(stats.lastQuery)}</td>
            </tr>
        `).join('');

        tbody.innerHTML = rows;
    }

    /**
     * Update gauge statistics table
     */
    updateGaugeStatsTable() {
        const tbody = document.getElementById('gauge-stats-tbody');
        if (!tbody) return;

        const gaugeStats = this.performanceMonitor.getAllGaugeStats();
        
        if (Object.keys(gaugeStats).length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center">No gauge data available</td></tr>';
            return;
        }

        const rows = Object.entries(gaugeStats).map(([gaugeId, stats]) => `
            <tr>
                <td>${gaugeId}</td>
                <td>${stats.updateCount}</td>
                <td>${this.formatValue(stats.averageRenderTime)}ms</td>
                <td>${this.formatValue(stats.averageProcessingTime)}ms</td>
                <td>${this.formatTime(stats.lastUpdate)}</td>
            </tr>
        `).join('');

        tbody.innerHTML = rows;
    }

    /**
     * Update system information
     */
    updateSystemInfo() {
        const elements = {
            'system-memory': this.performanceMonitor.getMetricValue('memory_usage') + ' MB',
            'system-fps': this.performanceMonitor.getMetricValue('render_fps') + ' fps',
            'system-events': this.performanceMonitor.getMetricValue('event_queue_size') + ' events',
            'system-uptime': this.formatUptime(Date.now() - (this.performanceMonitor.startTime || Date.now()))
        };

        Object.entries(elements).forEach(([id, value]) => {
            const element = document.getElementById(id);
            if (element) {
                element.textContent = value;
            }
        });
    }

    /**
     * Update recommendations
     */
    updateRecommendations() {
        const recommendations = this.performanceMonitor.generateRecommendations();
        const container = document.getElementById('recommendations-list');
        
        if (!container) return;

        if (recommendations.length === 0) {
            container.innerHTML = '<p class="text-muted">No recommendations available</p>';
            return;
        }

        const items = recommendations.map(rec => `
            <div class="recommendation recommendation-${rec.severity}">
                <i class="fas fa-${this.getRecommendationIcon(rec.severity)}"></i>
                <div class="recommendation-content">
                    <strong>${rec.type.toUpperCase()}:</strong>
                    ${rec.message}
                </div>
            </div>
        `).join('');

        container.innerHTML = items;
    }

    /**
     * Switch between tabs
     */
    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // Update tab content
        document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.remove('active'));
        document.getElementById(tabName).classList.add('active');
    }

    /**
     * Show performance alert
     */
    showAlert(level, key, value, message) {
        const alertElement = document.createElement('div');
        alertElement.className = `alert alert-${level} alert-dismissible fade show`;
        alertElement.innerHTML = `
            <i class="fas fa-${level === 'critical' ? 'exclamation-circle' : 'exclamation-triangle'}"></i>
            <strong>${level.toUpperCase()}:</strong> ${message}
            <button type="button" class="btn-close" onclick="this.parentElement.remove()"></button>
        `;

        // Remove "no alerts" message if present
        const noAlerts = this.alertContainer.querySelector('.no-alerts');
        if (noAlerts) {
            noAlerts.remove();
        }

        this.alertContainer.appendChild(alertElement);

        // Auto-remove after 10 seconds
        setTimeout(() => {
            if (alertElement.parentNode) {
                alertElement.remove();
            }
        }, 10000);
    }

    /**
     * Reset performance data
     */
    resetData() {
        if (confirm('Are you sure you want to reset all performance data?')) {
            this.performanceMonitor.reset();
            this.charts.forEach(chart => {
                chart.data.forEach(data => data.length = 0);
            });
            
            // Clear alerts
            this.alertContainer.innerHTML = `
                <div class="no-alerts">
                    <i class="fas fa-check-circle text-success"></i>
                    <p>No performance alerts</p>
                </div>
            `;
        }
    }

    /**
     * Export performance report
     */
    exportReport() {
        const report = this.performanceMonitor.generateReport();
        const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `gaugeforge-performance-report-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    /**
     * Format numeric values for display
     */
    formatValue(value) {
        if (typeof value !== 'number') return value;
        if (value < 10) return value.toFixed(2);
        if (value < 100) return value.toFixed(1);
        return Math.round(value);
    }

    /**
     * Format time for display
     */
    formatTime(timestamp) {
        if (!timestamp) return 'Never';
        const diff = Date.now() - timestamp;
        if (diff < 1000) return 'Just now';
        if (diff < 60000) return `${Math.round(diff / 1000)}s ago`;
        if (diff < 3600000) return `${Math.round(diff / 60000)}m ago`;
        return new Date(timestamp).toLocaleTimeString();
    }

    /**
     * Format uptime for display
     */
    formatUptime(uptime) {
        if (uptime < 1000) return '0s';
        const seconds = Math.floor(uptime / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        
        if (hours > 0) return `${hours}h ${minutes % 60}m`;
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    }

    /**
     * Get icon for recommendation severity
     */
    getRecommendationIcon(severity) {
        const icons = {
            'critical': 'exclamation-circle',
            'warning': 'exclamation-triangle',
            'info': 'info-circle'
        };
        return icons[severity] || 'info-circle';
    }
}

// Export for Node.js environment (testing)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PerformanceDashboard;
}