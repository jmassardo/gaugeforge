/**
 * Configuration Template System
 * Provides pre-built templates for common vehicle configurations
 * Includes validation, customization, and one-click setup
 * 
 * Features:
 * - Vehicle-specific templates (DF Goblin, GM platforms, etc.)
 * - Custom template creation and sharing
 * - Template validation and compatibility checking
 * - One-click configuration setup
 * - Template import/export functionality
 */

class ConfigurationTemplateSystem {
    constructor() {
        this.templates = new Map();
        this.customTemplates = new Map();
        this.templateCategories = new Map();
        this.validationRules = new Map();
        
        this.initializeBuiltInTemplates();
        this.initializeValidationRules();
    }

    /**
     * Initialize built-in vehicle templates
     */
    initializeBuiltInTemplates() {
        // DF Goblin Standard Configuration
        this.registerTemplate({
            id: 'df-goblin-standard',
            name: 'DF Goblin - Standard 3-Gauge',
            category: 'df-goblin',
            description: 'Standard DF Goblin configuration with Speed, RPM, and Fuel gauges',
            author: 'GaugeForge Team',
            version: '1.0.0',
            targetVehicle: 'DF Goblin (Cobalt Engine)',
            platform: 'arduino_mega',
            difficulty: 'beginner',
            estimatedSetupTime: '30 minutes',
            requiredComponents: [
                '3x X27 Stepper Motors',
                'Arduino Mega 2560',
                'ELM327 OBD-II Interface',
                'Jumper wires and connectors'
            ],
            config: {
                platform: {
                    type: 'arduino_mega',
                    board: 'Arduino Mega 2560',
                    pins_available: 54
                },
                gauges: [
                    {
                        id: 'speedometer',
                        name: 'Speedometer',
                        type: 'speed',
                        unit: 'mph',
                        range: { min: 0, max: 160 },
                        pins: { a1: 22, a2: 24, b1: 26, b2: 28 },
                        pid: '010D',
                        formula: 'x * 0.621371',
                        position: { x: 100, y: 100 },
                        size: 'large'
                    },
                    {
                        id: 'tachometer',
                        name: 'Tachometer',
                        type: 'rpm',
                        unit: 'rpm',
                        range: { min: 0, max: 8000 },
                        pins: { a1: 30, a2: 32, b1: 34, b2: 36 },
                        pid: '010C',
                        formula: 'x * 4',
                        position: { x: 300, y: 100 },
                        size: 'large'
                    },
                    {
                        id: 'fuel_level',
                        name: 'Fuel Level',
                        type: 'percentage',
                        unit: '%',
                        range: { min: 0, max: 100 },
                        pins: { a1: 38, a2: 40, b1: 42, b2: 44 },
                        pid: '012F',
                        formula: 'x * 100 / 255',
                        position: { x: 200, y: 200 },
                        size: 'medium'
                    }
                ],
                obd: {
                    protocol: 'auto',
                    baudRate: 38400,
                    timeout: 1000,
                    retries: 3
                },
                alerts: [
                    {
                        type: 'overheat',
                        condition: 'coolant_temp > 220',
                        severity: 'critical',
                        action: 'flash_all'
                    }
                ]
            },
            setupInstructions: [
                'Connect ELM327 to vehicle OBD-II port',
                'Wire X27 motors according to pin configuration',
                'Upload firmware to Arduino Mega',
                'Test gauge sweep and calibration',
                'Start engine and verify live data'
            ]
        });

        // DF Goblin Performance Configuration
        this.registerTemplate({
            id: 'df-goblin-performance',
            name: 'DF Goblin - Performance 6-Gauge',
            category: 'df-goblin',
            description: 'Enhanced DF Goblin setup with additional performance monitoring',
            author: 'GaugeForge Team',
            version: '1.0.0',
            targetVehicle: 'DF Goblin (Cobalt Engine)',
            platform: 'arduino_mega',
            difficulty: 'intermediate',
            estimatedSetupTime: '60 minutes',
            requiredComponents: [
                '6x X27 Stepper Motors',
                'Arduino Mega 2560',
                'ELM327 OBD-II Interface',
                'Temperature sensors (optional)',
                'Jumper wires and connectors'
            ],
            config: {
                platform: {
                    type: 'arduino_mega',
                    board: 'Arduino Mega 2560',
                    pins_available: 54
                },
                gauges: [
                    {
                        id: 'speedometer',
                        name: 'Speedometer',
                        type: 'speed',
                        unit: 'mph',
                        range: { min: 0, max: 160 },
                        pins: { a1: 22, a2: 24, b1: 26, b2: 28 },
                        pid: '010D',
                        formula: 'x * 0.621371',
                        position: { x: 50, y: 50 },
                        size: 'large'
                    },
                    {
                        id: 'tachometer',
                        name: 'Tachometer',
                        type: 'rpm',
                        unit: 'rpm',
                        range: { min: 0, max: 8000 },
                        pins: { a1: 30, a2: 32, b1: 34, b2: 36 },
                        pid: '010C',
                        formula: 'x * 4',
                        position: { x: 200, y: 50 },
                        size: 'large'
                    },
                    {
                        id: 'coolant_temp',
                        name: 'Coolant Temp',
                        type: 'temperature',
                        unit: '°F',
                        range: { min: 100, max: 250 },
                        pins: { a1: 38, a2: 40, b1: 42, b2: 44 },
                        pid: '0105',
                        formula: '(x - 40) * 9/5 + 32',
                        position: { x: 350, y: 50 },
                        size: 'medium'
                    },
                    {
                        id: 'manifold_pressure',
                        name: 'MAP',
                        type: 'pressure',
                        unit: 'psi',
                        range: { min: 0, max: 30 },
                        pins: { a1: 46, a2: 48, b1: 50, b2: 52 },
                        pid: '010B',
                        formula: 'x * 0.145038',
                        position: { x: 50, y: 200 },
                        size: 'medium'
                    },
                    {
                        id: 'throttle_position',
                        name: 'TPS',
                        type: 'percentage',
                        unit: '%',
                        range: { min: 0, max: 100 },
                        pins: { a1: 23, a2: 25, b1: 27, b2: 29 },
                        pid: '0111',
                        formula: 'x * 100 / 255',
                        position: { x: 200, y: 200 },
                        size: 'medium'
                    },
                    {
                        id: 'fuel_level',
                        name: 'Fuel Level',
                        type: 'percentage',
                        unit: '%',
                        range: { min: 0, max: 100 },
                        pins: { a1: 31, a2: 33, b1: 35, b2: 37 },
                        pid: '012F',
                        formula: 'x * 100 / 255',
                        position: { x: 350, y: 200 },
                        size: 'medium'
                    }
                ],
                obd: {
                    protocol: 'auto',
                    baudRate: 38400,
                    timeout: 800,
                    retries: 3
                },
                alerts: [
                    {
                        type: 'overheat',
                        condition: 'coolant_temp > 220',
                        severity: 'critical',
                        action: 'flash_all'
                    },
                    {
                        type: 'overboost',
                        condition: 'manifold_pressure > 25',
                        severity: 'warning',
                        action: 'flash_gauge'
                    },
                    {
                        type: 'low_fuel',
                        condition: 'fuel_level < 10',
                        severity: 'warning',
                        action: 'flash_gauge'
                    }
                ]
            }
        });

        // GM Cobalt Standard Configuration
        this.registerTemplate({
            id: 'gm-cobalt-standard',
            name: 'GM Cobalt - Standard Dashboard',
            category: 'gm-vehicles',
            description: '2005-2010 Chevrolet Cobalt standard gauge configuration',
            author: 'GaugeForge Team',
            version: '1.0.0',
            targetVehicle: '2005-2010 Chevrolet Cobalt',
            platform: 'arduino_mega',
            difficulty: 'beginner',
            estimatedSetupTime: '45 minutes',
            config: {
                platform: {
                    type: 'arduino_mega',
                    board: 'Arduino Mega 2560'
                },
                gauges: [
                    {
                        id: 'speedometer',
                        name: 'Speedometer',
                        type: 'speed',
                        unit: 'mph',
                        range: { min: 0, max: 140 },
                        pins: { a1: 22, a2: 24, b1: 26, b2: 28 },
                        pid: '010D',
                        formula: 'x * 0.621371'
                    },
                    {
                        id: 'tachometer',
                        name: 'Tachometer',
                        type: 'rpm',
                        unit: 'rpm',
                        range: { min: 0, max: 7000 },
                        pins: { a1: 30, a2: 32, b1: 34, b2: 36 },
                        pid: '010C',
                        formula: 'x * 4'
                    },
                    {
                        id: 'fuel_gauge',
                        name: 'Fuel Gauge',
                        type: 'percentage',
                        unit: '%',
                        range: { min: 0, max: 100 },
                        pins: { a1: 38, a2: 40, b1: 42, b2: 44 },
                        pid: '012F',
                        formula: 'x * 100 / 255'
                    },
                    {
                        id: 'coolant_temp',
                        name: 'Engine Temp',
                        type: 'temperature',
                        unit: '°F',
                        range: { min: 100, max: 250 },
                        pins: { a1: 46, a2: 48, b1: 50, b2: 52 },
                        pid: '0105',
                        formula: '(x - 40) * 9/5 + 32'
                    }
                ]
            }
        });

        // Custom/Basic Template for beginners
        this.registerTemplate({
            id: 'basic-starter',
            name: 'Basic Starter - Single Gauge',
            category: 'beginner',
            description: 'Simple single gauge setup for learning and testing',
            author: 'GaugeForge Team',
            version: '1.0.0',
            targetVehicle: 'Any OBD-II Vehicle',
            platform: 'arduino_nano',
            difficulty: 'beginner',
            estimatedSetupTime: '15 minutes',
            config: {
                platform: {
                    type: 'arduino_nano',
                    board: 'Arduino Nano'
                },
                gauges: [
                    {
                        id: 'rpm_gauge',
                        name: 'Engine RPM',
                        type: 'rpm',
                        unit: 'rpm',
                        range: { min: 0, max: 6000 },
                        pins: { a1: 2, a2: 3, b1: 4, b2: 5 },
                        pid: '010C',
                        formula: 'x * 4'
                    }
                ]
            }
        });

        // Initialize categories
        this.templateCategories.set('df-goblin', {
            name: 'DF Goblin',
            description: 'Templates specifically designed for DF Goblin kit cars',
            icon: 'car-sport',
            color: '#ff6b35'
        });

        this.templateCategories.set('gm-vehicles', {
            name: 'GM Vehicles',
            description: 'General Motors vehicle templates (Cobalt, HHR, etc.)',
            icon: 'car',
            color: '#1e88e5'
        });

        this.templateCategories.set('beginner', {
            name: 'Beginner Templates',
            description: 'Simple templates for learning and testing',
            icon: 'school',
            color: '#43a047'
        });

        this.templateCategories.set('performance', {
            name: 'Performance',
            description: 'Advanced templates for performance monitoring',
            icon: 'speed',
            color: '#e53935'
        });
    }

