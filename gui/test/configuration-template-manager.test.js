const { expect } = require('@jest/globals');

/**
 * Configuration Template Manager Test Suite
 * 
 * This test suite validates the complete template management functionality including:
 * - Built-in template loading and validation
 * - Custom template creation and management
 * - Template application and configuration generation
 * - Template import/export functionality
 * - Template preview and comparison features
 * - Hardware requirements analysis
 * - Compatibility checking
 * - Template categorization and filtering
 */

describe('ConfigurationTemplateManager', () => {
    let templateManager;
    let mockConfig;

    beforeEach(() => {
        // Mock DOM environment
        global.document = {
            createElement: jest.fn((tag) => ({
                tagName: tag,
                className: '',
                style: { display: 'block' },
                innerHTML: '',
                id: '',
                dataset: {},
                addEventListener: jest.fn(),
                appendChild: jest.fn(),
                querySelector: jest.fn(() => null),
                querySelectorAll: jest.fn(() => [])
            })),
            getElementById: jest.fn(() => null),
            querySelector: jest.fn(() => null),
            querySelectorAll: jest.fn(() => []),
            addEventListener: jest.fn()
        };

        global.localStorage = {
            setItem: jest.fn(),
            getItem: jest.fn(() => null),
            removeItem: jest.fn()
        };

        global.console = {
            log: jest.fn(),
            warn: jest.fn(),
            error: jest.fn()
        };

        // Load the ConfigurationTemplateManager class
        const ConfigurationTemplateManager = require('../configuration-template-manager.js');
        
        // Initialize manager
        templateManager = new ConfigurationTemplateManager();

        // Mock configuration for testing
        mockConfig = {
            gauges: {
                gauge1: {
                    name: 'Test Gauge 1',
                    gaugeType: 'single',
                    pid: '010D',
                    unit: 'mph',
                    minValue: 0,
                    maxValue: 120,
                    pins: { a1: 2, a2: 3, b1: 4, b2: 5 }
                },
                gauge2: {
                    name: 'Test Gauge 2',
                    gaugeType: 'single',
                    pid: '010C',
                    unit: 'rpm',
                    minValue: 0,
                    maxValue: 7000,
                    pins: { a1: 6, a2: 7, b1: 8, b2: 9 }
                }
            },
            obd: {
                rxPin: 2,
                txPin: 3,
                baudRate: 9600,
                protocol: 'ISO14230'
            }
        };
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('Initialization', () => {
        test('should initialize with default settings', () => {
            expect(templateManager.templates).toBeInstanceOf(Map);
            expect(templateManager.customTemplates).toBeInstanceOf(Map);
            expect(templateManager.templateCategories).toBeDefined();
            expect(templateManager.templateCategories.length).toBeGreaterThan(0);
        });

        test('should load built-in templates', () => {
            expect(templateManager.templates.size).toBeGreaterThan(0);
            expect(templateManager.templates.has('gm-cobalt-2006-2010')).toBe(true);
            expect(templateManager.templates.has('generic-obdii-basic')).toBe(true);
            expect(templateManager.templates.has('performance-racing')).toBe(true);
        });

        test('should have proper template categories', () => {
            const expectedCategories = [
                'General Motors',
                'Ford', 
                'Honda/Acura',
                'Toyota/Lexus',
                'Performance',
                'Racing',
                'Custom'
            ];
            
            expectedCategories.forEach(category => {
                expect(templateManager.templateCategories).toContain(category);
            });
        });

        test('should attempt to load custom templates from storage', () => {
            expect(localStorage.getItem).toHaveBeenCalledWith('gaugeforge_custom_templates');
        });
    });

    describe('Built-in Templates', () => {
        test('GM Cobalt template should have correct structure', () => {
            const template = templateManager.getTemplate('gm-cobalt-2006-2010');
            
            expect(template).toBeDefined();
            expect(template.name).toBe('2006-2010 Chevrolet Cobalt');
            expect(template.category).toBe('General Motors');
            expect(template.isBuiltIn).toBe(true);
            expect(template.config.gauges).toBeDefined();
            expect(Object.keys(template.config.gauges)).toHaveLength(4);
            
            // Check gauge configuration
            expect(template.config.gauges.gauge1.name).toBe('Speedometer');
            expect(template.config.gauges.gauge1.pid).toBe('010D');
            expect(template.config.gauges.gauge1.pins).toEqual({ a1: 2, a2: 3, b1: 4, b2: 5 });
        });

        test('Generic OBD-II template should have correct structure', () => {
            const template = templateManager.getTemplate('generic-obdii-basic');
            
            expect(template).toBeDefined();
            expect(template.name).toBe('Generic OBD-II Basic');
            expect(template.category).toBe('Performance');
            expect(Object.keys(template.config.gauges)).toHaveLength(3);
            expect(template.hardware.recommendedBoard).toBe('arduino-nano');
        });

        test('Performance racing template should have advanced features', () => {
            const template = templateManager.getTemplate('performance-racing');
            
            expect(template).toBeDefined();
            expect(template.name).toBe('Performance Racing Setup');
            expect(template.category).toBe('Racing');
            expect(Object.keys(template.config.gauges)).toHaveLength(6);
            expect(template.hardware.recommendedBoard).toBe('arduino-mega');
            
            // Check for performance-specific gauges
            expect(template.config.gauges.gauge1.name).toBe('Boost Pressure');
            expect(template.config.gauges.gauge2.name).toBe('Air/Fuel Ratio');
        });

        test('Honda Civic template should have manufacturer-specific features', () => {
            const template = templateManager.getTemplate('honda-civic-1996-2000');
            
            expect(template).toBeDefined();
            expect(template.category).toBe('Honda/Acura');
            expect(template.compatibility.kwp2000).toBe(true);
            expect(template.config.obd.protocol).toBe('KWP2000');
            
            // Check for Honda-specific gauge
            expect(template.config.gauges.gauge3.name).toBe('VTEC Engagement');
            expect(template.config.gauges.gauge3.pid).toBe('honda_vtec');
        });
    });

    describe('Template Validation', () => {
        test('should validate correct template structure', () => {
            const validTemplate = {
                id: 'test-template',
                name: 'Test Template',
                category: 'Test',
                config: {
                    gauges: {
                        gauge1: {
                            name: 'Test Gauge',
                            pid: '010D'
                        }
                    }
                }
            };
            
            expect(templateManager.validateTemplate(validTemplate)).toBe(true);
        });

        test('should reject invalid template structure', () => {
            const invalidTemplate = {
                id: 'test-template',
                // Missing required fields
            };
            
            expect(templateManager.validateTemplate(invalidTemplate)).toBe(false);
        });

        test('should reject template without gauges configuration', () => {
            const invalidTemplate = {
                id: 'test-template',
                name: 'Test Template',
                category: 'Test',
                config: {
                    // Missing gauges
                }
            };
            
            expect(templateManager.validateTemplate(invalidTemplate)).toBe(false);
        });
    });

    describe('Custom Template Management', () => {
        test('should create template from current configuration', () => {
            const metadata = {
                name: 'Custom Test Template',
                description: 'Test template from config',
                category: 'Custom',
                author: 'Test User'
            };

            const template = templateManager.createTemplateFromConfig(mockConfig, metadata);
            
            expect(template.id).toBeDefined();
            expect(template.name).toBe(metadata.name);
            expect(template.isBuiltIn).toBe(false);
            expect(template.config.gauges).toEqual(mockConfig.gauges);
            expect(template.hardware).toBeDefined();
            expect(template.hardware.maxGauges).toBe(2);
        });

        test('should analyze hardware requirements correctly', () => {
            const hardware = templateManager.analyzeHardwareRequirements(mockConfig);
            
            expect(hardware.maxGauges).toBe(2);
            expect(hardware.minPins).toBe(8); // 4 pins per gauge × 2 gauges
            expect(hardware.recommendedBoard).toBe('arduino-nano'); // Less than 14 pins
        });

        test('should calculate pin usage correctly', () => {
            const pinCount = templateManager.calculatePinUsage(mockConfig);
            
            expect(pinCount).toBe(8); // 4 pins per gauge × 2 gauges
        });

        test('should save custom templates to storage', () => {
            const customTemplate = {
                id: 'custom-test',
                name: 'Custom Template',
                category: 'Custom',
                isBuiltIn: false,
                config: { gauges: {} }
            };

            templateManager.addTemplate(customTemplate);
            
            expect(templateManager.customTemplates.has('custom-test')).toBe(true);
            expect(localStorage.setItem).toHaveBeenCalledWith(
                'gaugeforge_custom_templates',
                expect.any(String)
            );
        });

        test('should delete custom templates', () => {
            const customTemplate = {
                id: 'custom-delete-test',
                name: 'Delete Test',
                category: 'Custom',
                isBuiltIn: false,
                config: { gauges: {} }
            };

            templateManager.addTemplate(customTemplate);
            expect(templateManager.customTemplates.has('custom-delete-test')).toBe(true);
            
            const result = templateManager.deleteTemplate('custom-delete-test');
            
            expect(result).toBe(true);
            expect(templateManager.customTemplates.has('custom-delete-test')).toBe(false);
        });

        test('should not delete built-in templates', () => {
            expect(() => {
                templateManager.deleteTemplate('gm-cobalt-2006-2010');
            }).toThrow('Cannot delete built-in template');
        });
    });

    describe('Template Application', () => {
        test('should apply template successfully', async () => {
            const config = await templateManager.applyTemplate('gm-cobalt-2006-2010');
            
            expect(config).toBeDefined();
            expect(config.gauges).toBeDefined();
            expect(Object.keys(config.gauges)).toHaveLength(4);
            expect(config.gauges.gauge1.name).toBe('Speedometer');
            expect(templateManager.currentTemplate.id).toBe('gm-cobalt-2006-2010');
        });

        test('should throw error for non-existent template', async () => {
            await expect(templateManager.applyTemplate('non-existent')).rejects.toThrow('Template not found: non-existent');
        });

        test('should apply customizations when specified', async () => {
            const options = {
                customizations: {
                    names: {
                        gauge1: 'Custom Speed Gauge'
                    },
                    ranges: {
                        gauge1: { min: 10, max: 200 }
                    }
                }
            };

            const config = await templateManager.applyTemplate('gm-cobalt-2006-2010', options);
            
            expect(config.gauges.gauge1.name).toBe('Custom Speed Gauge');
            expect(config.gauges.gauge1.minValue).toBe(10);
            expect(config.gauges.gauge1.maxValue).toBe(200);
        });

        test('should adjust pin assignments with offset', async () => {
            const options = {
                pinOffset: 10
            };

            const config = await templateManager.applyTemplate('generic-obdii-basic', options);
            
            // Original pins were 2,3,4,5 - should become 12,13,14,15
            expect(config.gauges.gauge1.pins.a1).toBe(12);
            expect(config.gauges.gauge1.pins.a2).toBe(13);
            expect(config.gauges.gauge1.pins.b1).toBe(14);
            expect(config.gauges.gauge1.pins.b2).toBe(15);
        });
    });

    describe('Template Information and Analysis', () => {
        test('should generate template preview', () => {
            const preview = templateManager.previewTemplate('gm-cobalt-2006-2010');
            
            expect(preview).toBeDefined();
            expect(preview.metadata.name).toBe('2006-2010 Chevrolet Cobalt');
            expect(preview.gaugeCount).toBe(4);
            expect(preview.pids).toContain('010D'); // Speed PID
            expect(preview.pids).toContain('010C'); // RPM PID
            expect(preview.hardware.recommendedBoard).toBe('arduino-mega');
            expect(preview.pinCount).toBe(16); // 4 pins × 4 gauges
        });

        test('should extract PIDs from configuration', () => {
            const pids = templateManager.extractPIDs(mockConfig);
            
            expect(pids).toContain('010D');
            expect(pids).toContain('010C');
            expect(pids).toHaveLength(2);
        });

        test('should find common PIDs between templates', () => {
            const template1 = templateManager.getTemplate('gm-cobalt-2006-2010');
            const template2 = templateManager.getTemplate('generic-obdii-basic');
            
            const commonPids = templateManager.findCommonPIDs(template1.config, template2.config);
            
            expect(commonPids).toContain('010D'); // Speed is common
            expect(commonPids).toContain('010C'); // RPM is common
        });

        test('should compare templates correctly', () => {
            const comparison = templateManager.compareTemplates('gm-cobalt-2006-2010', 'generic-obdii-basic');
            
            expect(comparison.gaugeCount.template1).toBe(4);
            expect(comparison.gaugeCount.template2).toBe(3);
            expect(comparison.pinUsage.template1).toBe(16);
            expect(comparison.pinUsage.template2).toBe(12);
            expect(comparison.pids.common.length).toBeGreaterThan(0);
        });

        test('should get all templates with optional category filter', () => {
            const allTemplates = templateManager.getAllTemplates();
            expect(allTemplates.length).toBeGreaterThan(0);

            const gmTemplates = templateManager.getAllTemplates('General Motors');
            expect(gmTemplates.length).toBeGreaterThan(0);
            gmTemplates.forEach(template => {
                expect(template.category).toBe('General Motors');
            });
        });
    });

    describe('Import/Export Functionality', () => {
        test('should export template to JSON', () => {
            const json = templateManager.exportTemplate('gm-cobalt-2006-2010');
            
            expect(json).toBeDefined();
            const parsed = JSON.parse(json);
            expect(parsed.id).toBe('gm-cobalt-2006-2010');
            expect(parsed.name).toBe('2006-2010 Chevrolet Cobalt');
            expect(parsed.config.gauges).toBeDefined();
        });

        test('should import template from JSON', () => {
            const testTemplate = {
                id: 'imported-test',
                name: 'Imported Template',
                category: 'Custom',
                config: {
                    gauges: {
                        gauge1: {
                            name: 'Test Gauge',
                            pid: '010D'
                        }
                    }
                }
            };

            const json = JSON.stringify(testTemplate);
            const imported = templateManager.importTemplate(json);
            
            expect(imported.id).toBe('imported-test');
            expect(imported.isBuiltIn).toBe(false);
            expect(templateManager.customTemplates.has('imported-test')).toBe(true);
        });

        test('should reject invalid JSON during import', () => {
            const invalidJson = '{ invalid json }';
            
            expect(() => {
                templateManager.importTemplate(invalidJson);
            }).toThrow('Failed to import template');
        });

        test('should reject invalid template structure during import', () => {
            const invalidTemplate = { id: 'test' }; // Missing required fields
            const json = JSON.stringify(invalidTemplate);
            
            expect(() => {
                templateManager.importTemplate(json);
            }).toThrow('Failed to import template');
        });
    });

    describe('Compatibility Checking', () => {
        test('should check OBD-II compatibility', () => {
            const template = templateManager.getTemplate('generic-obdii-basic');
            const targetSystem = { obd2: true, canbus: false, kwp2000: false };
            
            const isCompatible = templateManager.checkCompatibility(template, targetSystem);
            
            expect(isCompatible).toBe(true);
        });

        test('should check CAN bus compatibility', () => {
            const template = templateManager.getTemplate('performance-racing');
            const targetSystem = { obd2: false, canbus: true, kwp2000: false };
            
            const isCompatible = templateManager.checkCompatibility(template, targetSystem);
            
            expect(isCompatible).toBe(true);
        });

        test('should detect incompatibility', () => {
            const template = templateManager.getTemplate('honda-civic-1996-2000');
            const targetSystem = { obd2: false, canbus: false, kwp2000: false };
            
            const isCompatible = templateManager.checkCompatibility(template, targetSystem);
            
            expect(isCompatible).toBe(false);
        });

        test('should default to compatible when no compatibility info', () => {
            const template = { compatibility: undefined };
            const targetSystem = { obd2: true };
            
            const isCompatible = templateManager.checkCompatibility(template, targetSystem);
            
            expect(isCompatible).toBe(true);
        });
    });

    describe('Unit Conversion and Customization', () => {
        test('should convert units correctly', () => {
            const config = {
                gauges: {
                    gauge1: {
                        unit: 'kph',
                        minValue: 0,
                        maxValue: 200
                    }
                }
            };

            const unitMap = { 'kph': 'mph' };
            templateManager.convertUnits(config, unitMap);
            
            expect(config.gauges.gauge1.unit).toBe('mph');
        });

        test('should apply temperature unit conversion with scaling', () => {
            const config = {
                gauges: {
                    gauge1: {
                        unit: '°C',
                        minValue: 0,
                        maxValue: 100
                    }
                }
            };

            const unitMap = { '°C': '°F' };
            templateManager.convertUnits(config, unitMap);
            
            expect(config.gauges.gauge1.unit).toBe('°F');
            expect(config.gauges.gauge1.scaling.factor).toBe(1.8);
            expect(config.gauges.gauge1.scaling.offset).toBe(32);
        });

        test('should update gauge ranges', () => {
            const config = {
                gauges: {
                    gauge1: { minValue: 0, maxValue: 100 }
                }
            };

            const ranges = {
                gauge1: { min: 10, max: 200 }
            };

            templateManager.adjustRanges(config, ranges);
            
            expect(config.gauges.gauge1.minValue).toBe(10);
            expect(config.gauges.gauge1.maxValue).toBe(200);
        });

        test('should update gauge names', () => {
            const config = {
                gauges: {
                    gauge1: { name: 'Old Name' }
                }
            };

            const names = {
                gauge1: 'New Name'
            };

            templateManager.updateNames(config, names);
            
            expect(config.gauges.gauge1.name).toBe('New Name');
        });
    });

    describe('Error Handling', () => {
        test('should handle localStorage errors gracefully during save', () => {
            localStorage.setItem.mockImplementation(() => {
                throw new Error('Storage full');
            });

            const customTemplate = {
                id: 'error-test',
                name: 'Error Test',
                category: 'Custom',
                isBuiltIn: false,
                config: { gauges: {} }
            };

            // Should not throw
            templateManager.addTemplate(customTemplate);
            
            expect(console.warn).toHaveBeenCalledWith(
                'Failed to save custom templates:',
                expect.any(Error)
            );
        });

        test('should handle localStorage errors gracefully during load', () => {
            localStorage.getItem.mockImplementation(() => {
                throw new Error('Storage error');
            });

            // Should not throw
            templateManager.loadCustomTemplates();
            
            expect(console.warn).toHaveBeenCalledWith(
                'Failed to load custom templates:',
                expect.any(Error)
            );
        });

        test('should handle invalid JSON in localStorage', () => {
            localStorage.getItem.mockReturnValue('{ invalid json');

            // Should not throw
            templateManager.loadCustomTemplates();
            
            expect(console.warn).toHaveBeenCalledWith(
                'Failed to load custom templates:',
                expect.any(Error)
            );
        });
    });

    describe('Template Categories and Organization', () => {
        test('should organize templates by categories correctly', () => {
            const allTemplates = templateManager.getAllTemplates();
            const categories = new Set(allTemplates.map(t => t.category));
            
            expect(categories.has('General Motors')).toBe(true);
            expect(categories.has('Honda/Acura')).toBe(true);
            expect(categories.has('Performance')).toBe(true);
            expect(categories.has('Racing')).toBe(true);
        });

        test('should filter templates by category', () => {
            const performanceTemplates = templateManager.getAllTemplates('Performance');
            
            performanceTemplates.forEach(template => {
                expect(template.category).toBe('Performance');
            });
        });

        test('should return empty array for non-existent category', () => {
            const templates = templateManager.getAllTemplates('NonExistent');
            
            expect(templates).toEqual([]);
        });
    });

    describe('Template Metadata Management', () => {
        test('should add creation timestamp to templates', () => {
            const template = {
                id: 'timestamp-test',
                name: 'Timestamp Test',
                category: 'Custom',
                isBuiltIn: false,
                config: { gauges: {} }
            };

            templateManager.addTemplate(template);
            const stored = templateManager.getTemplate('timestamp-test');
            
            expect(stored.createdAt).toBeDefined();
            expect(stored.lastModified).toBeDefined();
            expect(typeof stored.createdAt).toBe('number');
        });

        test('should assign unique IDs to templates without IDs', () => {
            const metadata = {
                name: 'No ID Template',
                category: 'Custom'
            };

            const template = templateManager.createTemplateFromConfig(mockConfig, metadata);
            
            expect(template.id).toBeDefined();
            expect(template.id).toMatch(/^custom_\d+$/);
        });
    });
});