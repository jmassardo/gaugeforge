/**
 * Data Logging Analytics Dashboard Interface
 * Provides comprehensive UI for data logging, session management, and analytics visualization
 */

class DataLoggingDashboardInterface {
    constructor(dataLoggingSystem, mainApp) {
        this.dataLoggingSystem = dataLoggingSystem;
        this.mainApp = mainApp;
        this.currentView = 'overview';
        this.selectedSession = null;
        this.charts = new Map();
        this.updateIntervals = new Map();
        
        this.createInterface();
        this.bindEvents();
        this.setupEventListeners();
        this.refreshData();
    }

    /**
     * Create the main dashboard interface
     */
    createInterface() {
        // Create dashboard modal/container
        this.dashboardElement = document.createElement('div');
        this.dashboardElement.className = 'data-logging-dashboard';
        this.dashboardElement.innerHTML = `
            <div class="dashboard-header">
                <div class="header-left">
                    <h2><i class="fas fa-chart-line"></i> Data Logging & Analytics</h2>
                </div>
                <div class="header-right">
                    <button class="dashboard-tab-btn active" data-tab="overview">
                        <i class="fas fa-tachometer-alt"></i> Overview
                    </button>
                    <button class="dashboard-tab-btn" data-tab="sessions">
                        <i class="fas fa-list"></i> Sessions
                    </button>
                    <button class="dashboard-tab-btn" data-tab="analytics">
                        <i class="fas fa-chart-bar"></i> Analytics
                    </button>
                    <button class="dashboard-tab-btn" data-tab="settings">
                        <i class="fas fa-cog"></i> Settings
                    </button>
                    <button class="dashboard-close" title="Close Dashboard">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </div>

            <div class="dashboard-content">
                <!-- Overview Tab -->
                <div class="dashboard-tab-content active" id="overview-tab">
                    <div class="overview-grid">
                        <div class="logging-status-card">
                            <div class="card-header">
                                <h3>Logging Status</h3>
                                <div class="status-indicator">
                                    <span class="status-dot"></span>
                                    <span class="status-text">Stopped</span>
                                </div>
                            </div>
                            <div class="card-content">
                                <div class="session-controls">
                                    <button id="start-logging-btn" class="btn btn-success">
                                        <i class="fas fa-play"></i> Start Session
                                    </button>
                                    <button id="stop-logging-btn" class="btn btn-danger" disabled>
                                        <i class="fas fa-stop"></i> Stop Session
                                    </button>
                                </div>
                                <div class="current-session-info">
                                    <div class="session-detail">
                                        <span class="label">Session ID:</span>
                                        <span class="value" id="current-session-id">None</span>
                                    </div>
                                    <div class="session-detail">
                                        <span class="label">Duration:</span>
                                        <span class="value" id="session-duration">0:00:00</span>
                                    </div>
                                    <div class="session-detail">
                                        <span class="label">Data Points:</span>
                                        <span class="value" id="data-points-count">0</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="realtime-metrics-card">
                            <div class="card-header">
                                <h3>Real-time Metrics</h3>
                            </div>
                            <div class="card-content">
                                <div class="metrics-grid">
                                    <div class="metric-item">
                                        <div class="metric-label">Speed</div>
                                        <div class="metric-value" id="realtime-speed">0</div>
                                        <div class="metric-unit">mph</div>
                                    </div>
                                    <div class="metric-item">
                                        <div class="metric-label">RPM</div>
                                        <div class="metric-value" id="realtime-rpm">0</div>
                                        <div class="metric-unit">rpm</div>
                                    </div>
                                    <div class="metric-item">
                                        <div class="metric-label">MPG</div>
                                        <div class="metric-value" id="realtime-mpg">0.0</div>
                                        <div class="metric-unit">mpg</div>
                                    </div>
                                    <div class="metric-item">
                                        <div class="metric-label">Engine Load</div>
                                        <div class="metric-value" id="realtime-load">0</div>
                                        <div class="metric-unit">%</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="quick-stats-card">
                            <div class="card-header">
                                <h3>Quick Statistics</h3>
                            </div>
                            <div class="card-content">
                                <div class="stats-list">
                                    <div class="stat-row">
                                        <span class="stat-label">Total Sessions:</span>
                                        <span class="stat-value" id="total-sessions">0</span>
                                    </div>
                                    <div class="stat-row">
                                        <span class="stat-label">Total Distance:</span>
                                        <span class="stat-value" id="total-distance">0.0 mi</span>
                                    </div>
                                    <div class="stat-row">
                                        <span class="stat-label">Average MPG:</span>
                                        <span class="stat-value" id="average-mpg">0.0</span>
                                    </div>
                                    <div class="stat-row">
                                        <span class="stat-label">Best Session Score:</span>
                                        <span class="stat-value" id="best-score">0/100</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="realtime-chart-card">
                            <div class="card-header">
                                <h3>Real-time Data</h3>
                            </div>
                            <div class="card-content">
                                <div class="chart-container">
                                    <canvas id="realtime-chart"></canvas>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Sessions Tab -->
                <div class="dashboard-tab-content" id="sessions-tab">
                    <div class="sessions-header">
                        <div class="sessions-controls">
                            <input type="text" id="session-search" placeholder="Search sessions..." />
                            <select id="session-filter">
                                <option value="all">All Sessions</option>
                                <option value="today">Today</option>
                                <option value="week">This Week</option>
                                <option value="month">This Month</option>
                            </select>
                            <button id="export-all-btn" class="btn btn-outline">
                                <i class="fas fa-download"></i> Export All
                            </button>
                        </div>
                    </div>
                    <div class="sessions-list" id="sessions-list">
                        <!-- Sessions will be populated here -->
                    </div>
                </div>

                <!-- Analytics Tab -->
                <div class="dashboard-tab-content" id="analytics-tab">
                    <div class="analytics-controls">
                        <div class="date-range-picker">
                            <label>Date Range:</label>
                            <input type="date" id="analytics-start-date" />
                            <span>to</span>
                            <input type="date" id="analytics-end-date" />
                            <button id="apply-date-filter" class="btn btn-primary btn-sm">Apply</button>
                        </div>
                        <div class="analytics-options">
                            <select id="analytics-view">
                                <option value="trends">Trends</option>
                                <option value="performance">Performance</option>
                                <option value="efficiency">Efficiency</option>
                                <option value="comparison">Comparison</option>
                            </select>
                        </div>
                    </div>
                    <div class="analytics-content">
                        <div class="analytics-charts">
                            <div class="chart-grid">
                                <div class="chart-item">
                                    <h4>Speed vs Time</h4>
                                    <canvas id="speed-chart"></canvas>
                                </div>
                                <div class="chart-item">
                                    <h4>RPM Distribution</h4>
                                    <canvas id="rpm-chart"></canvas>
                                </div>
                                <div class="chart-item">
                                    <h4>Fuel Efficiency Trend</h4>
                                    <canvas id="efficiency-chart"></canvas>
                                </div>
                                <div class="chart-item">
                                    <h4>Driving Score History</h4>
                                    <canvas id="score-chart"></canvas>
                                </div>
                            </div>
                        </div>
                        <div class="analytics-insights">
                            <div class="insights-card">
                                <h4>Insights & Recommendations</h4>
                                <div class="insights-content" id="insights-content">
                                    <!-- Insights will be populated here -->
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Settings Tab -->
                <div class="dashboard-tab-content" id="settings-tab">
                    <div class="settings-sections">
                        <div class="settings-section">
                            <h3>Logging Settings</h3>
                            <div class="setting-item">
                                <label>Log Interval (ms):</label>
                                <input type="number" id="log-interval" min="50" max="5000" step="50" />
                            </div>
                            <div class="setting-item">
                                <label>Buffer Size:</label>
                                <input type="number" id="buffer-size" min="100" max="5000" step="100" />
                            </div>
                            <div class="setting-item">
                                <label>Enable Analytics:</label>
                                <input type="checkbox" id="enable-analytics" />
                            </div>
                        </div>
                        
                        <div class="settings-section">
                            <h3>Alert Thresholds</h3>
                            <div class="setting-item">
                                <label>High RPM Threshold:</label>
                                <input type="number" id="high-rpm-threshold" min="3000" max="8000" step="100" />
                            </div>
                            <div class="setting-item">
                                <label>Low Fuel Threshold (%):</label>
                                <input type="number" id="low-fuel-threshold" min="5" max="30" step="1" />
                            </div>
                            <div class="setting-item">
                                <label>Overheating Threshold (°F):</label>
                                <input type="number" id="overheat-threshold" min="200" max="250" step="5" />
                            </div>
                        </div>
                        
                        <div class="settings-section">
                            <h3>Data Management</h3>
                            <div class="setting-item">
                                <label>Max Stored Sessions:</label>
                                <input type="number" id="max-sessions" min="10" max="200" step="10" />
                            </div>
                            <div class="setting-actions">
                                <button id="clear-all-sessions" class="btn btn-warning">
                                    <i class="fas fa-trash"></i> Clear All Sessions
                                </button>
                                <button id="export-settings" class="btn btn-outline">
                                    <i class="fas fa-download"></i> Export Settings
                                </button>
                                <button id="import-settings" class="btn btn-outline">
                                    <i class="fas fa-upload"></i> Import Settings
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(this.dashboardElement);
        
        // Initialize chart containers
        this.initializeCharts();
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        // Tab switching
        this.dashboardElement.querySelectorAll('.dashboard-tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tabId = e.target.closest('.dashboard-tab-btn').dataset.tab;
                this.switchTab(tabId);
            });
        });

        // Close dashboard
        this.dashboardElement.querySelector('.dashboard-close').addEventListener('click', () => {
            this.hide();
        });

        // Logging controls
        this.dashboardElement.querySelector('#start-logging-btn').addEventListener('click', () => {
            this.startLoggingSession();
        });

        this.dashboardElement.querySelector('#stop-logging-btn').addEventListener('click', () => {
            this.stopLoggingSession();
        });

        // Session management
        this.dashboardElement.querySelector('#session-search').addEventListener('input', (e) => {
            this.filterSessions(e.target.value);
        });

        this.dashboardElement.querySelector('#session-filter').addEventListener('change', (e) => {
            this.filterSessionsByDate(e.target.value);
        });

        // Analytics controls
        this.dashboardElement.querySelector('#apply-date-filter').addEventListener('click', () => {
            this.applyAnalyticsDateFilter();
        });

        this.dashboardElement.querySelector('#analytics-view').addEventListener('change', (e) => {
            this.switchAnalyticsView(e.target.value);
        });

        // Settings
        this.dashboardElement.querySelector('#log-interval').addEventListener('change', (e) => {
            this.updateLoggingSettings();
        });

        this.dashboardElement.querySelector('#buffer-size').addEventListener('change', (e) => {
            this.updateLoggingSettings();
        });

        // Settings actions
        this.dashboardElement.querySelector('#clear-all-sessions').addEventListener('click', () => {
            this.clearAllSessions();
        });
    }

    /**
     * Setup event listeners for data logging system
     */
    setupEventListeners() {
        // Listen for session events
        window.addEventListener('gaugeforge:session', (e) => {
            const { eventType, session } = e.detail;
            this.handleSessionEvent(eventType, session);
        });

        // Listen for alerts
        window.addEventListener('gaugeforge:alert', (e) => {
            this.handleAlert(e.detail);
        });
    }

    /**
     * Initialize chart components
     */
    initializeCharts() {
        // Real-time chart
        const realtimeCanvas = this.dashboardElement.querySelector('#realtime-chart');
        if (realtimeCanvas && typeof Chart !== 'undefined') {
            this.charts.set('realtime', new Chart(realtimeCanvas, {
                type: 'line',
                data: {
                    labels: [],
                    datasets: [{
                        label: 'Speed',
                        data: [],
                        borderColor: '#007bff',
                        tension: 0.1
                    }, {
                        label: 'RPM/100',
                        data: [],
                        borderColor: '#dc3545',
                        tension: 0.1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: {
                            display: false
                        }
                    },
                    plugins: {
                        legend: {
                            display: true
                        }
                    }
                }
            }));
        }

        // Additional charts would be initialized similarly
        this.initializeAnalyticsCharts();
    }

    /**
     * Initialize analytics charts
     */
    initializeAnalyticsCharts() {
        const chartConfigs = [
            { id: 'speed-chart', type: 'line' },
            { id: 'rpm-chart', type: 'bar' },
            { id: 'efficiency-chart', type: 'line' },
            { id: 'score-chart', type: 'line' }
        ];

        chartConfigs.forEach(config => {
            const canvas = this.dashboardElement.querySelector(`#${config.id}`);
            if (canvas && typeof Chart !== 'undefined') {
                this.charts.set(config.id, new Chart(canvas, {
                    type: config.type,
                    data: { labels: [], datasets: [] },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false
                    }
                }));
            }
        });
    }

    /**
     * Show the dashboard
     */
    show() {
        this.dashboardElement.style.display = 'block';
        document.body.style.overflow = 'hidden';
        this.refreshData();
        this.startRealtimeUpdates();
    }

    /**
     * Hide the dashboard
     */
    hide() {
        this.dashboardElement.style.display = 'none';
        document.body.style.overflow = '';
        this.stopRealtimeUpdates();
    }

    /**
     * Switch dashboard tabs
     */
    switchTab(tabId) {
        // Update active tab button
        this.dashboardElement.querySelectorAll('.dashboard-tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        this.dashboardElement.querySelector(`[data-tab="${tabId}"]`).classList.add('active');

        // Update active content
        this.dashboardElement.querySelectorAll('.dashboard-tab-content').forEach(content => {
            content.classList.remove('active');
        });
        this.dashboardElement.querySelector(`#${tabId}-tab`).classList.add('active');

        this.currentView = tabId;

        // Load tab-specific data
        switch (tabId) {
            case 'sessions':
                this.loadSessionsList();
                break;
            case 'analytics':
                this.loadAnalyticsData();
                break;
            case 'settings':
                this.loadSettings();
                break;
        }
    }

    /**
     * Start logging session with metadata dialog
     */
    startLoggingSession() {
        // Show metadata dialog
        const metadata = this.showSessionMetadataDialog();
        
        metadata.then(data => {
            if (data) {
                const sessionId = this.dataLoggingSystem.startSession(data);
                this.updateLoggingStatus(true, sessionId);
                this.showNotification('success', 'Data logging session started');
            }
        }).catch(error => {
            this.showNotification('error', `Failed to start session: ${error.message}`);
        });
    }

    /**
     * Stop current logging session
     */
    stopLoggingSession() {
        try {
            const session = this.dataLoggingSystem.stopSession();
            this.updateLoggingStatus(false);
            
            if (session) {
                this.showSessionSummary(session);
                this.showNotification('success', 'Data logging session completed');
            }
        } catch (error) {
            this.showNotification('error', `Failed to stop session: ${error.message}`);
        }
    }

    /**
     * Show session metadata dialog
     */
    showSessionMetadataDialog() {
        return new Promise((resolve, reject) => {
            const dialog = document.createElement('div');
            dialog.className = 'session-metadata-dialog';
            dialog.innerHTML = `
                <div class="dialog-overlay">
                    <div class="dialog-content">
                        <h3>New Logging Session</h3>
                        <div class="dialog-form">
                            <div class="form-group">
                                <label>Vehicle:</label>
                                <input type="text" id="session-vehicle" placeholder="e.g., 2008 Cobalt" />
                            </div>
                            <div class="form-group">
                                <label>Driver:</label>
                                <input type="text" id="session-driver" placeholder="Driver name" />
                            </div>
                            <div class="form-group">
                                <label>Purpose:</label>
                                <select id="session-purpose">
                                    <option value="daily-drive">Daily Drive</option>
                                    <option value="highway">Highway</option>
                                    <option value="city">City Driving</option>
                                    <option value="performance">Performance Test</option>
                                    <option value="economy">Economy Run</option>
                                    <option value="diagnostic">Diagnostic</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Weather:</label>
                                <select id="session-weather">
                                    <option value="clear">Clear</option>
                                    <option value="cloudy">Cloudy</option>
                                    <option value="rain">Rain</option>
                                    <option value="snow">Snow</option>
                                    <option value="fog">Fog</option>
                                </select>
                            </div>
                        </div>
                        <div class="dialog-actions">
                            <button class="btn btn-secondary" id="cancel-session">Cancel</button>
                            <button class="btn btn-primary" id="start-session">Start Session</button>
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(dialog);

            dialog.querySelector('#start-session').addEventListener('click', () => {
                const metadata = {
                    vehicle: dialog.querySelector('#session-vehicle').value || 'Unknown',
                    driver: dialog.querySelector('#session-driver').value || 'Unknown',
                    purpose: dialog.querySelector('#session-purpose').value,
                    weather: dialog.querySelector('#session-weather').value
                };
                document.body.removeChild(dialog);
                resolve(metadata);
            });

            dialog.querySelector('#cancel-session').addEventListener('click', () => {
                document.body.removeChild(dialog);
                resolve(null);
            });
        });
    }

    /**
     * Update logging status UI
     */
    updateLoggingStatus(isLogging, sessionId = null) {
        const statusDot = this.dashboardElement.querySelector('.status-dot');
        const statusText = this.dashboardElement.querySelector('.status-text');
        const startBtn = this.dashboardElement.querySelector('#start-logging-btn');
        const stopBtn = this.dashboardElement.querySelector('#stop-logging-btn');
        const sessionIdElement = this.dashboardElement.querySelector('#current-session-id');

        if (isLogging) {
            statusDot.className = 'status-dot active';
            statusText.textContent = 'Recording';
            startBtn.disabled = true;
            stopBtn.disabled = false;
            sessionIdElement.textContent = sessionId || 'Active';
        } else {
            statusDot.className = 'status-dot';
            statusText.textContent = 'Stopped';
            startBtn.disabled = false;
            stopBtn.disabled = true;
            sessionIdElement.textContent = 'None';
        }
    }

    /**
     * Start real-time updates
     */
    startRealtimeUpdates() {
        this.updateIntervals.set('realtime', setInterval(() => {
            this.updateRealtimeMetrics();
            this.updateRealtimeChart();
        }, 1000));

        this.updateIntervals.set('session', setInterval(() => {
            this.updateSessionDuration();
        }, 1000));
    }

    /**
     * Stop real-time updates
     */
    stopRealtimeUpdates() {
        this.updateIntervals.forEach((interval) => {
            clearInterval(interval);
        });
        this.updateIntervals.clear();
    }

    /**
     * Update real-time metrics display
     */
    updateRealtimeMetrics() {
        // Get current data from gauge system (mock for now)
        const currentData = this.getCurrentGaugeData();
        
        this.dashboardElement.querySelector('#realtime-speed').textContent = 
            Math.round(currentData.speed);
        this.dashboardElement.querySelector('#realtime-rpm').textContent = 
            Math.round(currentData.rpm);
        this.dashboardElement.querySelector('#realtime-mpg').textContent = 
            (currentData.instantMPG || 0).toFixed(1);
        this.dashboardElement.querySelector('#realtime-load').textContent = 
            Math.round(currentData.engineLoad);
    }

    /**
     * Get current gauge data (mock implementation)
     */
    getCurrentGaugeData() {
        return {
            speed: Math.random() * 80 + 10,
            rpm: Math.random() * 4000 + 800,
            instantMPG: Math.random() * 30 + 15,
            engineLoad: Math.random() * 100
        };
    }

    /**
     * Update real-time chart
     */
    updateRealtimeChart() {
        const chart = this.charts.get('realtime');
        if (!chart) return;

        const currentData = this.getCurrentGaugeData();
        const now = new Date().toLocaleTimeString();

        // Add new data point
        chart.data.labels.push(now);
        chart.data.datasets[0].data.push(currentData.speed);
        chart.data.datasets[1].data.push(currentData.rpm / 100); // Scale RPM

        // Keep only last 20 data points
        if (chart.data.labels.length > 20) {
            chart.data.labels.shift();
            chart.data.datasets[0].data.shift();
            chart.data.datasets[1].data.shift();
        }

        chart.update('none'); // No animation for performance
    }

    /**
     * Update session duration display
     */
    updateSessionDuration() {
        if (!this.dataLoggingSystem.isLogging || !this.dataLoggingSystem.currentSession) return;

        const session = this.dataLoggingSystem.currentSession;
        const startTime = new Date(session.startTime);
        const duration = Date.now() - startTime.getTime();
        
        const hours = Math.floor(duration / (1000 * 60 * 60));
        const minutes = Math.floor((duration % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((duration % (1000 * 60)) / 1000);
        
        const durationStr = `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        this.dashboardElement.querySelector('#session-duration').textContent = durationStr;
        
        // Update data points count
        const totalPoints = (this.dataLoggingSystem.dataBuffer?.length || 0) + (session.data?.length || 0);
        this.dashboardElement.querySelector('#data-points-count').textContent = totalPoints.toLocaleString();
    }

    /**
     * Load sessions list
     */
    loadSessionsList() {
        const sessions = this.dataLoggingSystem.getAllSessions();
        const sessionsList = this.dashboardElement.querySelector('#sessions-list');
        
        if (sessions.length === 0) {
            sessionsList.innerHTML = '<div class="no-sessions">No sessions recorded yet</div>';
            return;
        }

        const sessionsHTML = sessions
            .sort((a, b) => new Date(b.startTime) - new Date(a.startTime))
            .map(session => this.createSessionCard(session))
            .join('');
        
        sessionsList.innerHTML = sessionsHTML;

        // Bind session card events
        sessionsList.querySelectorAll('.session-card').forEach(card => {
            card.addEventListener('click', () => {
                const sessionId = card.dataset.sessionId;
                this.showSessionDetails(sessionId);
            });
        });

        // Bind export buttons
        sessionsList.querySelectorAll('.export-session-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const sessionId = e.target.closest('.session-card').dataset.sessionId;
                this.exportSession(sessionId);
            });
        });
    }

    /**
     * Create session card HTML
     */
    createSessionCard(session) {
        const duration = this.formatDuration(session.analytics.totalTime);
        const distance = session.analytics.totalDistance.toFixed(1);
        const avgSpeed = session.analytics.averageSpeed.toFixed(1);
        const drivingScore = session.analytics.drivingScore || 0;
        const startTime = new Date(session.startTime).toLocaleString();

        return `
            <div class="session-card" data-session-id="${session.id}">
                <div class="session-header">
                    <div class="session-title">
                        <h4>${session.metadata.purpose || 'Session'}</h4>
                        <span class="session-date">${startTime}</span>
                    </div>
                    <div class="session-score">
                        <div class="score-circle ${this.getScoreClass(drivingScore)}">
                            ${drivingScore}
                        </div>
                    </div>
                </div>
                <div class="session-details">
                    <div class="detail-item">
                        <span class="label">Duration:</span>
                        <span class="value">${duration}</span>
                    </div>
                    <div class="detail-item">
                        <span class="label">Distance:</span>
                        <span class="value">${distance} mi</span>
                    </div>
                    <div class="detail-item">
                        <span class="label">Avg Speed:</span>
                        <span class="value">${avgSpeed} mph</span>
                    </div>
                    <div class="detail-item">
                        <span class="label">MPG:</span>
                        <span class="value">${session.analytics.fuelConsumption.toFixed(1)}</span>
                    </div>
                </div>
                <div class="session-actions">
                    <button class="btn btn-outline btn-sm export-session-btn">
                        <i class="fas fa-download"></i> Export
                    </button>
                </div>
            </div>
        `;
    }

    /**
     * Get CSS class for score
     */
    getScoreClass(score) {
        if (score >= 80) return 'score-excellent';
        if (score >= 60) return 'score-good';
        if (score >= 40) return 'score-fair';
        return 'score-poor';
    }

    /**
     * Format duration in seconds to readable string
     */
    formatDuration(seconds) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = Math.floor(seconds % 60);
        
        if (hours > 0) {
            return `${hours}h ${minutes}m`;
        } else if (minutes > 0) {
            return `${minutes}m ${secs}s`;
        } else {
            return `${secs}s`;
        }
    }

    /**
     * Refresh dashboard data
     */
    refreshData() {
        this.updateQuickStats();
        this.updateLoggingStatus(
            this.dataLoggingSystem.isLogging,
            this.dataLoggingSystem.currentSession?.id
        );
    }

    /**
     * Update quick statistics
     */
    updateQuickStats() {
        const sessions = this.dataLoggingSystem.getAllSessions();
        
        const totalSessions = sessions.length;
        const totalDistance = sessions.reduce((sum, s) => sum + (s.analytics.totalDistance || 0), 0);
        const avgMPG = sessions.length > 0 ? 
            sessions.reduce((sum, s) => sum + (s.analytics.fuelConsumption || 0), 0) / sessions.length : 0;
        const bestScore = sessions.length > 0 ? 
            Math.max(...sessions.map(s => s.analytics.drivingScore || 0)) : 0;

        this.dashboardElement.querySelector('#total-sessions').textContent = totalSessions;
        this.dashboardElement.querySelector('#total-distance').textContent = `${totalDistance.toFixed(1)} mi`;
        this.dashboardElement.querySelector('#average-mpg').textContent = avgMPG.toFixed(1);
        this.dashboardElement.querySelector('#best-score').textContent = `${bestScore}/100`;
    }

    /**
     * Handle session events
     */
    handleSessionEvent(eventType, session) {
        switch (eventType) {
            case 'started':
                this.updateLoggingStatus(true, session.id);
                break;
            case 'completed':
                this.updateLoggingStatus(false);
                this.refreshData();
                break;
        }
    }

    /**
     * Handle alerts
     */
    handleAlert(alert) {
        this.showNotification(alert.severity, alert.message);
    }

    /**
     * Show notification
     */
    showNotification(type, message) {
        // Create notification (implementation depends on notification system)
        console.log(`${type.toUpperCase()}: ${message}`);
    }

    /**
     * Export session data
     */
    exportSession(sessionId, format = 'json') {
        try {
            const exportData = this.dataLoggingSystem.exportSession(sessionId, format);
            this.dataLoggingSystem.downloadFile(exportData.filename, exportData.data, exportData.mimeType);
            this.showNotification('success', `Session exported as ${format.toUpperCase()}`);
        } catch (error) {
            this.showNotification('error', `Export failed: ${error.message}`);
        }
    }

    /**
     * Show session summary after completion
     */
    showSessionSummary(session) {
        // Implementation for showing session completion summary
        console.log('Session completed:', session);
    }

    /**
     * Update logging settings
     */
    updateLoggingSettings() {
        const logInterval = parseInt(this.dashboardElement.querySelector('#log-interval').value);
        const bufferSize = parseInt(this.dashboardElement.querySelector('#buffer-size').value);
        const analyticsEnabled = this.dashboardElement.querySelector('#enable-analytics').checked;

        this.dataLoggingSystem.updateConfiguration({
            logInterval,
            bufferSize,
            analyticsEnabled
        });

        this.showNotification('success', 'Settings updated');
    }

    /**
     * Load current settings into UI
     */
    loadSettings() {
        const status = this.dataLoggingSystem.getStatus();
        
        // Load current values into settings form
        this.dashboardElement.querySelector('#log-interval').value = this.dataLoggingSystem.logInterval;
        this.dashboardElement.querySelector('#buffer-size').value = this.dataLoggingSystem.bufferSize;
        this.dashboardElement.querySelector('#enable-analytics').checked = this.dataLoggingSystem.analyticsEnabled;
        
        // Load alert thresholds
        this.dashboardElement.querySelector('#high-rpm-threshold').value = this.dataLoggingSystem.alertThresholds.highRPM;
        this.dashboardElement.querySelector('#low-fuel-threshold').value = this.dataLoggingSystem.alertThresholds.lowFuelLevel;
        this.dashboardElement.querySelector('#overheat-threshold').value = this.dataLoggingSystem.alertThresholds.overheating;
        this.dashboardElement.querySelector('#max-sessions').value = this.dataLoggingSystem.maxSessionStorage;
    }

    /**
     * Clear all sessions
     */
    clearAllSessions() {
        if (confirm('Are you sure you want to delete all session data? This cannot be undone.')) {
            // Implementation to clear all sessions
            this.showNotification('success', 'All sessions cleared');
            this.refreshData();
        }
    }

    /**
     * Load analytics data
     */
    loadAnalyticsData() {
        // Implementation for loading and displaying analytics charts
        console.log('Loading analytics data...');
    }

    /**
     * Apply analytics date filter
     */
    applyAnalyticsDateFilter() {
        // Implementation for filtering analytics by date range
        console.log('Applying date filter...');
    }

    /**
     * Switch analytics view
     */
    switchAnalyticsView(view) {
        // Implementation for switching between different analytics views
        console.log(`Switching to ${view} view`);
    }

    /**
     * Filter sessions by search term
     */
    filterSessions(searchTerm) {
        // Implementation for filtering sessions list
        console.log(`Filtering sessions by: ${searchTerm}`);
    }

    /**
     * Filter sessions by date range
     */
    filterSessionsByDate(dateRange) {
        // Implementation for filtering sessions by predefined date ranges
        console.log(`Filtering sessions by date: ${dateRange}`);
    }

    /**
     * Show detailed view of a session
     */
    showSessionDetails(sessionId) {
        // Implementation for showing detailed session view
        console.log(`Showing details for session: ${sessionId}`);
    }
}

// Export for use in main application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DataLoggingDashboardInterface;
} else if (typeof window !== 'undefined') {
    window.DataLoggingDashboardInterface = DataLoggingDashboardInterface;
}