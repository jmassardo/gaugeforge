/**
 * Gauge Simulation Dashboard for GaugeForge
 * Interactive dashboard interface for the Real-time Gauge Simulation Engine
 * 
 * Features:
 * - Real-time gauge preview and editing
 * - Template library and custom gauge creation
 * - Data source simulation and binding controls
 * - Performance monitoring and optimization
 * - Export/import capabilities for gauge configurations
 * - Interactive gauge designer with drag-and-drop
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

class GaugeSimulationDashboard {
    constructor(simulationEngine) {
        this.simulationEngine = simulationEngine;
        this.dashboardContainer = null;
        this.isVisible = false;
        this.selectedGauge = null;
        this.draggedGauge = null;
        this.isDragging = false;
        
        // Dashboard state
        this.state = {
            selectedTab: 'canvas',
            selectedTemplate: 'classic-tachometer',
            selectedDataSource: 'obd',
            previewMode: 'realtime',
            gridEnabled: true,
            snapToGrid: true,
            gridSize: 20,
            showPerformance: false,
            autoLayout: false
        };
        
        // UI components
        this.components = {
            canvas: null,
            templateLibrary: null,
            propertyPanel: null,
            dataSourcePanel: null,
            performancePanel: null,
            toolbar: null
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
        this.initializeTemplateLibrary();
        this.initializePropertyPanel();
        this.initializeDataSourcePanel();
        this.initializeToolbar();
        
        console.log('Gauge Simulation Dashboard initialized');
    }

    /**
     * Create main dashboard HTML structure
     */
    createDashboardHTML() {
        const dashboardHTML = `
            <div id="gauge-simulation-dashboard" class="gauge-simulation-dashboard" style="display: none;">
                <div class="dashboard-header">
                    <h2>
                        <i class="fas fa-tachometer-alt"></i>
                        Real-time Gauge Simulation Engine
                        <span class="engine-status" id="engine-status">READY</span>
                    </h2>
                    <div class="dashboard-controls">
                        <button id="start-simulation" class="btn btn-success">
                            <i class="fas fa-play"></i> Start Simulation
                        </button>
                        <button id="stop-simulation" class="btn btn-outline-danger" disabled>
                            <i class="fas fa-stop"></i> Stop Simulation
                        </button>
                        <button id="export-simulation" class="btn btn-outline-info">
                            <i class="fas fa-download"></i> Export
                        </button>
                        <button id="import-simulation" class="btn btn-outline-secondary">
                            <i class="fas fa-upload"></i> Import
                        </button>
                        <button id="close-simulation-dashboard" class="btn btn-outline-danger">
                            <i class="fas fa-times"></i> Close
                        </button>
                    </div>
                </div>

                <div class="dashboard-layout">
                    <!-- Left Sidebar -->
                    <div class="sidebar-left">
                        <div class="sidebar-tabs">
                            <div class="tab-nav">
                                <button class="tab-btn active" data-tab="templates">
                                    <i class="fas fa-shapes"></i> Templates
                                </button>
                                <button class="tab-btn" data-tab="data-sources">
                                    <i class="fas fa-database"></i> Data
                                </button>
                                <button class="tab-btn" data-tab="layers">
                                    <i class="fas fa-layer-group"></i> Layers
                                </button>
                            </div>
                        </div>

                        <!-- Templates Panel -->
                        <div class="tab-panel active" id="templates-panel">
                            <h3>Gauge Templates</h3>
                            <div class="template-library" id="template-library">
                                <!-- Templates will be dynamically loaded -->
                            </div>
                            <div class="template-actions">
                                <button class="btn btn-primary btn-full" id="create-custom-template">
                                    <i class="fas fa-plus"></i> Create Custom Template
                                </button>
                            </div>
                        </div>

                        <!-- Data Sources Panel -->
                        <div class="tab-panel" id="data-sources-panel">
                            <h3>Data Sources</h3>
                            <div class="data-source-list" id="data-source-list">
                                <!-- Data sources will be dynamically loaded -->
                            </div>
                            <div class="data-simulation-controls">
                                <h4>Simulation Controls</h4>
                                <div class="form-group">
                                    <label>Pattern Type</label>
                                    <select class="form-control" id="simulation-pattern">
                                        <option value="sine">Sine Wave</option>
                                        <option value="sawtooth">Sawtooth</option>
                                        <option value="square">Square Wave</option>
                                        <option value="random">Random</option>
                                        <option value="step">Step Function</option>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label>Frequency (Hz)</label>
                                    <input type="range" class="form-control-range" id="simulation-frequency" 
                                           min="0.1" max="5" step="0.1" value="0.5">
                                    <span class="range-value">0.5</span>
                                </div>
                                <div class="form-group">
                                    <label>Amplitude</label>
                                    <input type="range" class="form-control-range" id="simulation-amplitude" 
                                           min="0.1" max="2" step="0.1" value="1.0">
                                    <span class="range-value">1.0</span>
                                </div>
                            </div>
                        </div>

                        <!-- Layers Panel -->
                        <div class="tab-panel" id="layers-panel">
                            <h3>Gauge Layers</h3>
                            <div class="layer-list" id="layer-list">
                                <!-- Gauge layers will be dynamically loaded -->
                            </div>
                            <div class="layer-controls">
                                <button class="btn btn-sm btn-outline-secondary" id="show-all-gauges">
                                    <i class="fas fa-eye"></i> Show All
                                </button>
                                <button class="btn btn-sm btn-outline-secondary" id="hide-all-gauges">
                                    <i class="fas fa-eye-slash"></i> Hide All
                                </button>
                                <button class="btn btn-sm btn-outline-danger" id="delete-all-gauges">
                                    <i class="fas fa-trash"></i> Clear All
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- Main Canvas Area -->
                    <div class="canvas-area">
                        <div class="canvas-toolbar">
                            <div class="toolbar-group">
                                <button class="toolbar-btn" id="select-tool" title="Select Tool">
                                    <i class="fas fa-mouse-pointer"></i>
                                </button>
                                <button class="toolbar-btn active" id="add-gauge-tool" title="Add Gauge">
                                    <i class="fas fa-plus-circle"></i>
                                </button>
                                <button class="toolbar-btn" id="move-tool" title="Move Tool">
                                    <i class="fas fa-arrows-alt"></i>
                                </button>
                                <button class="toolbar-btn" id="delete-tool" title="Delete Tool">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                            <div class="toolbar-separator"></div>
                            <div class="toolbar-group">
                                <button class="toolbar-btn" id="zoom-in" title="Zoom In">
                                    <i class="fas fa-search-plus"></i>
                                </button>
                                <button class="toolbar-btn" id="zoom-out" title="Zoom Out">
                                    <i class="fas fa-search-minus"></i>
                                </button>
                                <button class="toolbar-btn" id="zoom-fit" title="Fit to Screen">
                                    <i class="fas fa-expand-arrows-alt"></i>
                                </button>
                                <button class="toolbar-btn" id="toggle-grid" title="Toggle Grid">
                                    <i class="fas fa-th"></i>
                                </button>
                            </div>
                            <div class="toolbar-separator"></div>
                            <div class="toolbar-group">
                                <button class="toolbar-btn" id="auto-layout" title="Auto Layout">
                                    <i class="fas fa-magic"></i>
                                </button>
                                <button class="toolbar-btn" id="align-left" title="Align Left">
                                    <i class="fas fa-align-left"></i>
                                </button>
                                <button class="toolbar-btn" id="align-center" title="Align Center">
                                    <i class="fas fa-align-center"></i>
                                </button>
                                <button class="toolbar-btn" id="align-right" title="Align Right">
                                    <i class="fas fa-align-right"></i>
                                </button>
                            </div>
                        </div>
                        
                        <div class="canvas-container" id="canvas-container">
                            <!-- Canvas will be inserted here by simulation engine -->
                            <div class="canvas-overlay" id="canvas-overlay">
                                <div class="canvas-grid" id="canvas-grid" style="display: none;"></div>
                            </div>
                        </div>
                        
                        <div class="canvas-status">
                            <span class="canvas-info">
                                Canvas: <span id="canvas-dimensions">800x600</span>
                                | Gauges: <span id="gauge-count">0</span>
                                | FPS: <span id="fps-display">0</span>
                                | Performance: <span id="performance-display">Good</span>
                            </span>
                            <div class="canvas-zoom-controls">
                                <input type="range" id="zoom-slider" min="25" max="200" value="100" step="25">
                                <span class="zoom-value">100%</span>
                            </div>
                        </div>
                    </div>

                    <!-- Right Sidebar -->
                    <div class="sidebar-right">
                        <div class="property-panel">
                            <h3>Properties</h3>
                            <div class="property-sections" id="property-sections">
                                <div class="property-section" id="gauge-properties" style="display: none;">
                                    <h4>Gauge Properties</h4>
                                    <div class="form-group">
                                        <label>Name</label>
                                        <input type="text" class="form-control" id="gauge-name" placeholder="Gauge Name">
                                    </div>
                                    <div class="form-group">
                                        <label>Position</label>
                                        <div class="input-group">
                                            <input type="number" class="form-control" id="gauge-x" placeholder="X">
                                            <input type="number" class="form-control" id="gauge-y" placeholder="Y">
                                        </div>
                                    </div>
                                    <div class="form-group">
                                        <label>Size</label>
                                        <div class="input-group">
                                            <input type="number" class="form-control" id="gauge-width" placeholder="Width">
                                            <input type="number" class="form-control" id="gauge-height" placeholder="Height">
                                        </div>
                                    </div>
                                    <div class="form-group">
                                        <label>Value Range</label>
                                        <div class="input-group">
                                            <input type="number" class="form-control" id="gauge-min" placeholder="Min">
                                            <input type="number" class="form-control" id="gauge-max" placeholder="Max">
                                        </div>
                                    </div>
                                    <div class="form-group">
                                        <label>Unit</label>
                                        <input type="text" class="form-control" id="gauge-unit" placeholder="Unit">
                                    </div>
                                    <div class="form-group">
                                        <label>Data Binding</label>
                                        <select class="form-control" id="gauge-data-binding">
                                            <option value="">Select Data Source</option>
                                        </select>
                                    </div>
                                </div>

                                <div class="property-section" id="animation-properties" style="display: none;">
                                    <h4>Animation</h4>
                                    <div class="form-group">
                                        <label>Animation Speed</label>
                                        <input type="range" class="form-control-range" id="animation-speed" 
                                               min="0.01" max="1" step="0.01" value="0.1">
                                        <span class="range-value">0.1</span>
                                    </div>
                                    <div class="form-group">
                                        <label>Damping</label>
                                        <input type="range" class="form-control-range" id="animation-damping" 
                                               min="0.1" max="1" step="0.01" value="0.9">
                                        <span class="range-value">0.9</span>
                                    </div>
                                    <div class="form-group">
                                        <label>Spring Constant</label>
                                        <input type="range" class="form-control-range" id="spring-constant" 
                                               min="0.01" max="1" step="0.01" value="0.2">
                                        <span class="range-value">0.2</span>
                                    </div>
                                </div>

                                <div class="property-section" id="appearance-properties" style="display: none;">
                                    <h4>Appearance</h4>
                                    <div class="form-group">
                                        <label>Opacity</label>
                                        <input type="range" class="form-control-range" id="gauge-opacity" 
                                               min="0" max="1" step="0.01" value="1">
                                        <span class="range-value">1.0</span>
                                    </div>
                                    <div class="form-group">
                                        <label>Rotation</label>
                                        <input type="range" class="form-control-range" id="gauge-rotation" 
                                               min="0" max="360" step="1" value="0">
                                        <span class="range-value">0°</span>
                                    </div>
                                    <div class="form-group">
                                        <label>Scale</label>
                                        <input type="range" class="form-control-range" id="gauge-scale" 
                                               min="0.1" max="3" step="0.1" value="1">
                                        <span class="range-value">1.0</span>
                                    </div>
                                    <div class="form-group">
                                        <div class="form-check">
                                            <input class="form-check-input" type="checkbox" id="gauge-visible" checked>
                                            <label class="form-check-label">Visible</label>
                                        </div>
                                        <div class="form-check">
                                            <input class="form-check-input" type="checkbox" id="gauge-active" checked>
                                            <label class="form-check-label">Active</label>
                                        </div>
                                    </div>
                                </div>

                                <div class="property-section" id="no-selection">
                                    <div class="no-selection-message">
                                        <i class="fas fa-mouse-pointer"></i>
                                        <p>Select a gauge to edit properties</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="performance-panel">
                            <h3>Performance</h3>
                            <div class="performance-metrics" id="performance-metrics">
                                <div class="metric">
                                    <label>Frame Rate</label>
                                    <div class="metric-value" id="perf-fps">60 FPS</div>
                                </div>
                                <div class="metric">
                                    <label>Render Time</label>
                                    <div class="metric-value" id="perf-render">2ms</div>
                                </div>
                                <div class="metric">
                                    <label>Update Time</label>
                                    <div class="metric-value" id="perf-update">1ms</div>
                                </div>
                                <div class="metric">
                                    <label>Active Animations</label>
                                    <div class="metric-value" id="perf-animations">0</div>
                                </div>
                                <div class="metric">
                                    <label>Memory Usage</label>
                                    <div class="metric-value" id="perf-memory">--</div>
                                </div>
                            </div>
                            <div class="performance-chart">
                                <canvas id="performance-chart" width="200" height="100"></canvas>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Inject dashboard into page
        if (!document.getElementById('gauge-simulation-dashboard')) {
            document.body.insertAdjacentHTML('beforeend', dashboardHTML);
        }
        
        this.dashboardContainer = document.getElementById('gauge-simulation-dashboard');
    }

    /**
     * Setup tab navigation for sidebars
     */
    setupTabNavigation() {
        const tabButtons = document.querySelectorAll('.tab-btn');
        const tabPanels = document.querySelectorAll('.tab-panel');

        tabButtons.forEach(button => {
            button.addEventListener('click', () => {
                const targetTab = button.dataset.tab;
                
                // Update button states
                tabButtons.forEach(btn => btn.classList.remove('active'));
                button.classList.add('active');
                
                // Update panel visibility
                tabPanels.forEach(panel => {
                    panel.classList.remove('active');
                    if (panel.id === targetTab + '-panel') {
                        panel.classList.add('active');
                    }
                });
            });
        });
    }

    /**
     * Initialize template library
     */
    initializeTemplateLibrary() {
        const templateContainer = document.getElementById('template-library');
        const templates = this.simulationEngine.gaugeTemplates;
        
        let html = '';
        for (const [templateId, template] of templates) {
            html += `
                <div class="template-item" data-template="${templateId}">
                    <div class="template-preview">
                        <canvas class="template-canvas" width="80" height="80"></canvas>
                    </div>
                    <div class="template-info">
                        <div class="template-name">${template.name}</div>
                        <div class="template-type">${template.type}</div>
                    </div>
                    <div class="template-actions">
                        <button class="btn btn-sm btn-primary add-template" data-template="${templateId}">
                            <i class="fas fa-plus"></i>
                        </button>
                    </div>
                </div>
            `;
        }
        
        templateContainer.innerHTML = html;
        
        // Render template previews
        this.renderTemplatePreviews();
        
        // Setup template addition
        templateContainer.addEventListener('click', (e) => {
            if (e.target.closest('.add-template')) {
                const templateId = e.target.closest('.add-template').dataset.template;
                this.addGaugeFromTemplate(templateId);
            }
        });
    }

    /**
     * Render template previews
     */
    renderTemplatePreviews() {
        const templateItems = document.querySelectorAll('.template-item');
        
        templateItems.forEach(item => {
            const templateId = item.dataset.template;
            const canvas = item.querySelector('.template-canvas');
            const ctx = canvas.getContext('2d');
            
            // Create a small preview gauge
            const template = this.simulationEngine.gaugeTemplates.get(templateId);
            if (template) {
                this.renderTemplatePreview(ctx, template, 80, 80);
            }
        });
    }

    /**
     * Render individual template preview
     */
    renderTemplatePreview(ctx, template, width, height) {
        ctx.clearRect(0, 0, width, height);
        ctx.save();
        
        const centerX = width / 2;
        const centerY = height / 2;
        const radius = Math.min(width, height) / 2 - 5;
        
        switch (template.type) {
            case 'analog':
                // Draw simplified analog gauge
                ctx.beginPath();
                ctx.arc(centerX, centerY, radius * 0.8, 0, 2 * Math.PI);
                ctx.fillStyle = template.face?.backgroundColor || '#000000';
                ctx.fill();
                ctx.strokeStyle = template.face?.borderColor || '#ffffff';
                ctx.lineWidth = 1;
                ctx.stroke();
                
                // Draw needle
                const needleAngle = -Math.PI / 4; // 45 degrees
                ctx.beginPath();
                ctx.strokeStyle = template.needle?.color || '#ff0000';
                ctx.lineWidth = 2;
                ctx.moveTo(centerX, centerY);
                ctx.lineTo(
                    centerX + Math.cos(needleAngle) * radius * 0.6,
                    centerY + Math.sin(needleAngle) * radius * 0.6
                );
                ctx.stroke();
                break;
                
            case 'digital':
                ctx.fillStyle = template.backgroundColor || '#000000';
                ctx.fillRect(centerX - radius, centerY - radius / 2, radius * 2, radius);
                ctx.strokeStyle = '#333333';
                ctx.strokeRect(centerX - radius, centerY - radius / 2, radius * 2, radius);
                
                ctx.fillStyle = template.textColor || '#00ff00';
                ctx.font = '12px monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('123', centerX, centerY);
                break;
                
            case 'bar':
                const barWidth = radius * 1.5;
                const barHeight = radius / 2;
                ctx.fillStyle = template.backgroundColor || '#333333';
                ctx.fillRect(centerX - barWidth / 2, centerY - barHeight / 2, barWidth, barHeight);
                
                ctx.fillStyle = template.fillColor || '#2ecc71';
                ctx.fillRect(centerX - barWidth / 2 + 2, centerY - barHeight / 2 + 2, barWidth * 0.6, barHeight - 4);
                break;
        }
        
        ctx.restore();
    }

    /**
     * Initialize property panel
     */
    initializePropertyPanel() {
        // Setup range input updates
        document.querySelectorAll('.form-control-range').forEach(range => {
            const valueSpan = range.parentNode.querySelector('.range-value');
            
            range.addEventListener('input', () => {
                let value = range.value;
                if (range.id === 'gauge-rotation') {
                    value += '°';
                }
                if (valueSpan) {
                    valueSpan.textContent = value;
                }
                
                // Apply property change
                this.applyPropertyChange(range.id, parseFloat(range.value));
            });
        });
        
        // Setup input field updates
        document.querySelectorAll('#gauge-properties input, #gauge-properties select').forEach(input => {
            input.addEventListener('change', () => {
                this.applyPropertyChange(input.id, input.value);
            });
        });
        
        // Setup checkbox updates
        document.querySelectorAll('#gauge-properties .form-check-input').forEach(checkbox => {
            checkbox.addEventListener('change', () => {
                this.applyPropertyChange(checkbox.id, checkbox.checked);
            });
        });
    }

    /**
     * Initialize data source panel
     */
    initializeDataSourcePanel() {
        const dataSourceList = document.getElementById('data-source-list');
        const dataSources = this.simulationEngine.dataSources;
        
        let html = '';
        for (const [sourceId, source] of dataSources) {
            html += `
                <div class="data-source-item ${source.connected ? 'connected' : 'disconnected'}" data-source="${sourceId}">
                    <div class="data-source-header">
                        <div class="data-source-name">${source.name}</div>
                        <div class="data-source-status">
                            <i class="fas fa-circle ${source.connected ? 'text-success' : 'text-danger'}"></i>
                        </div>
                    </div>
                    <div class="data-source-type">${source.type.toUpperCase()}</div>
                    <div class="data-parameters" id="data-params-${sourceId}">
                        <!-- Parameters will be loaded dynamically -->
                    </div>
                </div>
            `;
        }
        
        dataSourceList.innerHTML = html;
        
        // Load data parameters
        this.updateDataSourceParameters();
        
        // Setup simulation controls
        this.setupSimulationControls();
    }

    /**
     * Update data source parameters display
     */
    updateDataSourceParameters() {
        const dataSources = this.simulationEngine.dataSources;
        
        for (const [sourceId, source] of dataSources) {
            const container = document.getElementById(`data-params-${sourceId}`);
            if (container && source.data) {
                let html = '';
                for (const [paramKey, paramData] of source.data) {
                    html += `
                        <div class="data-parameter" data-source="${sourceId}" data-param="${paramKey}">
                            <div class="param-name">${paramKey}</div>
                            <div class="param-value">${paramData.value.toFixed(1)} ${paramData.unit || ''}</div>
                            <div class="param-range">${paramData.min} - ${paramData.max}</div>
                        </div>
                    `;
                }
                container.innerHTML = html;
            }
        }
    }

    /**
     * Setup simulation controls
     */
    setupSimulationControls() {
        const patternSelect = document.getElementById('simulation-pattern');
        const frequencyRange = document.getElementById('simulation-frequency');
        const amplitudeRange = document.getElementById('simulation-amplitude');
        
        // Update test data source settings
        const updateTestSource = () => {
            const testSource = this.simulationEngine.dataSources.get('test');
            if (testSource) {
                testSource.currentPattern = patternSelect.value;
                testSource.frequency = parseFloat(frequencyRange.value);
                testSource.amplitude = parseFloat(amplitudeRange.value);
            }
        };
        
        patternSelect.addEventListener('change', updateTestSource);
        frequencyRange.addEventListener('input', () => {
            frequencyRange.parentNode.querySelector('.range-value').textContent = frequencyRange.value;
            updateTestSource();
        });
        amplitudeRange.addEventListener('input', () => {
            amplitudeRange.parentNode.querySelector('.range-value').textContent = amplitudeRange.value;
            updateTestSource();
        });
    }

    /**
     * Initialize toolbar
     */
    initializeToolbar() {
        // Tool selection
        document.querySelectorAll('.toolbar-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.tool) {
                    // Update active tool
                    document.querySelectorAll('.toolbar-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    this.state.activeTool = btn.dataset.tool;
                }
            });
        });
        
        // Canvas controls
        document.getElementById('zoom-in')?.addEventListener('click', () => this.zoomCanvas(1.2));
        document.getElementById('zoom-out')?.addEventListener('click', () => this.zoomCanvas(0.8));
        document.getElementById('zoom-fit')?.addEventListener('click', () => this.fitCanvas());
        document.getElementById('toggle-grid')?.addEventListener('click', () => this.toggleGrid());
        document.getElementById('auto-layout')?.addEventListener('click', () => this.autoLayoutGauges());
        
        // Alignment tools
        document.getElementById('align-left')?.addEventListener('click', () => this.alignGauges('left'));
        document.getElementById('align-center')?.addEventListener('click', () => this.alignGauges('center'));
        document.getElementById('align-right')?.addEventListener('click', () => this.alignGauges('right'));
        
        // Zoom slider
        const zoomSlider = document.getElementById('zoom-slider');
        if (zoomSlider) {
            zoomSlider.addEventListener('input', () => {
                const zoomLevel = parseInt(zoomSlider.value) / 100;
                this.setCanvasZoom(zoomLevel);
                document.querySelector('.zoom-value').textContent = zoomSlider.value + '%';
            });
        }
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Dashboard controls
        document.getElementById('start-simulation')?.addEventListener('click', () => this.startSimulation());
        document.getElementById('stop-simulation')?.addEventListener('click', () => this.stopSimulation());
        document.getElementById('export-simulation')?.addEventListener('click', () => this.exportConfiguration());
        document.getElementById('import-simulation')?.addEventListener('click', () => this.importConfiguration());
        document.getElementById('close-simulation-dashboard')?.addEventListener('click', () => this.hide());
        
        // Custom template creation
        document.getElementById('create-custom-template')?.addEventListener('click', () => this.createCustomTemplate());
        
        // Layer controls
        document.getElementById('show-all-gauges')?.addEventListener('click', () => this.showAllGauges());
        document.getElementById('hide-all-gauges')?.addEventListener('click', () => this.hideAllGauges());
        document.getElementById('delete-all-gauges')?.addEventListener('click', () => this.deleteAllGauges());
        
        // Canvas interaction
        this.setupCanvasInteraction();
        
        // Simulation engine events
        this.simulationEngine.on('gaugeCreated', (data) => this.onGaugeCreated(data));
        this.simulationEngine.on('gaugeRemoved', (data) => this.onGaugeRemoved(data));
        this.simulationEngine.on('simulationStarted', () => this.onSimulationStarted());
        this.simulationEngine.on('simulationStopped', () => this.onSimulationStopped());
        
        // Performance monitoring
        this.setupPerformanceMonitoring();
        
        console.log('Dashboard event listeners set up');
    }

    /**
     * Setup canvas interaction
     */
    setupCanvasInteraction() {
        const canvas = this.simulationEngine.canvas;
        if (!canvas) return;
        
        canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
        canvas.addEventListener('mousedown', (e) => this.handleCanvasMouseDown(e));
        canvas.addEventListener('mousemove', (e) => this.handleCanvasMouseMove(e));
        canvas.addEventListener('mouseup', (e) => this.handleCanvasMouseUp(e));
        canvas.addEventListener('dblclick', (e) => this.handleCanvasDoubleClick(e));
        canvas.addEventListener('contextmenu', (e) => this.handleCanvasContextMenu(e));
    }

    /**
     * Handle canvas click events
     */
    handleCanvasClick(event) {
        const rect = this.simulationEngine.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        
        // Check if adding new gauge
        if (this.state.activeTool === 'add-gauge-tool') {
            this.addGaugeAtPosition(x, y);
            return;
        }
        
        // Check for gauge selection
        let selectedGauge = null;
        for (const gauge of this.simulationEngine.gauges.values()) {
            if (gauge.containsPoint(x, y)) {
                selectedGauge = gauge;
                break;
            }
        }
        
        this.selectGauge(selectedGauge);
    }

    /**
     * Handle canvas mouse down events
     */
    handleCanvasMouseDown(event) {
        if (this.state.activeTool === 'move-tool' || event.shiftKey) {
            const rect = this.simulationEngine.canvas.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;
            
            // Start dragging if over a gauge
            for (const gauge of this.simulationEngine.gauges.values()) {
                if (gauge.containsPoint(x, y)) {
                    this.isDragging = true;
                    this.draggedGauge = gauge;
                    this.dragOffset = {
                        x: x - gauge.position.x,
                        y: y - gauge.position.y
                    };
                    break;
                }
            }
        }
    }

    /**
     * Handle canvas mouse move events
     */
    handleCanvasMouseMove(event) {
        if (this.isDragging && this.draggedGauge) {
            const rect = this.simulationEngine.canvas.getBoundingClientRect();
            const x = event.clientX - rect.left - this.dragOffset.x;
            const y = event.clientY - rect.top - this.dragOffset.y;
            
            // Snap to grid if enabled
            let finalX = x, finalY = y;
            if (this.state.snapToGrid && this.state.gridEnabled) {
                finalX = Math.round(x / this.state.gridSize) * this.state.gridSize;
                finalY = Math.round(y / this.state.gridSize) * this.state.gridSize;
            }
            
            this.draggedGauge.setPosition(finalX, finalY);
            this.updatePropertyPanel();
        }
    }

    /**
     * Handle canvas mouse up events
     */
    handleCanvasMouseUp(event) {
        if (this.isDragging) {
            this.isDragging = false;
            this.draggedGauge = null;
            this.dragOffset = null;
        }
    }

    /**
     * Handle canvas double click events
     */
    handleCanvasDoubleClick(event) {
        const rect = this.simulationEngine.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        
        // Open gauge editor on double click
        for (const gauge of this.simulationEngine.gauges.values()) {
            if (gauge.containsPoint(x, y)) {
                this.openGaugeEditor(gauge);
                break;
            }
        }
    }

    /**
     * Handle canvas context menu
     */
    handleCanvasContextMenu(event) {
        event.preventDefault();
        
        const rect = this.simulationEngine.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        
        // Show context menu for gauge or canvas
        let targetGauge = null;
        for (const gauge of this.simulationEngine.gauges.values()) {
            if (gauge.containsPoint(x, y)) {
                targetGauge = gauge;
                break;
            }
        }
        
        this.showContextMenu(event.clientX, event.clientY, targetGauge);
    }

    /**
     * Show dashboard
     */
    show() {
        if (this.dashboardContainer) {
            this.dashboardContainer.style.display = 'block';
            this.isVisible = true;
            
            // Initialize simulation engine canvas in the dashboard
            const canvasContainer = document.getElementById('canvas-container');
            if (canvasContainer && !canvasContainer.contains(this.simulationEngine.canvas)) {
                canvasContainer.appendChild(this.simulationEngine.canvas);
            }
            
            this.updateLayerList();
            this.updateDataSourceParameters();
            this.updateCanvasStatus();
            
            console.log('Gauge Simulation Dashboard shown');
        }
    }

    /**
     * Hide dashboard
     */
    hide() {
        if (this.dashboardContainer) {
            this.dashboardContainer.style.display = 'none';
            this.isVisible = false;
            console.log('Gauge Simulation Dashboard hidden');
        }
    }

    /**
     * Add gauge from template
     */
    addGaugeFromTemplate(templateId) {
        const canvasRect = this.simulationEngine.canvas.getBoundingClientRect();
        const centerX = this.simulationEngine.config.width / 2;
        const centerY = this.simulationEngine.config.height / 2;
        
        this.addGaugeAtPosition(centerX, centerY, templateId);
    }

    /**
     * Add gauge at specific position
     */
    addGaugeAtPosition(x, y, templateId = null) {
        templateId = templateId || this.state.selectedTemplate;
        
        const gaugeId = `gauge_${Date.now()}`;
        const options = { x: x - 100, y: y - 100 }; // Center on click point
        
        try {
            const gauge = this.simulationEngine.createGauge(gaugeId, templateId, options);
            
            // Auto-bind to first available data source parameter
            const obdSource = this.simulationEngine.dataSources.get('obd');
            if (obdSource && obdSource.data.size > 0) {
                const firstParam = obdSource.data.keys().next().value;
                this.simulationEngine.bindGaugeData(gaugeId, 'obd', firstParam);
            }
            
            console.log(`Added gauge '${gaugeId}' at (${x}, ${y})`);
            this.selectGauge(gauge);
            
        } catch (error) {
            console.error('Failed to add gauge:', error);
            alert('Failed to add gauge: ' + error.message);
        }
    }

    /**
     * Select gauge for editing
     */
    selectGauge(gauge) {
        // Deselect previous gauge
        if (this.selectedGauge) {
            // Visual feedback would go here
        }
        
        this.selectedGauge = gauge;
        this.updatePropertyPanel();
        this.updateLayerList();
        
        if (gauge) {
            console.log(`Selected gauge: ${gauge.id}`);
        }
    }

    /**
     * Update property panel for selected gauge
     */
    updatePropertyPanel() {
        const sections = document.querySelectorAll('.property-section');
        sections.forEach(section => section.style.display = 'none');
        
        if (this.selectedGauge) {
            // Show gauge property sections
            document.getElementById('gauge-properties').style.display = 'block';
            document.getElementById('animation-properties').style.display = 'block';
            document.getElementById('appearance-properties').style.display = 'block';
            
            // Update form values
            const gauge = this.selectedGauge;
            const position = gauge.getPosition();
            
            document.getElementById('gauge-name').value = gauge.id;
            document.getElementById('gauge-x').value = position.x;
            document.getElementById('gauge-y').value = position.y;
            document.getElementById('gauge-width').value = gauge.size.width;
            document.getElementById('gauge-height').value = gauge.size.height;
            document.getElementById('gauge-min').value = gauge.minValue;
            document.getElementById('gauge-max').value = gauge.maxValue;
            document.getElementById('gauge-unit').value = gauge.unit;
            document.getElementById('gauge-opacity').value = gauge.opacity;
            document.getElementById('gauge-rotation').value = gauge.rotation * 180 / Math.PI;
            document.getElementById('gauge-scale').value = gauge.scale;
            document.getElementById('gauge-visible').checked = gauge.isVisible;
            document.getElementById('gauge-active').checked = gauge.isActive;
            
            // Update range displays
            document.querySelectorAll('.form-control-range').forEach(range => {
                const valueSpan = range.parentNode.querySelector('.range-value');
                if (valueSpan) {
                    let value = range.value;
                    if (range.id === 'gauge-rotation') {
                        value += '°';
                    }
                    valueSpan.textContent = value;
                }
            });
            
        } else {
            // Show no selection message
            document.getElementById('no-selection').style.display = 'block';
        }
    }

    /**
     * Apply property change to selected gauge
     */
    applyPropertyChange(propertyId, value) {
        if (!this.selectedGauge) return;
        
        const gauge = this.selectedGauge;
        
        switch (propertyId) {
            case 'gauge-x':
            case 'gauge-y':
                const x = parseFloat(document.getElementById('gauge-x').value) || gauge.position.x;
                const y = parseFloat(document.getElementById('gauge-y').value) || gauge.position.y;
                gauge.setPosition(x, y);
                break;
            case 'gauge-width':
            case 'gauge-height':
                const width = parseFloat(document.getElementById('gauge-width').value) || gauge.size.width;
                const height = parseFloat(document.getElementById('gauge-height').value) || gauge.size.height;
                gauge.setSize(width, height);
                break;
            case 'gauge-min':
                gauge.minValue = parseFloat(value) || 0;
                break;
            case 'gauge-max':
                gauge.maxValue = parseFloat(value) || 100;
                break;
            case 'gauge-unit':
                gauge.setUnit(value);
                break;
            case 'gauge-opacity':
                gauge.opacity = parseFloat(value);
                break;
            case 'gauge-rotation':
                gauge.rotation = parseFloat(value) * Math.PI / 180;
                break;
            case 'gauge-scale':
                gauge.scale = parseFloat(value);
                break;
            case 'gauge-visible':
                gauge.isVisible = value;
                break;
            case 'gauge-active':
                gauge.isActive = value;
                if (value) {
                    this.simulationEngine.activeGauges.add(gauge.id);
                } else {
                    this.simulationEngine.activeGauges.delete(gauge.id);
                }
                break;
            case 'animation-speed':
                gauge.animationSpeed = parseFloat(value);
                break;
            case 'animation-damping':
                gauge.damping = parseFloat(value);
                break;
            case 'spring-constant':
                gauge.physics.springConstant = parseFloat(value);
                break;
        }
    }

    /**
     * Update layer list
     */
    updateLayerList() {
        const layerList = document.getElementById('layer-list');
        const gauges = this.simulationEngine.getAllGauges();
        
        let html = '';
        gauges.forEach(gauge => {
            const isSelected = gauge === this.selectedGauge;
            html += `
                <div class="layer-item ${isSelected ? 'selected' : ''}" data-gauge="${gauge.id}">
                    <div class="layer-info">
                        <div class="layer-name">${gauge.id}</div>
                        <div class="layer-type">${gauge.templateId}</div>
                    </div>
                    <div class="layer-controls">
                        <button class="layer-btn ${gauge.isVisible ? 'active' : ''}" data-action="toggle-visibility" title="Toggle Visibility">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="layer-btn ${gauge.isActive ? 'active' : ''}" data-action="toggle-active" title="Toggle Active">
                            <i class="fas fa-power-off"></i>
                        </button>
                        <button class="layer-btn" data-action="delete" title="Delete Gauge">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            `;
        });
        
        layerList.innerHTML = html || '<div class="no-layers">No gauges created</div>';
        
        // Setup layer interaction
        layerList.querySelectorAll('.layer-item').forEach(item => {
            item.addEventListener('click', (e) => {
                if (!e.target.closest('.layer-btn')) {
                    const gaugeId = item.dataset.gauge;
                    const gauge = this.simulationEngine.getGauge(gaugeId);
                    this.selectGauge(gauge);
                }
            });
        });
        
        layerList.querySelectorAll('.layer-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const action = btn.dataset.action;
                const gaugeId = btn.closest('.layer-item').dataset.gauge;
                const gauge = this.simulationEngine.getGauge(gaugeId);
                
                if (gauge) {
                    this.handleLayerAction(action, gauge, btn);
                }
            });
        });
    }

    /**
     * Handle layer actions
     */
    handleLayerAction(action, gauge, button) {
        switch (action) {
            case 'toggle-visibility':
                gauge.isVisible = !gauge.isVisible;
                button.classList.toggle('active', gauge.isVisible);
                break;
            case 'toggle-active':
                gauge.isActive = !gauge.isActive;
                if (gauge.isActive) {
                    this.simulationEngine.activeGauges.add(gauge.id);
                } else {
                    this.simulationEngine.activeGauges.delete(gauge.id);
                }
                button.classList.toggle('active', gauge.isActive);
                break;
            case 'delete':
                if (confirm(`Delete gauge '${gauge.id}'?`)) {
                    this.simulationEngine.removeGauge(gauge.id);
                    if (this.selectedGauge === gauge) {
                        this.selectGauge(null);
                    }
                }
                break;
        }
    }

    /**
     * Start simulation
     */
    startSimulation() {
        try {
            this.simulationEngine.start();
            document.getElementById('start-simulation').disabled = true;
            document.getElementById('stop-simulation').disabled = false;
            document.getElementById('engine-status').textContent = 'RUNNING';
            document.getElementById('engine-status').className = 'engine-status running';
        } catch (error) {
            console.error('Failed to start simulation:', error);
            alert('Failed to start simulation: ' + error.message);
        }
    }

    /**
     * Stop simulation
     */
    stopSimulation() {
        this.simulationEngine.stop();
        document.getElementById('start-simulation').disabled = false;
        document.getElementById('stop-simulation').disabled = true;
        document.getElementById('engine-status').textContent = 'STOPPED';
        document.getElementById('engine-status').className = 'engine-status stopped';
    }

    /**
     * Setup performance monitoring
     */
    setupPerformanceMonitoring() {
        setInterval(() => {
            if (this.isVisible && this.simulationEngine.animation.running) {
                this.updatePerformanceDisplay();
            }
        }, 1000);
    }

    /**
     * Update performance display
     */
    updatePerformanceDisplay() {
        const fps = this.simulationEngine.animation.fps.toFixed(0);
        const renderTime = this.simulationEngine.performance.renderTime.toFixed(1);
        const updateTime = this.simulationEngine.performance.updateTime.toFixed(1);
        const activeAnimations = this.simulationEngine.performance.activeAnimations;
        
        document.getElementById('fps-display').textContent = fps;
        document.getElementById('perf-fps').textContent = fps + ' FPS';
        document.getElementById('perf-render').textContent = renderTime + 'ms';
        document.getElementById('perf-update').textContent = updateTime + 'ms';
        document.getElementById('perf-animations').textContent = activeAnimations;
        
        // Update canvas status
        this.updateCanvasStatus();
    }

    /**
     * Update canvas status
     */
    updateCanvasStatus() {
        document.getElementById('canvas-dimensions').textContent = 
            `${this.simulationEngine.config.width}x${this.simulationEngine.config.height}`;
        document.getElementById('gauge-count').textContent = this.simulationEngine.gauges.size;
        
        const fps = this.simulationEngine.animation.fps;
        let performanceStatus = 'Excellent';
        if (fps < 60) performanceStatus = 'Good';
        if (fps < 45) performanceStatus = 'Fair';
        if (fps < 30) performanceStatus = 'Poor';
        
        document.getElementById('performance-display').textContent = performanceStatus;
    }

    /**
     * Event handlers for simulation engine
     */
    onGaugeCreated(data) {
        this.updateLayerList();
        this.updateCanvasStatus();
    }

    onGaugeRemoved(data) {
        this.updateLayerList();
        this.updateCanvasStatus();
        if (this.selectedGauge && this.selectedGauge.id === data.id) {
            this.selectGauge(null);
        }
    }

    onSimulationStarted() {
        console.log('Simulation started');
    }

    onSimulationStopped() {
        console.log('Simulation stopped');
    }

    /**
     * Show all gauges
     */
    showAllGauges() {
        for (const gauge of this.simulationEngine.gauges.values()) {
            gauge.isVisible = true;
        }
        this.updateLayerList();
    }

    /**
     * Hide all gauges
     */
    hideAllGauges() {
        for (const gauge of this.simulationEngine.gauges.values()) {
            gauge.isVisible = false;
        }
        this.updateLayerList();
    }

    /**
     * Delete all gauges
     */
    deleteAllGauges() {
        if (confirm('Delete all gauges? This action cannot be undone.')) {
            const gaugeIds = Array.from(this.simulationEngine.gauges.keys());
            gaugeIds.forEach(id => this.simulationEngine.removeGauge(id));
            this.selectGauge(null);
        }
    }

    /**
     * Export configuration
     */
    exportConfiguration() {
        try {
            const config = this.simulationEngine.exportConfiguration();
            const dataStr = JSON.stringify(config, null, 2);
            const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
            
            const exportFileDefaultName = `gaugeforge-simulation-${new Date().toISOString().split('T')[0]}.json`;
            
            const linkElement = document.createElement('a');
            linkElement.setAttribute('href', dataUri);
            linkElement.setAttribute('download', exportFileDefaultName);
            linkElement.click();

            console.log('Configuration exported successfully');
        } catch (error) {
            console.error('Failed to export configuration:', error);
            alert('Failed to export configuration: ' + error.message);
        }
    }

    /**
     * Import configuration
     */
    importConfiguration() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        const config = JSON.parse(e.target.result);
                        this.simulationEngine.importConfiguration(config);
                        this.updateLayerList();
                        this.updateCanvasStatus();
                        console.log('Configuration imported successfully');
                    } catch (error) {
                        console.error('Failed to import configuration:', error);
                        alert('Failed to import configuration: ' + error.message);
                    }
                };
                reader.readAsText(file);
            }
        });
        input.click();
    }

    /**
     * Canvas utility methods
     */
    zoomCanvas(factor) {
        const currentZoom = parseInt(document.getElementById('zoom-slider').value);
        const newZoom = Math.max(25, Math.min(200, currentZoom * factor));
        document.getElementById('zoom-slider').value = newZoom;
        this.setCanvasZoom(newZoom / 100);
        document.querySelector('.zoom-value').textContent = newZoom + '%';
    }

    setCanvasZoom(level) {
        const canvas = this.simulationEngine.canvas;
        canvas.style.transform = `scale(${level})`;
        canvas.style.transformOrigin = 'top left';
    }

    fitCanvas() {
        const container = document.getElementById('canvas-container');
        const canvas = this.simulationEngine.canvas;
        
        const containerRect = container.getBoundingClientRect();
        const scaleX = containerRect.width / canvas.width;
        const scaleY = containerRect.height / canvas.height;
        const scale = Math.min(scaleX, scaleY, 1) * 0.9; // 90% to add some padding
        
        const zoomPercent = Math.round(scale * 100);
        document.getElementById('zoom-slider').value = zoomPercent;
        this.setCanvasZoom(scale);
        document.querySelector('.zoom-value').textContent = zoomPercent + '%';
    }

    toggleGrid() {
        this.state.gridEnabled = !this.state.gridEnabled;
        const gridOverlay = document.getElementById('canvas-grid');
        gridOverlay.style.display = this.state.gridEnabled ? 'block' : 'none';
        
        if (this.state.gridEnabled) {
            this.renderGrid();
        }
    }

    renderGrid() {
        const gridOverlay = document.getElementById('canvas-grid');
        const gridSize = this.state.gridSize;
        const canvas = this.simulationEngine.canvas;
        
        let gridHTML = '';
        for (let x = 0; x < canvas.width; x += gridSize) {
            gridHTML += `<div class="grid-line vertical" style="left: ${x}px;"></div>`;
        }
        for (let y = 0; y < canvas.height; y += gridSize) {
            gridHTML += `<div class="grid-line horizontal" style="top: ${y}px;"></div>`;
        }
        
        gridOverlay.innerHTML = gridHTML;
    }

    /**
     * Auto layout gauges
     */
    autoLayoutGauges() {
        const gauges = this.simulationEngine.getAllGauges();
        if (gauges.length === 0) return;
        
        const canvasWidth = this.simulationEngine.config.width;
        const canvasHeight = this.simulationEngine.config.height;
        const padding = 50;
        
        const cols = Math.ceil(Math.sqrt(gauges.length));
        const rows = Math.ceil(gauges.length / cols);
        
        const cellWidth = (canvasWidth - padding * 2) / cols;
        const cellHeight = (canvasHeight - padding * 2) / rows;
        
        gauges.forEach((gauge, index) => {
            const col = index % cols;
            const row = Math.floor(index / cols);
            
            const x = padding + col * cellWidth + (cellWidth - gauge.size.width) / 2;
            const y = padding + row * cellHeight + (cellHeight - gauge.size.height) / 2;
            
            gauge.setPosition(x, y);
        });
        
        this.updatePropertyPanel();
        console.log(`Auto-laid out ${gauges.length} gauges`);
    }

    /**
     * Align gauges
     */
    alignGauges(alignment) {
        const selectedGauges = [this.selectedGauge].filter(g => g !== null);
        if (selectedGauges.length === 0) {
            // If no selection, align all gauges
            selectedGauges.push(...this.simulationEngine.getAllGauges());
        }
        
        if (selectedGauges.length < 2) return;
        
        const positions = selectedGauges.map(g => g.getPosition());
        
        switch (alignment) {
            case 'left':
                const minX = Math.min(...positions.map(p => p.x));
                selectedGauges.forEach(gauge => gauge.setPosition(minX, gauge.position.y));
                break;
            case 'center':
                const avgX = positions.reduce((sum, p) => sum + p.x, 0) / positions.length;
                selectedGauges.forEach(gauge => gauge.setPosition(avgX, gauge.position.y));
                break;
            case 'right':
                const maxX = Math.max(...positions.map(p => p.x));
                selectedGauges.forEach(gauge => gauge.setPosition(maxX, gauge.position.y));
                break;
        }
        
        this.updatePropertyPanel();
    }

    /**
     * Create custom template
     */
    createCustomTemplate() {
        // This would open a template editor dialog
        alert('Custom template creation feature would be implemented here');
    }

    /**
     * Open gauge editor
     */
    openGaugeEditor(gauge) {
        // This would open a detailed gauge editor
        this.selectGauge(gauge);
        console.log(`Opening editor for gauge: ${gauge.id}`);
    }

    /**
     * Show context menu
     */
    showContextMenu(x, y, targetGauge) {
        // Context menu implementation would go here
        console.log('Context menu requested', { x, y, targetGauge });
    }

    /**
     * Cleanup dashboard resources
     */
    destroy() {
        // Cleanup resources
        if (this.dashboardContainer) {
            this.dashboardContainer.remove();
        }
        
        console.log('Gauge Simulation Dashboard destroyed');
    }
}

// Export for use in main application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GaugeSimulationDashboard };
} else if (typeof window !== 'undefined') {
    window.GaugeSimulationDashboard = GaugeSimulationDashboard;
}