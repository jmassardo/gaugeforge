/**
 * Configuration Templates Management System
 * 
 * Provides pre-configured templates for common vehicle types and use cases,
 * including gauge layouts, PID assignments, and hardware configurations.
 * 
 * Features:
 * - Pre-built templates for popular vehicle types
 * - Custom template creation and management
 * - Template import/export functionality
 * - Template preview and comparison
 * - One-click template application
 * - Template validation and compatibility checking
 * 
 * @version 2.4.0
 * @author GaugeForge Team
 */

class ConfigurationTemplateManager {
    constructor() {
        this.templates = new Map();
        this.customTemplates = new Map();
        this.currentTemplate = null;
        this.templateCategories = [
            'General Motors',
            'Ford',
            'Honda/Acura', 
            'Toyota/Lexus',
            'Nissan/Infiniti',
            'European',
            'Performance',
            'Racing',
            'Custom'
        ];
        
        this.init();
    }

    init() {
        this.loadBuiltInTemplates();
        this.loadCustomTemplates();
        this.setupTemplateInterface();
        console.log('Configuration Template Manager initialized');
    }

    /**
     * Load built-in templates for popular vehicles
     */
    loadBuiltInTemplates() {
        // GM Cobalt Template (Primary target vehicle)
        this.addTemplate({
            id: 'gm-cobalt-2006-2010',
            name: '2006-2010 Chevrolet Cobalt',
            category: 'General Motors',
            description: 'Standard 4-gauge setup for GM Cobalt with common PIDs',
            version: '1.0',
            author: 'GaugeForge Team',
            isBuiltIn: true,
            thumbnail: '../assets/templates/gm-cobalt.png',
            compatibility: {
                obd2: true,
                canbus: false,
                kwp2000: false
            },
            hardware: {
                recommendedBoard: 'arduino-mega',
                minPins: 16,
                maxGauges: 4
            },
            config: {
                gauges: {
                    gauge1: {
                        name: 'Speedometer',
                        gaugeType: 'single',
                        pid: '010D',
                        unit: 'mph',
                        minValue: 0,
                        maxValue: 120,
                        position: 1,
                        enabled: true,
                        pins: { a1: 2, a2: 3, b1: 4, b2: 5 },
                        scaling: {
                            factor: 0.621371,
                            offset: 0
                        }
                    },
                    gauge2: {
                        name: 'Tachometer',
                        gaugeType: 'single',
                        pid: '010C',
                        unit: 'rpm',
                        minValue: 0,
                        maxValue: 7000,
                        position: 2,
                        enabled: true,
                        pins: { a1: 6, a2: 7, b1: 8, b2: 9 }
                    },
                    gauge3: {
                        name: 'Fuel Level',
                        gaugeType: 'single',
                        pid: '012F',
                        unit: '%',
                        minValue: 0,
                        maxValue: 100,
                        position: 3,
                        enabled: true,
                        pins: { a1: 10, a2: 11, b1: 12, b2: 13 }
                    },
                    gauge4: {
                        name: 'Engine Coolant Temp',
                        gaugeType: 'single',
                        pid: '0105',
                        unit: '°F',
                        minValue: 160,
                        maxValue: 260,
                        position: 4,
                        enabled: true,
                        pins: { a1: 14, a2: 15, b1: 16, b2: 17 },
                        scaling: {
                            factor: 1.8,
                            offset: 32
                        }
                    }
                },
                obd: {
                    rxPin: 2,
                    txPin: 3,
                    baudRate: 9600,
                    protocol: 'ISO14230',
                    timeout: 3000
                },
                stepper: {
                    type: 'X27',
                    stepsPerRevolution: 945,
                    maxAngle: 315,
                    speed: 100
                },
                display: {
                    smoothMovement: true,
                    selfTestOnStartup: true,
                    sweepOnStartup: true
                }
            }
        });

        // Generic OBD-II Template
        this.addTemplate({
            id: 'generic-obdii-basic',
            name: 'Generic OBD-II Basic',
            category: 'Performance',
            description: 'Basic 3-gauge setup for any OBD-II compliant vehicle',
            version: '1.0',
            author: 'GaugeForge Team',
            isBuiltIn: true,
            compatibility: {
                obd2: true,
                canbus: true,
                kwp2000: true
            },
            hardware: {
                recommendedBoard: 'arduino-nano',
                minPins: 12,
                maxGauges: 3
            },
            config: {
                gauges: {
                    gauge1: {
                        name: 'Speed',
                        gaugeType: 'single',
                        pid: '010D',
                        unit: 'mph',
                        minValue: 0,
                        maxValue: 100,
                        position: 1,
                        enabled: true,
                        pins: { a1: 2, a2: 3, b1: 4, b2: 5 },
                        scaling: {
                            factor: 0.621371,
                            offset: 0
                        }
                    },
                    gauge2: {
                        name: 'RPM',
                        gaugeType: 'single',
                        pid: '010C',
                        unit: 'rpm',
                        minValue: 0,
                        maxValue: 6000,
                        position: 2,
                        enabled: true,
                        pins: { a1: 6, a2: 7, b1: 8, b2: 9 }
                    },
                    gauge3: {
                        name: 'Engine Load',
                        gaugeType: 'single',
                        pid: '0104',
                        unit: '%',
                        minValue: 0,
                        maxValue: 100,
                        position: 3,
                        enabled: true,
                        pins: { a1: 10, a2: 11, b1: 12, b2: 13 }
                    }
                },
                obd: {
                    rxPin: 2,
                    txPin: 3,
                    baudRate: 9600,
                    protocol: 'AUTO',
                    timeout: 2000
                },
                stepper: {
                    type: 'X27',
                    stepsPerRevolution: 945,
                    maxAngle: 315,
                    speed: 150
                }
            }
        });

        // Performance Template
        this.addTemplate({
            id: 'performance-racing',
            name: 'Performance Racing Setup',
            category: 'Racing',
            description: 'Advanced 6-gauge setup for performance monitoring',
            version: '1.0',
            author: 'GaugeForge Team',
            isBuiltIn: true,
            compatibility: {
                obd2: true,
                canbus: true,
                kwp2000: false
            },
            hardware: {
                recommendedBoard: 'arduino-mega',
                minPins: 24,
                maxGauges: 6
            },
            config: {
                gauges: {
                    gauge1: {
                        name: 'Boost Pressure',
                        gaugeType: 'single',
                        pid: '010B',
                        unit: 'psi',
                        minValue: -10,
                        maxValue: 30,
                        position: 1,
                        enabled: true,
                        pins: { a1: 2, a2: 3, b1: 4, b2: 5 },
                        scaling: {
                            factor: 0.145038,
                            offset: -14.7
                        }
                    },
                    gauge2: {
                        name: 'Air/Fuel Ratio',
                        gaugeType: 'single',
                        pid: '0134',
                        unit: 'afr',
                        minValue: 10,
                        maxValue: 20,
                        position: 2,
                        enabled: true,
                        pins: { a1: 6, a2: 7, b1: 8, b2: 9 }
                    },
                    gauge3: {
                        name: 'Oil Pressure',
                        gaugeType: 'single',
                        pid: 'custom_oil_pressure',
                        unit: 'psi',
                        minValue: 0,
                        maxValue: 100,
                        position: 3,
                        enabled: true,
                        pins: { a1: 10, a2: 11, b1: 12, b2: 13 }
                    },
                    gauge4: {
                        name: 'Oil Temperature',
                        gaugeType: 'single',
                        pid: 'custom_oil_temp',
                        unit: '°F',
                        minValue: 160,
                        maxValue: 300,
                        position: 4,
                        enabled: true,
                        pins: { a1: 14, a2: 15, b1: 16, b2: 17 }
                    },
                    gauge5: {
                        name: 'EGT',
                        gaugeType: 'single',
                        pid: 'custom_egt',
                        unit: '°F',
                        minValue: 800,
                        maxValue: 1800,
                        position: 5,
                        enabled: true,
                        pins: { a1: 18, a2: 19, b1: 20, b2: 21 }
                    },
                    gauge6: {
                        name: 'Fuel Pressure',
                        gaugeType: 'single',
                        pid: 'custom_fuel_pressure',
                        unit: 'psi',
                        minValue: 0,
                        maxValue: 60,
                        position: 6,
                        enabled: true,
                        pins: { a1: 22, a2: 23, b1: 24, b2: 25 }
                    }
                },
                obd: {
                    rxPin: 2,
                    txPin: 3,
                    baudRate: 38400,
                    protocol: 'CAN',
                    timeout: 1000
                },
                stepper: {
                    type: 'X27',
                    stepsPerRevolution: 945,
                    maxAngle: 315,
                    speed: 200
                }
            }
        });

        // Honda Civic Template
        this.addTemplate({
            id: 'honda-civic-1996-2000',
            name: '1996-2000 Honda Civic',
            category: 'Honda/Acura',
            description: 'OBD-II setup for Honda Civic EK generation',
            version: '1.0',
            author: 'GaugeForge Team',
            isBuiltIn: true,
            compatibility: {
                obd2: true,
                canbus: false,
                kwp2000: true
            },
            hardware: {
                recommendedBoard: 'arduino-mega',
                minPins: 16,
                maxGauges: 4
            },
            config: {
                gauges: {
                    gauge1: {
                        name: 'Speed',
                        gaugeType: 'single',
                        pid: '010D',
                        unit: 'mph',
                        minValue: 0,
                        maxValue: 140,
                        position: 1,
                        enabled: true,
                        pins: { a1: 2, a2: 3, b1: 4, b2: 5 }
                    },
                    gauge2: {
                        name: 'RPM',
                        gaugeType: 'single',
                        pid: '010C',
                        unit: 'rpm',
                        minValue: 0,
                        maxValue: 8000,
                        position: 2,
                        enabled: true,
                        pins: { a1: 6, a2: 7, b1: 8, b2: 9 }
                    },
                    gauge3: {
                        name: 'VTEC Engagement',
                        gaugeType: 'single',
                        pid: 'honda_vtec',
                        unit: 'bool',
                        minValue: 0,
                        maxValue: 1,
                        position: 3,
                        enabled: true,
                        pins: { a1: 10, a2: 11, b1: 12, b2: 13 }
                    },
                    gauge4: {
                        name: 'MAP Sensor',
                        gaugeType: 'single',
                        pid: '010B',
                        unit: 'kPa',
                        minValue: 0,
                        maxValue: 255,
                        position: 4,
                        enabled: true,
                        pins: { a1: 14, a2: 15, b1: 16, b2: 17 }
                    }
                },
                obd: {
                    rxPin: 2,
                    txPin: 3,
                    baudRate: 9600,
                    protocol: 'KWP2000',
                    timeout: 3000
                }
            }
        });

        console.log(`Loaded ${this.templates.size} built-in templates`);
    }

