/**
 * Test Suite for Configuration Template System
 * Comprehensive tests for template management, validation, and application
 */

const ConfigurationTemplateSystem = require('../modules/configuration-template-system');

describe('ConfigurationTemplateSystem', () => {
    let templateSystem;

    beforeEach(() => {
        templateSystem = new ConfigurationTemplateSystem();
    });

    describe('Template Registration and Management', () => {
        test('should initialize with built-in templates', () => {
            const templates = templateSystem.getAllTemplates();
            expect(templates.length).toBeGreaterThan(0);
            expect(templates.some(t => t.id === 'df-goblin-standard')).toBe(true);
        });

        test('should register new template successfully', () => {
            const testTemplate = {
                id: 'test-template',
                name: 'Test Template',
                config: {
                    platform: { type: 'arduino_nano' },
                    gauges: []
                }
            };

            const templateId = templateSystem.registerTemplate(testTemplate);
            expect(templateId).toBe('test-template');

            const retrieved = templateSystem.getTemplate('test-template');
            expect(retrieved).toBeDefined();
            expect(retrieved.name).toBe('Test Template');
        });

        test('should prevent registration of invalid template', () => {
            const invalidTemplate = {
                name: 'Invalid Template'
                // Missing required id and config
            };

            expect(() => {
                templateSystem.registerTemplate(invalidTemplate);
            }).toThrow('Template must have id, name, and config properties');
        });
    });

    describe('Template Validation', () => {
        test('should detect pin conflicts', () => {
            const templateWithConflicts = {
                id: 'conflict-test',
                name: 'Conflict Test',
                config: {
                    platform: { type: 'arduino_mega' },
                    gauges: [
                        {
                            id: 'gauge1',
                            name: 'Gauge 1',
                            pins: { a1: 22, a2: 24, b1: 26, b2: 28 }
                        },
                        {
                            id: 'gauge2',
                            name: 'Gauge 2',
                            pins: { a1: 22, a2: 24, b1: 30, b2: 32 } // Conflict on pins 22, 24
                        }
                    ]
                }
            };

            const validation = templateSystem.validateTemplate(templateWithConflicts);
            expect(validation.isValid).toBe(false);
            expect(validation.errors.some(e => e.type === 'pin_conflict')).toBe(true);
        });

        test('should detect platform limitations', () => {
            const templateExceedingLimits = {
                id: 'limit-test',
                name: 'Limit Test',
                config: {
                    platform: { type: 'arduino_nano' },
                    gauges: [
                        { id: 'gauge1', name: 'Gauge 1' },
                        { id: 'gauge2', name: 'Gauge 2' },
                        { id: 'gauge3', name: 'Gauge 3' },
                        { id: 'gauge4', name: 'Gauge 4' } // Too many for Nano
                    ]
                }
            };

            const validation = templateSystem.validateTemplate(templateExceedingLimits);
            expect(validation.isValid).toBe(false);
            expect(validation.errors.some(e => e.type === 'platform_limitation')).toBe(true);
        });

        test('should validate gauge ranges', () => {
            const templateWithInvalidRange = {
                id: 'range-test',
                name: 'Range Test',
                config: {
                    platform: { type: 'arduino_mega' },
                    gauges: [
                        {
                            id: 'gauge1',
                            name: 'Invalid Range Gauge',
                            range: { min: 100, max: 50 } // Invalid: min > max
                        }
                    ]
                }
            };

            const validation = templateSystem.validateTemplate(templateWithInvalidRange);
            expect(validation.isValid).toBe(false);
            expect(validation.errors.some(e => e.type === 'invalid_range')).toBe(true);
        });

        test('should pass validation for valid template', () => {
            const validTemplate = {
                id: 'valid-test',
                name: 'Valid Test',
                config: {
                    platform: { type: 'arduino_mega' },
                    gauges: [
                        {
                            id: 'gauge1',
                            name: 'Speed',
                            type: 'speed',
                            range: { min: 0, max: 160 },
                            pins: { a1: 22, a2: 24, b1: 26, b2: 28 }
                        }
                    ]
                }
            };

            const validation = templateSystem.validateTemplate(validTemplate);
            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);
        });
    });

    describe('Template Application', () => {
        test('should apply template successfully', () => {
            const result = templateSystem.applyTemplate('df-goblin-standard');
            
            expect(result).toBeDefined();
            expect(result.config).toBeDefined();
            expect(result.template).toBeDefined();
            expect(result.validation).toBeDefined();
            expect(result.appliedAt).toBeDefined();
        });

        test('should merge target config with template', () => {
            const targetConfig = {
                obd: {
                    timeout: 2000 // Custom timeout
                }
            };

            const result = templateSystem.applyTemplate('df-goblin-standard', targetConfig);
            expect(result.config.obd.timeout).toBe(2000); // Should preserve custom value
        });

        test('should fail to apply non-existent template', () => {
            expect(() => {
                templateSystem.applyTemplate('non-existent-template');
            }).toThrow('Template non-existent-template not found');
        });
    });

    describe('Template Search and Filtering', () => {
        test('should search templates by name', () => {
            const results = templateSystem.searchTemplates({
                search: 'goblin'
            });

            expect(results.length).toBeGreaterThan(0);
            expect(results.every(t => t.name.toLowerCase().includes('goblin') || 
                                    t.description?.toLowerCase().includes('goblin') ||
                                    t.targetVehicle?.toLowerCase().includes('goblin'))).toBe(true);
        });

        test('should filter by category', () => {
            const results = templateSystem.searchTemplates({
                category: 'df-goblin'
            });

            expect(results.length).toBeGreaterThan(0);
            expect(results.every(t => t.category === 'df-goblin')).toBe(true);
        });

        test('should filter by difficulty', () => {
            const results = templateSystem.searchTemplates({
                difficulty: 'beginner'
            });

            expect(results.length).toBeGreaterThan(0);
            expect(results.every(t => t.difficulty === 'beginner')).toBe(true);
        });

        test('should filter by platform', () => {
            const results = templateSystem.searchTemplates({
                platform: 'arduino_mega'
            });

            expect(results.length).toBeGreaterThan(0);
            expect(results.every(t => t.config.platform?.type === 'arduino_mega')).toBe(true);
        });

        test('should filter by gauge count range', () => {
            const results = templateSystem.searchTemplates({
                minGauges: 2,
                maxGauges: 4
            });

            expect(results.length).toBeGreaterThan(0);
            expect(results.every(t => {
                const gaugeCount = t.config.gauges?.length || 0;
                return gaugeCount >= 2 && gaugeCount <= 4;
            })).toBe(true);
        });

        test('should sort results by name', () => {
            const results = templateSystem.searchTemplates({
                sortBy: 'name'
            });

            const names = results.map(t => t.name);
            const sortedNames = [...names].sort();
            expect(names).toEqual(sortedNames);
        });
    });

    describe('Custom Template Management', () => {
        test('should create custom template from configuration', () => {
            const config = {
                platform: { type: 'arduino_mega' },
                gauges: [
                    {
                        id: 'custom_gauge',
                        name: 'Custom Gauge',
                        type: 'rpm',
                        pins: { a1: 30, a2: 32, b1: 34, b2: 36 }
                    }
                ]
            };

            const metadata = {
                name: 'My Custom Template',
                description: 'A custom template for testing'
            };

            const templateId = templateSystem.createCustomTemplate(config, metadata);
            expect(templateId).toBeDefined();

            const customTemplate = templateSystem.customTemplates.get(templateId);
            expect(customTemplate).toBeDefined();
            expect(customTemplate.isCustom).toBe(true);
            expect(customTemplate.name).toBe('My Custom Template');
        });
    });

    describe('Template Import/Export', () => {
        test('should export template successfully', () => {
            const exportData = templateSystem.exportTemplate('df-goblin-standard');
            
            expect(exportData).toBeDefined();
            expect(exportData.formatVersion).toBe('1.0');
            expect(exportData.exportedAt).toBeDefined();
            expect(exportData.template).toBeDefined();
            expect(exportData.template.id).toBe('df-goblin-standard');
        });

        test('should import template successfully', () => {
            const exportData = templateSystem.exportTemplate('df-goblin-standard');
            
            // Modify the template data for import test
            exportData.template.id = 'imported-test-template';
            exportData.template.name = 'Imported Test Template';
            
            const importedId = templateSystem.importTemplate(exportData);
            expect(importedId).toBe('imported-test-template');

            const importedTemplate = templateSystem.customTemplates.get('imported-test-template');
            expect(importedTemplate).toBeDefined();
            expect(importedTemplate.isImported).toBe(true);
            expect(importedTemplate.importedAt).toBeDefined();
        });

        test('should handle template ID conflicts during import', () => {
            const exportData = templateSystem.exportTemplate('df-goblin-standard');
            
            // Try to import with existing ID - should create new ID
            const importedId = templateSystem.importTemplate(exportData);
            expect(importedId).not.toBe('df-goblin-standard');
            expect(importedId).toContain('imported');
        });

        test('should reject invalid template data on import', () => {
            const invalidData = {
                formatVersion: '1.0',
                // Missing template property
            };

            expect(() => {
                templateSystem.importTemplate(invalidData);
            }).toThrow('Invalid template data format');
        });
    });

    describe('Template Preview Generation', () => {
        test('should generate preview for template', () => {
            const preview = templateSystem.generatePreview('df-goblin-standard');
            
            expect(preview).toBeDefined();
            expect(preview.id).toBe('df-goblin-standard');
            expect(preview.name).toBeDefined();
            expect(preview.stats).toBeDefined();
            expect(preview.stats.gaugeCount).toBeGreaterThan(0);
            expect(preview.compatibility).toBeDefined();
            expect(preview.thumbnail).toBeDefined();
        });

        test('should calculate pin usage correctly', () => {
            const config = {
                platform: { type: 'arduino_mega' },
                gauges: [
                    { pins: { a1: 22, a2: 24, b1: 26, b2: 28 } }, // 4 pins
                    { pins: { a1: 30, a2: 32, b1: 34, b2: 36 } }  // 4 pins
                ]
            };

            const pinUsage = templateSystem.calculatePinUsage(config);
            expect(pinUsage.used).toBe(8);
            expect(pinUsage.total).toBe(54); // Arduino Mega
            expect(pinUsage.available).toBe(46);
            expect(pinUsage.percentage).toBeCloseTo(14.81, 2);
        });
    });

    describe('Platform Compatibility', () => {
        test('should return correct pin count for different platforms', () => {
            expect(templateSystem.getPlatformPinCount('arduino_nano')).toBe(14);
            expect(templateSystem.getPlatformPinCount('arduino_uno')).toBe(14);
            expect(templateSystem.getPlatformPinCount('arduino_mega')).toBe(54);
            expect(templateSystem.getPlatformPinCount('esp32')).toBe(30);
            expect(templateSystem.getPlatformPinCount('stm32')).toBe(40);
            expect(templateSystem.getPlatformPinCount('unknown')).toBe(14);
        });
    });

    describe('Utility Functions', () => {
        test('should deep merge objects correctly', () => {
            const target = {
                a: 1,
                b: {
                    c: 2,
                    d: 3
                },
                e: [1, 2, 3]
            };

            const source = {
                b: {
                    d: 4,
                    f: 5
                },
                e: [4, 5, 6],
                g: 7
            };

            const result = templateSystem.deepMerge(target, source);
            expect(result.a).toBe(1); // Preserved
            expect(result.b.c).toBe(2); // Preserved
            expect(result.b.d).toBe(4); // Overwritten
            expect(result.b.f).toBe(5); // Added
            expect(result.e).toEqual([4, 5, 6]); // Replaced (arrays are replaced, not merged)
            expect(result.g).toBe(7); // Added
        });

        test('should calculate checksum consistently', () => {
            const config1 = { gauges: [{ id: 'test', name: 'Test' }] };
            const config2 = { gauges: [{ id: 'test', name: 'Test' }] };
            const config3 = { gauges: [{ id: 'test', name: 'Different' }] };

            const checksum1 = templateSystem.calculateChecksum(config1);
            const checksum2 = templateSystem.calculateChecksum(config2);
            const checksum3 = templateSystem.calculateChecksum(config3);

            expect(checksum1).toBe(checksum2); // Same config, same checksum
            expect(checksum1).not.toBe(checksum3); // Different config, different checksum
        });
    });
});

