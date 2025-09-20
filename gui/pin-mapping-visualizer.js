/**
 * Enhanced Pin Mapping Visualizer - Visual representation of Arduino pin assignments
 * 
 * This module provides interactive pin mapping visualization with:
 * - Visual Arduino board layouts (Mega, Nano, ESP32, STM32)
 * - Real-time pin assignment validation
 * - Color-coded pin status indicators
 * - Interactive pin selection and assignment
 * - Conflict detection and resolution
 * 
 * @fileoverview Pin mapping visualization system for GaugeForge
 * @author GaugeForge Development Team
 * @since 1.0.0
 */

'use strict';

/**
 * Enhanced Pin Mapping Visualizer Class
 * 
 * Provides visual representation of Arduino board pin layouts with
 * real-time assignment tracking, conflict detection, and interactive
 * pin selection capabilities.
 * 
 * @class PinMappingVisualizer
 * 
 * @example
 * const visualizer = new PinMappingVisualizer();
 * const boardVisual = visualizer.createBoardVisualization('arduino-mega');
 * document.body.appendChild(boardVisual);
 * 
 * @since 1.0.0
 */
class PinMappingVisualizer {
    /**
     * Creates a new PinMappingVisualizer instance
     * 
     * Initializes the visualizer with board layouts and pin state management.
     * 
     * @constructor
     * 
     * @example
     * const visualizer = new PinMappingVisualizer();
     * 
     * @since 1.0.0
     */
    constructor() {
        this.pinStates = new Map(); // Pin ID -> { assigned, gaugeId, type, conflicts }
        this.boardLayouts = new Map(); // Platform -> layout configuration
        this.eventListeners = new Map(); // Element -> listener functions for cleanup
        
        // Initialize board layouts
        this.initializeBoardLayouts();
        
        // Pin state colors
        this.pinColors = {
            available: '#4a5568',      // Gray - available
            assigned: '#38a169',       // Green - assigned
            conflict: '#e53e3e',       // Red - conflict
            reserved: '#d69e2e',       // Yellow - reserved/restricted
            power: '#9f7aea',          // Purple - power pins
            communication: '#4299e1'   // Blue - I2C, SPI, Serial
        };
        
        console.log('📍 Pin Mapping Visualizer initialized');
    }