    /**
     * Load custom templates from storage
     */
    loadCustomTemplates() {
        try {
            if (typeof localStorage !== 'undefined') {
                const stored = localStorage.getItem('gaugeforge_custom_templates');
                if (stored) {
                    const templates = JSON.parse(stored);
                    templates.forEach(template => {
                        this.customTemplates.set(template.id, template);
                    });
                    console.log(`Loaded ${this.customTemplates.size} custom templates`);
                }
            }
        } catch (error) {
            console.warn('Failed to load custom templates:', error);
        }
    }

    /**
     * Save custom templates to storage
     */
    saveCustomTemplates() {
        try {
            if (typeof localStorage !== 'undefined') {
                const templates = Array.from(this.customTemplates.values());
                localStorage.setItem('gaugeforge_custom_templates', JSON.stringify(templates));
            }
        } catch (error) {
            console.warn('Failed to save custom templates:', error);
        }
    }

    /**
     * Add a template to the collection
     * @param {object} template - Template configuration
     */
    addTemplate(template) {
        // Validate template
        if (!this.validateTemplate(template)) {
            throw new Error('Invalid template configuration');
        }

        // Add metadata
        template.createdAt = Date.now();
        template.lastModified = Date.now();

        if (template.isBuiltIn) {
            this.templates.set(template.id, template);
        } else {
            this.customTemplates.set(template.id, template);
            this.saveCustomTemplates();
        }

        console.log(`Added template: ${template.name}`);
    }

