/**
 * Vehicle Template Library - Enhanced Template Loader and Manager
 * Handles loading, validation, and management of vehicle configuration templates
 * 
 * Features:
 * - Template validation against JSON schema
 * - Automatic template discovery and loading
 * - Template preview and metadata extraction
 * - One-click template application
 * - Template conflict detection and resolution
 * 
 * @version 2.0.0
 * @author GaugeForge Team
 */

const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

class VehicleTemplateLibrary {
    constructor() {
        this.templates = new Map();
        this.templateSchema = null;
        this.templateDirectory = path.join(__dirname, 'examples', 'templates');
        this.customTemplateDirectory = path.join(__dirname, 'examples', 'templates', 'custom');
        this.categories = new Map();
        
        this.init();
    }

    /**
     * Initialize the template library
     */
    async init() {
        try {
            await this.loadTemplateSchema();
            await this.loadBuiltInTemplates();
            await this.loadCustomTemplates();
            this.categorizeTemplates();
            console.log(`🚀 Vehicle Template Library loaded: ${this.templates.size} templates`);
        } catch (error) {
            console.error('❌ Failed to initialize Vehicle Template Library:', error);
        }
    }

    /**
     * Load and parse the template validation schema
     */
    async loadTemplateSchema() {
        try {
            const schemaPath = path.join(this.templateDirectory, 'template_schema.json');
            const schemaContent = fs.readFileSync(schemaPath, 'utf8');
            this.templateSchema = JSON.parse(schemaContent);
            console.log('✅ Template validation schema loaded');
        } catch (error) {
            console.error('❌ Failed to load template schema:', error);
            throw error;
        }
    }

    /**
     * Load all built-in vehicle templates
     */
    async loadBuiltInTemplates() {
        const templateFiles = [
            'df_goblin_standard.yaml',
            'df_goblin_performance.yaml',
            '2010_chevrolet_cobalt_ss.yaml',
            '2015_honda_civic_si.yaml',
            '2015_ford_mustang_gt.yaml'
        ];

        for (const filename of templateFiles) {
            try {
                const templatePath = path.join(this.templateDirectory, filename);
                const templateContent = fs.readFileSync(templatePath, 'utf8');
                const templateData = yaml.load(templateContent);
                
                // Validate template structure
                if (this.validateTemplate(templateData)) {
                    const template = new VehicleTemplate(templateData, 'builtin');
                    this.templates.set(template.id, template);
                    console.log(`✅ Loaded template: ${template.name}`);
                } else {
                    console.warn(`⚠️  Invalid template structure: ${filename}`);
                }
            } catch (error) {
                console.error(`❌ Failed to load template ${filename}:`, error);
            }
        }
    }

    /**
     * Load custom user templates
     */
    async loadCustomTemplates() {
        try {
            if (!fs.existsSync(this.customTemplateDirectory)) {
                fs.mkdirSync(this.customTemplateDirectory, { recursive: true });
            }

            const customFiles = fs.readdirSync(this.customTemplateDirectory)
                .filter(file => file.endsWith('.yaml') || file.endsWith('.yml'));

            for (const filename of customFiles) {
                try {
                    const templatePath = path.join(this.customTemplateDirectory, filename);
                    const templateContent = fs.readFileSync(templatePath, 'utf8');
                    const templateData = yaml.load(templateContent);
                    
                    if (this.validateTemplate(templateData)) {
                        const template = new VehicleTemplate(templateData, 'custom');
                        this.templates.set(template.id, template);
                        console.log(`✅ Loaded custom template: ${template.name}`);
                    }
                } catch (error) {
                    console.error(`❌ Failed to load custom template ${filename}:`, error);
                }
            }
        } catch (error) {
            console.error('❌ Error loading custom templates:', error);
        }
    }