// Integration Tests
describe('Template System Integration', () => {
    let templateSystem;

    beforeEach(() => {
        templateSystem = new ConfigurationTemplateSystem();
    });

    test('should handle complete workflow from template to applied config', () => {
        // 1. Get available templates
        const templates = templateSystem.getAllTemplates();
        expect(templates.length).toBeGreaterThan(0);

        // 2. Select a template
        const selectedTemplate = templates.find(t => t.id === 'df-goblin-standard');
        expect(selectedTemplate).toBeDefined();

        // 3. Validate template
        const validation = templateSystem.validateTemplate(selectedTemplate);
        expect(validation.isValid).toBe(true);

        // 4. Apply template
        const result = templateSystem.applyTemplate(selectedTemplate.id);
        expect(result.config).toBeDefined();
        expect(result.validation.isValid).toBe(true);

        // 5. Create custom template from result
        const customTemplateId = templateSystem.createCustomTemplate(
            result.config,
            { name: 'Test Custom Template' }
        );
        expect(customTemplateId).toBeDefined();

        // 6. Export and import the custom template
        const exportData = templateSystem.exportTemplate(customTemplateId);
        expect(exportData).toBeDefined();

        exportData.template.id = 'reimported-template';
        const reimportedId = templateSystem.importTemplate(exportData);
        expect(reimportedId).toBe('reimported-template');

        // 7. Verify reimported template works
        const reimportedResult = templateSystem.applyTemplate(reimportedId);
        expect(reimportedResult.config).toBeDefined();
    });

    test('should handle edge cases gracefully', () => {
        // Test with empty/invalid configurations
        expect(() => {
            templateSystem.validateTemplate(null);
        }).not.toThrow();

        expect(() => {
            templateSystem.validateTemplate({});
        }).not.toThrow();

        expect(() => {
            templateSystem.calculatePinUsage({});
        }).not.toThrow();

        // Test with missing properties
        const incompleteTemplate = {
            id: 'incomplete',
            name: 'Incomplete Template',
            config: {
                // Missing platform and gauges
            }
        };

        const validation = templateSystem.validateTemplate(incompleteTemplate);
        expect(validation).toBeDefined();
        expect(validation.isValid).toBe(true); // Should be valid (no constraints violated)
    });
});

module.exports = {
    ConfigurationTemplateSystem
};