    /**
     * Get a template by ID
     * @param {string} templateId - Template ID
     * @returns {object|null} Template configuration
     */
    getTemplate(templateId) {
        return this.templates.get(templateId) || this.customTemplates.get(templateId) || null;
    }

    /**
     * Get all templates, optionally filtered by category
     * @param {string} category - Optional category filter
     * @returns {Array} Array of templates
     */
    getAllTemplates(category = null) {
        const allTemplates = [
            ...Array.from(this.templates.values()),
            ...Array.from(this.customTemplates.values())
        ];

        if (category) {
            return allTemplates.filter(template => template.category === category);
        }

        return allTemplates;
    }

    /**
     * Create template from current configuration
     * @param {object} currentConfig - Current configuration
     * @param {object} metadata - Template metadata
     * @returns {object} New template
     */
    createTemplateFromConfig(currentConfig, metadata) {
        const template = {
            id: metadata.id || `custom_${Date.now()}`,
            name: metadata.name || 'Custom Template',
            category: metadata.category || 'Custom',
            description: metadata.description || 'User-created template',
            version: metadata.version || '1.0',
            author: metadata.author || 'User',
            isBuiltIn: false,
            compatibility: metadata.compatibility || {
                obd2: true,
                canbus: false,
                kwp2000: false
            },
            hardware: this.analyzeHardwareRequirements(currentConfig),
            config: JSON.parse(JSON.stringify(currentConfig)) // Deep copy
        };

        this.addTemplate(template);
        return template;
    }