    /**
     * Validate template against schema
     */
    validateTemplate(templateData) {
        if (!this.templateSchema) {
            console.warn('⚠️  No template schema loaded - skipping validation');
            return true;
        }

        // Basic structure validation
        if (!templateData.template) {
            console.error('❌ Template missing root "template" key');
            return false;
        }

        const template = templateData.template;
        const requiredFields = ['id', 'name', 'description', 'version', 'author', 'vehicle', 'configuration'];
        
        for (const field of requiredFields) {
            if (!template[field]) {
                console.error(`❌ Template missing required field: ${field}`);
                return false;
            }
        }

        // Validate gauges configuration
        if (!template.configuration.gauges || !Array.isArray(template.configuration.gauges)) {
            console.error('❌ Template missing or invalid gauges configuration');
            return false;
        }

        // Validate pin assignments for conflicts
        return this.validatePinAssignments(template.configuration.gauges);
    }

    /**
     * Validate pin assignments to prevent conflicts
     */
    validatePinAssignments(gauges) {
        const usedPins = new Set();
        
        for (const gauge of gauges) {
            if (!gauge.pins) {
                console.error('❌ Gauge missing pin configuration:', gauge.name);
                return false;
            }

            const pins = [gauge.pins.A1, gauge.pins.A2, gauge.pins.B1, gauge.pins.B2];
            for (const pin of pins) {
                if (usedPins.has(pin)) {
                    console.error(`❌ Pin conflict detected: Pin ${pin} used by multiple gauges`);
                    return false;
                }
                usedPins.add(pin);
            }
        }
        
        return true;
    }

    /**
     * Categorize templates by manufacturer and type
     */
    categorizeTemplates() {
        this.categories.clear();
        
        for (const [id, template] of this.templates) {
            const vehicle = template.vehicle;
            const category = vehicle.make.toLowerCase();
            
            if (!this.categories.has(category)) {
                this.categories.set(category, []);
            }
            this.categories.get(category).push(template);
        }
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
        return this.categories.get(category.toLowerCase()) || [];
    }

    /**
     * Get template by ID
     */
    getTemplate(id) {
        return this.templates.get(id);
    }

    /**
     * Search templates by query
     */
    searchTemplates(query) {
        const lowerQuery = query.toLowerCase();
        return Array.from(this.templates.values()).filter(template => 
            template.name.toLowerCase().includes(lowerQuery) ||
            template.description.toLowerCase().includes(lowerQuery) ||
            template.vehicle.make.toLowerCase().includes(lowerQuery) ||
            template.vehicle.model.toLowerCase().includes(lowerQuery) ||
            template.tags.some(tag => tag.toLowerCase().includes(lowerQuery))
        );
    }

    /**
     * Get template categories with counts
     */
    getCategories() {
        const categoryInfo = [];
        for (const [name, templates] of this.categories) {
            categoryInfo.push({
                name: name.charAt(0).toUpperCase() + name.slice(1),
                count: templates.length,
                templates: templates
            });
        }
        return categoryInfo;
    }

    /**
     * Apply template to configuration
     */
    applyTemplate(templateId, targetConfig = {}) {
        const template = this.getTemplate(templateId);
        if (!template) {
            throw new Error(`Template not found: ${templateId}`);
        }

        return template.generateConfiguration(targetConfig);
    }

    /**
     * Save custom template
     */
    async saveCustomTemplate(templateData, filename) {
        try {
            if (!this.validateTemplate(templateData)) {
                throw new Error('Invalid template data');
            }

            const templatePath = path.join(this.customTemplateDirectory, filename);
            const yamlContent = yaml.dump(templateData, { indent: 2 });
            
            fs.writeFileSync(templatePath, yamlContent, 'utf8');
            
            // Reload the template
            const template = new VehicleTemplate(templateData, 'custom');
            this.templates.set(template.id, template);
            this.categorizeTemplates();
            
            console.log(`✅ Custom template saved: ${template.name}`);
            return template;
        } catch (error) {
            console.error('❌ Failed to save custom template:', error);
            throw error;
        }
    }

    /**
     * Export template to file
     */
    exportTemplate(templateId, outputPath) {
        const template = this.getTemplate(templateId);
        if (!template) {
            throw new Error(`Template not found: ${templateId}`);
        }

        const yamlContent = yaml.dump(template.originalData, { indent: 2 });
        fs.writeFileSync(outputPath, yamlContent, 'utf8');
        
        console.log(`✅ Template exported to: ${outputPath}`);
    }
}

/**
 * Individual Vehicle Template class
 */
