/**
 * Advanced Gauge Renderer - Provides realistic gauge visualization with data simulation
 * 
 * This module creates enhanced gauge visualizations with:
 * - Realistic analog gauge rendering with SVG
 * - Real-time data simulation for testing
 * - Smooth needle animations
 * - Customizable gauge faces and styling
 * - Multi-gauge cluster support
 * 
 * @fileoverview Advanced gauge visualization system for GaugeForge
 * @author GaugeForge Development Team
 * @since 1.0.0
 */

'use strict';

/**
 * Advanced Gauge Renderer Class
 * 
 * Provides realistic gauge visualization with smooth animations,
 * customizable styling, and real-time data simulation capabilities.
 * 
 * @class AdvancedGaugeRenderer
 * 
 * @example
 * const renderer = new AdvancedGaugeRenderer();
 * const gauge = renderer.createRealisticGauge({
 *   type: 'speedometer',
 *   minValue: 0,
 *   maxValue: 160,
 *   unit: 'mph',
 *   diameter: 200
 * });
 * document.body.appendChild(gauge);
 * 
 * @since 1.0.0
 */
class AdvancedGaugeRenderer {
    /**
     * Creates a new AdvancedGaugeRenderer instance
     * 
     * Initializes the renderer with default styling options and
     * sets up animation framework for smooth gauge operations.
     * 
     * @constructor
     * 
     * @example
     * const renderer = new AdvancedGaugeRenderer();
     * 
     * @since 1.0.0
     */
    constructor() {
        this.animationFrameId = null;
        this.activeSimulations = new Map();
        
        // Default gauge styling
        this.defaultStyles = {
            backgroundColor: '#1a1a1a',
            borderColor: '#333',
            needleColor: '#ff4d23',
            textColor: '#ffffff',
            tickColor: '#666',
            majorTickColor: '#999',
            labelColor: '#ccc',
            glowColor: '#ff4d23'
        };
        
        // Animation settings
        this.animationSettings = {
            duration: 800, // ms
            easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
            fps: 60
        };
        
        console.log('🎨 Advanced Gauge Renderer initialized');
    }

    /**
     * Creates a realistic analog gauge with SVG rendering
     * 
     * Generates a high-quality analog gauge with customizable appearance,
     * smooth needle animations, and realistic styling effects.
     * 
     * @param {Object} config - Gauge configuration object
     * @param {string} config.type - Gauge type (speedometer, tachometer, etc.)
     * @param {number} config.minValue - Minimum gauge value
     * @param {number} config.maxValue - Maximum gauge value
     * @param {string} config.unit - Unit of measurement
     * @param {number} [config.diameter=200] - Gauge diameter in pixels
     * @param {number} [config.currentValue=0] - Initial value to display
     * @param {Object} [config.styles] - Custom styling overrides
     * @returns {HTMLElement} The rendered gauge element
     * 
     * @example
     * const speedometer = renderer.createRealisticGauge({
     *   type: 'speedometer',
     *   minValue: 0,
     *   maxValue: 160,
     *   unit: 'mph',
     *   diameter: 250,
     *   currentValue: 45,
     *   styles: { needleColor: '#00ff00' }
     * });
     * 
     * @since 1.0.0
     */
    createRealisticGauge(config) {
        const {
            type,
            minValue = 0,
            maxValue = 100,
            unit = '',
            diameter = 200,
            currentValue = 0,
            styles = {}
        } = config;
        
        const mergedStyles = { ...this.defaultStyles, ...styles };
        const radius = diameter / 2;
        const center = radius;
        
        // Create container
        const container = document.createElement('div');
        container.className = 'realistic-gauge-container';
        container.style.cssText = `
            width: ${diameter}px;
            height: ${diameter}px;
            position: relative;
            border-radius: 50%;
            background: radial-gradient(circle at 30% 30%, 
                rgba(255,255,255,0.1) 0%, 
                ${mergedStyles.backgroundColor} 30%, 
                rgba(0,0,0,0.8) 100%);
            border: 2px solid ${mergedStyles.borderColor};
            box-shadow: 
                0 8px 32px rgba(0,0,0,0.8),
                inset 0 0 32px rgba(255,255,255,0.05);
            overflow: hidden;
        `;
        
        // Create SVG gauge face
        const svg = this.createGaugeFace(config, mergedStyles, radius, center);
        container.appendChild(svg);
        
        // Create needle
        const needle = this.createGaugeNeedle(radius, center, mergedStyles);
        svg.appendChild(needle);
        
        // Create center hub
        const hub = this.createCenterHub(center, mergedStyles);
        svg.appendChild(hub);
        
        // Add value display
        const valueDisplay = this.createValueDisplay(currentValue, unit, mergedStyles);
        container.appendChild(valueDisplay);
        
        // Store configuration for updates
        container.gaugeConfig = {
            ...config,
            styles: mergedStyles,
            radius,
            center,
            needle,
            valueDisplay
        };
        
        // Set initial value
        this.updateGaugeValue(container, currentValue, false);
        
        console.log(`🎯 Created realistic ${type} gauge (${minValue}-${maxValue} ${unit})`);
        
        return container;
    }