    /**
     * Initializes board layout configurations
     * 
     * Sets up the visual layouts for different Arduino boards with
     * pin positions, types, and special characteristics.
     * 
     * @private
     * @since 1.0.0
     */
    initializeBoardLayouts() {
        // Arduino Mega 2560 Layout
        this.boardLayouts.set('arduino-mega', {
            name: 'Arduino Mega 2560',
            width: 400,
            height: 180,
            pinLayout: {
                digital: {
                    left: [
                        { pins: [0, 1], x: 20, y: 20, label: 'Serial' },
                        { pins: [2, 3, 4, 5, 6, 7], x: 20, y: 40 },
                        { pins: [8, 9, 10, 11, 12, 13], x: 20, y: 60 },
                        { pins: [14, 15, 16, 17, 18, 19], x: 20, y: 80 },
                        { pins: [20, 21], x: 20, y: 100, label: 'I2C' },
                        { pins: [22, 23, 24, 25, 26, 27], x: 20, y: 120 },
                        { pins: [28, 29, 30, 31, 32, 33], x: 20, y: 140 }
                    ],
                    right: [
                        { pins: [34, 35, 36, 37, 38, 39], x: 320, y: 20 },
                        { pins: [40, 41, 42, 43, 44, 45], x: 320, y: 40 },
                        { pins: [46, 47, 48, 49, 50, 51], x: 320, y: 60 },
                        { pins: [52, 53], x: 320, y: 80, label: 'SPI' }
                    ]
                },
                analog: {
                    bottom: [
                        { pins: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'], x: 40, y: 160 },
                        { pins: ['A6', 'A7', 'A8', 'A9', 'A10', 'A11'], x: 140, y: 160 },
                        { pins: ['A12', 'A13', 'A14', 'A15'], x: 240, y: 160 }
                    ]
                },
                power: [
                    { pin: '3.3V', x: 360, y: 120, type: 'power' },
                    { pin: '5V', x: 360, y: 140, type: 'power' },
                    { pin: 'GND', x: 360, y: 160, type: 'ground' }
                ]
            }
        });

        // Arduino Nano Layout
        this.boardLayouts.set('arduino-nano', {
            name: 'Arduino Nano',
            width: 200,
            height: 120,
            pinLayout: {
                digital: {
                    left: [
                        { pins: [2, 3, 4, 5, 6, 7], x: 20, y: 20 },
                        { pins: [8, 9, 10, 11, 12, 13], x: 20, y: 40 }
                    ],
                    right: [
                        { pins: [0, 1], x: 160, y: 20, label: 'Serial' }
                    ]
                },
                analog: {
                    bottom: [
                        { pins: ['A0', 'A1', 'A2', 'A3'], x: 40, y: 100 },
                        { pins: ['A4', 'A5'], x: 120, y: 100, label: 'I2C' },
                        { pins: ['A6', 'A7'], x: 140, y: 100 }
                    ]
                },
                power: [
                    { pin: '3.3V', x: 160, y: 60, type: 'power' },
                    { pin: '5V', x: 160, y: 80, type: 'power' },
                    { pin: 'GND', x: 160, y: 100, type: 'ground' }
                ]
            }
        });

        // ESP32 Layout
        this.boardLayouts.set('esp32', {
            name: 'ESP32 DevKit',
            width: 180,
            height: 240,
            pinLayout: {
                digital: {
                    left: [
                        { pins: [2, 4, 5, 12, 13], x: 20, y: 20 },
                        { pins: [14, 15, 16, 17, 18], x: 20, y: 40 },
                        { pins: [19, 21, 22, 23], x: 20, y: 60 },
                        { pins: [25, 26, 27, 32, 33], x: 20, y: 80 }
                    ],
                    right: [
                        { pins: [0], x: 140, y: 20, label: 'Boot' },
                        { pins: [1, 3], x: 140, y: 40, label: 'Serial' }
                    ]
                },
                analog: {
                    bottom: [
                        { pins: ['A0', 'A3', 'A4', 'A5'], x: 30, y: 200 },
                        { pins: ['A6', 'A7', 'A10', 'A11'], x: 90, y: 200 }
                    ]
                },
                power: [
                    { pin: '3.3V', x: 140, y: 160, type: 'power' },
                    { pin: 'VIN', x: 140, y: 180, type: 'power' },
                    { pin: 'GND', x: 140, y: 200, type: 'ground' }
                ]
            }
        });

        // STM32 Layout
        this.boardLayouts.set('stm32', {
            name: 'STM32 Blue Pill',
            width: 160,
            height: 200,
            pinLayout: {
                digital: {
                    left: [
                        { pins: ['PA0', 'PA1', 'PA2', 'PA3'], x: 20, y: 20 },
                        { pins: ['PA4', 'PA5', 'PA6', 'PA7'], x: 20, y: 40 },
                        { pins: ['PA8', 'PA9', 'PA10', 'PB0'], x: 20, y: 60 },
                        { pins: ['PB1', 'PB3', 'PB4', 'PB5'], x: 20, y: 80 }
                    ],
                    right: [
                        { pins: ['PB6', 'PB7', 'PB8', 'PB9'], x: 120, y: 20 },
                        { pins: ['PB10', 'PB11', 'PC13'], x: 120, y: 40 },
                        { pins: ['PC14', 'PC15'], x: 120, y: 60 }
                    ]
                },
                analog: {
                    bottom: [
                        { pins: ['PA0', 'PA1', 'PA2', 'PA3'], x: 30, y: 160, label: 'ADC' },
                        { pins: ['PA4', 'PA5', 'PA6', 'PA7'], x: 80, y: 160, label: 'ADC' }
                    ]
                },
                power: [
                    { pin: '3.3V', x: 120, y: 140, type: 'power' },
                    { pin: '5V', x: 120, y: 160, type: 'power' },
                    { pin: 'GND', x: 120, y: 180, type: 'ground' }
                ]
            }
        });
    }

    /**
     * Creates a visual representation of an Arduino board
     * 
     * Generates an interactive SVG board layout with clickable pins,
     * real-time status indicators, and assignment tracking.
     * 
     * @param {string} platformId - Platform identifier (arduino-mega, esp32, etc.)
     * @param {Object} [options] - Visualization options
     * @param {boolean} [options.interactive=true] - Enable pin selection
     * @param {boolean} [options.showLabels=true] - Show pin labels
     * @param {number} [options.scale=1] - Scale factor for the board
     * @returns {HTMLElement} The board visualization container
     * 
     * @example
     * const board = visualizer.createBoardVisualization('arduino-mega', {
     *   interactive: true,
     *   showLabels: true,
     *   scale: 0.8
     * });
     * 
     * @since 1.0.0
     */
    createBoardVisualization(platformId, options = {}) {
        const {
            interactive = true,
            showLabels = true,
            scale = 1
        } = options;

        const layout = this.boardLayouts.get(platformId);
        if (!layout) {
            console.error(`❌ Board layout not found for platform: ${platformId}`);
            return this.createErrorPlaceholder(`Board layout not available: ${platformId}`);
        }

        // Create container
        const container = document.createElement('div');
        container.className = 'pin-mapping-visualizer';
        container.style.cssText = `
            position: relative;
            background: #2d3748;
            border: 2px solid #4a5568;
            border-radius: 8px;
            padding: 20px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.6);
            user-select: none;
        `;

        // Create SVG board
        const svg = this.createBoardSVG(layout, scale);
        container.appendChild(svg);

        // Add board title
        const title = document.createElement('div');
        title.className = 'board-title';
        title.textContent = layout.name;
        title.style.cssText = `
            position: absolute;
            top: -10px;
            left: 15px;
            background: #2d3748;
            padding: 0 10px;
            color: #fff;
            font-weight: bold;
            font-size: 14px;
        `;
        container.appendChild(title);

        // Add legend
        if (showLabels) {
            const legend = this.createLegend();
            container.appendChild(legend);
        }

        // Add pin details panel
        if (interactive) {
            const detailsPanel = this.createDetailsPanel();
            container.appendChild(detailsPanel);
        }

        // Store configuration
        container.visualizerConfig = {
            platformId,
            layout,
            interactive,
            showLabels,
            scale,
            svg,
            detailsPanel: interactive ? container.querySelector('.pin-details-panel') : null
        };

        console.log(`📍 Created board visualization for ${layout.name}`);

        return container;
    }

    /**
     * Creates the SVG representation of the board
     * 
     * @private
     * @param {Object} layout - Board layout configuration
     * @param {number} scale - Scale factor
     * @returns {SVGElement} The SVG board element
     * 
     * @since 1.0.0
     */
    createBoardSVG(layout, scale) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        const width = layout.width * scale;
        const height = layout.height * scale;
        
        svg.setAttribute('width', width);
        svg.setAttribute('height', height);
        svg.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
        svg.style.cssText = 'display: block; margin: 10px auto;';

        // Create board background
        const boardBg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        boardBg.setAttribute('width', layout.width - 10);
        boardBg.setAttribute('height', layout.height - 10);
        boardBg.setAttribute('x', 5);
        boardBg.setAttribute('y', 5);
        boardBg.setAttribute('fill', '#1a365d');
        boardBg.setAttribute('stroke', '#2d3748');
        boardBg.setAttribute('stroke-width', 2);
        boardBg.setAttribute('rx', 8);
        svg.appendChild(boardBg);

        // Draw pins
        this.drawPins(svg, layout.pinLayout.digital, 'digital');
        this.drawPins(svg, layout.pinLayout.analog, 'analog');
        this.drawPins(svg, layout.pinLayout.power, 'power');

        return svg;
    }