    /**
     * Initialize template validation rules
     */
    initializeValidationRules() {
        this.validationRules.set('pin_conflicts', (config) => {
            const usedPins = new Set();
            const conflicts = [];

            for (const gauge of config.gauges || []) {
                for (const [pinType, pinNumber] of Object.entries(gauge.pins || {})) {
                    if (usedPins.has(pinNumber)) {
                        conflicts.push({
                            type: 'pin_conflict',
                            message: `Pin ${pinNumber} is used by multiple gauges`,
                            gauge: gauge.id,
                            pin: pinNumber
                        });
                    }
                    usedPins.add(pinNumber);
                }
            }

            return conflicts;
        });

        this.validationRules.set('platform_compatibility', (config) => {
            const issues = [];
            const platform = config.platform?.type;
            const gaugeCount = config.gauges?.length || 0;

            if (platform === 'arduino_nano' && gaugeCount > 3) {
                issues.push({
                    type: 'platform_limitation',
                    message: 'Arduino Nano supports maximum 3 gauges due to pin limitations',
                    severity: 'error'
                });
            }

            if (platform === 'arduino_uno' && gaugeCount > 3) {
                issues.push({
                    type: 'platform_limitation',
                    message: 'Arduino Uno supports maximum 3 gauges due to pin limitations',
                    severity: 'error'
                });
            }

            return issues;
        });

        this.validationRules.set('gauge_ranges', (config) => {
            const issues = [];

            for (const gauge of config.gauges || []) {
                if (gauge.range?.min >= gauge.range?.max) {
                    issues.push({
                        type: 'invalid_range',
                        message: `Gauge ${gauge.name} has invalid range (min >= max)`,
                        gauge: gauge.id,
                        severity: 'error'
                    });
                }

                if (gauge.type === 'speed' && gauge.range?.max > 300) {
                    issues.push({
                        type: 'unrealistic_range',
                        message: `Speed gauge ${gauge.name} has unrealistic maximum (${gauge.range.max} ${gauge.unit})`,
                        gauge: gauge.id,
                        severity: 'warning'
                    });
                }
            }

            return issues;
        });
    }