    /**
     * Creates the SVG gauge face with ticks and labels
     * 
     * Generates the gauge background, tick marks, and value labels
     * with proper spacing and styling for professional appearance.
     * 
     * @private
     * @param {Object} config - Gauge configuration
     * @param {Object} styles - Merged styling configuration
     * @param {number} radius - Gauge radius
     * @param {number} center - Center point coordinate
     * @returns {SVGElement} The SVG gauge face element
     * 
     * @since 1.0.0
     */
    createGaugeFace(config, styles, radius, center) {
        const { minValue, maxValue, unit, type } = config;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', radius * 2);
        svg.setAttribute('height', radius * 2);
        svg.setAttribute('viewBox', `0 0 ${radius * 2} ${radius * 2}`);
        svg.style.cssText = 'position: absolute; top: 0; left: 0; z-index: 1;';
        
        // Create gauge arc (typically 240 degrees)
        const startAngle = -120; // degrees
        const endAngle = 120;   // degrees
        const totalAngle = endAngle - startAngle;
        
        // Calculate tick positions
        const majorTicks = this.calculateMajorTicks(minValue, maxValue);
        const minorTickCount = 4; // Minor ticks between major ticks
        
        // Draw major ticks and labels
        majorTicks.forEach(tickValue => {
            const angle = startAngle + ((tickValue - minValue) / (maxValue - minValue)) * totalAngle;
            const tickRadius = radius * 0.85;
            const labelRadius = radius * 0.75;
            
            // Major tick mark
            const tick = this.createTickMark(center, angle, radius * 0.9, tickRadius, styles.majorTickColor, 2);
            svg.appendChild(tick);
            
            // Tick label
            const label = this.createTickLabel(center, angle, labelRadius, tickValue, styles.labelColor);
            svg.appendChild(label);
        });
        
        // Draw minor ticks
        for (let i = 0; i < majorTicks.length - 1; i++) {
            const startTick = majorTicks[i];
            const endTick = majorTicks[i + 1];
            const tickStep = (endTick - startTick) / (minorTickCount + 1);
            
            for (let j = 1; j <= minorTickCount; j++) {
                const tickValue = startTick + (tickStep * j);
                const angle = startAngle + ((tickValue - minValue) / (maxValue - minValue)) * totalAngle;
                const tickRadius = radius * 0.9;
                
                const minorTick = this.createTickMark(center, angle, radius * 0.95, tickRadius, styles.tickColor, 1);
                svg.appendChild(minorTick);
            }
        }
        
        // Add gauge title
        if (type) {
            const title = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            title.setAttribute('x', center);
            title.setAttribute('y', center - radius * 0.3);
            title.setAttribute('text-anchor', 'middle');
            title.setAttribute('fill', styles.labelColor);
            title.setAttribute('font-size', radius * 0.08);
            title.setAttribute('font-family', 'Arial, sans-serif');
            title.setAttribute('font-weight', 'bold');
            title.textContent = type.toUpperCase();
            svg.appendChild(title);
        }
        
        // Add unit label
        if (unit) {
            const unitLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            unitLabel.setAttribute('x', center);
            unitLabel.setAttribute('y', center + radius * 0.4);
            unitLabel.setAttribute('text-anchor', 'middle');
            unitLabel.setAttribute('fill', styles.labelColor);
            unitLabel.setAttribute('font-size', radius * 0.06);
            unitLabel.setAttribute('font-family', 'Arial, sans-serif');
            unitLabel.textContent = unit;
            svg.appendChild(unitLabel);
        }
        
        return svg;
    }

