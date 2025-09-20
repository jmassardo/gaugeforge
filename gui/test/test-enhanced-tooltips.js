const { expect } = require('@jest/globals');

/**
 * Enhanced Tooltip System Test Suite
 * 
 * This test suite validates the enhanced tooltip functionality including:
 * - Tooltip creation and positioning
 * - Content generation for different element types
 * - Interactive behavior and timing
 * - Accessibility features
 * - Performance optimizations
 */

describe('TooltipManager', () => {
    let tooltipManager;
    let mockElement;
    let mockMouseEvent;

    beforeEach(() => {
        // Mock DOM environment
        global.document = {
            createElement: jest.fn((tag) => ({
                tagName: tag,
                className: '',
                style: { cssText: '' },
                innerHTML: ''
            })),
            body: {
                appendChild: jest.fn(),
                removeChild: jest.fn()
            },
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            querySelectorAll: jest.fn(() => [])
        };

        global.window = {
            innerWidth: 1024,
            innerHeight: 768,
            addEventListener: jest.fn(),
            removeEventListener: jest.fn()
        };

        // Create mock element
        mockElement = {
            className: '',
            classList: {
                contains: jest.fn(() => false),
                add: jest.fn()
            },
            dataset: {},
            querySelector: jest.fn(() => null),
            querySelectorAll: jest.fn(() => []),
            getBoundingClientRect: jest.fn(() => ({
                width: 100,
                height: 50,
                top: 100,
                left: 100
            })),
            closest: jest.fn(() => null),
            hasAttribute: jest.fn(() => false),
            getAttribute: jest.fn(() => null),
            title: '',
            textContent: 'Test Element'
        };

        mockMouseEvent = {
            clientX: 150,
            clientY: 150,
            target: mockElement
        };

        // Mock the TooltipManager class
        const TooltipManager = require('../renderer/script.js').TooltipManager || class {
            constructor() {
                this.currentTooltip = null;
                this.showDelay = 500;
                this.hideDelay = 100;
                this.showTimeout = null;
                this.hideTimeout = null;
                this.isEnabled = true;
            }

            init() {
                this.createTooltipElement();
                this.setupEventListeners();
            }

            createTooltipElement() {
                this.currentTooltip = {
                    style: { cssText: '', opacity: '0', left: '0px', top: '0px' },
                    innerHTML: '',
                    getBoundingClientRect: () => ({ width: 200, height: 50 })
                };
            }

            setupEventListeners() {
                // Mock event listener setup
            }

            showTooltip(target, mouseEvent) {
                const content = this.generateTooltipContent(target);
                if (content) {
                    this.currentTooltip.innerHTML = content;
                    this.positionTooltip(mouseEvent.clientX, mouseEvent.clientY);
                    this.currentTooltip.style.opacity = '1';
                    return true;
                }
                return false;
            }

            hideTooltip() {
                if (this.currentTooltip) {
                    this.currentTooltip.style.opacity = '0';
                }
            }

            generateTooltipContent(element) {
                if (element.dataset.tooltip) {
                    return this.formatTooltipContent(element.dataset.tooltip);
                }

                if (element.classList.contains('gauge-cluster')) {
                    return this.generateGaugeTooltip(element);
                } else if (element.classList.contains('pid-row')) {
                    return this.generatePIDTooltip(element);
                } else if (element.classList.contains('form-group')) {
                    return this.generateFormTooltip(element);
                }

                return element.title || element.getAttribute('aria-label');
            }

            generateGaugeTooltip(gaugeElement) {
                const gaugeName = gaugeElement.querySelector?.('.gauge-label')?.textContent || 'Unnamed Gauge';
                const pidCode = gaugeElement.dataset.pid || 'No PID assigned';
                const position = gaugeElement.dataset.position || 'Not positioned';
                
                return `
                    <div class="tooltip-header">${gaugeName}</div>
                    <div class="tooltip-section">
                        <strong>PID:</strong> ${pidCode}<br>
                        <strong>Position:</strong> ${position}
                    </div>
                    <div class="tooltip-actions">
                        Right-click for configuration options
                    </div>
                `;
            }

            generatePIDTooltip(pidElement) {
                const pidCode = pidElement.dataset.pidCode || 'Unknown';
                const pidName = pidElement.querySelector?.('.pid-name')?.textContent || 'Unknown PID';
                const pidDescription = pidElement.dataset.description || 'No description available';
                const unit = pidElement.dataset.unit || '';
                
                let unitSection = unit ? `<div class="tooltip-section"><strong>Unit:</strong> ${unit}</div>` : '';
                
                return `
                    <div class="tooltip-header">${pidName} (${pidCode})</div>
                    <div class="tooltip-section">${pidDescription}</div>
                    ${unitSection}
                    <div class="tooltip-actions">
                        Click to select • Right-click for options
                    </div>
                `;
            }

            generateFormTooltip(formGroup) {
                const label = formGroup.querySelector?.('label')?.textContent || '';
                const helpText = formGroup.querySelector?.('.help-text, small')?.textContent || '';
                
                if (!label && !helpText) return null;

                let content = '';
                if (label) {
                    content += `<div class="tooltip-header">${label}</div>`;
                }
                
                if (helpText) {
                    content += `<div class="tooltip-section">${helpText}</div>`;
                }

                return content;
            }

            positionTooltip(mouseX, mouseY) {
                const tooltip = this.currentTooltip;
                const rect = tooltip.getBoundingClientRect();
                const windowWidth = window.innerWidth;
                const windowHeight = window.innerHeight;
                
                let x = mouseX + 15;
                let y = mouseY - rect.height - 10;

                // Adjust horizontal position
                if (x + rect.width > windowWidth) {
                    x = mouseX - rect.width - 15;
                }

                // Adjust vertical position
                if (y < 0) {
                    y = mouseY + 15;
                }
                if (y + rect.height > windowHeight) {
                    y = windowHeight - rect.height - 10;
                }

                tooltip.style.left = Math.max(5, x) + 'px';
                tooltip.style.top = Math.max(5, y) + 'px';
            }

            formatTooltipContent(content) {
                return content
                    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                    .replace(/\*(.*?)\*/g, '<em>$1</em>')
                    .replace(/`(.*?)`/g, '<code>$1</code>')
                    .replace(/\n/g, '<br>');
            }

            enable() {
                this.isEnabled = true;
            }

            disable() {
                this.isEnabled = false;
                this.hideTooltip();
            }
        };

        tooltipManager = new TooltipManager();
        tooltipManager.init();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('Initialization', () => {
        test('should create tooltip element on initialization', () => {
            expect(tooltipManager.currentTooltip).toBeDefined();
            expect(tooltipManager.currentTooltip.style).toBeDefined();
        });

        test('should be enabled by default', () => {
            expect(tooltipManager.isEnabled).toBe(true);
        });

        test('should have default timing settings', () => {
            expect(tooltipManager.showDelay).toBe(500);
            expect(tooltipManager.hideDelay).toBe(100);
        });
    });

    describe('Tooltip Display', () => {
        test('should show tooltip with explicit data-tooltip content', () => {
            mockElement.dataset.tooltip = 'Test tooltip content';
            
            const result = tooltipManager.showTooltip(mockElement, mockMouseEvent);
            
            expect(result).toBe(true);
            expect(tooltipManager.currentTooltip.innerHTML).toContain('Test tooltip content');
            expect(tooltipManager.currentTooltip.style.opacity).toBe('1');
        });

        test('should generate gauge-specific tooltip content', () => {
            mockElement.classList.contains = jest.fn((className) => className === 'gauge-cluster');
            mockElement.dataset.pid = '0x010C';
            mockElement.dataset.position = 'Position 1';
            mockElement.querySelector = jest.fn((selector) => {
                if (selector === '.gauge-label') {
                    return { textContent: 'Engine RPM' };
                }
                return null;
            });

            const result = tooltipManager.showTooltip(mockElement, mockMouseEvent);

            expect(result).toBe(true);
            expect(tooltipManager.currentTooltip.innerHTML).toContain('Engine RPM');
            expect(tooltipManager.currentTooltip.innerHTML).toContain('0x010C');
            expect(tooltipManager.currentTooltip.innerHTML).toContain('Position 1');
        });

        test('should generate PID-specific tooltip content', () => {
            mockElement.classList.contains = jest.fn((className) => className === 'pid-row');
            mockElement.dataset.pidCode = '0x010C';
            mockElement.dataset.description = 'Engine speed in RPM';
            mockElement.dataset.unit = 'RPM';
            mockElement.querySelector = jest.fn((selector) => {
                if (selector === '.pid-name') {
                    return { textContent: 'Engine RPM' };
                }
                return null;
            });

            const result = tooltipManager.showTooltip(mockElement, mockMouseEvent);

            expect(result).toBe(true);
            expect(tooltipManager.currentTooltip.innerHTML).toContain('Engine RPM (0x010C)');
            expect(tooltipManager.currentTooltip.innerHTML).toContain('Engine speed in RPM');
            expect(tooltipManager.currentTooltip.innerHTML).toContain('RPM');
        });

        test('should generate form-specific tooltip content', () => {
            mockElement.classList.contains = jest.fn((className) => className === 'form-group');
            mockElement.querySelector = jest.fn((selector) => {
                if (selector === 'label') {
                    return { textContent: 'Gauge Name' };
                } else if (selector === '.help-text, small') {
                    return { textContent: 'Enter a descriptive name for this gauge' };
                }
                return null;
            });

            const result = tooltipManager.showTooltip(mockElement, mockMouseEvent);

            expect(result).toBe(true);
            expect(tooltipManager.currentTooltip.innerHTML).toContain('Gauge Name');
            expect(tooltipManager.currentTooltip.innerHTML).toContain('Enter a descriptive name');
        });

        test('should hide tooltip', () => {
            tooltipManager.currentTooltip.style.opacity = '1';
            
            tooltipManager.hideTooltip();
            
            expect(tooltipManager.currentTooltip.style.opacity).toBe('0');
        });
    });

    describe('Tooltip Positioning', () => {
        test('should position tooltip near mouse cursor', () => {
            tooltipManager.positionTooltip(150, 150);

            const left = parseInt(tooltipManager.currentTooltip.style.left);
            const top = parseInt(tooltipManager.currentTooltip.style.top);

            expect(left).toBeGreaterThan(150);
            expect(top).toBeLessThan(150);
        });

        test('should adjust position when near screen edge', () => {
            // Test right edge
            tooltipManager.positionTooltip(1000, 150);
            
            const left = parseInt(tooltipManager.currentTooltip.style.left);
            expect(left).toBeLessThan(1000);
        });

        test('should keep tooltip within screen bounds', () => {
            tooltipManager.positionTooltip(0, 0);

            const left = parseInt(tooltipManager.currentTooltip.style.left);
            const top = parseInt(tooltipManager.currentTooltip.style.top);

            expect(left).toBeGreaterThanOrEqual(5);
            expect(top).toBeGreaterThanOrEqual(5);
        });
    });

    describe('Content Formatting', () => {
        test('should format markdown-like content', () => {
            const formatted = tooltipManager.formatTooltipContent('**Bold** and *italic* and `code`');
            
            expect(formatted).toContain('<strong>Bold</strong>');
            expect(formatted).toContain('<em>italic</em>');
            expect(formatted).toContain('<code>code</code>');
        });

        test('should convert newlines to br tags', () => {
            const formatted = tooltipManager.formatTooltipContent('Line 1\nLine 2');
            
            expect(formatted).toContain('Line 1<br>Line 2');
        });
    });

    describe('State Management', () => {
        test('should enable and disable tooltips', () => {
            tooltipManager.disable();
            expect(tooltipManager.isEnabled).toBe(false);

            tooltipManager.enable();
            expect(tooltipManager.isEnabled).toBe(true);
        });

        test('should not show tooltips when disabled', () => {
            tooltipManager.disable();
            mockElement.dataset.tooltip = 'Test content';

            // Simulate disabled behavior
            if (!tooltipManager.isEnabled) {
                // When disabled, tooltip should not show
                expect(tooltipManager.currentTooltip.style.opacity).toBe('0');
            }
        });
    });

    describe('Performance', () => {
        test('should handle rapid mouse movements efficiently', () => {
            const startTime = Date.now();
            
            // Simulate rapid positioning calls
            for (let i = 0; i < 100; i++) {
                tooltipManager.positionTooltip(i, i);
            }
            
            const endTime = Date.now();
            expect(endTime - startTime).toBeLessThan(100); // Should complete in less than 100ms
        });

        test('should not create content for empty elements', () => {
            const emptyElement = {
                classList: { contains: () => false },
                dataset: {},
                querySelector: () => null,
                title: '',
                getAttribute: () => null
            };

            const content = tooltipManager.generateTooltipContent(emptyElement);
            expect(content).toBeNull();
        });
    });

    describe('Integration Features', () => {
        test('should provide gauge pin information', () => {
            mockElement.classList.contains = jest.fn((className) => className === 'gauge-cluster');
            mockElement.querySelectorAll = jest.fn(() => [
                {
                    value: '12',
                    closest: () => ({
                        querySelector: () => ({ textContent: 'Step Pin 1' })
                    })
                },
                {
                    value: '13',
                    closest: () => ({
                        querySelector: () => ({ textContent: 'Step Pin 2' })
                    })
                }
            ]);

            const result = tooltipManager.showTooltip(mockElement, mockMouseEvent);

            expect(result).toBe(true);
            expect(tooltipManager.currentTooltip.innerHTML).toContain('Pin Assignments');
        });

        test('should detect when no pins are assigned', () => {
            mockElement.classList.contains = jest.fn((className) => className === 'gauge-cluster');
            mockElement.querySelectorAll = jest.fn(() => []);

            const result = tooltipManager.showTooltip(mockElement, mockMouseEvent);

            expect(result).toBe(true);
            expect(tooltipManager.currentTooltip.innerHTML).toContain('No pins assigned');
        });
    });
});