    /**
     * Apply template to current configuration
     * @param {string} templateId - Template ID to apply
     * @param {object} options - Application options
     * @returns {Promise<object>} Applied configuration
     */
    async applyTemplate(templateId, options = {}) {
        const template = this.getTemplate(templateId);
        if (!template) {
            throw new Error(`Template not found: ${templateId}`);
        }

        // Check compatibility if specified
        if (options.checkCompatibility && !this.checkCompatibility(template, options.targetSystem)) {
            throw new Error('Template is not compatible with target system');
        }

        // Deep copy template config
        const config = JSON.parse(JSON.stringify(template.config));

        // Apply customizations if specified
        if (options.customizations) {
            this.applyCustomizations(config, options.customizations);
        }

        // Update pin assignments if needed
        if (options.pinOffset) {
            this.adjustPinAssignments(config, options.pinOffset);
        }

        this.currentTemplate = template;
        
        console.log(`Applied template: ${template.name}`);
        return config;
    }

    /**
     * Preview template without applying it
     * @param {string} templateId - Template ID to preview
     * @returns {object} Template preview information
     */
    previewTemplate(templateId) {
        const template = this.getTemplate(templateId);
        if (!template) {
            return null;
        }

        return {
            metadata: {
                name: template.name,
                category: template.category,
                description: template.description,
                author: template.author,
                version: template.version
            },
            gaugeCount: Object.keys(template.config.gauges || {}).length,
            pids: this.extractPIDs(template.config),
            hardware: template.hardware,
            pinCount: this.calculatePinUsage(template.config),
            compatibility: template.compatibility
        };
    }

    /**
     * Compare two templates
     * @param {string} template1Id - First template ID
     * @param {string} template2Id - Second template ID
     * @returns {object} Comparison results
     */
    compareTemplates(template1Id, template2Id) {
        const template1 = this.getTemplate(template1Id);
        const template2 = this.getTemplate(template2Id);

        if (!template1 || !template2) {
            throw new Error('One or both templates not found');
        }

        return {
            gaugeCount: {
                template1: Object.keys(template1.config.gauges || {}).length,
                template2: Object.keys(template2.config.gauges || {}).length
            },
            pinUsage: {
                template1: this.calculatePinUsage(template1.config),
                template2: this.calculatePinUsage(template2.config)
            },
            pids: {
                template1: this.extractPIDs(template1.config),
                template2: this.extractPIDs(template2.config),
                common: this.findCommonPIDs(template1.config, template2.config)
            },
            compatibility: {
                template1: template1.compatibility,
                template2: template2.compatibility
            }
        };
    }