    /**
     * Register a new template
     */
    registerTemplate(template) {
        // Validate template structure
        if (!template.id || !template.name || !template.config) {
            throw new Error('Template must have id, name, and config properties');
        }

        // Add metadata
        template.createdAt = new Date().toISOString();
        template.checksum = this.calculateChecksum(template.config);

        this.templates.set(template.id, template);
        return template.id;
    }

    /**
     * Get all available templates
     */
    getAllTemplates() {
        return Array.from(this.templates.values());
    }

    /**
     * Get templates by category
     */
    getTemplatesByCategory(category) {
        return Array.from(this.templates.values())
            .filter(template => template.category === category);
    }

    /**
     * Get template by ID
     */
    getTemplate(templateId) {
        return this.templates.get(templateId);
    }

    /**
     * Get all template categories
     */
    getCategories() {
        return Array.from(this.templateCategories.values());
    }

    /**
     * Validate a template configuration
     */
    validateTemplate(template) {
        const issues = [];

        // Run all validation rules
        for (const [ruleName, ruleFunction] of this.validationRules) {
            try {
                const ruleIssues = ruleFunction(template.config);
                issues.push(...ruleIssues);
            } catch (error) {
                issues.push({
                    type: 'validation_error',
                    rule: ruleName,
                    message: `Validation rule failed: ${error.message}`,
                    severity: 'error'
                });
            }
        }

        return {
            isValid: issues.filter(i => i.severity === 'error').length === 0,
            issues: issues,
            warnings: issues.filter(i => i.severity === 'warning'),
            errors: issues.filter(i => i.severity === 'error')
        };
    }

