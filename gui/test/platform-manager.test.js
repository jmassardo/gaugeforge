/**
 * @fileoverview Comprehensive tests for GaugeForge platform management system
 * Tests Arduino platform configurations, validation, and code generation
 */

// Import the actual PlatformManager
const { PlatformManager } = require('../platform-manager');

describe('Platform Management System', () => {
    let manager;

    beforeEach(() => {
        manager = new PlatformManager();
    });

    describe('PlatformManager', () => {
        test('should initialize with all supported platforms', () => {
            const platforms = manager.getSupportedPlatforms();
            expect(platforms).toBeDefined();
            expect(platforms.length).toBeGreaterThan(0);
            
            // Check that we have expected platforms
            const platformNames = platforms.map(p => p.name);
            expect(platformNames).toContain('mega2560');
            expect(platformNames).toContain('nano');
        });

        test('should get platform by name', () => {
            const mega = manager.getPlatform('mega2560');
            expect(mega).toBeDefined();
            expect(mega.name).toBe('mega2560');
            expect(mega.displayName).toContain('Mega');
        });

        test('should return null for unknown platform', () => {
            const unknown = manager.getPlatform('nonexistent');
            expect(unknown).toBeNull();
        });

        test('should validate platform configurations', () => {
            const config = {
                platform: 'mega2560',
                gauges: [
                    { name: 'Speedometer', pins: [2, 3, 4, 5] }
                ]
            };
            
            const validation = manager.validateConfig(config);
            expect(validation).toBeDefined();
            expect(validation).toHaveProperty('valid');
        });

        test('should detect pin conflicts', () => {
            const config = {
                platform: 'mega2560',
                gauges: [
                    { name: 'Gauge1', pins: [2, 3, 4, 5] },
                    { name: 'Gauge2', pins: [4, 5, 6, 7] } // Pin conflict on 4,5
                ]
            };
            
            const validation = manager.validateConfig(config);
            expect(validation.valid).toBe(false);
            expect(validation.errors).toContainEqual(expect.stringContaining('conflict'));
        });

        test('should detect gauge count exceeded', () => {
            const config = {
                platform: 'nano',
                gauges: Array.from({length: 10}, (_, i) => ({
                    name: `Gauge${i}`,
                    pins: [i*4, i*4+1, i*4+2, i*4+3]
                }))
            };
            
            const validation = manager.validateConfig(config);
            expect(validation.valid).toBe(false);
            expect(validation.errors).toContainEqual(expect.stringContaining('gauge count'));
        });

        test('should generate platform-specific code', () => {
            const config = {
                platform: 'mega2560',
                gauges: [
                    { name: 'Speedometer', pins: [2, 3, 4, 5], min: 0, max: 120 }
                ]
            };
            
            const code = manager.generateCode(config);
            expect(code).toContain('#include');
            expect(code).toContain('void setup()');
            expect(typeof code).toBe('string');
            expect(code.length).toBeGreaterThan(0);
        });
    });

    describe('Arduino Mega 2560 Platform', () => {
        let mega;

        beforeEach(() => {
            mega = manager.getPlatform('mega2560');
        });

        test('should have correct specifications', () => {
            expect(mega.specifications.maxGauges).toBeGreaterThan(10);
            expect(mega.specifications.digitalPins.length).toBeGreaterThan(50);
            expect(mega.specifications.flashMemory).toBeDefined();
        });

        test('should support high gauge count', () => {
            expect(mega.getMaxGauges()).toBeGreaterThan(10);
        });

        test('should validate pin assignments correctly', () => {
            const config = {
                gauges: [
                    { pins: [2, 3, 4, 5] }
                ]
            };
            
            const validation = mega.validateConfig(config);
            expect(validation.valid).toBe(true);
        });

        test('should generate Mega-specific code', () => {
            const config = {
                gauges: [
                    { name: 'Test', pins: [2, 3, 4, 5] }
                ]
            };
            
            const code = mega.generateCode(config);
            expect(code).toContain('Arduino Mega');
            expect(typeof code).toBe('string');
        });
    });

    describe('Arduino Nano Platform', () => {
        let nano;

        beforeEach(() => {
            nano = manager.getPlatform('nano');
        });

        test('should have limited specifications', () => {
            expect(nano.specifications.maxGauges).toBeLessThan(10);
            expect(nano.specifications.flashMemory).toContain('32KB');
        });

        test('should limit gauge count', () => {
            expect(nano.getMaxGauges()).toBeLessThan(5);
        });

        test('should reject excessive gauge configurations', () => {
            const config = {
                gauges: Array.from({length: 10}, (_, i) => ({
                    pins: [i*4, i*4+1, i*4+2, i*4+3]
                }))
            };
            
            const validation = nano.validateConfig(config);
            expect(validation.valid).toBe(false);
        });
    });
});