    /**
     * Draws pins on the SVG board
     * 
     * @private
     * @param {SVGElement} svg - SVG container
     * @param {Object} pinGroups - Pin group configuration
     * @param {string} pinType - Type of pins (digital, analog, power)
     * 
     * @since 1.0.0
     */
    drawPins(svg, pinGroups, pinType) {
        if (!pinGroups) return;

        // Handle different pin group structures
        const groups = Array.isArray(pinGroups) ? pinGroups : Object.values(pinGroups).flat();

        groups.forEach(group => {
            if (group.pins) {
                // Group of pins
                group.pins.forEach((pin, index) => {
                    const pinElement = this.createPinElement(
                        pin,
                        group.x + (index * 15),
                        group.y,
                        pinType,
                        group.label
                    );
                    svg.appendChild(pinElement);
                });

                // Add group label if specified
                if (group.label) {
                    const labelElement = this.createPinLabel(
                        group.label,
                        group.x + (group.pins.length * 15) / 2,
                        group.y - 8,
                        '#a0aec0'
                    );
                    svg.appendChild(labelElement);
                }
            } else if (group.pin) {
                // Individual pin
                const pinElement = this.createPinElement(
                    group.pin,
                    group.x,
                    group.y,
                    pinType,
                    group.type
                );
                svg.appendChild(pinElement);
            }
        });
    }

