/**
 * Pin Mapping Visualizer Test Suite
 * 
 * Comprehensive tests for the PinMappingVisualizer class including
 * board layout rendering, pin assignment tracking, conflict detection,
 * and interactive functionality.
 * 
 * @fileoverview Test suite for Pin Mapping Visualizer
 * @author GaugeForge Development Team
 * @since 1.0.0
 */

'use strict';

// Mock DOM environment for testing
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
global.document = dom.window.document;
global.window = dom.window;
global.HTMLElement = dom.window.HTMLElement;
global.SVGElement = dom.window.SVGElement;

// Mock custom events
global.CustomEvent = class CustomEvent extends Event {
    constructor(type, options = {}) {
        super(type);
        this.detail = options.detail;
        this.bubbles = options.bubbles || false;
    }
};

// Import the class to test
const PinMappingVisualizer = require('../pin-mapping-visualizer.js');

describe('PinMappingVisualizer', () => {
    let visualizer;

    beforeEach(() => {
        // Create fresh instance for each test
        visualizer = new PinMappingVisualizer();
        
        // Clear DOM
        document.body.innerHTML = '';
        
        // Reset any global state
        if (document.head.querySelector('style')) {
            document.head.querySelector('style').remove();
        }
    });

    afterEach(() => {
        // Cleanup
        if (visualizer) {
            visualizer.dispose();
            visualizer = null;
        }
    });

    describe('Initialization', () => {
        test('should initialize with proper defaults', () => {
            expect(visualizer).toBeInstanceOf(PinMappingVisualizer);
            expect(visualizer.pinStates).toBeInstanceOf(Map);
            expect(visualizer.boardLayouts).toBeInstanceOf(Map);
            expect(visualizer.eventListeners).toBeInstanceOf(Map);
            expect(visualizer.pinColors).toBeDefined();
        });

        test('should initialize board layouts', () => {
            expect(visualizer.boardLayouts.has('arduino-mega')).toBe(true);
            expect(visualizer.boardLayouts.has('arduino-nano')).toBe(true);
            expect(visualizer.boardLayouts.has('esp32')).toBe(true);
            expect(visualizer.boardLayouts.has('stm32')).toBe(true);
        });

        test('should have correct pin colors defined', () => {
            expect(visualizer.pinColors.available).toBe('#4a5568');
            expect(visualizer.pinColors.assigned).toBe('#38a169');
            expect(visualizer.pinColors.conflict).toBe('#e53e3e');
            expect(visualizer.pinColors.reserved).toBe('#d69e2e');
            expect(visualizer.pinColors.power).toBe('#9f7aea');
            expect(visualizer.pinColors.communication).toBe('#4299e1');
        });
    });

    describe('Board Layout Management', () => {
        test('should have Arduino Mega layout with correct structure', () => {
            const megaLayout = visualizer.boardLayouts.get('arduino-mega');
            
            expect(megaLayout.name).toBe('Arduino Mega 2560');
            expect(megaLayout.width).toBe(400);
            expect(megaLayout.height).toBe(180);
            expect(megaLayout.pinLayout.digital).toBeDefined();
            expect(megaLayout.pinLayout.analog).toBeDefined();
            expect(megaLayout.pinLayout.power).toBeDefined();
        });

        test('should have Arduino Nano layout with correct pin count', () => {
            const nanoLayout = visualizer.boardLayouts.get('arduino-nano');
            
            expect(nanoLayout.name).toBe('Arduino Nano');
            expect(nanoLayout.width).toBe(200);
            expect(nanoLayout.height).toBe(120);
            
            // Count digital pins
            const digitalPinCount = nanoLayout.pinLayout.digital.left.reduce((count, group) => 
                count + group.pins.length, 0) + 
                nanoLayout.pinLayout.digital.right.reduce((count, group) => 
                count + group.pins.length, 0);
            
            expect(digitalPinCount).toBeGreaterThan(8); // Nano should have multiple digital pins
        });

        test('should have ESP32 layout with proper pin structure', () => {
            const esp32Layout = visualizer.boardLayouts.get('esp32');
            
            expect(esp32Layout.name).toBe('ESP32 DevKit');
            expect(esp32Layout.pinLayout.digital.left).toBeDefined();
            expect(esp32Layout.pinLayout.digital.right).toBeDefined();
            expect(esp32Layout.pinLayout.analog.bottom).toBeDefined();
            expect(esp32Layout.pinLayout.power).toBeDefined();
        });
    });

    describe('Board Visualization Creation', () => {
        test('should create board visualization for valid platform', () => {
            const boardVisual = visualizer.createBoardVisualization('arduino-mega');
            
            expect(boardVisual).toBeInstanceOf(HTMLElement);
            expect(boardVisual.className).toBe('pin-mapping-visualizer');
            expect(boardVisual.querySelector('svg')).toBeInstanceOf(dom.window.SVGSVGElement);
            expect(boardVisual.querySelector('.board-title')).toBeInstanceOf(HTMLElement);
            expect(boardVisual.querySelector('.pin-legend')).toBeInstanceOf(HTMLElement);
        });

        test('should create error placeholder for invalid platform', () => {
            const errorPlaceholder = visualizer.createBoardVisualization('invalid-platform');
            
            expect(errorPlaceholder).toBeInstanceOf(HTMLElement);
            expect(errorPlaceholder.className).toBe('pin-mapping-error');
            expect(errorPlaceholder.textContent).toContain('Board layout not available');
        });

        test('should respect visualization options', () => {
            const boardVisual = visualizer.createBoardVisualization('arduino-nano', {
                interactive: false,
                showLabels: false,
                scale: 0.5
            });
            
            const config = boardVisual.visualizerConfig;
            expect(config.interactive).toBe(false);
            expect(config.showLabels).toBe(false);
            expect(config.scale).toBe(0.5);
        });

        test('should include legend when showLabels is true', () => {
            const boardVisual = visualizer.createBoardVisualization('arduino-mega', {
                showLabels: true
            });
            
            expect(boardVisual.querySelector('.pin-legend')).toBeInstanceOf(HTMLElement);
        });

        test('should include details panel when interactive is true', () => {
            const boardVisual = visualizer.createBoardVisualization('arduino-mega', {
                interactive: true
            });
            
            expect(boardVisual.querySelector('.pin-details-panel')).toBeInstanceOf(HTMLElement);
        });
    });

    describe('Pin State Management', () => {
        test('should track pin assignments correctly', () => {
            const assignments = {
                gauge1: [2, 3, 4, 5],
                gauge2: [6, 7, 8, 9]
            };
            
            visualizer.updatePinAssignments('arduino-mega', assignments);
            
            expect(visualizer.pinStates.get(2)).toEqual({
                assigned: true,
                gaugeId: 'gauge1',
                type: 'Digital',
                conflicts: false
            });
            
            expect(visualizer.pinStates.get(6)).toEqual({
                assigned: true,
                gaugeId: 'gauge2',
                type: 'Digital',
                conflicts: false
            });
        });

        test('should detect pin conflicts', () => {
            const assignments = {
                gauge1: [2, 3, 4, 5],
                gauge2: [4, 5, 6, 7] // Conflicts on pins 4,5
            };
            
            const conflicts = visualizer.detectConflicts(assignments);
            
            expect(conflicts).toHaveLength(2);
            expect(conflicts[0]).toEqual({
                pin: 4,
                gauges: ['gauge1', 'gauge2'],
                type: 'duplicate_assignment'
            });
            expect(conflicts[1]).toEqual({
                pin: 5,
                gauges: ['gauge1', 'gauge2'],
                type: 'duplicate_assignment'
            });
        });

        test('should assign individual pins correctly', () => {
            visualizer.assignPin(10, 'gauge3', 'A1');
            
            const pinState = visualizer.pinStates.get(10);
            expect(pinState.assigned).toBe(true);
            expect(pinState.gaugeId).toBe('gauge3');
            expect(pinState.pinFunction).toBe('A1');
        });

        test('should unassign pins correctly', () => {
            // First assign a pin
            visualizer.assignPin(12, 'gauge4', 'B2');
            expect(visualizer.pinStates.has(12)).toBe(true);
            
            // Then unassign it
            visualizer.unassignPin(12);
            expect(visualizer.pinStates.has(12)).toBe(false);
        });
    });

    describe('Pin Type Classification', () => {
        test('should classify analog pins correctly', () => {
            expect(visualizer.getPinType('A0')).toBe('Analog');
            expect(visualizer.getPinType('A5')).toBe('I2C/Digital');
            expect(visualizer.getPinType('A8')).toBe('Analog');
        });

        test('should classify serial pins correctly', () => {
            expect(visualizer.getPinType('0')).toBe('Serial/Digital');
            expect(visualizer.getPinType('1')).toBe('Serial/Digital');
        });

        test('should classify I2C pins correctly', () => {
            expect(visualizer.getPinType('20')).toBe('I2C/Digital');
            expect(visualizer.getPinType('21')).toBe('I2C/Digital');
            expect(visualizer.getPinType('A4')).toBe('I2C/Digital');
        });

        test('should classify SPI pins correctly', () => {
            expect(visualizer.getPinType('50')).toBe('SPI/Digital');
            expect(visualizer.getPinType('51')).toBe('SPI/Digital');
            expect(visualizer.getPinType('52')).toBe('SPI/Digital');
            expect(visualizer.getPinType('53')).toBe('SPI/Digital');
        });

        test('should classify power pins correctly', () => {
            expect(visualizer.getPinType('3.3V')).toBe('Power');
            expect(visualizer.getPinType('5V')).toBe('Power');
            expect(visualizer.getPinType('VIN')).toBe('Power');
            expect(visualizer.getPinType('GND')).toBe('Ground');
        });

        test('should classify regular digital pins correctly', () => {
            expect(visualizer.getPinType('2')).toBe('Digital');
            expect(visualizer.getPinType('13')).toBe('Digital');
            expect(visualizer.getPinType('22')).toBe('Digital');
        });
    });

    describe('Event System', () => {
        test('should emit pin selection events', (done) => {
            document.addEventListener('pinMapping:pinSelected', (event) => {
                expect(event.detail.pin).toBe(5);
                expect(event.detail.platform).toBe('arduino-mega');
                done();
            });

            // Simulate pin selection
            visualizer.emitEvent('pinSelected', {
                pin: 5,
                platform: 'arduino-mega',
                element: document.createElement('g')
            });
        });

        test('should emit pin assignment events', (done) => {
            document.addEventListener('pinMapping:pinAssigned', (event) => {
                expect(event.detail.pin).toBe(8);
                expect(event.detail.gaugeId).toBe('gauge2');
                expect(event.detail.pinFunction).toBe('B1');
                done();
            });

            visualizer.assignPin(8, 'gauge2', 'B1');
        });

        test('should emit pin unassignment events', (done) => {
            // First assign a pin
            visualizer.assignPin(15, 'gauge5', 'A2');
            
            document.addEventListener('pinMapping:pinUnassigned', (event) => {
                expect(event.detail.pin).toBe(15);
                expect(event.detail.previousState).toBeDefined();
                done();
            });

            visualizer.unassignPin(15);
        });
    });

    describe('SVG Rendering', () => {
        test('should create proper SVG structure', () => {
            const layout = visualizer.boardLayouts.get('arduino-mega');
            const svg = visualizer.createBoardSVG(layout, 1);
            
            expect(svg.tagName.toLowerCase()).toBe('svg');
            expect(svg.getAttribute('width')).toBe('400');
            expect(svg.getAttribute('height')).toBe('180');
            expect(svg.querySelector('rect')).toBeInstanceOf(dom.window.SVGRectElement); // Board background
        });

        test('should create pin elements with correct attributes', () => {
            const layout = visualizer.boardLayouts.get('arduino-nano');
            const svg = visualizer.createBoardSVG(layout, 1);
            
            const pinElements = svg.querySelectorAll('.pin-element');
            expect(pinElements.length).toBeGreaterThan(0);
            
            const firstPin = pinElements[0];
            expect(firstPin.getAttribute('data-pin')).toBeTruthy();
            expect(firstPin.querySelector('circle')).toBeInstanceOf(dom.window.SVGCircleElement);
            expect(firstPin.querySelector('text')).toBeInstanceOf(dom.window.SVGTextElement);
        });
    });

    describe('Error Handling', () => {
        test('should handle invalid platform gracefully', () => {
            const result = visualizer.createBoardVisualization('nonexistent-board');
            expect(result).toBeInstanceOf(HTMLElement);
            expect(result.className).toBe('pin-mapping-error');
        });

        test('should handle missing pin states gracefully', () => {
            const pinType = visualizer.getPinType('unknown-pin');
            expect(pinType).toBe('Digital'); // Default fallback
        });

        test('should handle empty assignments', () => {
            const conflicts = visualizer.detectConflicts({});
            expect(conflicts).toEqual([]);
        });
    });

    describe('Resource Cleanup', () => {
        test('should dispose resources properly', () => {
            // Add some state to clean up
            visualizer.pinStates.set('test-pin', { assigned: true });
            visualizer.eventListeners.set(document.body, []);
            
            visualizer.dispose();
            
            expect(visualizer.pinStates.size).toBe(0);
            expect(visualizer.eventListeners.size).toBe(0);
        });
    });
});