    /**
     * Delete a custom template
     * @param {string} templateId - Template ID to delete
     * @returns {boolean} Success status
     */
    deleteTemplate(templateId) {
        if (this.templates.has(templateId)) {
            throw new Error('Cannot delete built-in template');
        }

        const success = this.customTemplates.delete(templateId);
        if (success) {
            this.saveCustomTemplates();
            console.log(`Deleted template: ${templateId}`);
        }
        return success;
    }

    /**
     * Export template to file
     * @param {string} templateId - Template ID to export
     * @returns {string} JSON string of template
     */
    exportTemplate(templateId) {
        const template = this.getTemplate(templateId);
        if (!template) {
            throw new Error(`Template not found: ${templateId}`);
        }

        return JSON.stringify(template, null, 2);
    }

    /**
     * Import template from JSON
     * @param {string} jsonString - JSON string of template
     * @returns {object} Imported template
     */
    importTemplate(jsonString) {
        try {
            const template = JSON.parse(jsonString);
            
            // Validate and sanitize
            if (!this.validateTemplate(template)) {
                throw new Error('Invalid template format');
            }

            // Ensure it's marked as custom
            template.isBuiltIn = false;
            template.id = template.id || `imported_${Date.now()}`;

            this.addTemplate(template);
            return template;
        } catch (error) {
            throw new Error(`Failed to import template: ${error.message}`);
        }
    }

    /**
     * Setup the template interface
     */
    setupTemplateInterface() {
        if (typeof document !== 'undefined') {
            this.createTemplateSelectionUI();
            this.bindTemplateEvents();
        }
    }

    /**
     * Create template selection UI
     */
    createTemplateSelectionUI() {
        // This would create the template selection interface
        // Implementation depends on where it's integrated into the main UI
        console.log('Template selection UI would be created here');
    }

    /**
     * Bind template-related events
     */
    bindTemplateEvents() {
        if (typeof document !== 'undefined') {
            // Template selection events
            document.addEventListener('template:select', (event) => {
                this.handleTemplateSelection(event.detail);
            });

            // Template preview events
            document.addEventListener('template:preview', (event) => {
                this.handleTemplatePreview(event.detail);
            });

            // Template application events
            document.addEventListener('template:apply', (event) => {
                this.handleTemplateApplication(event.detail);
            });
        }
    }

    // Helper methods

    /**
     * Validate template configuration
     * @param {object} template - Template to validate
     * @returns {boolean} Validation result
     */
    validateTemplate(template) {
        const required = ['id', 'name', 'category', 'config'];
        return required.every(field => template.hasOwnProperty(field)) &&
               template.config.hasOwnProperty('gauges') &&
               typeof template.config.gauges === 'object';
    }

    /**
     * Analyze hardware requirements from configuration
     * @param {object} config - Configuration to analyze
     * @returns {object} Hardware requirements
     */
    analyzeHardwareRequirements(config) {
        const gaugeCount = Object.keys(config.gauges || {}).length;
        const pinCount = this.calculatePinUsage(config);
        
        return {
            recommendedBoard: pinCount > 14 ? 'arduino-mega' : 'arduino-nano',
            minPins: pinCount,
            maxGauges: gaugeCount
        };
    }

    /**
     * Calculate total pin usage
     * @param {object} config - Configuration to analyze
     * @returns {number} Total pins used
     */
    calculatePinUsage(config) {
        let totalPins = 0;
        
        Object.values(config.gauges || {}).forEach(gauge => {
            if (gauge.pins) {
                totalPins += Object.keys(gauge.pins).length;
            }
        });

        return totalPins;
    }

    /**
     * Extract all PIDs from configuration
     * @param {object} config - Configuration to analyze
     * @returns {Array} Array of PIDs
     */
    extractPIDs(config) {
        const pids = new Set();
        
        Object.values(config.gauges || {}).forEach(gauge => {
            if (gauge.pid) {
                pids.add(gauge.pid);
            }
        });

        return Array.from(pids);
    }