    /**
     * Creates an individual pin element
     * 
     * @private
     * @param {string|number} pin - Pin identifier
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {string} pinType - Pin type
     * @param {string} [specialType] - Special pin designation
     * @returns {SVGElement} The pin element
     * 
     * @since 1.0.0
     */
    createPinElement(pin, x, y, pinType, specialType) {
        const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        group.setAttribute('class', `pin-element pin-${pin}`);
        group.setAttribute('data-pin', pin);
        group.style.cursor = 'pointer';

        // Pin circle
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', x);
        circle.setAttribute('cy', y);
        circle.setAttribute('r', 6);
        
        // Determine pin color based on state and type
        const pinState = this.pinStates.get(pin) || { assigned: false, conflicts: false };
        let fillColor = this.pinColors.available;
        
        if (specialType === 'power' || specialType === 'ground') {
            fillColor = this.pinColors.power;
        } else if (specialType === 'Serial' || specialType === 'I2C' || specialType === 'SPI') {
            fillColor = this.pinColors.communication;
        } else if (pinState.conflicts) {
            fillColor = this.pinColors.conflict;
        } else if (pinState.assigned) {
            fillColor = this.pinColors.assigned;
        }
        
        circle.setAttribute('fill', fillColor);
        circle.setAttribute('stroke', '#4a5568');
        circle.setAttribute('stroke-width', 1);
        
        // Add hover effects
        circle.addEventListener('mouseenter', () => {
            circle.setAttribute('r', 8);
            circle.setAttribute('stroke-width', 2);
        });
        
        circle.addEventListener('mouseleave', () => {
            circle.setAttribute('r', 6);
            circle.setAttribute('stroke-width', 1);
        });

        group.appendChild(circle);

        // Pin label
        const label = this.createPinLabel(pin.toString(), x, y + 16, '#e2e8f0');
        group.appendChild(label);

        // Add click handler for interactive pins
        group.addEventListener('click', (e) => {
            this.handlePinClick(pin, e, group);
        });

        return group;
    }

    /**
     * Creates a text label for pins
     * 
     * @private
     * @param {string} text - Label text
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {string} color - Text color
     * @returns {SVGElement} The text element
     * 
     * @since 1.0.0
     */
    createPinLabel(text, x, y, color) {
        const textElement = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        textElement.setAttribute('x', x);
        textElement.setAttribute('y', y);
        textElement.setAttribute('text-anchor', 'middle');
        textElement.setAttribute('fill', color);
        textElement.setAttribute('font-size', '10');
        textElement.setAttribute('font-family', 'monospace');
        textElement.textContent = text;
        
        return textElement;
    }