    /**
     * Creates a gauge needle element
     * 
     * Generates a realistic needle with gradient styling and drop shadow
     * for authentic gauge appearance.
     * 
     * @private
     * @param {number} radius - Gauge radius
     * @param {number} center - Center point coordinate
     * @param {Object} styles - Styling configuration
     * @returns {SVGElement} The needle element
     * 
     * @since 1.0.0
     */
    createGaugeNeedle(radius, center, styles) {
        const needleGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        needleGroup.setAttribute('class', 'gauge-needle');
        needleGroup.style.transformOrigin = `${center}px ${center}px`;
        needleGroup.style.transition = `transform ${this.animationSettings.duration}ms ${this.animationSettings.easing}`;
        
        // Define gradient for needle
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        const gradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
        gradient.setAttribute('id', `needle-gradient-${Date.now()}`);
        gradient.setAttribute('x1', '0%');
        gradient.setAttribute('y1', '0%');
        gradient.setAttribute('x2', '100%');
        gradient.setAttribute('y2', '0%');
        
        const stop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        stop1.setAttribute('offset', '0%');
        stop1.setAttribute('stop-color', styles.needleColor);
        
        const stop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        stop2.setAttribute('offset', '50%');
        stop2.setAttribute('stop-color', this.lightenColor(styles.needleColor, 30));
        
        const stop3 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        stop3.setAttribute('offset', '100%');
        stop3.setAttribute('stop-color', this.darkenColor(styles.needleColor, 20));
        
        gradient.appendChild(stop1);
        gradient.appendChild(stop2);
        gradient.appendChild(stop3);
        defs.appendChild(gradient);
        needleGroup.appendChild(defs);
        
        // Create needle shape
        const needle = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        const needleLength = radius * 0.7;
        const needleWidth = radius * 0.02;
        
        const points = [
            `${center - needleWidth},${center}`,
            `${center},${center - needleLength}`,
            `${center + needleWidth},${center}`,
            `${center},${center + radius * 0.1}`
        ].join(' ');
        
        needle.setAttribute('points', points);
        needle.setAttribute('fill', `url(#${gradient.id})`);
        needle.setAttribute('stroke', this.darkenColor(styles.needleColor, 40));
        needle.setAttribute('stroke-width', '0.5');
        needle.style.filter = 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))';
        
        needleGroup.appendChild(needle);
        
        return needleGroup;
    }

    /**
     * Creates the center hub of the gauge
     * 
     * Generates the central hub with realistic styling and highlights
     * to complete the authentic gauge appearance.
     * 
     * @private
     * @param {number} center - Center point coordinate
     * @param {Object} styles - Styling configuration
     * @returns {SVGElement} The center hub element
     * 
     * @since 1.0.0
     */
    createCenterHub(center, styles) {
        const hubGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        
        // Outer hub ring
        const outerHub = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        outerHub.setAttribute('cx', center);
        outerHub.setAttribute('cy', center);
        outerHub.setAttribute('r', center * 0.06);
        outerHub.setAttribute('fill', styles.borderColor);
        outerHub.setAttribute('stroke', styles.majorTickColor);
        outerHub.setAttribute('stroke-width', '1');
        hubGroup.appendChild(outerHub);
        
        // Inner hub
        const innerHub = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        innerHub.setAttribute('cx', center);
        innerHub.setAttribute('cy', center);
        innerHub.setAttribute('r', center * 0.04);
        innerHub.setAttribute('fill', `radial-gradient(circle at 30% 30%, ${this.lightenColor(styles.needleColor, 20)}, ${styles.needleColor})`);
        hubGroup.appendChild(innerHub);
        
        return hubGroup;
    }

    /**
     * Creates digital value display overlay
     * 
     * Adds a digital readout showing the current gauge value
     * with styling that complements the analog gauge.
     * 
     * @private
     * @param {number} currentValue - Current gauge value
     * @param {string} unit - Unit of measurement
     * @param {Object} styles - Styling configuration
     * @returns {HTMLElement} The value display element
     * 
     * @since 1.0.0
     */
    createValueDisplay(currentValue, unit, styles) {
        const display = document.createElement('div');
        display.className = 'gauge-value-display';
        display.style.cssText = `
            position: absolute;
            bottom: 25%;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(0,0,0,0.8);
            border: 1px solid ${styles.borderColor};
            border-radius: 4px;
            padding: 4px 8px;
            color: ${styles.glowColor};
            font-family: 'Courier New', monospace;
            font-size: 14px;
            font-weight: bold;
            text-shadow: 0 0 8px ${styles.glowColor};
            box-shadow: 
                0 2px 8px rgba(0,0,0,0.6),
                inset 0 1px 1px rgba(255,255,255,0.1);
            z-index: 10;
        `;
        
        this.updateValueDisplay(display, currentValue, unit);
        
        return display;
    }

    /**
     * Updates the gauge needle position and value display
     * 
     * Smoothly animates the gauge needle to a new position and
     * updates the digital value display accordingly.
     * 
     * @param {HTMLElement} gaugeElement - The gauge container element
     * @param {number} newValue - New value to display
     * @param {boolean} [animate=true] - Whether to animate the transition
     * 
     * @example
     * renderer.updateGaugeValue(speedometer, 75, true);
     * 
     * @since 1.0.0
     */
    updateGaugeValue(gaugeElement, newValue, animate = true) {
        const config = gaugeElement.gaugeConfig;
        if (!config) {
            console.error('❌ Gauge configuration not found');
            return;
        }
        
        const { minValue, maxValue, needle, valueDisplay, unit } = config;
        
        // Clamp value to gauge range
        const clampedValue = Math.max(minValue, Math.min(maxValue, newValue));
        
        // Calculate needle angle (-120 to +120 degrees)
        const valueRatio = (clampedValue - minValue) / (maxValue - minValue);
        const angle = -120 + (valueRatio * 240);
        
        // Update needle position
        if (animate) {
            needle.style.transform = `rotate(${angle}deg)`;
        } else {
            needle.style.transition = 'none';
            needle.style.transform = `rotate(${angle}deg)`;
            // Restore transition after brief delay
            setTimeout(() => {
                needle.style.transition = `transform ${this.animationSettings.duration}ms ${this.animationSettings.easing}`;
            }, 10);
        }
        
        // Update value display
        this.updateValueDisplay(valueDisplay, clampedValue, unit);
        
        // Store current value
        config.currentValue = clampedValue;
    }

    /**
     * Updates the digital value display
     * 
     * Updates the numerical readout with proper formatting and
     * visual effects for the current gauge value.
     * 
     * @private
     * @param {HTMLElement} display - The value display element
     * @param {number} value - Value to display
     * @param {string} unit - Unit of measurement
     * 
     * @since 1.0.0
     */
    updateValueDisplay(display, value, unit) {
        const formattedValue = Number(value).toFixed(1);
        display.textContent = `${formattedValue} ${unit}`.trim();
        
        // Add brief glow effect on update
        display.style.textShadow = `0 0 12px ${display.style.color}`;
        setTimeout(() => {
            display.style.textShadow = `0 0 8px ${display.style.color}`;
        }, 200);
    }

    /**
     * Starts real-time data simulation for a gauge
     * 
     * Begins simulating realistic data patterns for gauge testing,
     * with configurable simulation parameters and patterns.
     * 
     * @param {HTMLElement} gaugeElement - The gauge to simulate
     * @param {Object} [options] - Simulation options
     * @param {string} [options.pattern='sine'] - Simulation pattern (sine, random, ramp)
     * @param {number} [options.speed=1000] - Update interval in milliseconds
     * @param {number} [options.amplitude=0.8] - Amplitude factor (0-1)
     * @param {number} [options.offset=0.5] - Base offset factor (0-1)
     * 
     * @example
     * renderer.startDataSimulation(speedometer, {
     *   pattern: 'sine',
     *   speed: 500,
     *   amplitude: 0.6
     * });
     * 
     * @since 1.0.0
     */
    startDataSimulation(gaugeElement, options = {}) {
        const config = gaugeElement.gaugeConfig;
        if (!config) {
            console.error('❌ Gauge configuration not found');
            return;
        }
        
        const {
            pattern = 'sine',
            speed = 1000,
            amplitude = 0.8,
            offset = 0.5
        } = options;
        
        const { minValue, maxValue } = config;
        const range = maxValue - minValue;
        const baseValue = minValue + (range * offset);
        const maxVariation = range * amplitude * 0.5;
        
        let time = 0;
        const simulationId = `gauge-${Date.now()}`;
        
        const simulate = () => {
            let simulatedValue;
            
            switch (pattern) {
                case 'sine':
                    simulatedValue = baseValue + (Math.sin(time * 0.02) * maxVariation);
                    break;
                    
                case 'random':
                    simulatedValue = baseValue + ((Math.random() - 0.5) * 2 * maxVariation);
                    break;
                    
                case 'ramp':
                    const rampCycle = time % 200;
                    if (rampCycle < 100) {
                        simulatedValue = baseValue + ((rampCycle / 100) * maxVariation);
                    } else {
                        simulatedValue = baseValue + (((200 - rampCycle) / 100) * maxVariation);
                    }
                    break;
                    
                case 'realistic':
                    // Combine patterns for more realistic behavior
                    const base = Math.sin(time * 0.01) * maxVariation * 0.6;
                    const noise = (Math.random() - 0.5) * maxVariation * 0.2;
                    const trend = Math.sin(time * 0.005) * maxVariation * 0.3;
                    simulatedValue = baseValue + base + noise + trend;
                    break;
                    
                default:
                    simulatedValue = baseValue;
            }
            
            this.updateGaugeValue(gaugeElement, simulatedValue, true);
            time++;
        };
        
        // Start simulation
        const intervalId = setInterval(simulate, speed);
        this.activeSimulations.set(simulationId, intervalId);
        
        // Store simulation ID on gauge for cleanup
        config.simulationId = simulationId;
        
        console.log(`🎮 Started ${pattern} simulation for gauge (ID: ${simulationId})`);
        
        return simulationId;
    }

    /**
     * Stops data simulation for a gauge
     * 
     * Stops the active data simulation and cleans up resources.
     * 
     * @param {HTMLElement} gaugeElement - The gauge to stop simulating
     * 
     * @example
     * renderer.stopDataSimulation(speedometer);
     * 
     * @since 1.0.0
     */
    stopDataSimulation(gaugeElement) {
        const config = gaugeElement.gaugeConfig;
        if (!config || !config.simulationId) {
            return;
        }
        
        const intervalId = this.activeSimulations.get(config.simulationId);
        if (intervalId) {
            clearInterval(intervalId);
            this.activeSimulations.delete(config.simulationId);
            console.log(`🛑 Stopped simulation for gauge (ID: ${config.simulationId})`);
        }
        
        delete config.simulationId;
    }

    /**
     * Creates a cluster of multiple gauges
     * 
     * Generates a responsive layout containing multiple gauges
     * with shared styling and coordinated animations.
     * 
     * @param {Object[]} gaugeConfigs - Array of gauge configurations
     * @param {Object} [layoutOptions] - Layout configuration options
     * @param {string} [layoutOptions.arrangement='horizontal'] - Layout arrangement
     * @param {number} [layoutOptions.spacing=10] - Spacing between gauges
     * @param {boolean} [layoutOptions.responsive=true] - Responsive sizing
     * @returns {HTMLElement} The gauge cluster container
     * 
     * @example
     * const cluster = renderer.createGaugeCluster([
     *   { type: 'speedometer', minValue: 0, maxValue: 160, unit: 'mph' },
     *   { type: 'tachometer', minValue: 0, maxValue: 8000, unit: 'rpm' },
     *   { type: 'fuel', minValue: 0, maxValue: 100, unit: '%' }
     * ], { arrangement: 'horizontal', spacing: 15 });
     * 
     * @since 1.0.0
     */
    createGaugeCluster(gaugeConfigs, layoutOptions = {}) {
        const {
            arrangement = 'horizontal',
            spacing = 10,
            responsive = true
        } = layoutOptions;
        
        const cluster = document.createElement('div');
        cluster.className = 'advanced-gauge-cluster';
        
        // Apply layout styles
        cluster.style.cssText = `
            display: flex;
            flex-direction: ${arrangement === 'horizontal' ? 'row' : 'column'};
            gap: ${spacing}px;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(0,0,0,0.1);
            border-radius: 12px;
            ${responsive ? 'flex-wrap: wrap;' : ''}
        `;
        
        // Create individual gauges
        const gauges = gaugeConfigs.map(config => {
            const gauge = this.createRealisticGauge({
                diameter: responsive ? Math.max(150, 300 / gaugeConfigs.length) : 200,
                ...config
            });
            
            cluster.appendChild(gauge);
            return gauge;
        });
        
        // Store cluster configuration
        cluster.clusterConfig = {
            gauges,
            arrangement,
            spacing,
            responsive
        };
        
        console.log(`📊 Created gauge cluster with ${gauges.length} gauges (${arrangement})`);
        
        return cluster;
    }

    // Utility methods for color manipulation and calculations

    /**
     * Calculates optimal major tick positions for a gauge
     * 
     * @private
     * @param {number} minValue - Minimum gauge value
     * @param {number} maxValue - Maximum gauge value
     * @returns {number[]} Array of major tick values
     * 
     * @since 1.0.0
     */
    calculateMajorTicks(minValue, maxValue) {
        const range = maxValue - minValue;
        let stepSize;
        
        // Determine appropriate step size
        if (range <= 10) stepSize = 1;
        else if (range <= 50) stepSize = 5;
        else if (range <= 100) stepSize = 10;
        else if (range <= 500) stepSize = 50;
        else if (range <= 1000) stepSize = 100;
        else stepSize = Math.ceil(range / 10);
        
        const ticks = [];
        for (let value = minValue; value <= maxValue; value += stepSize) {
            ticks.push(value);
        }
        
        // Ensure max value is included
        if (ticks[ticks.length - 1] !== maxValue) {
            ticks.push(maxValue);
        }
        
        return ticks;
    }

    /**
     * Creates a tick mark element
     * 
     * @private
     * @param {number} center - Center point
     * @param {number} angle - Tick angle in degrees
     * @param {number} innerRadius - Inner radius of tick
     * @param {number} outerRadius - Outer radius of tick
     * @param {string} color - Tick color
     * @param {number} width - Tick width
     * @returns {SVGElement} The tick mark element
     * 
     * @since 1.0.0
     */
    createTickMark(center, angle, innerRadius, outerRadius, color, width) {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        
        const radians = (angle * Math.PI) / 180;
        const x1 = center + Math.cos(radians) * innerRadius;
        const y1 = center + Math.sin(radians) * innerRadius;
        const x2 = center + Math.cos(radians) * outerRadius;
        const y2 = center + Math.sin(radians) * outerRadius;
        
        line.setAttribute('x1', x1);
        line.setAttribute('y1', y1);
        line.setAttribute('x2', x2);
        line.setAttribute('y2', y2);
        line.setAttribute('stroke', color);
        line.setAttribute('stroke-width', width);
        line.setAttribute('stroke-linecap', 'round');
        
        return line;
    }

    /**
     * Creates a tick label element
     * 
     * @private
     * @param {number} center - Center point
     * @param {number} angle - Label angle in degrees
     * @param {number} radius - Label radius
     * @param {number} value - Label value
     * @param {string} color - Label color
     * @returns {SVGElement} The tick label element
     * 
     * @since 1.0.0
     */
    createTickLabel(center, angle, radius, value, color) {
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        
        const radians = (angle * Math.PI) / 180;
        const x = center + Math.cos(radians) * radius;
        const y = center + Math.sin(radians) * radius;
        
        text.setAttribute('x', x);
        text.setAttribute('y', y);
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('dominant-baseline', 'central');
        text.setAttribute('fill', color);
        text.setAttribute('font-size', center * 0.05);
        text.setAttribute('font-family', 'Arial, sans-serif');
        text.setAttribute('font-weight', 'normal');
        text.textContent = value;
        
        return text;
    }

    /**
     * Lightens a color by a percentage
     * 
     * @private
     * @param {string} color - Color in hex format
     * @param {number} percent - Percentage to lighten (0-100)
     * @returns {string} Lightened color in hex format
     * 
     * @since 1.0.0
     */
    lightenColor(color, percent) {
        const hex = color.replace('#', '');
        const r = Math.min(255, parseInt(hex.substr(0, 2), 16) + Math.floor(255 * percent / 100));
        const g = Math.min(255, parseInt(hex.substr(2, 2), 16) + Math.floor(255 * percent / 100));
        const b = Math.min(255, parseInt(hex.substr(4, 2), 16) + Math.floor(255 * percent / 100));
        
        return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    }

    /**
     * Darkens a color by a percentage
     * 
     * @private
     * @param {string} color - Color in hex format
     * @param {number} percent - Percentage to darken (0-100)
     * @returns {string} Darkened color in hex format
     * 
     * @since 1.0.0
     */
    darkenColor(color, percent) {
        const hex = color.replace('#', '');
        const r = Math.max(0, parseInt(hex.substr(0, 2), 16) - Math.floor(255 * percent / 100));
        const g = Math.max(0, parseInt(hex.substr(2, 2), 16) - Math.floor(255 * percent / 100));
        const b = Math.max(0, parseInt(hex.substr(4, 2), 16) - Math.floor(255 * percent / 100));
        
        return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    }

    /**
     * Cleans up all active simulations
     * 
     * Stops all running simulations and clears resources.
     * Call this when the renderer is no longer needed.
     * 
     * @example
     * renderer.cleanup();
     * 
     * @since 1.0.0
     */
    cleanup() {
        this.activeSimulations.forEach((intervalId, simulationId) => {
            clearInterval(intervalId);
            console.log(`🧹 Cleaned up simulation: ${simulationId}`);
        });
        
        this.activeSimulations.clear();
        
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        
        console.log('🧹 Advanced Gauge Renderer cleanup complete');
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AdvancedGaugeRenderer;
} else if (typeof window !== 'undefined') {
    window.AdvancedGaugeRenderer = AdvancedGaugeRenderer;
}