    /**
     * Find common PIDs between two configurations
     * @param {object} config1 - First configuration
     * @param {object} config2 - Second configuration
     * @returns {Array} Array of common PIDs
     */
    findCommonPIDs(config1, config2) {
        const pids1 = new Set(this.extractPIDs(config1));
        const pids2 = new Set(this.extractPIDs(config2));
        
        return Array.from(pids1).filter(pid => pids2.has(pid));
    }

    /**
     * Check template compatibility
     * @param {object} template - Template to check
     * @param {object} targetSystem - Target system requirements
     * @returns {boolean} Compatibility status
     */
    checkCompatibility(template, targetSystem) {
        if (!template.compatibility || !targetSystem) return true;

        // Check protocol compatibility
        const protocols = ['obd2', 'canbus', 'kwp2000'];
        return protocols.some(protocol => 
            template.compatibility[protocol] && targetSystem[protocol]
        );
    }

    /**
     * Apply customizations to configuration
     * @param {object} config - Configuration to modify
     * @param {object} customizations - Customizations to apply
     */
    applyCustomizations(config, customizations) {
        if (customizations.units) {
            this.convertUnits(config, customizations.units);
        }
        
        if (customizations.ranges) {
            this.adjustRanges(config, customizations.ranges);
        }
        
        if (customizations.names) {
            this.updateNames(config, customizations.names);
        }
    }

    /**
     * Adjust pin assignments by offset
     * @param {object} config - Configuration to modify
     * @param {number} offset - Pin offset to apply
     */
    adjustPinAssignments(config, offset) {
        Object.values(config.gauges || {}).forEach(gauge => {
            if (gauge.pins) {
                Object.keys(gauge.pins).forEach(pinType => {
                    gauge.pins[pinType] += offset;
                });
            }
        });
    }

    /**
     * Convert units in configuration
     * @param {object} config - Configuration to modify
     * @param {object} unitMap - Unit conversion mapping
     */
    convertUnits(config, unitMap) {
        Object.values(config.gauges || {}).forEach(gauge => {
            if (unitMap[gauge.unit]) {
                const originalUnit = gauge.unit;
                gauge.unit = unitMap[gauge.unit];
                
                // Apply scaling if needed for temperature conversions
                if (originalUnit === '°C' && gauge.unit === '°F') {
                    gauge.scaling = gauge.scaling || {};
                    gauge.scaling.factor = 1.8;
                    gauge.scaling.offset = 32;
                } else if (originalUnit === '°F' && gauge.unit === '°C') {
                    gauge.scaling = gauge.scaling || {};
                    gauge.scaling.factor = 0.556;
                    gauge.scaling.offset = -17.78;
                }
            }
        });
    }

    /**
     * Adjust gauge ranges
     * @param {object} config - Configuration to modify
     * @param {object} ranges - Range adjustments
     */
    adjustRanges(config, ranges) {
        Object.entries(ranges).forEach(([gaugeId, range]) => {
            if (config.gauges[gaugeId]) {
                config.gauges[gaugeId].minValue = range.min;
                config.gauges[gaugeId].maxValue = range.max;
            }
        });
    }

    /**
     * Update gauge names
     * @param {object} config - Configuration to modify
     * @param {object} names - Name updates
     */
    updateNames(config, names) {
        Object.entries(names).forEach(([gaugeId, name]) => {
            if (config.gauges[gaugeId]) {
                config.gauges[gaugeId].name = name;
            }
        });
    }

    // Event handlers

    handleTemplateSelection(detail) {
        console.log('Template selected:', detail.templateId);
    }

    handleTemplatePreview(detail) {
        const preview = this.previewTemplate(detail.templateId);
        console.log('Template preview:', preview);
    }

    async handleTemplateApplication(detail) {
        try {
            const config = await this.applyTemplate(detail.templateId, detail.options);
            console.log('Template applied successfully');
            
            // Notify the main application
            if (typeof window !== 'undefined' && window.gaugeForgeConfig) {
                window.gaugeForgeConfig.loadConfiguration(config);
            }
        } catch (error) {
            console.error('Failed to apply template:', error);
        }
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ConfigurationTemplateManager;
} else if (typeof window !== 'undefined') {
    window.ConfigurationTemplateManager = ConfigurationTemplateManager;
}