    /**
     * Creates a color-coded legend for pin states
     * 
     * Displays the meaning of different pin colors and states,
     * helping users understand the visual indicators.
     * 
     * @private
     * @returns {HTMLElement} The legend container
     * 
     * @since 1.0.0
     */
    createLegend() {
        const legend = document.createElement('div');
        legend.className = 'pin-legend';
        legend.style.cssText = `
            position: absolute;
            top: 20px;
            right: 20px;
            background: rgba(45, 55, 72, 0.9);
            border: 1px solid #4a5568;
            border-radius: 4px;
            padding: 10px;
            font-size: 11px;
            color: #e2e8f0;
            backdrop-filter: blur(5px);
        `;

        const legendItems = [
            { color: this.pinColors.available, label: 'Available' },
            { color: this.pinColors.assigned, label: 'Assigned' },
            { color: this.pinColors.conflict, label: 'Conflict' },
            { color: this.pinColors.reserved, label: 'Reserved' },
            { color: this.pinColors.power, label: 'Power/Ground' },
            { color: this.pinColors.communication, label: 'Communication' }
        ];

        legendItems.forEach(item => {
            const legendItem = document.createElement('div');
            legendItem.style.cssText = `
                display: flex;
                align-items: center;
                margin: 3px 0;
            `;

            const colorDot = document.createElement('div');
            colorDot.style.cssText = `
                width: 12px;
                height: 12px;
                border-radius: 50%;
                background-color: ${item.color};
                margin-right: 6px;
                border: 1px solid #4a5568;
            `;

            const label = document.createElement('span');
            label.textContent = item.label;

            legendItem.appendChild(colorDot);
            legendItem.appendChild(label);
            legend.appendChild(legendItem);
        });

        return legend;
    }

    /**
     * Creates a pin details panel for selected pins
     * 
     * @private
     * @returns {HTMLElement} The details panel container
     * 
     * @since 1.0.0
     */
    createDetailsPanel() {
        const panel = document.createElement('div');
        panel.className = 'pin-details-panel';
        panel.style.cssText = `
            position: absolute;
            bottom: -100px;
            left: 0;
            right: 0;
            background: #2d3748;
            border: 1px solid #4a5568;
            border-radius: 4px;
            padding: 15px;
            color: #e2e8f0;
            font-size: 13px;
            opacity: 0;
            transform: translateY(10px);
            transition: opacity 0.3s ease, transform 0.3s ease;
            pointer-events: none;
        `;

        panel.innerHTML = `
            <div class="panel-header">
                <strong>Pin Information</strong>
                <button class="close-panel" style="float: right; background: none; border: none; color: #a0aec0; cursor: pointer; font-size: 16px;">&times;</button>
            </div>
            <div class="panel-content">
                <div class="pin-info">
                    <div><strong>Pin:</strong> <span class="pin-id">-</span></div>
                    <div><strong>Status:</strong> <span class="pin-status">-</span></div>
                    <div><strong>Assigned to:</strong> <span class="pin-assignment">-</span></div>
                    <div><strong>Type:</strong> <span class="pin-type">-</span></div>
                </div>
                <div class="pin-actions" style="margin-top: 10px;">
                    <button class="assign-pin-btn" style="margin-right: 8px;">Assign Pin</button>
                    <button class="unassign-pin-btn">Remove Assignment</button>
                </div>
            </div>
        `;

        // Add event handlers for panel actions
        const closeBtn = panel.querySelector('.close-panel');
        const assignBtn = panel.querySelector('.assign-pin-btn');
        const unassignBtn = panel.querySelector('.unassign-pin-btn');

        closeBtn.addEventListener('click', () => {
            this.hideDetailsPanel(panel);
        });

        assignBtn.addEventListener('click', () => {
            const pinId = panel.querySelector('.pin-id').textContent;
            if (pinId && pinId !== '-') {
                this.showPinAssignmentDialog(pinId);
            }
        });

        unassignBtn.addEventListener('click', () => {
            const pinId = panel.querySelector('.pin-id').textContent;
            if (pinId && pinId !== '-') {
                this.unassignPin(pinId);
                this.updateDetailsPanel(panel, pinId);
            }
        });

        return panel;
    }

    /**
     * Handles pin click events
     * 
     * @private
     * @param {string|number} pin - Pin identifier
     * @param {Event} event - Click event
     * @param {SVGElement} pinElement - SVG pin element
     * 
     * @since 1.0.0
     */
    handlePinClick(pin, event, pinElement) {
        event.preventDefault();
        event.stopPropagation();

        // Find the visualizer container
        const container = pinElement.closest('.pin-mapping-visualizer');
        const config = container.visualizerConfig;

        if (!config.interactive) return;

        // Update selection state
        this.clearPinSelection(container);
        pinElement.classList.add('selected');
        
        // Update pin visual state
        const circle = pinElement.querySelector('circle');
        circle.setAttribute('stroke', '#ffd700');
        circle.setAttribute('stroke-width', 3);

        // Show details panel
        this.showDetailsPanel(config.detailsPanel, pin);

        // Emit pin selection event
        this.emitEvent('pinSelected', {
            pin,
            platform: config.platformId,
            element: pinElement
        });

        console.log(`📍 Pin ${pin} selected`);
    }

