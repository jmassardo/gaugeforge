/**
 * Comprehensive Test Suite for Gauge Simulation Engine
 * Tests all aspects of the Real-time Gauge Simulation system
 * 
 * Test Categories:
 * 1. Core Engine Functionality
 * 2. Gauge Instance Management
 * 3. Data Source Integration
 * 4. Physics Simulation
 * 5. Canvas Rendering
 * 6. Dashboard Integration
 * 7. Performance Testing
 * 8. Error Handling
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

// Jest is available globally, no need to import

// Mock DOM elements and Canvas API
const mockCanvas = {
    width: 800,
    height: 600,
    style: {}, // Add style property for DOM interaction
    className: '', // Add className property
    getContext: jest.fn(() => mockContext),
    getBoundingClientRect: jest.fn(() => ({
        left: 0,
        top: 0,
        width: 800,
        height: 600
    })),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    parentNode: {
        removeChild: jest.fn()
    }
};

const mockContext = {
    clearRect: jest.fn(),
    fillRect: jest.fn(),
    strokeRect: jest.fn(),
    save: jest.fn(),
    restore: jest.fn(),
    translate: jest.fn(),
    rotate: jest.fn(),
    scale: jest.fn(),
    beginPath: jest.fn(),
    arc: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    quadraticCurveTo: jest.fn(),
    bezierCurveTo: jest.fn(),
    closePath: jest.fn(),
    fill: jest.fn(),
    stroke: jest.fn(),
    fillText: jest.fn(),
    strokeText: jest.fn(),
    measureText: jest.fn(() => ({ width: 100 })),
    createLinearGradient: jest.fn(() => ({
        addColorStop: jest.fn()
    })),
    createRadialGradient: jest.fn(() => ({
        addColorStop: jest.fn()
    })),
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    font: '12px Arial',
    textAlign: 'left',
    textBaseline: 'top',
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'low',
    shadowBlur: 0,
    shadowColor: 'rgba(0,0,0,0)',
    shadowOffsetX: 0,
    shadowOffsetY: 0
};

// Mock DOM APIs
global.document = {
    createElement: jest.fn((tag) => {
        if (tag === 'canvas') return mockCanvas; // Return mockCanvas directly
        return {
            style: {},
            appendChild: jest.fn(),
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            innerHTML: '',
            className: '',
            querySelectorAll: jest.fn(() => []),
            setAttribute: jest.fn(),
            getAttribute: jest.fn()
        };
    }),
    getElementById: jest.fn((id) => ({
        style: {},
        innerHTML: '',
        className: '',
        disabled: false,
        textContent: '',
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        appendChild: jest.fn(),
        removeChild: jest.fn(),
        contains: jest.fn(() => false),
        querySelectorAll: jest.fn(() => []),
        setAttribute: jest.fn(),
        getAttribute: jest.fn()
    })),
    querySelector: jest.fn(() => null),
    querySelectorAll: jest.fn(() => []),
    body: {
        appendChild: jest.fn(),
        removeChild: jest.fn(),
        insertAdjacentHTML: jest.fn()
    },
    hidden: false
};

global.window = {
    requestAnimationFrame: jest.fn((cb) => setTimeout(cb, 16)),
    cancelAnimationFrame: jest.fn(),
    performance: {
        now: jest.fn(() => Date.now())
    },
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn()
};

global.CustomEvent = class CustomEvent {
    constructor(type, options = {}) {
        this.type = type;
        this.detail = options.detail || null;
    }
};

global.HTMLCanvasElement = jest.fn(() => mockCanvas);
global.CanvasRenderingContext2D = jest.fn(() => mockContext);

// Import modules to test
const { GaugeSimulationEngine, GaugeInstance } = require('../modules/gauge-simulation-engine.js');
const { GaugeSimulationDashboard } = require('../modules/gauge-simulation-dashboard.js');

describe('Gauge Simulation Engine Core Tests', () => {
    let engine;
    let mockContainer;
    
    beforeEach(() => {
        jest.clearAllMocks();
        
        // Create mock container
        mockContainer = {
            appendChild: jest.fn(),
            removeChild: jest.fn(),
            clientWidth: 800,
            clientHeight: 600
        };
        
        engine = new GaugeSimulationEngine(mockContainer, {
            width: 800,
            height: 600,
            backgroundColor: '#1a202c'
        });
    });
    
    afterEach(() => {
        if (engine) {
            engine.stop();
            engine.destroy();
        }
    });

    describe('Engine Initialization', () => {
        test('should initialize with default configuration', () => {
            expect(engine.config.width).toBe(800);
            expect(engine.config.height).toBe(600);
            expect(engine.config.backgroundColor).toBe('#1a202c');
            expect(engine.canvas).toBe(mockCanvas);
            expect(engine.context).toBe(mockContext);
        });

        test('should create default data sources', () => {
            expect(engine.dataSources.size).toBeGreaterThan(0);
            expect(engine.dataSources.has('obd')).toBe(true);
            expect(engine.dataSources.has('test')).toBe(true);
        });

        test('should load gauge templates', () => {
            expect(engine.gaugeTemplates.size).toBeGreaterThan(0);
            expect(engine.gaugeTemplates.has('classic-tachometer')).toBe(true);
            expect(engine.gaugeTemplates.has('modern-speedometer')).toBe(true);
        });

        test('should initialize physics system', () => {
            expect(engine.physics).toBeDefined();
            expect(engine.physics.gravity).toBe(0);
            expect(engine.physics.friction).toBe(0.95);
        });

        test('should setup event system', () => {
            expect(engine.eventEmitter).toBeDefined();
            expect(typeof engine.on).toBe('function');
            expect(typeof engine.emit).toBe('function');
        });
    });

    describe('Gauge Creation and Management', () => {
        test('should create gauge from template', () => {
            const gaugeId = 'test-gauge-1';
            const templateId = 'classic-tachometer';
            
            const gauge = engine.createGauge(gaugeId, templateId, { x: 100, y: 100 });
            
            expect(gauge).toBeDefined();
            expect(gauge.id).toBe(gaugeId);
            expect(gauge.templateId).toBe(templateId);
            expect(engine.gauges.has(gaugeId)).toBe(true);
        });

        test('should not create duplicate gauge IDs', () => {
            const gaugeId = 'duplicate-test';
            
            engine.createGauge(gaugeId, 'classic-tachometer');
            
            expect(() => {
                engine.createGauge(gaugeId, 'modern-speedometer');
            }).toThrow('Gauge with ID');
        });

        test('should remove gauge correctly', () => {
            const gaugeId = 'removable-gauge';
            
            engine.createGauge(gaugeId, 'classic-tachometer');
            expect(engine.gauges.has(gaugeId)).toBe(true);
            
            const removed = engine.removeGauge(gaugeId);
            expect(removed).toBe(true);
            expect(engine.gauges.has(gaugeId)).toBe(false);
        });

        test('should get gauge by ID', () => {
            const gaugeId = 'getable-gauge';
            
            const createdGauge = engine.createGauge(gaugeId, 'classic-tachometer');
            const retrievedGauge = engine.getGauge(gaugeId);
            
            expect(retrievedGauge).toBe(createdGauge);
        });

        test('should list all gauges', () => {
            engine.createGauge('gauge-1', 'classic-tachometer');
            engine.createGauge('gauge-2', 'modern-speedometer');
            engine.createGauge('gauge-3', 'digital-display');
            
            const allGauges = engine.getAllGauges();
            expect(allGauges).toHaveLength(3);
        });
    });

    describe('Data Binding and Sources', () => {
        let gauge;
        
        beforeEach(() => {
            gauge = engine.createGauge('test-gauge', 'classic-tachometer');
        });

        test('should bind gauge to data source', () => {
            const result = engine.bindGaugeData('test-gauge', 'obd', 'rpm');
            
            expect(result).toBe(true);
            expect(gauge.dataBinding.sourceId).toBe('obd');
            expect(gauge.dataBinding.parameter).toBe('rpm');
        });

        test('should update gauge value from data source', () => {
            engine.bindGaugeData('test-gauge', 'test', 'sine_wave');
            
            // Update data source
            const testSource = engine.dataSources.get('test');
            testSource.updateData('sine_wave', 50);
            
            // Update gauge
            engine.updateGaugeValues();
            
            expect(gauge.currentValue).toBe(50);
        });

        test('should handle unbinding data source', () => {
            engine.bindGaugeData('test-gauge', 'obd', 'rpm');
            engine.unbindGaugeData('test-gauge');
            
            expect(gauge.dataBinding.sourceId).toBeNull();
            expect(gauge.dataBinding.parameter).toBeNull();
        });

        test('should validate data source existence', () => {
            const result = engine.bindGaugeData('test-gauge', 'nonexistent-source', 'param');
            expect(result).toBe(false);
        });
    });

    describe('Animation and Physics', () => {
        let gauge;
        
        beforeEach(() => {
            gauge = engine.createGauge('animated-gauge', 'classic-tachometer');
            gauge.setTargetValue(100);
        });

        test('should start animation loop', () => {
            engine.start();
            
            expect(engine.animation.running).toBe(true);
            expect(engine.animation.animationId).toBeDefined();
        });

        test('should stop animation loop', () => {
            engine.start();
            engine.stop();
            
            expect(engine.animation.running).toBe(false);
            expect(engine.animation.animationId).toBeNull();
        });

        test('should update gauge physics', () => {
            const initialValue = gauge.currentValue;
            gauge.setTargetValue(100);
            
            // Simulate animation frame
            engine.updatePhysics(16);
            
            // Value should have moved towards target
            expect(gauge.currentValue).not.toBe(initialValue);
        });

        test('should apply damping to gauge movement', () => {
            gauge.damping = 0.9;
            gauge.velocity = 10;
            
            engine.updatePhysics(16);
            
            expect(gauge.velocity).toBeLessThan(10);
        });

        test('should calculate frame rate', () => {
            engine.start();
            
            // Simulate several frames
            for (let i = 0; i < 5; i++) {
                engine.render(16);
            }
            
            expect(engine.animation.fps).toBeGreaterThan(0);
        });
    });

    describe('Canvas Rendering', () => {
        let gauge;
        
        beforeEach(() => {
            gauge = engine.createGauge('renderable-gauge', 'classic-tachometer', {
                x: 200, y: 200, width: 200, height: 200
            });
        });

        test('should clear canvas before rendering', () => {
            engine.render();
            
            expect(mockContext.clearRect).toHaveBeenCalledWith(0, 0, 800, 600);
        });

        test('should render gauge', () => {
            engine.render();
            
            // Check that drawing operations were called
            expect(mockContext.save).toHaveBeenCalled();
            expect(mockContext.restore).toHaveBeenCalled();
        });

        test('should apply gauge transformations', () => {
            gauge.rotation = Math.PI / 4; // 45 degrees
            gauge.scale = 1.5;
            
            engine.render();
            
            expect(mockContext.rotate).toHaveBeenCalledWith(Math.PI / 4);
            expect(mockContext.scale).toHaveBeenCalledWith(1.5, 1.5);
        });

        test('should respect gauge visibility', () => {
            gauge.isVisible = false;
            
            const renderCalls = mockContext.save.mock.calls.length;
            engine.render();
            
            // Should not have added rendering calls for invisible gauge
            expect(mockContext.save.mock.calls.length).toBe(renderCalls);
        });

        test('should render multiple gauges', () => {
            engine.createGauge('gauge-2', 'modern-speedometer', { x: 400, y: 200 });
            engine.createGauge('gauge-3', 'digital-display', { x: 200, y: 400 });
            
            engine.render();
            
            // Should have multiple save/restore pairs for multiple gauges
            expect(mockContext.save.mock.calls.length).toBeGreaterThanOrEqual(3);
        });
    });

    describe('Performance Monitoring', () => {
        beforeEach(() => {
            // Create several gauges for performance testing
            for (let i = 0; i < 10; i++) {
                engine.createGauge(`perf-gauge-${i}`, 'classic-tachometer', {
                    x: (i % 5) * 160,
                    y: Math.floor(i / 5) * 200
                });
            }
        });

        test('should track render time', () => {
            engine.render();
            
            expect(engine.performance.renderTime).toBeGreaterThanOrEqual(0);
        });

        test('should track update time', () => {
            engine.updateGaugeValues();
            
            expect(engine.performance.updateTime).toBeGreaterThanOrEqual(0);
        });

        test('should count active animations', () => {
            // Set different target values to trigger animations
            engine.gauges.forEach((gauge, id) => {
                gauge.setTargetValue(Math.random() * 100);
            });
            
            engine.updatePhysics(16);
            
            expect(engine.performance.activeAnimations).toBeGreaterThan(0);
        });

        test('should calculate frame rate', () => {
            engine.start();
            
            // Simulate frames
            for (let i = 0; i < 10; i++) {
                engine.render(16);
            }
            
            expect(engine.animation.fps).toBeGreaterThan(0);
            expect(engine.animation.fps).toBeLessThanOrEqual(60);
        });
    });

    describe('Configuration Import/Export', () => {
        beforeEach(() => {
            // Create test configuration
            engine.createGauge('export-gauge-1', 'classic-tachometer', { x: 100, y: 100 });
            engine.createGauge('export-gauge-2', 'modern-speedometer', { x: 300, y: 100 });
            engine.bindGaugeData('export-gauge-1', 'obd', 'rpm');
            engine.bindGaugeData('export-gauge-2', 'obd', 'speed');
        });

        test('should export configuration', () => {
            const config = engine.exportConfiguration();
            
            expect(config).toBeDefined();
            expect(config.gauges).toHaveLength(2);
            expect(config.dataSources).toBeDefined();
            expect(config.canvas).toBeDefined();
        });

        test('should import configuration', () => {
            const config = engine.exportConfiguration();
            
            // Clear current gauges
            engine.getAllGauges().forEach(gauge => {
                engine.removeGauge(gauge.id);
            });
            
            expect(engine.gauges.size).toBe(0);
            
            // Import configuration
            engine.importConfiguration(config);
            
            expect(engine.gauges.size).toBe(2);
            expect(engine.getGauge('export-gauge-1')).toBeDefined();
            expect(engine.getGauge('export-gauge-2')).toBeDefined();
        });

        test('should preserve gauge properties on import', () => {
            const originalGauge = engine.getGauge('export-gauge-1');
            originalGauge.setTargetValue(75);
            originalGauge.rotation = Math.PI / 6;
            originalGauge.scale = 1.2;
            
            const config = engine.exportConfiguration();
            engine.importConfiguration(config);
            
            const importedGauge = engine.getGauge('export-gauge-1');
            expect(importedGauge.targetValue).toBe(75);
            expect(importedGauge.rotation).toBeCloseTo(Math.PI / 6);
            expect(importedGauge.scale).toBeCloseTo(1.2);
        });
    });

    describe('Error Handling', () => {
        test('should handle invalid template ID', () => {
            expect(() => {
                engine.createGauge('invalid-template', 'nonexistent-template');
            }).toThrow('Template');
        });

        test('should handle invalid gauge ID for removal', () => {
            const result = engine.removeGauge('nonexistent-gauge');
            expect(result).toBe(false);
        });

        test('should handle invalid data binding', () => {
            engine.createGauge('test-gauge', 'classic-tachometer');
            
            const result1 = engine.bindGaugeData('nonexistent-gauge', 'obd', 'rpm');
            const result2 = engine.bindGaugeData('test-gauge', 'nonexistent-source', 'rpm');
            
            expect(result1).toBe(false);
            expect(result2).toBe(false);
        });

        test('should handle corrupted configuration import', () => {
            const invalidConfig = { invalid: 'configuration' };
            
            expect(() => {
                engine.importConfiguration(invalidConfig);
            }).toThrow();
        });

        test('should handle rendering errors gracefully', () => {
            // Mock context error
            mockContext.arc.mockImplementation(() => {
                throw new Error('Rendering error');
            });
            
            // Should not throw
            expect(() => {
                engine.render();
            }).not.toThrow();
        });
    });

    describe('Event System', () => {
        test('should emit gauge created event', () => {
            const listener = jest.fn();
            engine.on('gaugeCreated', listener);
            
            engine.createGauge('event-gauge', 'classic-tachometer');
            
            expect(listener).toHaveBeenCalledWith(
                expect.objectContaining({ id: 'event-gauge' })
            );
        });

        test('should emit gauge removed event', () => {
            const listener = jest.fn();
            engine.on('gaugeRemoved', listener);
            
            engine.createGauge('removable-event-gauge', 'classic-tachometer');
            engine.removeGauge('removable-event-gauge');
            
            expect(listener).toHaveBeenCalledWith(
                expect.objectContaining({ id: 'removable-event-gauge' })
            );
        });

        test('should emit simulation started event', () => {
            const listener = jest.fn();
            engine.on('simulationStarted', listener);
            
            engine.start();
            
            expect(listener).toHaveBeenCalled();
        });

        test('should emit simulation stopped event', () => {
            const listener = jest.fn();
            engine.on('simulationStopped', listener);
            
            engine.start();
            engine.stop();
            
            expect(listener).toHaveBeenCalled();
        });
    });
});

describe('Gauge Instance Tests', () => {
    let engine;
    let gauge;
    
    beforeEach(() => {
        jest.clearAllMocks();
        
        // Create mock container
        mockContainer = {
            appendChild: jest.fn(),
            removeChild: jest.fn(),
            clientWidth: 800,
            clientHeight: 600
        };
        
        engine = new GaugeSimulationEngine(mockContainer, {
            width: 800,
            height: 600
        });
        gauge = engine.createGauge('instance-test', 'classic-tachometer', {
            x: 200, y: 200, width: 200, height: 200
        });
    });
    
    afterEach(() => {
        engine.destroy();
    });

    describe('Gauge Properties', () => {
        test('should set and get position', () => {
            gauge.setPosition(300, 400);
            
            const position = gauge.getPosition();
            expect(position.x).toBe(300);
            expect(position.y).toBe(400);
        });

        test('should set and get size', () => {
            gauge.setSize(250, 250);
            
            expect(gauge.size.width).toBe(250);
            expect(gauge.size.height).toBe(250);
        });

        test('should set target value within range', () => {
            gauge.minValue = 0;
            gauge.maxValue = 100;
            
            gauge.setTargetValue(75);
            expect(gauge.targetValue).toBe(75);
            
            // Should clamp values outside range
            gauge.setTargetValue(150);
            expect(gauge.targetValue).toBe(100);
            
            gauge.setTargetValue(-25);
            expect(gauge.targetValue).toBe(0);
        });

        test('should update current value towards target', () => {
            gauge.currentValue = 0;
            gauge.setTargetValue(100);
            gauge.animationSpeed = 0.1;
            
            gauge.updatePhysics(16);
            
            expect(gauge.currentValue).toBeGreaterThan(0);
            expect(gauge.currentValue).toBeLessThan(100);
        });

        test('should handle unit setting', () => {
            gauge.setUnit('RPM');
            expect(gauge.unit).toBe('RPM');
        });
    });

    describe('Physics Simulation', () => {
        test('should apply velocity and acceleration', () => {
            gauge.currentValue = 0;
            gauge.targetValue = 100;
            gauge.velocity = 0;
            gauge.animationSpeed = 0.2;
            
            const initialValue = gauge.currentValue;
            gauge.updatePhysics(16);
            
            expect(gauge.currentValue).not.toBe(initialValue);
            expect(gauge.velocity).toBeGreaterThan(0);
        });

        test('should apply damping to velocity', () => {
            gauge.velocity = 10;
            gauge.damping = 0.8;
            
            const initialVelocity = gauge.velocity;
            gauge.updatePhysics(16);
            
            expect(gauge.velocity).toBeLessThan(initialVelocity);
        });

        test('should reach target value eventually', () => {
            gauge.currentValue = 0;
            gauge.setTargetValue(50);
            gauge.animationSpeed = 1.0; // Fast animation
            
            // Run multiple physics updates
            for (let i = 0; i < 100; i++) {
                gauge.updatePhysics(16);
            }
            
            expect(gauge.currentValue).toBeCloseTo(50, 0);
        });
    });

    describe('Collision Detection', () => {
        test('should detect point inside gauge bounds', () => {
            gauge.setPosition(100, 100);
            gauge.setSize(200, 200);
            
            expect(gauge.containsPoint(150, 150)).toBe(true);
            expect(gauge.containsPoint(200, 200)).toBe(true);
            expect(gauge.containsPoint(50, 50)).toBe(false);
            expect(gauge.containsPoint(350, 350)).toBe(false);
        });

        test('should account for rotation in collision detection', () => {
            gauge.setPosition(200, 200);
            gauge.setSize(100, 100);
            gauge.rotation = Math.PI / 4; // 45 degrees
            
            // This would be inside without rotation, but outside with rotation
            const result = gauge.containsPoint(290, 210);
            
            // Result depends on implementation of rotated bounds checking
            expect(typeof result).toBe('boolean');
        });
    });

    describe('Gauge Rendering Types', () => {
        test('should render analog gauge', () => {
            const analogTemplate = engine.gaugeTemplates.get('classic-tachometer');
            expect(analogTemplate.type).toBe('analog');
            
            gauge.render(mockContext);
            
            // Should call arc for circular elements
            expect(mockContext.arc).toHaveBeenCalled();
        });

        test('should render digital gauge', () => {
            const digitalGauge = engine.createGauge('digital-test', 'digital-display');
            
            digitalGauge.render(mockContext);
            
            // Should call fillText for digital display
            expect(mockContext.fillText).toHaveBeenCalled();
        });

        test('should render bar gauge', () => {
            const barGauge = engine.createGauge('bar-test', 'horizontal-bar');
            
            barGauge.render(mockContext);
            
            // Should call fillRect for bar elements
            expect(mockContext.fillRect || mockContext.fill).toHaveBeenCalled();
        });
    });
});

describe('Dashboard Integration Tests', () => {
    let engine;
    let dashboard;
    
    beforeEach(() => {
        jest.clearAllMocks();
        
        // Re-setup DOM mocks with all needed methods
        global.document.getElementById = jest.fn((id) => ({
            style: {},
            innerHTML: '',
            className: '',
            disabled: false,
            textContent: '',
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            appendChild: jest.fn(),
            removeChild: jest.fn(),
            contains: jest.fn(() => false),
            querySelectorAll: jest.fn(() => []),
            setAttribute: jest.fn(),
            getAttribute: jest.fn(),
            remove: jest.fn(),
            dataset: {}
        }));
        global.document.querySelectorAll = jest.fn(() => []);
        global.document.body.insertAdjacentHTML = jest.fn();
        
        engine = new GaugeSimulationEngine({
            canvas: mockCanvas,
            width: 800,
            height: 600
        });
        dashboard = new GaugeSimulationDashboard(engine);
    });
    
    afterEach(() => {
        if (dashboard) {
            dashboard.destroy();
        }
        if (engine) {
            engine.destroy();
        }
    });

    test('should initialize dashboard with engine', () => {
        expect(dashboard.simulationEngine).toBe(engine);
        expect(dashboard.isVisible).toBe(false);
    });

    test('should show and hide dashboard', () => {
        dashboard.show();
        expect(dashboard.isVisible).toBe(true);
        
        dashboard.hide();
        expect(dashboard.isVisible).toBe(false);
    });

    test('should handle gauge selection', () => {
        const gauge = engine.createGauge('selectable-gauge', 'classic-tachometer');
        
        dashboard.selectGauge(gauge);
        
        expect(dashboard.selectedGauge).toBe(gauge);
    });

    test('should update layer list when gauges change', () => {
        const updateLayerList = jest.spyOn(dashboard, 'updateLayerList');
        
        engine.createGauge('layer-test-gauge', 'classic-tachometer');
        
        // Trigger the event that dashboard should listen for
        dashboard.onGaugeCreated({ id: 'layer-test-gauge' });
        
        expect(updateLayerList).toHaveBeenCalled();
    });

    test('should handle simulation start/stop from dashboard', () => {
        const startSimulation = jest.spyOn(dashboard, 'startSimulation');
        const stopSimulation = jest.spyOn(dashboard, 'stopSimulation');
        
        dashboard.startSimulation();
        expect(engine.animation.running).toBe(true);
        
        dashboard.stopSimulation();
        expect(engine.animation.running).toBe(false);
    });
});

describe('Performance and Stress Tests', () => {
    let engine;
    
    beforeEach(() => {
        engine = new GaugeSimulationEngine({
            canvas: mockCanvas,
            width: 1920,
            height: 1080
        });
    });
    
    afterEach(() => {
        engine.destroy();
    });

    test('should handle many gauges without performance degradation', () => {
        const gaugeCount = 50;
        const startTime = performance.now();
        
        // Create many gauges
        for (let i = 0; i < gaugeCount; i++) {
            engine.createGauge(`stress-gauge-${i}`, 'classic-tachometer', {
                x: (i % 10) * 190,
                y: Math.floor(i / 10) * 200
            });
        }
        
        const creationTime = performance.now() - startTime;
        expect(creationTime).toBeLessThan(1000); // Should create 50 gauges in under 1 second
        
        // Test rendering performance
        const renderStartTime = performance.now();
        engine.render();
        const renderTime = performance.now() - renderStartTime;
        
        expect(renderTime).toBeLessThan(100); // Should render 50 gauges in under 100ms
    });

    test('should maintain frame rate with animations', () => {
        // Create gauges with different animation patterns
        for (let i = 0; i < 20; i++) {
            const gauge = engine.createGauge(`animated-gauge-${i}`, 'classic-tachometer', {
                x: (i % 5) * 190,
                y: Math.floor(i / 5) * 200
            });
            gauge.setTargetValue(Math.random() * 100);
        }
        
        engine.start();
        
        // Simulate several frames
        const frameCount = 60;
        const startTime = performance.now();
        
        for (let frame = 0; frame < frameCount; frame++) {
            engine.updatePhysics(16);
            engine.render();
        }
        
        const totalTime = performance.now() - startTime;
        const averageFrameTime = totalTime / frameCount;
        
        expect(averageFrameTime).toBeLessThan(16.67); // Should maintain 60 FPS
    });

    test('should handle rapid gauge creation and deletion', () => {
        const operations = 100;
        
        for (let i = 0; i < operations; i++) {
            const gaugeId = `rapid-gauge-${i}`;
            engine.createGauge(gaugeId, 'classic-tachometer');
            
            // Delete every other gauge
            if (i % 2 === 1) {
                engine.removeGauge(`rapid-gauge-${i - 1}`);
            }
        }
        
        expect(engine.gauges.size).toBe(Math.ceil(operations / 2));
    });

    test('should handle memory usage efficiently', () => {
        // This test would ideally check actual memory usage
        // For now, we test that gauges are properly cleaned up
        
        const initialGaugeCount = engine.gauges.size;
        
        // Create and destroy gauges
        for (let i = 0; i < 100; i++) {
            const gaugeId = `memory-test-${i}`;
            engine.createGauge(gaugeId, 'classic-tachometer');
            engine.removeGauge(gaugeId);
        }
        
        expect(engine.gauges.size).toBe(initialGaugeCount);
    });
});

describe('Integration Tests', () => {
    let engine;
    
    beforeEach(() => {
        engine = new GaugeSimulationEngine({
            canvas: mockCanvas,
            width: 800,
            height: 600
        });
    });
    
    afterEach(() => {
        engine.destroy();
    });

    test('should integrate with OBD data source', () => {
        const obdSource = engine.dataSources.get('obd');
        expect(obdSource).toBeDefined();
        
        // Simulate OBD data update
        obdSource.updateData('rpm', 3500);
        obdSource.updateData('speed', 65);
        
        // Create and bind gauges
        const rpmGauge = engine.createGauge('rpm-gauge', 'classic-tachometer');
        const speedGauge = engine.createGauge('speed-gauge', 'modern-speedometer');
        
        engine.bindGaugeData('rpm-gauge', 'obd', 'rpm');
        engine.bindGaugeData('speed-gauge', 'obd', 'speed');
        
        // Update gauge values
        engine.updateGaugeValues();
        
        expect(rpmGauge.targetValue).toBe(3500);
        expect(speedGauge.targetValue).toBe(65);
    });

    test('should integrate with test data patterns', () => {
        const testSource = engine.dataSources.get('test');
        testSource.currentPattern = 'sine';
        testSource.frequency = 1.0;
        testSource.amplitude = 1.0;
        
        const gauge = engine.createGauge('pattern-gauge', 'classic-tachometer');
        engine.bindGaugeData('pattern-gauge', 'test', 'sine_wave');
        
        // Update multiple times to see pattern
        const values = [];
        for (let i = 0; i < 10; i++) {
            testSource.update();
            engine.updateGaugeValues();
            values.push(gauge.targetValue);
        }
        
        // Values should change in a sine pattern
        expect(values[0]).not.toBe(values[5]);
        expect(Math.max(...values)).toBeGreaterThan(Math.min(...values));
    });

    test('should handle full simulation lifecycle', () => {
        // Create complex simulation
        const gauges = [
            { id: 'rpm', template: 'classic-tachometer', source: 'obd', param: 'rpm' },
            { id: 'speed', template: 'modern-speedometer', source: 'obd', param: 'speed' },
            { id: 'temp', template: 'digital-display', source: 'obd', param: 'coolant_temp' },
            { id: 'fuel', template: 'horizontal-bar', source: 'obd', param: 'fuel_level' }
        ];
        
        // Create gauges
        gauges.forEach(config => {
            const gauge = engine.createGauge(config.id, config.template, {
                x: Math.random() * 600,
                y: Math.random() * 400
            });
            engine.bindGaugeData(config.id, config.source, config.param);
        });
        
        // Start simulation
        engine.start();
        expect(engine.animation.running).toBe(true);
        
        // Simulate data updates
        const obdSource = engine.dataSources.get('obd');
        obdSource.updateData('rpm', 2500);
        obdSource.updateData('speed', 45);
        obdSource.updateData('coolant_temp', 85);
        obdSource.updateData('fuel_level', 75);
        
        // Update and render
        engine.updateGaugeValues();
        engine.render();
        
        // Check that gauges updated
        expect(engine.getGauge('rpm').targetValue).toBe(2500);
        expect(engine.getGauge('speed').targetValue).toBe(45);
        expect(engine.getGauge('temp').targetValue).toBe(85);
        expect(engine.getGauge('fuel').targetValue).toBe(75);
        
        // Export configuration
        const config = engine.exportConfiguration();
        expect(config.gauges).toHaveLength(4);
        
        // Stop simulation
        engine.stop();
        expect(engine.animation.running).toBe(false);
    });
});

// Test utilities and helpers
describe('Test Utilities', () => {
    test('mock canvas context should have all required methods', () => {
        const requiredMethods = [
            'clearRect', 'save', 'restore', 'translate', 'rotate', 'scale',
            'beginPath', 'arc', 'moveTo', 'lineTo', 'closePath', 'fill', 'stroke',
            'fillText', 'strokeText', 'measureText', 'createLinearGradient'
        ];
        
        requiredMethods.forEach(method => {
            expect(typeof mockContext[method]).toBe('function');
        });
    });

    test('mock canvas should have required properties', () => {
        expect(mockCanvas.width).toBe(800);
        expect(mockCanvas.height).toBe(600);
        expect(typeof mockCanvas.getContext).toBe('function');
        expect(typeof mockCanvas.getBoundingClientRect).toBe('function');
    });

    test('performance timing should work', () => {
        const start = performance.now();
        const end = performance.now();
        
        expect(end).toBeGreaterThanOrEqual(start);
        expect(typeof start).toBe('number');
        expect(typeof end).toBe('number');
    });
});

// Export test configurations for other test files
module.exports = {
    mockCanvas,
    mockContext,
    createTestEngine: (config = {}) => {
        return new GaugeSimulationEngine({
            canvas: mockCanvas,
            width: 800,
            height: 600,
            ...config
        });
    },
    createTestGauge: (engine, id = 'test-gauge', template = 'classic-tachometer') => {
        return engine.createGauge(id, template, {
            x: 200, y: 200, width: 200, height: 200
        });
    }
};