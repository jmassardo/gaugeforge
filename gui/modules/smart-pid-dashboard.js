/**
 * Smart PID Management Dashboard for GaugeForge
 * Interactive dashboard interface for the Smart PID Management System
 * 
 * Features:
 * - Real-time PID discovery and monitoring
 * - Interactive batch operation controls
 * - Performance analytics and optimization insights
 * - Conditional PID activation interface
 * - Machine learning insights and recommendations
 * - Auto-discovery progress visualization
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

class SmartPIDDashboard {
    constructor(smartPIDSystem) {
        this.smartPIDSystem = smartPIDSystem;
        this.dashboardContainer = null;
        this.activeCharts = new Map();
        this.updateInterval = null;
        this.isVisible = false;
        
        // Dashboard state
        this.state = {
            selectedTab: 'overview',
            discoveryInProgress: false,
            autoRefresh: true,
            refreshInterval: 1000,
            selectedPIDGroup: null,
            performanceTimeframe: '1h'
        };
        
        // Initialize dashboard
        this.initializeDashboard();
        this.setupEventListeners();
    }

    /**
     * Initialize dashboard interface
     */
    initializeDashboard() {
        this.createDashboardHTML();
        this.setupTabNavigation();
        this.initializeCharts();
        console.log('Smart PID Dashboard initialized');
    }

    /**
     * Create main dashboard HTML structure
     */
    createDashboardHTML() {
        const dashboardHTML = `
            <div id="smart-pid-dashboard" class="smart-pid-dashboard" style="display: none;">
                <div class="dashboard-header">
                    <h2>
                        <i class="fas fa-microchip"></i>
                        Smart PID Management System
                        <span class="system-status" id="pid-system-status">ACTIVE</span>
                    </h2>
                    <div class="dashboard-controls">
                        <button id="refresh-dashboard" class="btn btn-sm btn-outline-secondary">
                            <i class="fas fa-sync-alt"></i> Refresh
                        </button>
                        <button id="export-pid-data" class="btn btn-sm btn-outline-info">
                            <i class="fas fa-download"></i> Export
                        </button>
                        <button id="close-pid-dashboard" class="btn btn-sm btn-outline-danger">
                            <i class="fas fa-times"></i> Close
                        </button>
                    </div>
                </div>

                <div class="dashboard-tabs">
                    <nav class="nav nav-tabs" id="pid-dashboard-tabs">
                        <a class="nav-link active" data-tab="overview" href="#overview">
                            <i class="fas fa-tachometer-alt"></i> Overview
                        </a>
                        <a class="nav-link" data-tab="discovery" href="#discovery">
                            <i class="fas fa-search"></i> Auto-Discovery
                        </a>
                        <a class="nav-link" data-tab="batching" href="#batching">
                            <i class="fas fa-layer-group"></i> Batch Operations
                        </a>
                        <a class="nav-link" data-tab="performance" href="#performance">
                            <i class="fas fa-chart-line"></i> Performance
                        </a>
                        <a class="nav-link" data-tab="conditions" href="#conditions">
                            <i class="fas fa-code-branch"></i> Conditions
                        </a>
                        <a class="nav-link" data-tab="ml" href="#ml">
                            <i class="fas fa-brain"></i> Machine Learning
                        </a>
                    </nav>
                </div>

                <div class="dashboard-content">
                    <!-- Overview Tab -->
                    <div class="tab-content active" id="overview-tab">
                        <div class="row">
                            <div class="col-md-3">
                                <div class="metric-card">
                                    <div class="metric-header">
                                        <i class="fas fa-database text-primary"></i>
                                        <span>Total PIDs</span>
                                    </div>
                                    <div class="metric-value" id="total-pids-count">--</div>
                                    <div class="metric-trend" id="total-pids-trend"></div>
                                </div>
                            </div>
                            <div class="col-md-3">
                                <div class="metric-card">
                                    <div class="metric-header">
                                        <i class="fas fa-play-circle text-success"></i>
                                        <span>Active PIDs</span>
                                    </div>
                                    <div class="metric-value" id="active-pids-count">--</div>
                                    <div class="metric-trend" id="active-pids-trend"></div>
                                </div>
                            </div>
                            <div class="col-md-3">
                                <div class="metric-card">
                                    <div class="metric-header">
                                        <i class="fas fa-check-circle text-success"></i>
                                        <span>Success Rate</span>
                                    </div>
                                    <div class="metric-value" id="success-rate-value">--</div>
                                    <div class="metric-trend" id="success-rate-trend"></div>
                                </div>
                            </div>
                            <div class="col-md-3">
                                <div class="metric-card">
                                    <div class="metric-header">
                                        <i class="fas fa-clock text-warning"></i>
                                        <span>Avg Response Time</span>
                                    </div>
                                    <div class="metric-value" id="avg-response-time">--</div>
                                    <div class="metric-trend" id="response-time-trend"></div>
                                </div>
                            </div>
                        </div>

                        <div class="row mt-4">
                            <div class="col-md-8">
                                <div class="chart-container">
                                    <h4>PID Activity Overview</h4>
                                    <canvas id="pid-activity-chart"></canvas>
                                </div>
                            </div>
                            <div class="col-md-4">
                                <div class="pid-categories">
                                    <h4>PID Categories</h4>
                                    <div id="pid-category-list" class="category-list"></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Discovery Tab -->
                    <div class="tab-content" id="discovery-tab">
                        <div class="discovery-controls mb-4">
                            <div class="row">
                                <div class="col-md-6">
                                    <div class="form-group">
                                        <label>Vehicle Information</label>
                                        <div class="row">
                                            <div class="col-sm-6">
                                                <input type="text" class="form-control" id="vehicle-vin" placeholder="VIN">
                                            </div>
                                            <div class="col-sm-6">
                                                <select class="form-control" id="vehicle-manufacturer">
                                                    <option value="">Select Manufacturer</option>
                                                    <option value="GM">General Motors</option>
                                                    <option value="Ford">Ford</option>
                                                    <option value="Toyota">Toyota</option>
                                                    <option value="Honda">Honda</option>
                                                    <option value="BMW">BMW</option>
                                                    <option value="Volkswagen">Volkswagen</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-md-6">
                                    <div class="form-group">
                                        <label>Discovery Options</label>
                                        <div class="form-check">
                                            <input class="form-check-input" type="checkbox" id="include-manufacturer-pids" checked>
                                            <label class="form-check-label">Include Manufacturer PIDs</label>
                                        </div>
                                        <div class="form-check">
                                            <input class="form-check-input" type="checkbox" id="adaptive-scanning" checked>
                                            <label class="form-check-label">Adaptive Scanning</label>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <button id="start-discovery" class="btn btn-primary">
                                <i class="fas fa-search"></i> Start Auto-Discovery
                            </button>
                            <button id="stop-discovery" class="btn btn-outline-secondary" disabled>
                                <i class="fas fa-stop"></i> Stop Discovery
                            </button>
                        </div>

                        <div class="discovery-progress" id="discovery-progress" style="display: none;">
                            <h4>Discovery Progress</h4>
                            <div class="progress mb-3">
                                <div class="progress-bar progress-bar-striped progress-bar-animated" 
                                     id="discovery-progress-bar" style="width: 0%">0%</div>
                            </div>
                            <div class="discovery-status" id="discovery-status">
                                <span class="status-phase">Initializing...</span>
                                <span class="status-details"></span>
                            </div>
                        </div>

                        <div class="discovery-results mt-4">
                            <div class="row">
                                <div class="col-md-6">
                                    <div class="results-section">
                                        <h4>Discovered PIDs</h4>
                                        <div id="discovered-pids-list" class="pid-list"></div>
                                    </div>
                                </div>
                                <div class="col-md-6">
                                    <div class="results-section">
                                        <h4>Recommendations</h4>
                                        <div id="discovery-recommendations" class="recommendations-list"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Batch Operations Tab -->
                    <div class="tab-content" id="batching-tab">
                        <div class="batch-overview mb-4">
                            <h4>Active Batch Operations</h4>
                            <div class="batch-metrics row">
                                <div class="col-md-3">
                                    <div class="metric-card small">
                                        <div class="metric-header">Active Batches</div>
                                        <div class="metric-value" id="active-batches-count">--</div>
                                    </div>
                                </div>
                                <div class="col-md-3">
                                    <div class="metric-card small">
                                        <div class="metric-header">Batch Efficiency</div>
                                        <div class="metric-value" id="batch-efficiency">--</div>
                                    </div>
                                </div>
                                <div class="col-md-3">
                                    <div class="metric-card small">
                                        <div class="metric-header">Processing Rate</div>
                                        <div class="metric-value" id="processing-rate">--</div>
                                    </div>
                                </div>
                                <div class="col-md-3">
                                    <div class="metric-card small">
                                        <div class="metric-header">Queue Length</div>
                                        <div class="metric-value" id="batch-queue-length">--</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="batch-groups">
                            <h4>Batch Groups</h4>
                            <div id="batch-groups-list" class="batch-groups-container"></div>
                        </div>

                        <div class="batch-configuration mt-4">
                            <h4>Batch Configuration</h4>
                            <form id="batch-config-form">
                                <div class="row">
                                    <div class="col-md-4">
                                        <div class="form-group">
                                            <label>Default Batch Size</label>
                                            <input type="number" class="form-control" id="default-batch-size" 
                                                   min="1" max="16" value="8">
                                        </div>
                                    </div>
                                    <div class="col-md-4">
                                        <div class="form-group">
                                            <label>Batch Timeout (ms)</label>
                                            <input type="number" class="form-control" id="batch-timeout" 
                                                   min="50" max="1000" value="100">
                                        </div>
                                    </div>
                                    <div class="col-md-4">
                                        <div class="form-group">
                                            <label>Adaptive Optimization</label>
                                            <select class="form-control" id="adaptive-optimization">
                                                <option value="enabled">Enabled</option>
                                                <option value="disabled">Disabled</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                                <button type="submit" class="btn btn-primary">Apply Configuration</button>
                            </form>
                        </div>
                    </div>

                    <!-- Performance Tab -->
                    <div class="tab-content" id="performance-tab">
                        <div class="performance-controls mb-4">
                            <div class="btn-group" role="group">
                                <button type="button" class="btn btn-outline-primary active" data-timeframe="1h">1 Hour</button>
                                <button type="button" class="btn btn-outline-primary" data-timeframe="6h">6 Hours</button>
                                <button type="button" class="btn btn-outline-primary" data-timeframe="24h">24 Hours</button>
                                <button type="button" class="btn btn-outline-primary" data-timeframe="7d">7 Days</button>
                            </div>
                            <button class="btn btn-outline-secondary ms-3" id="export-performance-data">
                                <i class="fas fa-download"></i> Export Data
                            </button>
                        </div>

                        <div class="row">
                            <div class="col-md-6">
                                <div class="chart-container">
                                    <h4>Response Time Trends</h4>
                                    <canvas id="response-time-chart"></canvas>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="chart-container">
                                    <h4>Success Rate Trends</h4>
                                    <canvas id="success-rate-chart"></canvas>
                                </div>
                            </div>
                        </div>

                        <div class="row mt-4">
                            <div class="col-md-12">
                                <div class="performance-table">
                                    <h4>PID Performance Details</h4>
                                    <table class="table table-striped" id="pid-performance-table">
                                        <thead>
                                            <tr>
                                                <th>PID Code</th>
                                                <th>Name</th>
                                                <th>Success Rate</th>
                                                <th>Avg Response Time</th>
                                                <th>Reliability</th>
                                                <th>Last Used</th>
                                                <th>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody></tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Conditions Tab -->
                    <div class="tab-content" id="conditions-tab">
                        <div class="conditions-overview mb-4">
                            <h4>Condition Engine Status</h4>
                            <div class="condition-metrics row">
                                <div class="col-md-4">
                                    <div class="metric-card small">
                                        <div class="metric-header">Active Conditions</div>
                                        <div class="metric-value" id="active-conditions-count">--</div>
                                    </div>
                                </div>
                                <div class="col-md-4">
                                    <div class="metric-card small">
                                        <div class="metric-header">Last Evaluation</div>
                                        <div class="metric-value" id="last-condition-evaluation">--</div>
                                    </div>
                                </div>
                                <div class="col-md-4">
                                    <div class="metric-card small">
                                        <div class="metric-header">Conditional PIDs</div>
                                        <div class="metric-value" id="conditional-pids-count">--</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="conditions-list">
                            <h4>Condition Status</h4>
                            <div id="conditions-status-list" class="conditions-container"></div>
                        </div>

                        <div class="conditional-pids mt-4">
                            <h4>Conditional PID Activation</h4>
                            <div id="conditional-pids-list" class="conditional-pids-container"></div>
                        </div>
                    </div>

                    <!-- Machine Learning Tab -->
                    <div class="tab-content" id="ml-tab">
                        <div class="ml-overview mb-4">
                            <h4>Machine Learning Engine</h4>
                            <div class="ml-status">
                                <span class="status-indicator" id="ml-status-indicator"></span>
                                <span id="ml-status-text">Disabled</span>
                                <button class="btn btn-sm btn-outline-primary ms-3" id="toggle-ml-engine">
                                    Enable ML Engine
                                </button>
                            </div>
                        </div>

                        <div class="ml-metrics row mb-4">
                            <div class="col-md-3">
                                <div class="metric-card small">
                                    <div class="metric-header">Training Data Points</div>
                                    <div class="metric-value" id="ml-training-data-count">--</div>
                                </div>
                            </div>
                            <div class="col-md-3">
                                <div class="metric-card small">
                                    <div class="metric-header">PID Relevance Accuracy</div>
                                    <div class="metric-value" id="ml-pid-accuracy">--</div>
                                </div>
                            </div>
                            <div class="col-md-3">
                                <div class="metric-card small">
                                    <div class="metric-header">Response Time Accuracy</div>
                                    <div class="metric-value" id="ml-response-accuracy">--</div>
                                </div>
                            </div>
                            <div class="col-md-3">
                                <div class="metric-card small">
                                    <div class="metric-header">Error Prediction Accuracy</div>
                                    <div class="metric-value" id="ml-error-accuracy">--</div>
                                </div>
                            </div>
                        </div>

                        <div class="ml-predictions">
                            <h4>ML Predictions & Recommendations</h4>
                            <div id="ml-predictions-list" class="predictions-container"></div>
                        </div>

                        <div class="ml-model-training mt-4">
                            <h4>Model Training</h4>
                            <button class="btn btn-primary" id="retrain-models">
                                <i class="fas fa-cogs"></i> Retrain Models
                            </button>
                            <button class="btn btn-outline-secondary ms-2" id="export-training-data">
                                <i class="fas fa-download"></i> Export Training Data
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Inject dashboard into page
        if (!document.getElementById('smart-pid-dashboard')) {
            document.body.insertAdjacentHTML('beforeend', dashboardHTML);
        }
        
        this.dashboardContainer = document.getElementById('smart-pid-dashboard');
    }

    /**
     * Setup tab navigation
     */
    setupTabNavigation() {
        const tabLinks = document.querySelectorAll('#pid-dashboard-tabs .nav-link');
        const tabContents = document.querySelectorAll('.tab-content');

        tabLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                
                // Remove active class from all tabs and contents
                tabLinks.forEach(l => l.classList.remove('active'));
                tabContents.forEach(c => c.classList.remove('active'));
                
                // Add active class to clicked tab
                link.classList.add('active');
                
                // Show corresponding content
                const tabId = link.dataset.tab + '-tab';
                const tabContent = document.getElementById(tabId);
                if (tabContent) {
                    tabContent.classList.add('active');
                    this.state.selectedTab = link.dataset.tab;
                    this.onTabChanged(link.dataset.tab);
                }
            });
        });
    }

    /**
     * Initialize charts using Chart.js
     */
    initializeCharts() {
        // PID Activity Chart
        const activityCtx = document.getElementById('pid-activity-chart');
        if (activityCtx) {
            this.activeCharts.set('activity', new Chart(activityCtx, {
                type: 'line',
                data: {
                    labels: [],
                    datasets: [{
                        label: 'Active PIDs',
                        data: [],
                        borderColor: 'rgb(75, 192, 192)',
                        tension: 0.1
                    }, {
                        label: 'Success Rate',
                        data: [],
                        borderColor: 'rgb(54, 162, 235)',
                        tension: 0.1,
                        yAxisID: 'y1'
                    }]
                },
                options: {
                    responsive: true,
                    scales: {
                        y: {
                            beginAtZero: true,
                            position: 'left',
                        },
                        y1: {
                            type: 'linear',
                            display: true,
                            position: 'right',
                            grid: {
                                drawOnChartArea: false,
                            },
                            max: 1.0
                        }
                    }
                }
            }));
        }

        // Response Time Chart
        const responseTimeCtx = document.getElementById('response-time-chart');
        if (responseTimeCtx) {
            this.activeCharts.set('responseTime', new Chart(responseTimeCtx, {
                type: 'line',
                data: {
                    labels: [],
                    datasets: [{
                        label: 'Average Response Time (ms)',
                        data: [],
                        borderColor: 'rgb(255, 99, 132)',
                        tension: 0.1
                    }]
                },
                options: {
                    responsive: true,
                    scales: {
                        y: {
                            beginAtZero: true
                        }
                    }
                }
            }));
        }

        // Success Rate Chart
        const successRateCtx = document.getElementById('success-rate-chart');
        if (successRateCtx) {
            this.activeCharts.set('successRate', new Chart(successRateCtx, {
                type: 'doughnut',
                data: {
                    labels: ['Success', 'Errors'],
                    datasets: [{
                        data: [90, 10],
                        backgroundColor: [
                            'rgb(75, 192, 192)',
                            'rgb(255, 99, 132)'
                        ]
                    }]
                },
                options: {
                    responsive: true
                }
            }));
        }

        console.log('Dashboard charts initialized');
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Dashboard controls
        document.getElementById('close-pid-dashboard')?.addEventListener('click', () => {
            this.hide();
        });

        document.getElementById('refresh-dashboard')?.addEventListener('click', () => {
            this.refreshDashboard();
        });

        document.getElementById('export-pid-data')?.addEventListener('click', () => {
            this.exportPIDData();
        });

        // Discovery controls
        document.getElementById('start-discovery')?.addEventListener('click', () => {
            this.startDiscovery();
        });

        document.getElementById('stop-discovery')?.addEventListener('click', () => {
            this.stopDiscovery();
        });

        // Batch configuration
        document.getElementById('batch-config-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.updateBatchConfiguration();
        });

        // Performance timeframe controls
        document.querySelectorAll('[data-timeframe]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('[data-timeframe]').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.state.performanceTimeframe = e.target.dataset.timeframe;
                this.updatePerformanceCharts();
            });
        });

        // ML Engine controls
        document.getElementById('toggle-ml-engine')?.addEventListener('click', () => {
            this.toggleMLEngine();
        });

        document.getElementById('retrain-models')?.addEventListener('click', () => {
            this.retrainMLModels();
        });

        // Smart PID System events
        window.addEventListener('gaugeforge:smart_pid', (e) => {
            this.handleSmartPIDEvent(e.detail);
        });

        console.log('Dashboard event listeners set up');
    }

    /**
     * Handle events from Smart PID System
     */
    handleSmartPIDEvent(eventDetail) {
        const { event, data } = eventDetail;

        switch (event) {
            case 'systemInitialized':
                this.updateSystemStatus('ACTIVE');
                break;
            case 'discoveryStarted':
                this.onDiscoveryStarted(data);
                break;
            case 'discoveryProgress':
                this.updateDiscoveryProgress(data);
                break;
            case 'discoveryCompleted':
                this.onDiscoveryCompleted(data);
                break;
            case 'batchProcessingStarted':
                this.updateBatchingTab(data);
                break;
            case 'performanceUpdate':
                this.updatePerformanceMetrics(data);
                break;
            case 'mlAccuracyUpdate':
                this.updateMLMetrics(data);
                break;
        }
    }

    /**
     * Show dashboard
     */
    show() {
        if (this.dashboardContainer) {
            this.dashboardContainer.style.display = 'block';
            this.isVisible = true;
            this.startAutoRefresh();
            this.refreshDashboard();
            console.log('Smart PID Dashboard shown');
        }
    }

    /**
     * Hide dashboard
     */
    hide() {
        if (this.dashboardContainer) {
            this.dashboardContainer.style.display = 'none';
            this.isVisible = false;
            this.stopAutoRefresh();
            console.log('Smart PID Dashboard hidden');
        }
    }

    /**
     * Start auto refresh
     */
    startAutoRefresh() {
        if (this.state.autoRefresh && !this.updateInterval) {
            this.updateInterval = setInterval(() => {
                this.refreshDashboard();
            }, this.state.refreshInterval);
        }
    }

    /**
     * Stop auto refresh
     */
    stopAutoRefresh() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }
    }

    /**
     * Refresh dashboard data
     */
    refreshDashboard() {
        if (!this.isVisible) return;

        const summary = this.smartPIDSystem.getPerformanceSummary();
        this.updateOverviewTab(summary);
        
        if (this.state.selectedTab === 'performance') {
            this.updatePerformanceTab(summary);
        }
        
        if (this.state.selectedTab === 'conditions') {
            this.updateConditionsTab(summary);
        }
        
        if (this.state.selectedTab === 'ml') {
            this.updateMLTab(summary);
        }
    }

    /**
     * Update overview tab
     */
    updateOverviewTab(summary) {
        // Update metric cards
        document.getElementById('total-pids-count').textContent = 
            this.smartPIDSystem.pidDatabase.size;
        document.getElementById('active-pids-count').textContent = 
            summary.overview.activePIDs || 0;
        document.getElementById('success-rate-value').textContent = 
            (summary.overview.successRate * 100).toFixed(1) + '%';
        document.getElementById('avg-response-time').textContent = 
            summary.overview.avgResponseTime?.toFixed(0) + 'ms' || '--';

        // Update system status
        this.updateSystemStatus('ACTIVE');

        // Update PID categories
        this.updatePIDCategories();

        // Update activity chart
        this.updateActivityChart(summary);
    }

    /**
     * Update PID categories display
     */
    updatePIDCategories() {
        const categoryContainer = document.getElementById('pid-category-list');
        if (!categoryContainer) return;

        const categories = new Map();
        
        // Count PIDs by category
        for (const [pidCode, pidData] of this.smartPIDSystem.pidDatabase) {
            const category = pidData.category || 'Unknown';
            if (!categories.has(category)) {
                categories.set(category, { count: 0, active: 0 });
            }
            categories.get(category).count++;
            
            if (this.smartPIDSystem.activePIDs.has(pidCode)) {
                categories.get(category).active++;
            }
        }

        // Generate category HTML
        let categoryHTML = '';
        for (const [category, stats] of categories) {
            const percentage = stats.count > 0 ? (stats.active / stats.count * 100).toFixed(0) : 0;
            categoryHTML += `
                <div class="category-item">
                    <div class="category-header">
                        <span class="category-name">${category}</span>
                        <span class="category-count">${stats.active}/${stats.count}</span>
                    </div>
                    <div class="category-progress">
                        <div class="progress-bar" style="width: ${percentage}%"></div>
                    </div>
                </div>
            `;
        }

        categoryContainer.innerHTML = categoryHTML;
    }

    /**
     * Update activity chart
     */
    updateActivityChart(summary) {
        const chart = this.activeCharts.get('activity');
        if (!chart) return;

        const now = new Date().toLocaleTimeString();
        
        // Add new data point
        chart.data.labels.push(now);
        chart.data.datasets[0].data.push(summary.overview.activePIDs);
        chart.data.datasets[1].data.push(summary.overview.successRate);

        // Keep only last 20 data points
        if (chart.data.labels.length > 20) {
            chart.data.labels.shift();
            chart.data.datasets.forEach(dataset => dataset.data.shift());
        }

        chart.update('none'); // Update without animation for better performance
    }

    /**
     * Handle tab change events
     */
    onTabChanged(tabName) {
        console.log(`Switched to ${tabName} tab`);
        
        // Refresh data for the new tab
        switch (tabName) {
            case 'discovery':
                this.updateDiscoveryTab();
                break;
            case 'batching':
                this.updateBatchingTab();
                break;
            case 'performance':
                this.updatePerformanceTab();
                break;
            case 'conditions':
                this.updateConditionsTab();
                break;
            case 'ml':
                this.updateMLTab();
                break;
        }
    }

    /**
     * Update discovery tab
     */
    updateDiscoveryTab() {
        // Update discovery status and results
        const discoveredPIDsContainer = document.getElementById('discovered-pids-list');
        if (discoveredPIDsContainer) {
            let html = '';
            for (const pidCode of this.smartPIDSystem.autoDiscovery.discoveredPIDs) {
                const pidData = this.smartPIDSystem.pidDatabase.get(pidCode);
                html += `
                    <div class="pid-item">
                        <div class="pid-code">${pidCode}</div>
                        <div class="pid-name">${pidData?.name || 'Unknown'}</div>
                        <div class="pid-type">${pidData?.type || 'standard'}</div>
                    </div>
                `;
            }
            discoveredPIDsContainer.innerHTML = html || '<div class="no-data">No PIDs discovered yet</div>';
        }
    }

    /**
     * Update batching tab
     */
    updateBatchingTab(data) {
        const summary = data || this.smartPIDSystem.getPerformanceSummary();
        
        // Update batch metrics
        document.getElementById('active-batches-count').textContent = summary.batches?.length || 0;
        document.getElementById('batch-efficiency').textContent = 
            ((summary.overview.successRate || 0) * 100).toFixed(1) + '%';
        
        // Update batch groups display
        const batchGroupsContainer = document.getElementById('batch-groups-list');
        if (batchGroupsContainer && summary.batches) {
            let html = '';
            for (const batch of summary.batches) {
                html += `
                    <div class="batch-group-card">
                        <div class="batch-group-header">
                            <h5>${batch.group} Priority</h5>
                            <span class="pid-count">${batch.pidCount} PIDs</span>
                        </div>
                        <div class="batch-group-metrics">
                            <div class="metric">
                                <label>Interval:</label>
                                <span>${batch.interval}ms</span>
                            </div>
                            <div class="metric">
                                <label>Success Rate:</label>
                                <span>${(batch.successRate * 100).toFixed(1)}%</span>
                            </div>
                            <div class="metric">
                                <label>Avg Response:</label>
                                <span>${batch.avgResponseTime?.toFixed(0) || 0}ms</span>
                            </div>
                        </div>
                    </div>
                `;
            }
            batchGroupsContainer.innerHTML = html || '<div class="no-data">No active batch groups</div>';
        }
    }

    /**
     * Update performance tab
     */
    updatePerformanceTab(summary) {
        if (!summary) {
            summary = this.smartPIDSystem.getPerformanceSummary();
        }

        // Update performance table
        const tableBody = document.querySelector('#pid-performance-table tbody');
        if (tableBody) {
            let html = '';
            for (const [pidCode, performance] of this.smartPIDSystem.pidPerformance) {
                const pidData = this.smartPIDSystem.pidDatabase.get(pidCode);
                const successRate = (performance.reliability * 100).toFixed(1);
                const lastUsed = performance.lastSuccess ? 
                    new Date(performance.lastSuccess).toLocaleString() : 'Never';
                
                html += `
                    <tr>
                        <td><code>${pidCode}</code></td>
                        <td>${pidData?.name || 'Unknown'}</td>
                        <td>
                            <span class="badge ${successRate > 90 ? 'bg-success' : successRate > 70 ? 'bg-warning' : 'bg-danger'}">
                                ${successRate}%
                            </span>
                        </td>
                        <td>${performance.avgResponseTime?.toFixed(0) || 0}ms</td>
                        <td>
                            <div class="reliability-bar">
                                <div class="reliability-fill" style="width: ${performance.reliability * 100}%"></div>
                            </div>
                        </td>
                        <td>${lastUsed}</td>
                        <td>
                            <button class="btn btn-sm btn-outline-primary" onclick="viewPIDDetails('${pidCode}')">
                                <i class="fas fa-eye"></i>
                            </button>
                        </td>
                    </tr>
                `;
            }
            tableBody.innerHTML = html || '<tr><td colspan="7" class="text-center">No performance data available</td></tr>';
        }
    }

    /**
     * Update conditions tab
     */
    updateConditionsTab(summary) {
        if (!summary) {
            summary = this.smartPIDSystem.getPerformanceSummary();
        }

        // Update condition metrics
        document.getElementById('active-conditions-count').textContent = 
            summary.conditions?.activeConditions || 0;
        document.getElementById('last-condition-evaluation').textContent = 
            summary.conditions?.lastEvaluation ? 
                new Date(summary.conditions.lastEvaluation).toLocaleTimeString() : 'Never';

        // Update conditions status
        const conditionsContainer = document.getElementById('conditions-status-list');
        if (conditionsContainer && summary.conditions?.evaluationResults) {
            let html = '';
            for (const [conditionId, result] of Object.entries(summary.conditions.evaluationResults)) {
                const condition = this.smartPIDSystem.conditionEngine.activeConditions.get(conditionId);
                html += `
                    <div class="condition-item">
                        <div class="condition-header">
                            <span class="condition-name">${conditionId}</span>
                            <span class="condition-status ${result ? 'active' : 'inactive'}">
                                ${result ? 'TRUE' : 'FALSE'}
                            </span>
                        </div>
                        <div class="condition-dependencies">
                            Dependencies: ${condition?.dependencies?.join(', ') || 'None'}
                        </div>
                    </div>
                `;
            }
            conditionsContainer.innerHTML = html || '<div class="no-data">No conditions evaluated</div>';
        }
    }

    /**
     * Update ML tab
     */
    updateMLTab(summary) {
        if (!summary) {
            summary = this.smartPIDSystem.getPerformanceSummary();
        }

        // Update ML status
        const isEnabled = this.smartPIDSystem.mlEngine.enabled;
        document.getElementById('ml-status-indicator').className = 
            `status-indicator ${isEnabled ? 'active' : 'inactive'}`;
        document.getElementById('ml-status-text').textContent = 
            isEnabled ? 'Enabled' : 'Disabled';
        document.getElementById('toggle-ml-engine').textContent = 
            isEnabled ? 'Disable ML Engine' : 'Enable ML Engine';

        // Update ML metrics
        if (summary.ml) {
            document.getElementById('ml-training-data-count').textContent = 
                summary.ml.trainingDataSize || 0;
            document.getElementById('ml-pid-accuracy').textContent = 
                (summary.ml.accuracy?.pidRelevance * 100).toFixed(1) + '%' || '--';
            document.getElementById('ml-response-accuracy').textContent = 
                (summary.ml.accuracy?.responseTime * 100).toFixed(1) + '%' || '--';
            document.getElementById('ml-error-accuracy').textContent = 
                (summary.ml.accuracy?.errorPrediction * 100).toFixed(1) + '%' || '--';
        }
    }

    /**
     * Start PID discovery
     */
    async startDiscovery() {
        const vehicleVin = document.getElementById('vehicle-vin').value;
        const vehicleManufacturer = document.getElementById('vehicle-manufacturer').value;
        const includeManufacturerPIDs = document.getElementById('include-manufacturer-pids').checked;
        const adaptiveScanning = document.getElementById('adaptive-scanning').checked;

        const vehicleInfo = vehicleVin ? { vin: vehicleVin, manufacturer: vehicleManufacturer } : null;
        const options = {
            includeManufacturerPIDs,
            adaptiveScanning
        };

        try {
            document.getElementById('start-discovery').disabled = true;
            document.getElementById('stop-discovery').disabled = false;
            document.getElementById('discovery-progress').style.display = 'block';
            
            this.state.discoveryInProgress = true;
            
            await this.smartPIDSystem.startAutoDiscovery(vehicleInfo, options);
            
        } catch (error) {
            console.error('Discovery failed:', error);
            alert('Discovery failed: ' + error.message);
        } finally {
            document.getElementById('start-discovery').disabled = false;
            document.getElementById('stop-discovery').disabled = true;
            this.state.discoveryInProgress = false;
        }
    }

    /**
     * Stop PID discovery
     */
    stopDiscovery() {
        this.smartPIDSystem.autoDiscovery.isActive = false;
        this.state.discoveryInProgress = false;
        
        document.getElementById('start-discovery').disabled = false;
        document.getElementById('stop-discovery').disabled = true;
        document.getElementById('discovery-progress').style.display = 'none';
    }

    /**
     * Handle discovery started event
     */
    onDiscoveryStarted(data) {
        const statusElement = document.getElementById('discovery-status');
        if (statusElement) {
            statusElement.querySelector('.status-phase').textContent = `Phase: ${data.phase}`;
            statusElement.querySelector('.status-details').textContent = 
                data.vehicleInfo ? `Vehicle: ${data.vehicleInfo.manufacturer || 'Unknown'}` : '';
        }
    }

    /**
     * Update discovery progress
     */
    updateDiscoveryProgress(data) {
        const progressBar = document.getElementById('discovery-progress-bar');
        const statusElement = document.getElementById('discovery-status');
        
        if (progressBar) {
            progressBar.style.width = data.progress + '%';
            progressBar.textContent = data.progress.toFixed(0) + '%';
        }
        
        if (statusElement) {
            statusElement.querySelector('.status-phase').textContent = `Phase: ${data.phase}`;
        }
    }

    /**
     * Handle discovery completed event
     */
    onDiscoveryCompleted(data) {
        document.getElementById('discovery-progress').style.display = 'none';
        
        // Update recommendations
        const recommendationsContainer = document.getElementById('discovery-recommendations');
        if (recommendationsContainer && data.recommendations) {
            let html = '';
            for (const recommendation of data.recommendations) {
                html += `
                    <div class="recommendation-item ${recommendation.priority}">
                        <div class="recommendation-header">
                            <i class="fas fa-lightbulb"></i>
                            <span>${recommendation.message}</span>
                        </div>
                        <div class="recommendation-type">${recommendation.type}</div>
                    </div>
                `;
            }
            recommendationsContainer.innerHTML = html || '<div class="no-data">No recommendations available</div>';
        }
        
        // Refresh discovery tab
        this.updateDiscoveryTab();
        
        console.log('Discovery completed:', data);
    }

    /**
     * Update batch configuration
     */
    updateBatchConfiguration() {
        const batchSize = parseInt(document.getElementById('default-batch-size').value);
        const timeout = parseInt(document.getElementById('batch-timeout').value);
        const adaptiveOptimization = document.getElementById('adaptive-optimization').value === 'enabled';

        // Update smart PID system configuration
        this.smartPIDSystem.batchProcessor.batchSize = batchSize;
        this.smartPIDSystem.batchProcessor.batchTimeout = timeout;
        this.smartPIDSystem.optimizer.adaptiveInterval = adaptiveOptimization;

        console.log('Batch configuration updated:', { batchSize, timeout, adaptiveOptimization });
        alert('Batch configuration updated successfully');
    }

    /**
     * Toggle ML engine
     */
    toggleMLEngine() {
        this.smartPIDSystem.mlEngine.enabled = !this.smartPIDSystem.mlEngine.enabled;
        this.updateMLTab();
        
        console.log('ML Engine toggled:', this.smartPIDSystem.mlEngine.enabled);
    }

    /**
     * Retrain ML models
     */
    retrainMLModels() {
        if (!this.smartPIDSystem.mlEngine.enabled) {
            alert('ML Engine must be enabled to retrain models');
            return;
        }

        // Simulate model retraining
        console.log('Retraining ML models...');
        alert('ML model retraining started. This may take a few minutes.');
    }

    /**
     * Export PID data
     */
    exportPIDData() {
        const summary = this.smartPIDSystem.getPerformanceSummary();
        const exportData = {
            timestamp: new Date().toISOString(),
            systemStatus: 'ACTIVE',
            performance: summary,
            pidDatabase: Object.fromEntries(this.smartPIDSystem.pidDatabase),
            pidPerformance: Object.fromEntries(this.smartPIDSystem.pidPerformance),
            discoveredPIDs: Array.from(this.smartPIDSystem.autoDiscovery.discoveredPIDs)
        };

        const dataStr = JSON.stringify(exportData, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
        
        const exportFileDefaultName = `gaugeforge-pid-data-${new Date().toISOString().split('T')[0]}.json`;
        
        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();

        console.log('PID data exported');
    }

    /**
     * Update system status display
     */
    updateSystemStatus(status) {
        const statusElement = document.getElementById('pid-system-status');
        if (statusElement) {
            statusElement.textContent = status;
            statusElement.className = `system-status ${status.toLowerCase()}`;
        }
    }

    /**
     * Cleanup dashboard resources
     */
    destroy() {
        this.stopAutoRefresh();
        
        // Destroy charts
        for (const chart of this.activeCharts.values()) {
            chart.destroy();
        }
        this.activeCharts.clear();
        
        // Remove dashboard from DOM
        if (this.dashboardContainer) {
            this.dashboardContainer.remove();
        }
        
        console.log('Smart PID Dashboard destroyed');
    }
}

// Export for use in main application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SmartPIDDashboard;
} else if (typeof window !== 'undefined') {
    window.SmartPIDDashboard = SmartPIDDashboard;
}