    /**
     * Shows the pin details panel
     * 
     * @private
     * @param {HTMLElement} panel - Details panel element
     * @param {string|number} pin - Pin identifier
     * 
     * @since 1.0.0
     */
    showDetailsPanel(panel, pin) {
        if (!panel) return;

        // Update panel content
        this.updateDetailsPanel(panel, pin);

        // Show panel with animation
        panel.style.pointerEvents = 'auto';
        panel.style.opacity = '1';
        panel.style.transform = 'translateY(0)';
    }

    /**
     * Hides the pin details panel
     * 
     * @private
     * @param {HTMLElement} panel - Details panel element
     * 
     * @since 1.0.0
     */
    hideDetailsPanel(panel) {
        if (!panel) return;

        panel.style.opacity = '0';
        panel.style.transform = 'translateY(10px)';
        panel.style.pointerEvents = 'none';

        // Clear pin selection
        const container = panel.closest('.pin-mapping-visualizer');
        this.clearPinSelection(container);
    }

    /**
     * Updates the details panel with pin information
     * 
     * @private
     * @param {HTMLElement} panel - Details panel element
     * @param {string|number} pin - Pin identifier
     * 
     * @since 1.0.0
     */
    updateDetailsPanel(panel, pin) {
        if (!panel) return;

        const pinState = this.pinStates.get(pin) || { assigned: false };
        
        panel.querySelector('.pin-id').textContent = pin;
        panel.querySelector('.pin-status').textContent = pinState.assigned ? 'Assigned' : 'Available';
        panel.querySelector('.pin-assignment').textContent = pinState.gaugeId || 'None';
        panel.querySelector('.pin-type').textContent = this.getPinType(pin);

        // Update button states
        const assignBtn = panel.querySelector('.assign-pin-btn');
        const unassignBtn = panel.querySelector('.unassign-pin-btn');

        assignBtn.disabled = false;
        unassignBtn.disabled = !pinState.assigned;

        // Style buttons
        assignBtn.style.cssText = `
            background: ${pinState.assigned ? '#4a5568' : '#38a169'};
            color: white;
            border: none;
            padding: 6px 12px;
            border-radius: 4px;
            cursor: ${pinState.assigned ? 'not-allowed' : 'pointer'};
            font-size: 12px;
        `;

        unassignBtn.style.cssText = `
            background: ${pinState.assigned ? '#e53e3e' : '#4a5568'};
            color: white;
            border: none;
            padding: 6px 12px;
            border-radius: 4px;
            cursor: ${pinState.assigned ? 'pointer' : 'not-allowed'};
            font-size: 12px;
        `;
    }

    /**
     * Clears pin selection in a container
     * 
     * @private
     * @param {HTMLElement} container - Visualizer container
     * 
     * @since 1.0.0
     */
    clearPinSelection(container) {
        if (!container) return;

        const selectedPins = container.querySelectorAll('.pin-element.selected');
        selectedPins.forEach(pin => {
            pin.classList.remove('selected');
            const circle = pin.querySelector('circle');
            circle.setAttribute('stroke', '#4a5568');
            circle.setAttribute('stroke-width', 1);
        });
    }

