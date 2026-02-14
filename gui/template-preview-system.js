/**
 * Template Preview System
 * 
 * Provides comprehensive visual preview of gauge templates including:
 * - Visual gauge layout with positions
 * - Template metadata and vehicle information
 * - Pin assignment visualization with conflict detection
 * - Compatibility checks and platform requirements
 * 
 * @version 1.0.0
 * @author GaugeForge Team
 */

class TemplatePreviewSystem {
    constructor() {
        this.currentTemplate = null;
        this.previewModal = null;
        this.activeTab = 'overview';
        this.platformManager = null;
        
        this.init();
    }

    init() {
        this.createPreviewModal();
        this.setupEventListeners();
        console.log('Template Preview System initialized');
    }

    /**
     * Show preview for a template
     */
    showPreview(template) {
        this.currentTemplate = template;
        this.updatePreviewContent();
        this.showModal();
    }

    /**
     * Create the preview modal structure
     */
    createPreviewModal() {
        this.previewModal = document.createElement('div');
        this.previewModal.className = 'template-preview-modal hidden';
        this.previewModal.id = 'templatePreviewModal';
        
        this.previewModal.innerHTML = `
            <div class="template-preview-overlay">
                <div class="template-preview-container">
                    <!-- Header -->
                    <div class="template-preview-header">
                        <div class="template-preview-title">
                            <h2><i class="fas fa-eye"></i> Template Preview</h2>
                            <button class="close-preview-btn" id="closePreviewBtn">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                        <div class="template-preview-subtitle">
                            <span id="templateName">Loading...</span>
                            <span class="template-preview-separator">•</span>
                            <span id="templateVehicle">Loading...</span>
                        </div>
                    </div>

                    <!-- Tab Navigation -->
                    <div class="template-preview-tabs">
                        <button class="preview-tab-btn active" data-tab="overview">
                            <i class="fas fa-info-circle"></i> Overview
                        </button>
                        <button class="preview-tab-btn" data-tab="gauges">
                            <i class="fas fa-tachometer-alt"></i> Gauges
                        </button>
                        <button class="preview-tab-btn" data-tab="pins">
                            <i class="fas fa-microchip"></i> Pin Assignments
                        </button>
                        <button class="preview-tab-btn" data-tab="compatibility">
                            <i class="fas fa-check-circle"></i> Compatibility
                        </button>
                    </div>

                    <!-- Tab Content -->
                    <div class="template-preview-content">
                        <!-- Overview Tab -->
                        <div class="preview-tab-content active" data-tab="overview">
                            <div class="preview-overview-grid">
                                <div class="preview-metadata-card">
                                    <h3><i class="fas fa-info-circle"></i> Template Information</h3>
                                    <div class="metadata-grid">
                                        <div class="metadata-item">
                                            <label>Author:</label>
                                            <span id="templateAuthor">-</span>
                                        </div>
                                        <div class="metadata-item">
                                            <label>Version:</label>
                                            <span id="templateVersion">-</span>
                                        </div>
                                        <div class="metadata-item">
                                            <label>Status:</label>
                                            <span id="templateStatus" class="status-badge">-</span>
                                        </div>
                                        <div class="metadata-item">
                                            <label>Last Updated:</label>
                                            <span id="templateUpdated">-</span>
                                        </div>
                                    </div>
                                    <div class="template-description">
                                        <label>Description:</label>
                                        <p id="templateDescription">Loading...</p>
                                    </div>
                                    <div class="template-tags">
                                        <label>Tags:</label>
                                        <div id="templateTags" class="tag-container"></div>
                                    </div>
                                </div>
                                
                                <div class="preview-vehicle-card">
                                    <h3><i class="fas fa-car"></i> Vehicle Information</h3>
                                    <div class="vehicle-info-grid">
                                        <div class="vehicle-item">
                                            <label>Make:</label>
                                            <span id="vehicleMake">-</span>
                                        </div>
                                        <div class="vehicle-item">
                                            <label>Model:</label>
                                            <span id="vehicleModel">-</span>
                                        </div>
                                        <div class="vehicle-item">
                                            <label>Year:</label>
                                            <span id="vehicleYear">-</span>
                                        </div>
                                        <div class="vehicle-item">
                                            <label>Engine:</label>
                                            <span id="vehicleEngine">-</span>
                                        </div>
                                        <div class="vehicle-item">
                                            <label>Drivetrain:</label>
                                            <span id="vehicleDrivetrain">-</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Gauges Tab -->
                        <div class="preview-tab-content" data-tab="gauges">
                            <div class="preview-gauges-layout">
                                <div class="gauge-layout-container">
                                    <h3><i class="fas fa-th-large"></i> Gauge Layout</h3>
                                    <div class="gauge-cluster-preview" id="gaugeClusterPreview">
                                        <!-- Gauge positions will be rendered here -->
                                    </div>
                                </div>
                                <div class="gauge-details-container">
                                    <h3><i class="fas fa-list"></i> Gauge Details</h3>
                                    <div class="gauge-details-list" id="gaugeDetailsList">
                                        <!-- Gauge details will be listed here -->
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Pins Tab -->
                        <div class="preview-tab-content" data-tab="pins">
                            <div class="preview-pins-layout">
                                <div class="pin-diagram-container">
                                    <h3><i class="fas fa-microchip"></i> Arduino Pin Assignments</h3>
                                    <div class="arduino-pin-diagram" id="arduinoPinDiagram">
                                        <!-- Pin diagram will be rendered here -->
                                    </div>
                                </div>
                                <div class="pin-usage-summary">
                                    <h3><i class="fas fa-chart-pie"></i> Pin Usage Summary</h3>
                                    <div class="pin-stats" id="pinStats">
                                        <!-- Pin usage statistics -->
                                    </div>
                                    <div class="pin-conflicts" id="pinConflicts">
                                        <!-- Pin conflict warnings -->
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Compatibility Tab -->
                        <div class="preview-tab-content" data-tab="compatibility">
                            <div class="preview-compatibility-layout">
                                <div class="platform-requirements">
                                    <h3><i class="fas fa-server"></i> Platform Requirements</h3>
                                    <div class="requirement-grid" id="platformRequirements">
                                        <!-- Platform requirements will be listed here -->
                                    </div>
                                </div>
                                <div class="compatibility-warnings">
                                    <h3><i class="fas fa-exclamation-triangle"></i> Warnings & Notes</h3>
                                    <div class="warning-list" id="compatibilityWarnings">
                                        <!-- Compatibility warnings -->
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Footer with Actions -->
                    <div class="template-preview-footer">
                        <div class="preview-actions-left">
                            <button class="btn btn-secondary" id="compareTemplateBtn">
                                <i class="fas fa-balance-scale"></i> Compare
                            </button>
                            <button class="btn btn-secondary" id="shareTemplateBtn">
                                <i class="fas fa-share-alt"></i> Share
                            </button>
                        </div>
                        <div class="preview-actions-right">
                            <button class="btn btn-secondary" id="cancelPreviewBtn">
                                <i class="fas fa-times"></i> Cancel
                            </button>
                            <button class="btn btn-primary" id="applyTemplateBtn">
                                <i class="fas fa-check"></i> Apply Template
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(this.previewModal);
    }

    /**
     * Set up event listeners for the preview modal
     */
    setupEventListeners() {
        if (!this.previewModal) return;

        // Tab switching
        const tabButtons = this.previewModal.querySelectorAll('.preview-tab-btn');
        tabButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tabName = e.currentTarget.dataset.tab;
                this.switchTab(tabName);
            });
        });

        // Close button
        const closeBtn = this.previewModal.querySelector('#closePreviewBtn');
        closeBtn?.addEventListener('click', () => this.hideModal());

        // Cancel button
        const cancelBtn = this.previewModal.querySelector('#cancelPreviewBtn');
        cancelBtn?.addEventListener('click', () => this.hideModal());

        // Apply template button
        const applyBtn = this.previewModal.querySelector('#applyTemplateBtn');
        applyBtn?.addEventListener('click', () => this.applyTemplate());

        // Compare template button
        const compareBtn = this.previewModal.querySelector('#compareTemplateBtn');
        compareBtn?.addEventListener('click', () => this.openComparison());

        // Overlay click to close
        const overlay = this.previewModal.querySelector('.template-preview-overlay');
        overlay?.addEventListener('click', (e) => {
            if (e.target === overlay) {
                this.hideModal();
            }
        });

        // Escape key to close
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !this.previewModal.classList.contains('hidden')) {
                this.hideModal();
            }
        });
    }

    /**
     * Switch between preview tabs
     */
    switchTab(tabName) {
        if (!this.previewModal) return;

        // Update active tab button
        const tabButtons = this.previewModal.querySelectorAll('.preview-tab-btn');
        tabButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // Update active tab content
        const tabContents = this.previewModal.querySelectorAll('.preview-tab-content');
        tabContents.forEach(content => {
            content.classList.toggle('active', content.dataset.tab === tabName);
        });

        this.activeTab = tabName;
        this.updateTabContent(tabName);
    }

    /**
     * Update content for the active tab
     */
    updateTabContent(tabName) {
        if (!this.currentTemplate) return;

        switch (tabName) {
            case 'overview':
                this.updateOverviewTab();
                break;
            case 'gauges':
                this.updateGaugesTab();
                break;
            case 'pins':
                this.updatePinsTab();
                break;
            case 'compatibility':
                this.updateCompatibilityTab();
                break;
        }
    }

    /**
     * Update the overview tab content
     */
    updateOverviewTab() {
        const template = this.currentTemplate.template || this.currentTemplate;
        
        // Update metadata
        this.updateElement('templateAuthor', template.author || 'Unknown');
        this.updateElement('templateVersion', template.version || '1.0');
        this.updateElement('templateDescription', template.description || 'No description available');
        
        // Update status badge
        const statusElement = this.previewModal.querySelector('#templateStatus');
        if (statusElement) {
            const tested = template.tested || false;
            statusElement.textContent = tested ? 'Tested' : 'Untested';
            statusElement.className = `status-badge ${tested ? 'tested' : 'untested'}`;
        }

        // Update tags
        const tagsContainer = this.previewModal.querySelector('#templateTags');
        if (tagsContainer && template.tags) {
            tagsContainer.innerHTML = template.tags.map(tag => 
                `<span class="tag">${tag}</span>`
            ).join('');
        }

        // Update vehicle information
        if (template.vehicle) {
            this.updateElement('vehicleMake', template.vehicle.make);
            this.updateElement('vehicleModel', template.vehicle.model);
            this.updateElement('vehicleYear', template.vehicle.year);
            this.updateElement('vehicleEngine', template.vehicle.engine || 'Not specified');
            this.updateElement('vehicleDrivetrain', template.vehicle.drivetrain || 'Not specified');
        }
    }

    /**
     * Update the gauges tab content
     */
    updateGaugesTab() {
        const template = this.currentTemplate.template || this.currentTemplate;
        const gauges = template.configuration?.gauges || [];

        this.renderGaugeLayout(gauges);
        this.renderGaugeDetailsList(gauges);
    }

    /**
     * Render the visual gauge layout
     */
    renderGaugeLayout(gauges) {
        const container = this.previewModal.querySelector('#gaugeClusterPreview');
        if (!container) return;

        container.innerHTML = '';
        container.style.position = 'relative';
        container.style.width = '500px';
        container.style.height = '300px';
        container.style.border = '2px solid #333';
        container.style.borderRadius = '8px';
        container.style.background = 'linear-gradient(135deg, #1e1e1e, #2d2d2d)';
        container.style.margin = '0 auto';

        gauges.forEach((gauge, index) => {
            const gaugeElement = document.createElement('div');
            gaugeElement.className = 'gauge-preview-item';
            
            // Calculate position (use provided position or auto-arrange)
            const position = gauge.position || this.calculateGaugePosition(index, gauges.length);
            
            gaugeElement.style.cssText = `
                position: absolute;
                left: ${position.x}px;
                top: ${position.y}px;
                width: 80px;
                height: 80px;
                border: 3px solid #007acc;
                border-radius: 50%;
                background: radial-gradient(circle, #333, #111);
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                color: #fff;
                font-size: 10px;
                text-align: center;
                box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3);
                transition: transform 0.2s ease;
            `;

            gaugeElement.innerHTML = `
                <div class="gauge-name" style="font-weight: bold; margin-bottom: 2px;">${gauge.name}</div>
                <div class="gauge-range" style="font-size: 8px; opacity: 0.8;">
                    ${gauge.minValue}-${gauge.maxValue} ${gauge.unit}
                </div>
                <div class="gauge-pid" style="font-size: 8px; opacity: 0.6;">
                    ${gauge.pidCode}
                </div>
            `;

            // Add hover effect
            gaugeElement.addEventListener('mouseenter', () => {
                gaugeElement.style.transform = 'scale(1.1)';
                gaugeElement.style.zIndex = '10';
            });

            gaugeElement.addEventListener('mouseleave', () => {
                gaugeElement.style.transform = 'scale(1)';
                gaugeElement.style.zIndex = '1';
            });

            container.appendChild(gaugeElement);
        });
    }

    /**
     * Calculate automatic gauge positions if not provided
     */
    calculateGaugePosition(index, totalGauges) {
        const containerWidth = 500;
        const containerHeight = 300;
        const margin = 50;
        
        // Simple grid layout
        const cols = Math.ceil(Math.sqrt(totalGauges));
        const rows = Math.ceil(totalGauges / cols);
        
        const col = index % cols;
        const row = Math.floor(index / cols);
        
        const x = margin + (col * (containerWidth - 2 * margin) / Math.max(1, cols - 1));
        const y = margin + (row * (containerHeight - 2 * margin) / Math.max(1, rows - 1));
        
        return { x: Math.min(x, containerWidth - 80), y: Math.min(y, containerHeight - 80) };
    }

    /**
     * Render the gauge details list
     */
    renderGaugeDetailsList(gauges) {
        const container = this.previewModal.querySelector('#gaugeDetailsList');
        if (!container) return;

        if (gauges.length === 0) {
            container.innerHTML = '<p class="no-data">No gauges configured in this template.</p>';
            return;
        }

        const listHTML = gauges.map(gauge => `
            <div class="gauge-detail-item">
                <div class="gauge-detail-header">
                    <h4>${gauge.name}</h4>
                    <span class="gauge-enabled-badge ${gauge.enabled !== false ? 'enabled' : 'disabled'}">
                        ${gauge.enabled !== false ? 'Enabled' : 'Disabled'}
                    </span>
                </div>
                <div class="gauge-detail-info">
                    <div class="detail-row">
                        <label>PID Code:</label>
                        <code>${gauge.pidCode}</code>
                    </div>
                    <div class="detail-row">
                        <label>Range:</label>
                        <span>${gauge.minValue} - ${gauge.maxValue} ${gauge.unit}</span>
                    </div>
                    <div class="detail-row">
                        <label>Formula:</label>
                        <code>${gauge.formula || 'x'}</code>
                    </div>
                    <div class="detail-row">
                        <label>Pins:</label>
                        <span>A1:${gauge.pins.A1}, A2:${gauge.pins.A2}, B1:${gauge.pins.B1}, B2:${gauge.pins.B2}</span>
                    </div>
                </div>
            </div>
        `).join('');

        container.innerHTML = listHTML;
    }

    /**
     * Update the pins tab content
     */
    updatePinsTab() {
        const template = this.currentTemplate.template || this.currentTemplate;
        const gauges = template.configuration?.gauges || [];

        this.renderPinDiagram(gauges);
        this.renderPinUsageSummary(gauges);
    }

    /**
     * Render Arduino pin diagram with assignments
     */
    renderPinDiagram(gauges) {
        const container = this.previewModal.querySelector('#arduinoPinDiagram');
        if (!container) return;

        // Collect all used pins
        const usedPins = new Set();
        const pinAssignments = new Map();

        gauges.forEach(gauge => {
            if (gauge.pins) {
                Object.entries(gauge.pins).forEach(([pinType, pinNumber]) => {
                    usedPins.add(pinNumber);
                    if (!pinAssignments.has(pinNumber)) {
                        pinAssignments.set(pinNumber, []);
                    }
                    pinAssignments.get(pinNumber).push({
                        gauge: gauge.name,
                        type: pinType
                    });
                });
            }
        });

        // Create simplified pin diagram
        container.innerHTML = `
            <div class="pin-diagram-board">
                <h4>Arduino Mega 2560 - Pin Usage</h4>
                <div class="pin-diagram-grid">
                    ${this.generatePinDiagramHTML(usedPins, pinAssignments)}
                </div>
                <div class="pin-legend">
                    <div class="legend-item">
                        <div class="pin-color used"></div>
                        <span>Used Pins</span>
                    </div>
                    <div class="legend-item">
                        <div class="pin-color available"></div>
                        <span>Available Pins</span>
                    </div>
                    <div class="legend-item">
                        <div class="pin-color conflict"></div>
                        <span>Pin Conflicts</span>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * Generate pin diagram HTML
     */
    generatePinDiagramHTML(usedPins, pinAssignments) {
        const digitalPins = Array.from({length: 52}, (_, i) => i + 2); // Pins 2-53
        const analogPins = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15'];
        
        let html = '<div class="pin-section"><h5>Digital Pins (2-53)</h5><div class="pin-grid">';
        
        digitalPins.forEach(pin => {
            const isUsed = usedPins.has(pin);
            const assignments = pinAssignments.get(pin) || [];
            const hasConflict = assignments.length > 1;
            
            html += `
                <div class="pin-item ${isUsed ? 'used' : 'available'} ${hasConflict ? 'conflict' : ''}"
                     data-pin="${pin}"
                     title="${this.generatePinTooltip(pin, assignments)}">
                    ${pin}
                </div>
            `;
        });
        
        html += '</div></div><div class="pin-section"><h5>Analog Pins</h5><div class="pin-grid">';
        
        analogPins.forEach(pin => {
            const isUsed = usedPins.has(pin);
            const assignments = pinAssignments.get(pin) || [];
            const hasConflict = assignments.length > 1;
            
            html += `
                <div class="pin-item ${isUsed ? 'used' : 'available'} ${hasConflict ? 'conflict' : ''}"
                     data-pin="${pin}"
                     title="${this.generatePinTooltip(pin, assignments)}">
                    ${pin}
                </div>
            `;
        });
        
        html += '</div></div>';
        return html;
    }

    /**
     * Generate tooltip for pin assignments
     */
    generatePinTooltip(pin, assignments) {
        if (assignments.length === 0) {
            return `Pin ${pin}: Available`;
        }
        
        const assignmentText = assignments.map(a => `${a.gauge} (${a.type})`).join(', ');
        return `Pin ${pin}: ${assignmentText}`;
    }

    /**
     * Render pin usage summary and statistics
     */
    renderPinUsageSummary(gauges) {
        const statsContainer = this.previewModal.querySelector('#pinStats');
        const conflictsContainer = this.previewModal.querySelector('#pinConflicts');
        
        if (!statsContainer || !conflictsContainer) return;

        // Calculate pin usage statistics
        const usedPins = new Set();
        const pinAssignments = new Map();
        const conflicts = [];

        gauges.forEach(gauge => {
            if (gauge.pins) {
                Object.entries(gauge.pins).forEach(([pinType, pinNumber]) => {
                    usedPins.add(pinNumber);
                    if (!pinAssignments.has(pinNumber)) {
                        pinAssignments.set(pinNumber, []);
                    }
                    pinAssignments.get(pinNumber).push({
                        gauge: gauge.name,
                        type: pinType
                    });
                });
            }
        });

        // Find conflicts
        pinAssignments.forEach((assignments, pin) => {
            if (assignments.length > 1) {
                conflicts.push({
                    pin,
                    assignments
                });
            }
        });

        // Render statistics
        const totalPins = 68; // Arduino Mega total pins (2-53 digital + A0-A15 analog)
        const availablePins = totalPins - usedPins.size;
        
        statsContainer.innerHTML = `
            <div class="pin-stat-grid">
                <div class="pin-stat-item">
                    <div class="pin-stat-number">${usedPins.size}</div>
                    <div class="pin-stat-label">Used Pins</div>
                </div>
                <div class="pin-stat-item">
                    <div class="pin-stat-number">${availablePins}</div>
                    <div class="pin-stat-label">Available Pins</div>
                </div>
                <div class="pin-stat-item">
                    <div class="pin-stat-number">${gauges.length}</div>
                    <div class="pin-stat-label">Total Gauges</div>
                </div>
                <div class="pin-stat-item ${conflicts.length > 0 ? 'warning' : ''}">
                    <div class="pin-stat-number">${conflicts.length}</div>
                    <div class="pin-stat-label">Conflicts</div>
                </div>
            </div>
        `;

        // Render conflicts
        if (conflicts.length > 0) {
            const conflictHTML = conflicts.map(conflict => `
                <div class="conflict-item">
                    <div class="conflict-header">
                        <i class="fas fa-exclamation-triangle"></i>
                        <strong>Pin ${conflict.pin} Conflict</strong>
                    </div>
                    <div class="conflict-details">
                        Multiple assignments: ${conflict.assignments.map(a => `${a.gauge} (${a.type})`).join(', ')}
                    </div>
                </div>
            `).join('');
            
            conflictsContainer.innerHTML = `
                <div class="conflict-warning">
                    <h4>⚠️ Pin Conflicts Detected</h4>
                    <p>The following pins have multiple assignments and may cause issues:</p>
                    ${conflictHTML}
                </div>
            `;
        } else {
            conflictsContainer.innerHTML = `
                <div class="no-conflicts">
                    <i class="fas fa-check-circle"></i>
                    <p>No pin conflicts detected. All assignments are valid.</p>
                </div>
            `;
        }
    }

    /**
     * Update the compatibility tab content
     */
    updateCompatibilityTab() {
        const template = this.currentTemplate.template || this.currentTemplate;
        const platform = template.configuration?.platform || 'arduino_mega';
        const compatibility = template.compatibility || {};
        
        this.renderPlatformRequirements(platform, compatibility);
        this.renderCompatibilityWarnings(compatibility);
    }

    /**
     * Render platform requirements
     */
    renderPlatformRequirements(platform, compatibility) {
        const container = this.previewModal.querySelector('#platformRequirements');
        if (!container) return;

        const requirements = [
            {
                label: 'Recommended Platform',
                value: this.getPlatformDisplayName(platform),
                status: 'recommended'
            },
            {
                label: 'Arduino Mega',
                value: compatibility.arduinoMega ? 'Compatible' : 'Not Compatible',
                status: compatibility.arduinoMega ? 'compatible' : 'incompatible'
            },
            {
                label: 'Arduino Nano',
                value: compatibility.arduinoNano ? 'Compatible' : 'Not Compatible',
                status: compatibility.arduinoNano ? 'compatible' : 'incompatible'
            },
            {
                label: 'ESP32',
                value: compatibility.esp32 ? 'Compatible' : 'Not Compatible',
                status: compatibility.esp32 ? 'compatible' : 'incompatible'
            }
        ];

        const requirementsHTML = requirements.map(req => `
            <div class="requirement-item ${req.status}">
                <div class="requirement-label">${req.label}</div>
                <div class="requirement-value">${req.value}</div>
                <div class="requirement-status">
                    <i class="fas fa-${req.status === 'compatible' || req.status === 'recommended' ? 'check' : 'times'}"></i>
                </div>
            </div>
        `).join('');

        container.innerHTML = requirementsHTML;
    }

    /**
     * Render compatibility warnings and notes
     */
    renderCompatibilityWarnings(compatibility) {
        const container = this.previewModal.querySelector('#compatibilityWarnings');
        if (!container) return;

        const notes = compatibility.notes || [];
        
        if (notes.length === 0) {
            container.innerHTML = `
                <div class="no-warnings">
                    <i class="fas fa-info-circle"></i>
                    <p>No specific compatibility notes for this template.</p>
                </div>
            `;
            return;
        }

        const notesHTML = notes.map(note => `
            <div class="warning-item">
                <div class="warning-icon">
                    <i class="fas fa-info-circle"></i>
                </div>
                <div class="warning-content">
                    ${note}
                </div>
            </div>
        `).join('');

        container.innerHTML = `
            <div class="compatibility-notes">
                <h4>Important Notes</h4>
                ${notesHTML}
            </div>
        `;
    }

    /**
     * Get display name for platform
     */
    getPlatformDisplayName(platform) {
        const platforms = {
            'arduino_mega': 'Arduino Mega 2560',
            'arduino_nano': 'Arduino Nano',
            'esp32': 'ESP32'
        };
        return platforms[platform] || platform;
    }

    /**
     * Update preview content based on current template
     */
    updatePreviewContent() {
        if (!this.currentTemplate) return;

        const template = this.currentTemplate.template || this.currentTemplate;
        
        // Update header
        this.updateElement('templateName', template.name);
        this.updateElement('templateVehicle', this.getVehicleDisplayName(template.vehicle));
        
        // Update current tab content
        this.updateTabContent(this.activeTab);
    }

    /**
     * Get vehicle display name
     */
    getVehicleDisplayName(vehicle) {
        if (!vehicle) return 'Unknown Vehicle';
        return `${vehicle.make} ${vehicle.model} ${vehicle.year}`;
    }

    /**
     * Utility function to safely update element content
     */
    updateElement(id, content) {
        const element = this.previewModal.querySelector(`#${id}`);
        if (element) {
            element.textContent = content || 'Not specified';
        }
    }

    /**
     * Show the preview modal
     */
    showModal() {
        if (this.previewModal) {
            this.previewModal.classList.remove('hidden');
            document.body.style.overflow = 'hidden';
        }
    }

    /**
     * Hide the preview modal
     */
    hideModal() {
        if (this.previewModal) {
            this.previewModal.classList.add('hidden');
            document.body.style.overflow = '';
        }
    }

    /**
     * Apply the template to the current configuration
     */
    applyTemplate() {
        if (!this.currentTemplate) return;
        
        // Emit event for main application to handle
        const event = new CustomEvent('template-apply', {
            detail: { template: this.currentTemplate }
        });
        document.dispatchEvent(event);
        
        this.hideModal();
    }

    /**
     * Open template comparison
     */
    openComparison() {
        if (!this.currentTemplate) return;
        
        // Emit event for comparison system
        const event = new CustomEvent('template-compare', {
            detail: { template: this.currentTemplate }
        });
        document.dispatchEvent(event);
    }

    /**
     * Destroy the preview system
     */
    destroy() {
        if (this.previewModal && this.previewModal.parentNode) {
            this.previewModal.parentNode.removeChild(this.previewModal);
        }
        this.previewModal = null;
        this.currentTemplate = null;
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TemplatePreviewSystem;
} else {
    window.TemplatePreviewSystem = TemplatePreviewSystem;
}