/**
 * Integration Tests
 * 
 * These tests verify the pin mapping visualizer works correctly
 * with the main application components.
 */
describe('PinMappingVisualizer Integration', () => {
    let visualizer;

    beforeEach(() => {
        visualizer = new PinMappingVisualizer();
        document.body.innerHTML = '';
    });

    afterEach(() => {
        if (visualizer) {
            visualizer.dispose();
        }
    });

    describe('Configuration Integration', () => {
        test('should work with typical gauge configuration', () => {
            const mockConfig = {
                gauges: {
                    gauge1: { name: 'Speedometer', pins: { a1: 2, a2: 3, b1: 4, b2: 5 } },
                    gauge2: { name: 'Tachometer', pins: { a1: 6, a2: 7, b1: 8, b2: 9 } },
                    gauge3: { name: 'Fuel Level', pins: { a1: 10, a2: 11, b1: 12, b2: 13 } }
                }
            };

            const assignments = {};
            Object.entries(mockConfig.gauges).forEach(([gaugeId, gauge]) => {
                if (gauge.pins) {
                    assignments[gaugeId] = Object.values(gauge.pins);
                }
            });

            visualizer.updatePinAssignments('arduino-mega', assignments);
            
            expect(visualizer.pinStates.get(2).gaugeId).toBe('gauge1');
            expect(visualizer.pinStates.get(6).gaugeId).toBe('gauge2');
            expect(visualizer.pinStates.get(10).gaugeId).toBe('gauge3');
        });

        test('should handle platform switching', () => {
            // Create visualization for Mega
            const megaBoard = visualizer.createBoardVisualization('arduino-mega');
            expect(megaBoard.visualizerConfig.platformId).toBe('arduino-mega');

            // Create visualization for Nano
            const nanoBoard = visualizer.createBoardVisualization('arduino-nano');
            expect(nanoBoard.visualizerConfig.platformId).toBe('arduino-nano');

            // Both should coexist
            expect(megaBoard.visualizerConfig.platformId).toBe('arduino-mega');
            expect(nanoBoard.visualizerConfig.platformId).toBe('arduino-nano');
        });
    });

    describe('Performance Tests', () => {
        test('should handle large pin assignments efficiently', () => {
            const startTime = Date.now();
            
            // Create assignments for all available pins
            const assignments = {};
            for (let i = 0; i < 50; i++) {
                assignments[`gauge${i}`] = [i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 3];
            }

            visualizer.updatePinAssignments('arduino-mega', assignments);
            
            const endTime = Date.now();
            const duration = endTime - startTime;
            
            // Should complete within reasonable time (less than 100ms)
            expect(duration).toBeLessThan(100);
            expect(visualizer.pinStates.size).toBe(200); // 50 gauges * 4 pins each
        });

        test('should handle rapid pin assignments', () => {
            const startTime = Date.now();
            
            // Rapidly assign and unassign pins
            for (let i = 2; i < 50; i++) {
                visualizer.assignPin(i, `gauge${i}`, 'a1');
                visualizer.unassignPin(i);
            }
            
            const endTime = Date.now();
            const duration = endTime - startTime;
            
            // Should complete within reasonable time
            expect(duration).toBeLessThan(50);
            expect(visualizer.pinStates.size).toBe(0); // All unassigned
        });
    });
});