    /**
     * Updates pin assignments and visual states
     * 
     * Updates the visual representation of pin states based on current
     * configuration assignments and detected conflicts.
     * 
     * @param {string} platformId - Platform identifier
     * @param {Object} assignments - Pin assignments { gaugeId: [pins] }
     * @param {Array} [conflicts] - Detected pin conflicts
     * 
     * @example
     * visualizer.updatePinAssignments('arduino-mega', {
     *   'gauge1': [2, 3, 4, 5],
     *   'gauge2': [6, 7, 8, 9]
     * });
     * 
     * @since 1.0.0
     */
    updatePinAssignments(platformId, assignments, conflicts = []) {
        // Clear previous assignments
        this.pinStates.clear();

        // Process assignments
        Object.entries(assignments).forEach(([gaugeId, pins]) => {
            pins.forEach(pin => {
                this.pinStates.set(pin, {
                    assigned: true,
                    gaugeId,
                    type: this.getPinType(pin),
                    conflicts: conflicts.includes(pin)
                });
            });
        });

        // Update visual elements
        this.updatePinVisuals(platformId);

        console.log(`📍 Updated pin assignments for ${platformId}:`, assignments);
    }

    /**
     * Updates visual pin representations
     * 
     * @private
     * @param {string} platformId - Platform identifier
     * 
     * @since 1.0.0
     */
    updatePinVisuals(platformId) {
        const containers = document.querySelectorAll('.pin-mapping-visualizer');
        
        containers.forEach(container => {
            const config = container.visualizerConfig;
            if (config.platformId !== platformId) return;

            const pinElements = container.querySelectorAll('.pin-element');
            pinElements.forEach(pinElement => {
                const pin = pinElement.getAttribute('data-pin');
                const pinState = this.pinStates.get(pin) || { assigned: false };
                const circle = pinElement.querySelector('circle');

                // Update pin color based on state
                let fillColor = this.pinColors.available;
                
                if (pinState.conflicts) {
                    fillColor = this.pinColors.conflict;
                } else if (pinState.assigned) {
                    fillColor = this.pinColors.assigned;
                }

                circle.setAttribute('fill', fillColor);

                // Add pulse animation for conflicts
                if (pinState.conflicts) {
                    circle.style.animation = 'pulse 1s infinite';
                } else {
                    circle.style.animation = 'none';
                }
            });
        });
    }

    /**
     * Gets the type of a pin
     * 
     * @private
     * @param {string|number} pin - Pin identifier
     * @returns {string} Pin type
     * 
     * @since 1.0.0
     */
    getPinType(pin) {
        const pinStr = pin.toString();
        
        if (pinStr.startsWith('A') || pinStr.includes('ADC')) {
            return 'Analog';
        } else if (['0', '1'].includes(pinStr)) {
            return 'Serial/Digital';
        } else if (['20', '21', 'A4', 'A5'].includes(pinStr)) {
            return 'I2C/Digital';
        } else if (['50', '51', '52', '53'].includes(pinStr)) {
            return 'SPI/Digital';
        } else if (pinStr.includes('3.3V') || pinStr.includes('5V') || pinStr.includes('VIN')) {
            return 'Power';
        } else if (pinStr.includes('GND')) {
            return 'Ground';
        } else {
            return 'Digital';
        }
    }

    /**
     * Shows pin assignment dialog
     * 
     * @private
     * @param {string|number} pin - Pin identifier
     * 
     * @since 1.0.0
     */
    showPinAssignmentDialog(pin) {
        // This would typically open a modal or dropdown
        // For now, emit an event for the main application to handle
        this.emitEvent('pinAssignmentRequested', {
            pin,
            currentState: this.pinStates.get(pin)
        });
    }

    /**
     * Assigns a pin to a gauge
     * 
     * @param {string|number} pin - Pin identifier
     * @param {string} gaugeId - Gauge identifier
     * @param {string} [pinFunction] - Pin function (A1, A2, B1, B2)
     * 
     * @example
     * visualizer.assignPin(2, 'gauge1', 'A1');
     * 
     * @since 1.0.0
     */
    assignPin(pin, gaugeId, pinFunction = '') {
        this.pinStates.set(pin, {
            assigned: true,
            gaugeId,
            pinFunction,
            type: this.getPinType(pin),
            conflicts: false
        });

        // Update visuals
        this.updatePinVisuals('all');

        this.emitEvent('pinAssigned', {
            pin,
            gaugeId,
            pinFunction
        });

        console.log(`📍 Pin ${pin} assigned to ${gaugeId} (${pinFunction})`);
    }

