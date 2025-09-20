/**
 * Hardware Testing Dashboard Interface for GaugeForge
 * Interactive GUI for hardware testing, calibration, and validation
 * 
 * Features:
 * - Test sequence selection and execution
 * - Real-time test progress monitoring
 * - Interactive gauge controls
 * - Test result visualization
 * - Hardware performance analytics
 * - Test report generation
 * - Configuration validation
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

class HardwareTestingDashboard {
    constructor(hardwareTestInterface) {
        this.hardwareTestInterface = hardwareTestInterface;
        this.currentView = 'overview';
        this.activeTest = null;
        this.testProgressInterval = null;
        this.realTimeUpdates = new Map();
        
        this.init();
    }

    /**
     * Initialize hardware testing dashboard
     */
    init() {
        this.createDashboardInterface();
        this.setupEventListeners();
        this.loadInitialData();
        console.log('Hardware Testing Dashboard initialized');
    }

    /**
     * Create main dashboard interface
     */
    createDashboardInterface() {
        const existingModal = document.getElementById('hardwareTestModal');
        if (existingModal) {
            existingModal.remove();
        }

        const modalHTML = `
            <div id="hardwareTestModal" class="modal">
                <div class="modal-content hardware-test-modal">
                    <div class="modal-header">
                        <h2>Hardware Testing Interface</h2>
                        <div class="test-status-indicator">
                            <span id="testStatusIcon" class="status-icon ready">●</span>
                            <span id="testStatusText">Ready</span>
                        </div>
                        <span class="close" id="closeHardwareTest">&times;</span>
                    </div>
                    
                    <div class="hardware-test-content">
                        <div class="test-navigation">
                            <button class="nav-btn active" data-view="overview">Overview</button>
                            <button class="nav-btn" data-view="sequences">Test Sequences</button>
                            <button class="nav-btn" data-view="manual">Manual Testing</button>
                            <button class="nav-btn" data-view="results">Results</button>
                            <button class="nav-btn" data-view="analytics">Analytics</button>
                        </div>

                        <div class="test-view-container">
                            <!-- Overview View -->
                            <div id="overviewView" class="test-view active">
                                <div class="overview-grid">
                                    <div class="hardware-status-card">
                                        <h3>Hardware Status</h3>
                                        <div id="hardwareStatusContent">
                                            <div class="status-item">
                                                <span class="status-label">Arduino Connection:</span>
                                                <span id="arduinoStatus" class="status-value unknown">Unknown</span>
                                            </div>
                                            <div class="status-item">
                                                <span class="status-label">Configured Gauges:</span>
                                                <span id="gaugeCount" class="status-value">0</span>
                                            </div>
                                            <div class="status-item">
                                                <span class="status-label">Pin Conflicts:</span>
                                                <span id="pinConflicts" class="status-value">Unknown</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="quick-test-card">
                                        <h3>Quick Tests</h3>
                                        <div class="quick-test-buttons">
                                            <button class="btn btn-primary" id="quickCalibration">
                                                <i class="fas fa-crosshairs"></i> Quick Calibration
                                            </button>
                                            <button class="btn btn-secondary" id="quickSweep">
                                                <i class="fas fa-sync-alt"></i> Full Sweep
                                            </button>
                                            <button class="btn btn-info" id="pinValidation">
                                                <i class="fas fa-check-double"></i> Pin Validation
                                            </button>
                                        </div>
                                    </div>

                                    <div class="recent-results-card">
                                        <h3>Recent Test Results</h3>
                                        <div id="recentResultsList" class="recent-results-list">
                                            <p class="no-data">No tests run yet</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Test Sequences View -->
                            <div id="sequencesView" class="test-view">
                                <div class="sequences-header">
                                    <h3>Available Test Sequences</h3>
                                    <button class="btn btn-primary" id="customSequenceBtn">Create Custom Sequence</button>
                                </div>
                                <div id="sequencesList" class="sequences-grid"></div>
                            </div>

                            <!-- Manual Testing View -->
                            <div id="manualView" class="test-view">
                                <div class="manual-test-container">
                                    <div class="gauge-controls">
                                        <h3>Individual Gauge Control</h3>
                                        <div id="gaugeControlsList" class="gauge-controls-list">
                                            <p class="no-data">Load a configuration to see gauge controls</p>
                                        </div>
                                    </div>

                                    <div class="test-commands">
                                        <h3>Test Commands</h3>
                                        <div class="command-buttons">
                                            <button class="btn btn-warning" id="resetAllGauges">
                                                <i class="fas fa-undo"></i> Reset All Gauges
                                            </button>
                                            <button class="btn btn-info" id="sweepAllGauges">
                                                <i class="fas fa-arrows-alt-h"></i> Sweep All Gauges
                                            </button>
                                            <button class="btn btn-success" id="testAllGauges">
                                                <i class="fas fa-play"></i> Test All Gauges
                                            </button>
                                        </div>
                                    </div>

                                    <div class="real-time-monitor">
                                        <h3>Real-time Monitoring</h3>
                                        <div id="realTimeData" class="real-time-data">
                                            <p class="no-data">Start a test to see real-time data</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Results View -->
                            <div id="resultsView" class="test-view">
                                <div class="results-header">
                                    <h3>Test Results</h3>
                                    <div class="results-actions">
                                        <button class="btn btn-secondary" id="exportResults">
                                            <i class="fas fa-download"></i> Export Results
                                        </button>
                                        <button class="btn btn-danger" id="clearResults">
                                            <i class="fas fa-trash"></i> Clear All
                                        </button>
                                    </div>
                                </div>
                                <div id="resultsContainer" class="results-container"></div>
                            </div>

                            <!-- Analytics View -->
                            <div id="analyticsView" class="test-view">
                                <div class="analytics-dashboard">
                                    <div class="analytics-grid">
                                        <div class="performance-metrics">
                                            <h3>Performance Metrics</h3>
                                            <div id="performanceCharts"></div>
                                        </div>

                                        <div class="hardware-health">
                                            <h3>Hardware Health</h3>
                                            <div id="healthIndicators"></div>
                                        </div>

                                        <div class="test-statistics">
                                            <h3>Test Statistics</h3>
                                            <div id="testStatistics"></div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Test Progress Modal -->
                    <div id="testProgressModal" class="progress-modal">
                        <div class="progress-content">
                            <h3 id="testProgressTitle">Running Test...</h3>
                            <div class="progress-bar-container">
                                <div id="testProgressBar" class="progress-bar">
                                    <div class="progress-fill"></div>
                                </div>
                                <span id="testProgressText">0%</span>
                            </div>
                            <div id="testProgressDetails" class="progress-details">
                                <p>Initializing test...</p>
                            </div>
                            <div class="progress-actions">
                                <button class="btn btn-danger" id="cancelTest">Cancel Test</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Modal controls
        document.getElementById('closeHardwareTest').addEventListener('click', () => {
            this.closeDashboard();
        });

        // Navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchView(e.target.dataset.view);
            });
        });

        // Quick test buttons
        document.getElementById('quickCalibration')?.addEventListener('click', () => {
            this.runQuickTest('calibration');
        });

        document.getElementById('quickSweep')?.addEventListener('click', () => {
            this.runQuickTest('sweep');
        });

        document.getElementById('pinValidation')?.addEventListener('click', () => {
            this.runQuickTest('pin_validation');
        });

        // Manual test controls
        document.getElementById('resetAllGauges')?.addEventListener('click', () => {
            this.resetAllGauges();
        });

        document.getElementById('sweepAllGauges')?.addEventListener('click', () => {
            this.sweepAllGauges();
        });

        document.getElementById('testAllGauges')?.addEventListener('click', () => {
            this.testAllGauges();
        });

        // Results actions
        document.getElementById('exportResults')?.addEventListener('click', () => {
            this.exportResults();
        });

        document.getElementById('clearResults')?.addEventListener('click', () => {
            this.clearResults();
        });

        // Test progress controls
        document.getElementById('cancelTest')?.addEventListener('click', () => {
            this.cancelCurrentTest();
        });

        // Hardware test events
        window.addEventListener('gaugeforge:hardware_test', (e) => {
            this.handleTestEvent(e.detail);
        });

        // Configuration changes
        window.addEventListener('gaugeforge:configuration_loaded', () => {
            this.updateConfigurationData();
        });

        // Close modal on outside click
        document.getElementById('hardwareTestModal').addEventListener('click', (e) => {
            if (e.target.id === 'hardwareTestModal') {
                this.closeDashboard();
            }
        });
    }

    /**
     * Load initial data
     */
    loadInitialData() {
        this.updateHardwareStatus();
        this.loadTestSequences();
        this.loadTestResults();
        this.updateConfigurationData();
    }

    /**
     * Show hardware testing dashboard
     */
    show() {
        const modal = document.getElementById('hardwareTestModal');
        if (modal) {
            modal.style.display = 'block';
            this.loadInitialData();
        }
    }

    /**
     * Close dashboard
     */
    closeDashboard() {
        const modal = document.getElementById('hardwareTestModal');
        if (modal) {
            modal.style.display = 'none';
        }
        
        if (this.testProgressInterval) {
            clearInterval(this.testProgressInterval);
            this.testProgressInterval = null;
        }
    }

    /**
     * Switch view
     */
    switchView(viewName) {
        // Update navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === viewName);
        });

        // Update views
        document.querySelectorAll('.test-view').forEach(view => {
            view.classList.toggle('active', view.id === `${viewName}View`);
        });

        this.currentView = viewName;

        // Load view-specific data
        switch (viewName) {
            case 'overview':
                this.updateOverview();
                break;
            case 'sequences':
                this.loadTestSequences();
                break;
            case 'manual':
                this.updateManualControls();
                break;
            case 'results':
                this.loadTestResults();
                break;
            case 'analytics':
                this.updateAnalytics();
                break;
        }
    }

    /**
     * Update hardware status
     */
    updateHardwareStatus() {
        // Simulate hardware status checking
        setTimeout(() => {
            document.getElementById('arduinoStatus').textContent = 'Connected';
            document.getElementById('arduinoStatus').className = 'status-value connected';
            
            const config = this.getCurrentConfiguration();
            const gaugeCount = config?.gauges ? Object.keys(config.gauges).length : 0;
            document.getElementById('gaugeCount').textContent = gaugeCount.toString();
            
            if (config) {
                const validation = this.hardwareTestInterface.validateConfiguration(config);
                const conflictCount = validation.errors.filter(e => e.includes('Pin')).length;
                const conflictEl = document.getElementById('pinConflicts');
                conflictEl.textContent = conflictCount > 0 ? `${conflictCount} detected` : 'None';
                conflictEl.className = `status-value ${conflictCount > 0 ? 'warning' : 'good'}`;
            }
        }, 1000);
    }

    /**
     * Load test sequences
     */
    loadTestSequences() {
        const sequences = this.hardwareTestInterface.getAvailableTestSequences();
        const container = document.getElementById('sequencesList');
        
        if (!container) return;

        container.innerHTML = '';

        sequences.forEach(sequence => {
            const sequenceCard = document.createElement('div');
            sequenceCard.className = 'sequence-card';
            sequenceCard.innerHTML = `
                <div class="sequence-header">
                    <h4>${sequence.name}</h4>
                    <span class="sequence-duration">${Math.round(sequence.duration / 1000)}s</span>
                </div>
                <p class="sequence-description">${sequence.description}</p>
                <div class="sequence-actions">
                    <button class="btn btn-primary run-sequence" data-sequence="${sequence.id}">
                        <i class="fas fa-play"></i> Run Test
                    </button>
                    <button class="btn btn-secondary view-details" data-sequence="${sequence.id}">
                        <i class="fas fa-info"></i> Details
                    </button>
                </div>
            `;

            // Add event listeners
            sequenceCard.querySelector('.run-sequence').addEventListener('click', () => {
                this.runTestSequence(sequence.id);
            });

            sequenceCard.querySelector('.view-details').addEventListener('click', () => {
                this.showSequenceDetails(sequence.id);
            });

            container.appendChild(sequenceCard);
        });
    }

    /**
     * Update manual controls
     */
    updateManualControls() {
        const config = this.getCurrentConfiguration();
        const container = document.getElementById('gaugeControlsList');
        
        if (!container) return;

        if (!config || !config.gauges) {
            container.innerHTML = '<p class="no-data">Load a configuration to see gauge controls</p>';
            return;
        }

        container.innerHTML = '';

        Object.entries(config.gauges).forEach(([gaugeId, gaugeConfig]) => {
            const controlCard = document.createElement('div');
            controlCard.className = 'gauge-control-card';
            controlCard.innerHTML = `
                <div class="gauge-control-header">
                    <h4>${gaugeConfig.name || gaugeId}</h4>
                    <span class="gauge-type">${gaugeConfig.type || 'Unknown'}</span>
                </div>
                <div class="gauge-control-body">
                    <div class="position-control">
                        <label>Position: <span class="position-value">0%</span></label>
                        <input type="range" class="position-slider" 
                               data-gauge="${gaugeId}" 
                               min="0" max="100" value="0">
                    </div>
                    <div class="gauge-actions">
                        <button class="btn btn-sm btn-secondary reset-gauge" data-gauge="${gaugeId}">
                            <i class="fas fa-undo"></i> Reset
                        </button>
                        <button class="btn btn-sm btn-info test-gauge" data-gauge="${gaugeId}">
                            <i class="fas fa-play"></i> Test
                        </button>
                    </div>
                </div>
            `;

            // Add event listeners
            const slider = controlCard.querySelector('.position-slider');
            const valueSpan = controlCard.querySelector('.position-value');
            
            slider.addEventListener('input', (e) => {
                const value = e.target.value;
                valueSpan.textContent = `${value}%`;
                this.setGaugePosition(gaugeId, parseInt(value));
            });

            controlCard.querySelector('.reset-gauge').addEventListener('click', () => {
                this.resetGauge(gaugeId);
                slider.value = 0;
                valueSpan.textContent = '0%';
            });

            controlCard.querySelector('.test-gauge').addEventListener('click', () => {
                this.testIndividualGauge(gaugeId);
            });

            container.appendChild(controlCard);
        });
    }

    /**
     * Load test results
     */
    loadTestResults() {
        const results = this.hardwareTestInterface.getTestHistory();
        const container = document.getElementById('resultsContainer');
        
        if (!container) return;

        if (results.length === 0) {
            container.innerHTML = '<p class="no-data">No test results available</p>';
            return;
        }

        container.innerHTML = '';

        results.reverse().forEach((result, index) => {
            const resultCard = document.createElement('div');
            resultCard.className = 'result-card';
            resultCard.innerHTML = `
                <div class="result-header">
                    <h4>${result.sequenceName}</h4>
                    <div class="result-meta">
                        <span class="result-date">${new Date(result.startTime).toLocaleDateString()}</span>
                        <span class="result-status ${result.status}">${result.status}</span>
                    </div>
                </div>
                <div class="result-body">
                    <div class="result-summary">
                        <div class="summary-item">
                            <span class="label">Duration:</span>
                            <span class="value">${(result.duration / 1000).toFixed(1)}s</span>
                        </div>
                        <div class="summary-item">
                            <span class="label">Score:</span>
                            <span class="value">${result.analysis?.overallScore?.toFixed(1) || 'N/A'}%</span>
                        </div>
                        <div class="summary-item">
                            <span class="label">Steps:</span>
                            <span class="value">${result.steps.length}</span>
                        </div>
                    </div>
                    <div class="result-actions">
                        <button class="btn btn-sm btn-primary view-result" data-index="${index}">
                            <i class="fas fa-eye"></i> View Details
                        </button>
                        <button class="btn btn-sm btn-secondary export-result" data-index="${index}">
                            <i class="fas fa-download"></i> Export
                        </button>
                    </div>
                </div>
            `;

            // Add event listeners
            resultCard.querySelector('.view-result').addEventListener('click', () => {
                this.showResultDetails(result);
            });

            resultCard.querySelector('.export-result').addEventListener('click', () => {
                this.exportSingleResult(result);
            });

            container.appendChild(resultCard);
        });

        // Update recent results in overview
        this.updateRecentResults(results.slice(0, 3));
    }

    /**
     * Update recent results
     */
    updateRecentResults(recentResults) {
        const container = document.getElementById('recentResultsList');
        if (!container) return;

        if (recentResults.length === 0) {
            container.innerHTML = '<p class="no-data">No tests run yet</p>';
            return;
        }

        container.innerHTML = '';

        recentResults.forEach(result => {
            const resultItem = document.createElement('div');
            resultItem.className = 'recent-result-item';
            resultItem.innerHTML = `
                <div class="recent-result-info">
                    <span class="result-name">${result.sequenceName}</span>
                    <span class="result-time">${new Date(result.startTime).toLocaleTimeString()}</span>
                </div>
                <div class="recent-result-status">
                    <span class="status-badge ${result.status}">${result.status}</span>
                    ${result.analysis?.overallScore ? 
                        `<span class="score">${result.analysis.overallScore.toFixed(0)}%</span>` : 
                        ''}
                </div>
            `;
            container.appendChild(resultItem);
        });
    }

    /**
     * Update analytics
     */
    updateAnalytics() {
        const results = this.hardwareTestInterface.getTestHistory();
        
        this.updatePerformanceMetrics(results);
        this.updateHealthIndicators(results);
        this.updateTestStatistics(results);
    }

    /**
     * Update performance metrics
     */
    updatePerformanceMetrics(results) {
        const container = document.getElementById('performanceCharts');
        if (!container) return;

        // Calculate average scores over time
        const scores = results.map(r => r.analysis?.overallScore || 0);
        const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

        container.innerHTML = `
            <div class="metric-card">
                <h4>Average Performance Score</h4>
                <div class="metric-value">${avgScore.toFixed(1)}%</div>
                <div class="metric-trend ${avgScore > 80 ? 'positive' : avgScore > 60 ? 'neutral' : 'negative'}">
                    ${avgScore > 80 ? '↗ Excellent' : avgScore > 60 ? '→ Good' : '↘ Needs Attention'}
                </div>
            </div>
            <div class="metric-card">
                <h4>Test Success Rate</h4>
                <div class="metric-value">${this.calculateSuccessRate(results).toFixed(1)}%</div>
            </div>
            <div class="metric-card">
                <h4>Average Test Duration</h4>
                <div class="metric-value">${this.calculateAverageDuration(results).toFixed(1)}s</div>
            </div>
        `;
    }

    /**
     * Update health indicators
     */
    updateHealthIndicators(results) {
        const container = document.getElementById('healthIndicators');
        if (!container) return;

        const recentResults = results.slice(-5);
        const healthScore = this.calculateHealthScore(recentResults);

        container.innerHTML = `
            <div class="health-indicator">
                <div class="health-score ${this.getHealthClass(healthScore)}">
                    <div class="health-value">${healthScore.toFixed(0)}%</div>
                    <div class="health-label">Overall Health</div>
                </div>
            </div>
            <div class="health-details">
                <div class="health-item">
                    <span class="health-metric">Response Time:</span>
                    <span class="health-status ${this.getResponseTimeClass(results)}">
                        ${this.getResponseTimeStatus(results)}
                    </span>
                </div>
                <div class="health-item">
                    <span class="health-metric">Calibration:</span>
                    <span class="health-status ${this.getCalibrationClass(results)}">
                        ${this.getCalibrationStatus(results)}
                    </span>
                </div>
                <div class="health-item">
                    <span class="health-metric">Pin Integrity:</span>
                    <span class="health-status good">Good</span>
                </div>
            </div>
        `;
    }

    /**
     * Update test statistics
     */
    updateTestStatistics(results) {
        const container = document.getElementById('testStatistics');
        if (!container) return;

        const totalTests = results.length;
        const completedTests = results.filter(r => r.status === 'completed').length;
        const failedTests = results.filter(r => r.status === 'failed').length;

        container.innerHTML = `
            <div class="stat-grid">
                <div class="stat-item">
                    <div class="stat-value">${totalTests}</div>
                    <div class="stat-label">Total Tests</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${completedTests}</div>
                    <div class="stat-label">Completed</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${failedTests}</div>
                    <div class="stat-label">Failed</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${this.getMostCommonTest(results)}</div>
                    <div class="stat-label">Most Run</div>
                </div>
            </div>
        `;
    }

    /**
     * Run quick test
     */
    async runQuickTest(testType) {
        const config = this.getCurrentConfiguration();
        if (!config) {
            this.showError('No configuration loaded');
            return;
        }

        try {
            this.showTestProgress(`Running ${testType} test...`);
            const result = await this.hardwareTestInterface.startTestSequence(testType, config);
            this.hideTestProgress();
            this.showTestComplete(result);
        } catch (error) {
            this.hideTestProgress();
            this.showError(`Test failed: ${error.message}`);
        }
    }

    /**
     * Run test sequence
     */
    async runTestSequence(sequenceId) {
        const config = this.getCurrentConfiguration();
        if (!config) {
            this.showError('No configuration loaded');
            return;
        }

        const validation = this.hardwareTestInterface.validateConfiguration(config);
        if (!validation.valid) {
            this.showError(`Configuration invalid: ${validation.errors.join(', ')}`);
            return;
        }

        try {
            this.showTestProgress(`Running test sequence...`);
            this.activeTest = sequenceId;
            const result = await this.hardwareTestInterface.startTestSequence(sequenceId, config);
            this.hideTestProgress();
            this.showTestComplete(result);
            this.loadTestResults(); // Refresh results
        } catch (error) {
            this.hideTestProgress();
            this.showError(`Test sequence failed: ${error.message}`);
        } finally {
            this.activeTest = null;
        }
    }

    /**
     * Handle test event
     */
    handleTestEvent(eventData) {
        const { eventType, data } = eventData;
        
        switch (eventType) {
            case 'test_started':
                this.updateTestStatus('running', `Running: ${data.sequence}`);
                break;
            case 'test_step_started':
                this.updateTestProgress(data.step, data.total, data.description);
                break;
            case 'test_step_completed':
                // Update progress without changing description
                break;
            case 'test_completed':
                this.updateTestStatus('completed', 'Test completed');
                break;
            case 'test_failed':
                this.updateTestStatus('failed', `Test failed: ${data.error}`);
                break;
        }
    }

    /**
     * Show test progress modal
     */
    showTestProgress(title) {
        const modal = document.getElementById('testProgressModal');
        const titleEl = document.getElementById('testProgressTitle');
        const progressBar = document.querySelector('.progress-fill');
        const progressText = document.getElementById('testProgressText');
        
        if (modal && titleEl) {
            titleEl.textContent = title;
            progressBar.style.width = '0%';
            progressText.textContent = '0%';
            modal.style.display = 'block';
        }
    }

    /**
     * Update test progress
     */
    updateTestProgress(currentStep, totalSteps, description) {
        const progressBar = document.querySelector('.progress-fill');
        const progressText = document.getElementById('testProgressText');
        const detailsEl = document.getElementById('testProgressDetails');
        
        if (progressBar && progressText) {
            const percentage = (currentStep / totalSteps) * 100;
            progressBar.style.width = `${percentage}%`;
            progressText.textContent = `${Math.round(percentage)}%`;
        }
        
        if (detailsEl) {
            detailsEl.innerHTML = `<p>Step ${currentStep}/${totalSteps}: ${description}</p>`;
        }
    }

    /**
     * Hide test progress modal
     */
    hideTestProgress() {
        const modal = document.getElementById('testProgressModal');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    /**
     * Update test status
     */
    updateTestStatus(status, text) {
        const statusIcon = document.getElementById('testStatusIcon');
        const statusText = document.getElementById('testStatusText');
        
        if (statusIcon && statusText) {
            statusIcon.className = `status-icon ${status}`;
            statusText.textContent = text;
        }
    }

    /**
     * Get current configuration
     */
    getCurrentConfiguration() {
        // This would normally get the configuration from the main application
        // For now, we'll simulate having a configuration
        return window.currentGaugeConfiguration || null;
    }

    /**
     * Show error message
     */
    showError(message) {
        // This would show a proper error modal or notification
        alert(`Error: ${message}`);
    }

    /**
     * Show test complete message
     */
    showTestComplete(result) {
        const score = result.analysis?.overallScore?.toFixed(1) || 'N/A';
        const message = `Test completed!\nSequence: ${result.sequenceName}\nScore: ${score}%\nDuration: ${(result.duration / 1000).toFixed(1)}s`;
        alert(message);
    }

    /**
     * Cancel current test
     */
    cancelCurrentTest() {
        if (this.activeTest) {
            // In a real implementation, this would cancel the running test
            console.log('Cancelling test:', this.activeTest);
            this.hideTestProgress();
            this.updateTestStatus('cancelled', 'Test cancelled');
            this.activeTest = null;
        }
    }

    /**
     * Export results
     */
    exportResults() {
        try {
            const exportData = this.hardwareTestInterface.exportTestResults('json');
            this.downloadFile(exportData.filename, exportData.data, exportData.mimeType);
        } catch (error) {
            this.showError(`Export failed: ${error.message}`);
        }
    }

    /**
     * Clear results
     */
    clearResults() {
        if (confirm('Are you sure you want to clear all test results?')) {
            // Clear results from interface (in real implementation)
            this.loadTestResults();
        }
    }

    /**
     * Download file utility
     */
    downloadFile(filename, data, mimeType) {
        const blob = new Blob([data], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    /**
     * Update configuration data
     */
    updateConfigurationData() {
        this.updateHardwareStatus();
        if (this.currentView === 'manual') {
            this.updateManualControls();
        }
    }

    /**
     * Helper methods for analytics
     */
    calculateSuccessRate(results) {
        if (results.length === 0) return 100;
        const completed = results.filter(r => r.status === 'completed').length;
        return (completed / results.length) * 100;
    }

    calculateAverageDuration(results) {
        if (results.length === 0) return 0;
        const total = results.reduce((sum, r) => sum + (r.duration || 0), 0);
        return total / results.length / 1000; // Convert to seconds
    }

    calculateHealthScore(results) {
        if (results.length === 0) return 100;
        const scores = results.map(r => r.analysis?.overallScore || 0);
        return scores.reduce((a, b) => a + b, 0) / scores.length;
    }

    getHealthClass(score) {
        return score > 80 ? 'good' : score > 60 ? 'warning' : 'critical';
    }

    getResponseTimeClass(results) {
        return 'good'; // Simplified for now
    }

    getResponseTimeStatus(results) {
        return 'Normal';
    }

    getCalibrationClass(results) {
        return 'good';
    }

    getCalibrationStatus(results) {
        return 'Accurate';
    }

    getMostCommonTest(results) {
        if (results.length === 0) return 'None';
        const counts = {};
        results.forEach(r => {
            counts[r.sequenceName] = (counts[r.sequenceName] || 0) + 1;
        });
        return Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
    }

    /**
     * Individual gauge control methods
     */
    async setGaugePosition(gaugeId, position) {
        // This would send actual commands to the hardware
        console.log(`Setting gauge ${gaugeId} to position ${position}%`);
    }

    async resetGauge(gaugeId) {
        console.log(`Resetting gauge ${gaugeId}`);
    }

    async testIndividualGauge(gaugeId) {
        console.log(`Testing gauge ${gaugeId}`);
    }

    async resetAllGauges() {
        console.log('Resetting all gauges');
    }

    async sweepAllGauges() {
        console.log('Sweeping all gauges');
    }

    async testAllGauges() {
        console.log('Testing all gauges');
    }
}

// Export for use in main application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = HardwareTestingDashboard;
} else if (typeof window !== 'undefined') {
    window.HardwareTestingDashboard = HardwareTestingDashboard;
}