    /**
     * Apply a template to current configuration
     */
    applyTemplate(templateId, targetConfig = {}) {
        const template = this.getTemplate(templateId);
        if (!template) {
            throw new Error(`Template ${templateId} not found`);
        }

        // Deep merge template config with target config
        const appliedConfig = this.deepMerge(template.config, targetConfig);

        // Validate the applied configuration
        const validation = this.validateTemplate({ config: appliedConfig });
        
        return {
            config: appliedConfig,
            validation: validation,
            template: template,
            appliedAt: new Date().toISOString()
        };
    }

    /**
     * Create custom template from current configuration
     */
    createCustomTemplate(config, metadata = {}) {
        const templateId = metadata.id || `custom-${Date.now()}`;
        
        const template = {
            id: templateId,
            name: metadata.name || 'Custom Template',
            category: metadata.category || 'custom',
            description: metadata.description || 'User-created template',
            author: metadata.author || 'User',
            version: metadata.version || '1.0.0',
            isCustom: true,
            config: JSON.parse(JSON.stringify(config)), // Deep copy
            ...metadata
        };

        this.customTemplates.set(templateId, template);
        return templateId;
    }

    /**
     * Export template to file
     */
    exportTemplate(templateId) {
        const template = this.getTemplate(templateId) || this.customTemplates.get(templateId);
        if (!template) {
            throw new Error(`Template ${templateId} not found`);
        }

        return {
            formatVersion: '1.0',
            exportedAt: new Date().toISOString(),
            template: template
        };
    }

    /**
     * Import template from file
     */
    importTemplate(templateData) {
        if (!templateData.template) {
            throw new Error('Invalid template data format');
        }

        const template = templateData.template;
        
        // Validate imported template
        const validation = this.validateTemplate(template);
        if (!validation.isValid) {
            throw new Error(`Template validation failed: ${validation.errors.map(e => e.message).join(', ')}`);
        }

        // Generate new ID if conflicts exist
        let templateId = template.id;
        if (this.templates.has(templateId) || this.customTemplates.has(templateId)) {
            templateId = `${template.id}-imported-${Date.now()}`;
            template.id = templateId;
        }

        template.isImported = true;
        template.importedAt = new Date().toISOString();
        
        this.customTemplates.set(templateId, template);
        return templateId;
    }

    /**
     * Generate template preview
     */
    generatePreview(templateId) {
        const template = this.getTemplate(templateId);
        if (!template) {
            throw new Error(`Template ${templateId} not found`);
        }

        const gaugeCount = template.config.gauges?.length || 0;
        const platformType = template.config.platform?.type || 'unknown';
        const alertCount = template.config.alerts?.length || 0;

        return {
            id: template.id,
            name: template.name,
            description: template.description,
            difficulty: template.difficulty,
            estimatedSetupTime: template.estimatedSetupTime,
            stats: {
                gaugeCount: gaugeCount,
                platformType: platformType,
                alertCount: alertCount,
                pinUsage: this.calculatePinUsage(template.config)
            },
            compatibility: this.checkCompatibility(template.config),
            thumbnail: this.generateThumbnail(template.config)
        };
    }