    /**
     * Unassigns a pin
     * 
     * @param {string|number} pin - Pin identifier
     * 
     * @example
     * visualizer.unassignPin(2);
     * 
     * @since 1.0.0
     */
    unassignPin(pin) {
        const prevState = this.pinStates.get(pin);
        this.pinStates.delete(pin);

        // Update visuals
        this.updatePinVisuals('all');

        this.emitEvent('pinUnassigned', {
            pin,
            previousState: prevState
        });

        console.log(`📍 Pin ${pin} unassigned`);
    }

    /**
     * Detects pin conflicts
     * 
     * Identifies pins that are assigned to multiple gauges or
     * have incompatible assignments.
     * 
     * @param {Object} assignments - Pin assignments to check
     * @returns {Array} Array of conflict information
     * 
     * @example
     * const conflicts = visualizer.detectConflicts({
     *   gauge1: [2, 3, 4, 5],
     *   gauge2: [4, 5, 6, 7] // Conflict on pins 4,5
     * });
     * 
     * @since 1.0.0
     */
    detectConflicts(assignments) {
        const usedPins = new Map(); // pin -> [gaugeIds]
        const conflicts = [];

        // Map all pin usage
        Object.entries(assignments).forEach(([gaugeId, pins]) => {
            pins.forEach(pin => {
                if (!usedPins.has(pin)) {
                    usedPins.set(pin, []);
                }
                usedPins.get(pin).push(gaugeId);
            });
        });

        // Find conflicts
        usedPins.forEach((gaugeIds, pin) => {
            if (gaugeIds.length > 1) {
                conflicts.push({
                    pin,
                    gauges: gaugeIds,
                    type: 'duplicate_assignment'
                });
            }
        });

        return conflicts;
    }

    /**
     * Creates an error placeholder when board layout is not available
     * 
     * @private
     * @param {string} message - Error message
     * @returns {HTMLElement} Error placeholder element
     * 
     * @since 1.0.0
     */
    createErrorPlaceholder(message) {
        const placeholder = document.createElement('div');
        placeholder.className = 'pin-mapping-error';
        placeholder.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: center;
            width: 300px;
            height: 200px;
            background: #2d3748;
            border: 2px dashed #4a5568;
            border-radius: 8px;
            color: #e2e8f0;
            text-align: center;
            font-size: 14px;
        `;

        placeholder.innerHTML = `
            <div>
                <div style="font-size: 24px; margin-bottom: 8px;">⚠️</div>
                <div>${message}</div>
            </div>
        `;

        return placeholder;
    }

    /**
     * Emits custom events for integration with main application
     * 
     * @private
     * @param {string} eventName - Event name
     * @param {Object} detail - Event detail data
     * 
     * @since 1.0.0
     */
    emitEvent(eventName, detail) {
        const event = new CustomEvent(`pinMapping:${eventName}`, {
            detail,
            bubbles: true
        });

        document.dispatchEvent(event);
    }

    /**
     * Cleans up event listeners and resources
     * 
     * Call this method when removing the visualizer to prevent memory leaks.
     * 
     * @example
     * visualizer.dispose();
     * 
     * @since 1.0.0
     */
    dispose() {
        // Remove all event listeners
        this.eventListeners.forEach((listeners, element) => {
            listeners.forEach(({ event, handler }) => {
                element.removeEventListener(event, handler);
            });
        });

        this.eventListeners.clear();
        this.pinStates.clear();

        console.log('📍 Pin Mapping Visualizer disposed');
    }
}

// Add CSS animation for conflict pulse effect
const style = document.createElement('style');
style.textContent = `
    @keyframes pulse {
        0% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.7; transform: scale(1.1); }
        100% { opacity: 1; transform: scale(1); }
    }

    .pin-mapping-visualizer .pin-element:hover circle {
        filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.3));
    }

    .pin-mapping-visualizer .pin-element.selected circle {
        filter: drop-shadow(0 0 6px rgba(255, 215, 0, 0.6));
    }

    .pin-mapping-visualizer button:hover {
        opacity: 0.9;
        transform: translateY(-1px);
    }

    .pin-mapping-visualizer button:active {
        transform: translateY(0);
    }
`;
document.head.appendChild(style);

// Export the class
module.exports = PinMappingVisualizer;