class VehicleTemplate {
    constructor(templateData, type = 'builtin') {
        this.originalData = templateData;
        this.type = type;
        
        const template = templateData.template;
        this.id = template.id;
        this.name = template.name;
        this.description = template.description;
        this.version = template.version;
        this.author = template.author;
        this.tested = template.tested || false;
        this.tags = template.tags || [];
        this.vehicle = template.vehicle;
        this.configuration = template.configuration;
        this.compatibility = template.compatibility || {};
        this.documentation = template.documentation || {};
        
        // Generate preview data
        this.preview = this.generatePreview();
    }

    /**
     * Generate preview data for template
     */
    generatePreview() {
        return {
            gaugeCount: this.configuration.gauges.length,
            platform: this.configuration.platform,
            vehicleInfo: `${this.vehicle.year} ${this.vehicle.make} ${this.vehicle.model}`,
            difficulty: this.getDifficulty(),
            estimatedTime: this.getEstimatedSetupTime(),
            primaryGauges: this.configuration.gauges.slice(0, 3).map(g => g.name)
        };
    }

    /**
     * Get difficulty level based on configuration
     */
    getDifficulty() {
        const gaugeCount = this.configuration.gauges.length;
        const hasAdvancedPids = this.configuration.gauges.some(g => 
            g.pidCode.length > 4 || g.pidCode.startsWith('22')
        );
        
        if (gaugeCount <= 3 && !hasAdvancedPids) return 'Beginner';
        if (gaugeCount <= 6 && !hasAdvancedPids) return 'Intermediate';
        return 'Advanced';
    }

    /**
     * Estimate setup time
     */
    getEstimatedSetupTime() {
        const baseTime = 30; // 30 minutes base
        const gaugeTime = this.configuration.gauges.length * 5; // 5 min per gauge
        const complexityTime = this.getDifficulty() === 'Advanced' ? 15 : 0;
        
        return `${baseTime + gaugeTime + complexityTime} minutes`;
    }

    /**
     * Generate complete configuration from template
     */
    generateConfiguration(overrides = {}) {
        const config = {
            version: "2.0",
            description: `Generated from ${this.name} template`,
            vehicle: { ...this.vehicle },
            hardware: {
                platform: this.configuration.platform,
                alternatives: this.compatibility.notes || []
            },
            gauges: {},
            obd: {
                rxPin: 2,
                txPin: 3,
                baudRate: this.configuration.obd?.baudRate || 38400,
                timeout: this.configuration.obd?.timeout || 3000,
                protocol: this.configuration.obd?.protocol || "auto"
            },
            stepper: {
                type: "X27",
                stepsPerRevolution: 945,
                maxAngle: 315,
                stepDelay: 2000,
                controlMethod: "direct",
                speed: 60,
                microstepping: 4
            },
            display: {
                updateInterval: 100,
                smoothMovement: true,
                selfTestOnStartup: true,
                maxGauges: 12
            },
            calculatedPids: [],
            ...overrides
        };

        // Convert template gauges to configuration format
        this.configuration.gauges.forEach((gauge, index) => {
            const gaugeKey = gauge.name.toLowerCase().replace(/\s+/g, '_');
            config.gauges[gaugeKey] = {
                name: gauge.name,
                gaugeType: gauge.gaugeType || 'single',
                pid: gauge.pidCode,
                unit: gauge.unit,
                minValue: gauge.minValue,
                maxValue: gauge.maxValue,
                pins: {
                    a1: gauge.pins.A1,
                    a2: gauge.pins.A2,
                    b1: gauge.pins.B1,
                    b2: gauge.pins.B2
                },
                position: index + 1,
                enabled: gauge.enabled !== false
            };
        });

        return config;
    }

    /**
     * Get template summary info
     */
    getSummary() {
        return {
            id: this.id,
            name: this.name,
            description: this.description,
            vehicle: `${this.vehicle.year} ${this.vehicle.make} ${this.vehicle.model}`,
            gaugeCount: this.configuration.gauges.length,
            difficulty: this.getDifficulty(),
            tested: this.tested,
            type: this.type,
            tags: this.tags
        };
    }
}

module.exports = {
    VehicleTemplateLibrary,
    VehicleTemplate
};