    /**
     * Calculate pin usage for a configuration
     */
    calculatePinUsage(config) {
        const usedPins = new Set();
        
        for (const gauge of config.gauges || []) {
            for (const pinNumber of Object.values(gauge.pins || {})) {
                usedPins.add(pinNumber);
            }
        }

        const totalPins = this.getPlatformPinCount(config.platform?.type);
        
        return {
            used: usedPins.size,
            total: totalPins,
            percentage: totalPins > 0 ? (usedPins.size / totalPins) * 100 : 0,
            available: totalPins - usedPins.size
        };
    }

    /**
     * Get total pin count for platform
     */
    getPlatformPinCount(platformType) {
        const pinCounts = {
            'arduino_nano': 14,
            'arduino_uno': 14,
            'arduino_mega': 54,
            'esp32': 30,
            'stm32': 40
        };
        
        return pinCounts[platformType] || 14;
    }

    /**
     * Check configuration compatibility
     */
    checkCompatibility(config) {
        const validation = this.validateTemplate({ config });
        
        return {
            compatible: validation.isValid,
            issues: validation.issues,
            score: validation.isValid ? 100 : Math.max(0, 100 - validation.errors.length * 20)
        };
    }

    /**
     * Generate thumbnail representation
     */
    generateThumbnail(config) {
        // Simple gauge layout representation
        const gauges = config.gauges || [];
        return {
            layout: 'grid',
            gaugePositions: gauges.map(gauge => ({
                id: gauge.id,
                name: gauge.name,
                type: gauge.type,
                position: gauge.position || { x: 0, y: 0 },
                size: gauge.size || 'medium'
            }))
        };
    }

    /**
     * Search templates by criteria
     */
    searchTemplates(criteria = {}) {
        let results = Array.from(this.templates.values());

        // Filter by search text
        if (criteria.search) {
            const searchLower = criteria.search.toLowerCase();
            results = results.filter(template => 
                template.name.toLowerCase().includes(searchLower) ||
                template.description.toLowerCase().includes(searchLower) ||
                template.targetVehicle?.toLowerCase().includes(searchLower)
            );
        }

        // Filter by category
        if (criteria.category) {
            results = results.filter(template => template.category === criteria.category);
        }

        // Filter by difficulty
        if (criteria.difficulty) {
            results = results.filter(template => template.difficulty === criteria.difficulty);
        }

        // Filter by platform
        if (criteria.platform) {
            results = results.filter(template => 
                template.config.platform?.type === criteria.platform
            );
        }

        // Filter by gauge count
        if (criteria.minGauges !== undefined) {
            results = results.filter(template => 
                (template.config.gauges?.length || 0) >= criteria.minGauges
            );
        }

        if (criteria.maxGauges !== undefined) {
            results = results.filter(template => 
                (template.config.gauges?.length || 0) <= criteria.maxGauges
            );
        }

        // Sort results
        if (criteria.sortBy) {
            results.sort((a, b) => {
                switch (criteria.sortBy) {
                    case 'name':
                        return a.name.localeCompare(b.name);
                    case 'difficulty':
                        const difficultyOrder = { 'beginner': 1, 'intermediate': 2, 'advanced': 3 };
                        return (difficultyOrder[a.difficulty] || 2) - (difficultyOrder[b.difficulty] || 2);
                    case 'gaugeCount':
                        return (b.config.gauges?.length || 0) - (a.config.gauges?.length || 0);
                    default:
                        return 0;
                }
            });
        }

        return results;
    }

    /**
     * Utility: Deep merge objects
     */
    deepMerge(target, source) {
        const result = JSON.parse(JSON.stringify(target));
        
        for (const key in source) {
            if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                result[key] = this.deepMerge(result[key] || {}, source[key]);
            } else {
                result[key] = source[key];
            }
        }
        
        return result;
    }

    /**
     * Utility: Calculate configuration checksum
     */
    calculateChecksum(config) {
        // Simple checksum based on JSON string
        const str = JSON.stringify(config, Object.keys(config).sort());
        let hash = 0;
        
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        
        return Math.abs(hash).toString(16);
    }
}

// Export for use in main application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ConfigurationTemplateSystem;
} else if (typeof window !== 'undefined') {
    window.ConfigurationTemplateSystem = ConfigurationTemplateSystem;
}