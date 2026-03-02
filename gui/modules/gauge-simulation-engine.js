/**
 * Real-time Gauge Simulation Engine for GaugeForge
 * Advanced gauge physics simulation with realistic animations, customizable faces,
 * and real-time data visualization for testing and demonstration
 * 
 * Features:
 * - Realistic gauge physics with inertia, damping, and momentum
 * - Smooth 60fps animations with requestAnimationFrame
 * - Customizable gauge faces, needles, and styling
 * - Multiple gauge types (analog, digital, hybrid)
 * - Real-time data binding with multiple data sources
 * - Performance optimization with canvas rendering
 * - Interactive controls and configuration
 * - Export capabilities for gauge designs
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

class GaugeSimulationEngine {
    constructor(containerOrOptions, options = {}) {
        // Support dual-mode constructor:
        // 1. GaugeSimulationEngine(container, options) - container is DOM element
        // 2. GaugeSimulationEngine(options) - options includes canvas property
        if (containerOrOptions && (containerOrOptions.canvas || (!containerOrOptions.appendChild && containerOrOptions.width))) {
            // Options-only mode
            options = containerOrOptions;
            this.container = null;
            this._providedCanvas = options.canvas || null;
        } else {
            this.container = containerOrOptions;
            this._providedCanvas = null;
        }
        this.canvas = null;
        this.ctx = null;
        this.context = null; // alias for this.ctx
        this.animationId = null;
        
        // Engine configuration
        this.config = {
            width: options.width || 800,
            height: options.height || 600,
            backgroundColor: options.backgroundColor || '#1a1a1a',
            antiAliasing: options.antiAliasing !== false,
            pixelRatio: (typeof window !== 'undefined' && window.devicePixelRatio) || 1,
            frameRate: options.frameRate || 60,
            ...options
        };
        
        // Gauge instances
        this.gauges = new Map();
        this.activeGauges = new Set();
        
        // Animation system
        this.animation = {
            running: false,
            animationId: null,
            lastTime: 0,
            deltaTime: 0,
            frameCount: 0,
            fps: 0,
            fpsHistory: []
        };
        
        // Physics system (engine-level)
        this.physics = {
            gravity: 0,
            friction: 0.95,
            enabled: true
        };
        
        // Data system
        this.dataSources = new Map();
        this.dataBindings = new Map();
        this.simulatedData = new Map();
        
        // Performance monitoring
        this.performance = {
            renderTime: 0,
            updateTime: 0,
            totalGauges: 0,
            activeAnimations: 0,
            memoryUsage: 0
        };
        
        // Event system
        this.events = new Map();
        this.eventEmitter = this.events; // alias for test compatibility
        
        this.initialize();
    }

    /**
     * Initialize the simulation engine
     */
    initialize() {
        console.log('Initializing Gauge Simulation Engine...');
        
        this.createCanvas();
        this.setupEventListeners();
        this.initializeDataSources();
        this.loadGaugeTemplates();
        
        console.log('Gauge Simulation Engine initialized successfully');
        this.emit('engineInitialized', { 
            config: this.config,
            capabilities: this.getEngineCapabilities()
        });
    }

    /**
     * Create and setup canvas
     */
    createCanvas() {
        if (this._providedCanvas) {
            // Use provided canvas directly
            this.canvas = this._providedCanvas;
        } else {
            this.canvas = document.createElement('canvas');
        }
        this.canvas.width = this.config.width * this.config.pixelRatio;
        this.canvas.height = this.config.height * this.config.pixelRatio;
        if (this.canvas.style) {
            this.canvas.style.width = this.config.width + 'px';
            this.canvas.style.height = this.config.height + 'px';
        }
        this.canvas.className = 'gauge-simulation-canvas';
        
        this.ctx = this.canvas.getContext('2d');
        this.context = this.ctx; // alias
        if (this.ctx && this.ctx.scale) {
            this.ctx.scale(this.config.pixelRatio, this.config.pixelRatio);
        }
        
        if (this.config.antiAliasing && this.ctx) {
            this.ctx.imageSmoothingEnabled = true;
            this.ctx.imageSmoothingQuality = 'high';
        }
        
        if (this.container && this.container.appendChild) {
            this.container.appendChild(this.canvas);
        }
        
        console.log(`Canvas created: ${this.config.width}x${this.config.height} @ ${this.config.pixelRatio}x`);
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Canvas interaction events
        this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleCanvasMouseMove(e));
        this.canvas.addEventListener('wheel', (e) => this.handleCanvasWheel(e));
        
        // Window events
        window.addEventListener('resize', () => this.handleWindowResize());
        window.addEventListener('visibilitychange', () => this.handleVisibilityChange());
        
        console.log('Event listeners set up');
    }

    /**
     * Initialize data sources for gauge simulation
     */
    initializeDataSources() {
        // Mock OBD data source
        const obdSource = {
            type: 'obd',
            name: 'OBD-II Simulator',
            connected: true,
            data: new Map([
                ['rpm', { value: 800, min: 0, max: 8000, unit: 'rpm' }],
                ['speed', { value: 0, min: 0, max: 160, unit: 'mph' }],
                ['coolant_temp', { value: 85, min: 0, max: 120, unit: '°C' }],
                ['fuel_level', { value: 75, min: 0, max: 100, unit: '%' }],
                ['oil_pressure', { value: 35, min: 0, max: 80, unit: 'psi' }],
                ['boost_pressure', { value: 0, min: -10, max: 30, unit: 'psi' }]
            ]),
            updateRate: 100, // ms
            lastUpdate: Date.now(),
            updateData: function(key, value) {
                if (this.data.has(key)) {
                    this.data.get(key).value = value;
                } else {
                    this.data.set(key, { value, min: 0, max: 10000, unit: '' });
                }
                this.lastUpdate = Date.now();
            }
        };
        this.dataSources.set('obd', obdSource);

        // Test pattern data source
        const testSource = {
            type: 'test',
            name: 'Test Pattern Generator',
            connected: true,
            patterns: ['sine', 'sawtooth', 'square', 'random', 'step'],
            currentPattern: 'sine',
            amplitude: 1.0,
            frequency: 0.5, // Hz
            offset: 0.5,
            phase: 0,
            data: new Map(),
            updateData: function(key, value) {
                if (!this.data.has(key)) {
                    this.data.set(key, { value: 0, min: 0, max: 100, unit: '' });
                }
                this.data.get(key).value = value;
            },
            update: function() {
                this.phase += 0.1;
                const value = this.offset + this.amplitude * Math.sin(this.phase * this.frequency * 2 * Math.PI);
                if (!this.data.has('sine_wave')) {
                    this.data.set('sine_wave', { value: 0, min: -1, max: 1, unit: '' });
                }
                this.data.get('sine_wave').value = value;
            }
        };
        this.dataSources.set('test', testSource);

        // Start data simulation
        this.startDataSimulation();
        
        console.log(`Initialized ${this.dataSources.size} data sources`);
    }

    /**
     * Load built-in gauge templates
     */
    loadGaugeTemplates() {
        this.gaugeTemplates = new Map([
            ['classic-tachometer', {
                name: 'Classic Tachometer',
                type: 'analog',
                size: { width: 200, height: 200 },
                range: { min: 0, max: 8000 },
                unit: 'RPM',
                majorTicks: 8,
                minorTicks: 4,
                redline: 7000,
                face: {
                    backgroundColor: '#000000',
                    borderColor: '#ffffff',
                    borderWidth: 3,
                    labelColor: '#ffffff',
                    tickColor: '#ffffff'
                },
                needle: {
                    color: '#ff0000',
                    width: 3,
                    length: 0.8,
                    centerColor: '#ffffff',
                    centerSize: 8
                }
            }],
            ['modern-speedometer', {
                name: 'Modern Speedometer',
                type: 'analog',
                size: { width: 200, height: 200 },
                range: { min: 0, max: 160 },
                unit: 'MPH',
                majorTicks: 8,
                minorTicks: 2,
                face: {
                    backgroundColor: 'linear-gradient(135deg, #2c3e50, #34495e)',
                    borderColor: '#3498db',
                    borderWidth: 2,
                    labelColor: '#ffffff',
                    tickColor: '#bdc3c7'
                },
                needle: {
                    color: '#3498db',
                    width: 2,
                    length: 0.75,
                    centerColor: '#ffffff',
                    centerSize: 6
                }
            }],
            ['digital-display', {
                name: 'Digital Display',
                type: 'digital',
                size: { width: 150, height: 80 },
                backgroundColor: '#000000',
                textColor: '#00ff00',
                fontSize: 32,
                fontFamily: 'monospace',
                format: '{value} {unit}',
                precision: 1
            }],
            ['bar-gauge', {
                name: 'Bar Gauge',
                type: 'bar',
                size: { width: 200, height: 30 },
                orientation: 'horizontal',
                range: { min: 0, max: 100 },
                backgroundColor: '#333333',
                fillColor: '#2ecc71',
                warningColor: '#f39c12',
                criticalColor: '#e74c3c',
                warningThreshold: 75,
                criticalThreshold: 90,
                showValue: true,
                showLabels: true
            }],
            ['horizontal-bar', {
                name: 'Horizontal Bar',
                type: 'bar',
                size: { width: 200, height: 30 },
                orientation: 'horizontal',
                range: { min: 0, max: 100 },
                backgroundColor: '#333333',
                fillColor: '#2ecc71',
                warningColor: '#f39c12',
                criticalColor: '#e74c3c',
                warningThreshold: 75,
                criticalThreshold: 90,
                showValue: true,
                showLabels: true
            }]
        ]);

        console.log(`Loaded ${this.gaugeTemplates.size} gauge templates`);
    }

    /**
     * Create a new gauge instance
     */
    createGauge(id, templateId, options = {}) {
        if (this.gauges.has(id)) {
            throw new Error(`Gauge with ID '${id}' already exists`);
        }

        const template = this.gaugeTemplates.get(templateId);
        if (!template) {
            throw new Error(`Template '${templateId}' not found`);
        }

        const gauge = new GaugeInstance(id, template, options, templateId);
        gauge.setEngine(this);
        
        this.gauges.set(id, gauge);
        this.activeGauges.add(id);
        
        console.log(`Created gauge '${id}' using template '${templateId}'`);
        this.emit('gaugeCreated', { id, templateId, gauge });
        
        return gauge;
    }

    /**
     * Remove a gauge
     */
    removeGauge(id) {
        if (this.gauges.has(id)) {
            const gauge = this.gauges.get(id);
            gauge.destroy();
            this.gauges.delete(id);
            this.activeGauges.delete(id);
            
            // Remove any data bindings for this gauge
            for (const [bindingId, binding] of this.dataBindings) {
                if (binding.gaugeId === id) {
                    this.dataBindings.delete(bindingId);
                }
            }
            
            console.log(`Removed gauge '${id}'`);
            this.emit('gaugeRemoved', { id });
            return true;
        }
        return false;
    }

    /**
     * Get gauge by ID
     */
    getGauge(id) {
        return this.gauges.get(id);
    }

    /**
     * Get all gauges
     */
    getAllGauges() {
        return Array.from(this.gauges.values());
    }

    /**
     * Start animation loop
     */
    start() {
        if (this.animation.running) {
            console.warn('Animation already running');
            return;
        }

        this.animation.running = true;
        this.animation.lastTime = performance.now();
        this.animationLoop();
        
        console.log('Gauge simulation started');
        this.emit('simulationStarted');
    }

    /**
     * Stop animation loop
     */
    stop() {
        if (!this.animation.running) {
            return;
        }

        this.animation.running = false;
        if (this.animation.animationId) {
            if (typeof window !== 'undefined' && window.cancelAnimationFrame) {
                window.cancelAnimationFrame(this.animation.animationId);
            }
            this.animation.animationId = null;
        }
        this.animationId = null;
        
        this.stopDataSimulation();
        
        console.log('Gauge simulation stopped');
        this.emit('simulationStopped');
    }

    /**
     * Main animation loop
     */
    animationLoop() {
        if (!this.animation.running) return;

        const currentTime = performance.now();
        this.animation.deltaTime = currentTime - this.animation.lastTime;
        this.animation.lastTime = currentTime;
        
        // Update FPS
        this.animation.frameCount++;
        this.animation.fpsHistory.push(1000 / this.animation.deltaTime);
        if (this.animation.fpsHistory.length > 60) {
            this.animation.fpsHistory.shift();
        }
        this.animation.fps = this.animation.fpsHistory.reduce((a, b) => a + b, 0) / this.animation.fpsHistory.length;

        // Performance monitoring start
        const updateStart = performance.now();
        
        // Update gauges
        this.updateGauges();
        
        const updateEnd = performance.now();
        this.performance.updateTime = updateEnd - updateStart;
        
        // Render frame
        const renderStart = performance.now();
        this.render();
        const renderEnd = performance.now();
        this.performance.renderTime = renderEnd - renderStart;
        
        // Update performance stats
        this.updatePerformanceStats();
        
        // Schedule next frame
        if (typeof window !== 'undefined' && window.requestAnimationFrame) {
            this.animation.animationId = window.requestAnimationFrame(() => this.animationLoop());
            this.animationId = this.animation.animationId;
        }
    }

    /**
     * Update all active gauges
     */
    updateGauges() {
        for (const gaugeId of this.activeGauges) {
            const gauge = this.gauges.get(gaugeId);
            if (gauge && gauge.isActive) {
                gauge.update(this.animation.deltaTime);
            }
        }
    }

    /**
     * Render all gauges
     */
    render(deltaTime) {
        const renderStart = performance.now();

        // Track FPS when deltaTime is provided (manual render calls)
        if (deltaTime !== undefined) {
            this.animation.frameCount++;
            this.animation.fpsHistory.push(1000 / deltaTime);
            if (this.animation.fpsHistory.length > 60) {
                this.animation.fpsHistory.shift();
            }
            this.animation.fps = this.animation.fpsHistory.reduce((a, b) => a + b, 0) / this.animation.fpsHistory.length;
            // Cap FPS at 60
            if (this.animation.fps > 60) this.animation.fps = 60;
        }

        // Clear canvas
        this.ctx.clearRect(0, 0, this.config.width, this.config.height);
        
        // Render active gauges
        for (const gaugeId of this.activeGauges) {
            const gauge = this.gauges.get(gaugeId);
            if (gauge && gauge.isVisible) {
                try {
                    gauge.render(this.ctx);
                } catch (error) {
                    console.error(`Error rendering gauge '${gaugeId}':`, error);
                }
            }
        }
        
        // Render performance overlay if enabled
        if (this.config.showPerformance) {
            this.renderPerformanceOverlay();
        }

        this.performance.renderTime = performance.now() - renderStart;
    }

    /**
     * Render performance overlay
     */
    renderPerformanceOverlay() {
        const ctx = this.ctx;
        const padding = 10;
        const lineHeight = 16;
        let y = padding;

        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(this.config.width - 200, 0, 200, 120);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px monospace';
        ctx.textAlign = 'left';
        
        ctx.fillText(`FPS: ${this.animation.fps.toFixed(1)}`, this.config.width - 190, y += lineHeight);
        ctx.fillText(`Render: ${this.performance.renderTime.toFixed(2)}ms`, this.config.width - 190, y += lineHeight);
        ctx.fillText(`Update: ${this.performance.updateTime.toFixed(2)}ms`, this.config.width - 190, y += lineHeight);
        ctx.fillText(`Gauges: ${this.performance.totalGauges}`, this.config.width - 190, y += lineHeight);
        ctx.fillText(`Active: ${this.activeGauges.size}`, this.config.width - 190, y += lineHeight);
        ctx.fillText(`Anims: ${this.performance.activeAnimations}`, this.config.width - 190, y += lineHeight);
        
        ctx.restore();
    }

    /**
     * Start data simulation
     */
    startDataSimulation() {
        const simulateOBDData = () => {
            if (!this.animation.running) return;

            const obdSource = this.dataSources.get('obd');
            if (obdSource && obdSource.connected) {
                const time = Date.now() / 1000;
                
                // Simulate realistic engine behavior
                let rpm = obdSource.data.get('rpm');
                let speed = obdSource.data.get('speed');
                let coolantTemp = obdSource.data.get('coolant_temp');
                
                // RPM simulation with some randomness
                const baseRPM = 800 + Math.sin(time * 0.1) * 200 + Math.random() * 100;
                rpm.value = Math.max(600, Math.min(8000, baseRPM));
                
                // Speed correlated with RPM but with some lag
                const targetSpeed = Math.max(0, (rpm.value - 800) / 60);
                speed.value += (targetSpeed - speed.value) * 0.1;
                speed.value = Math.max(0, Math.min(160, speed.value));
                
                // Coolant temp gradually increases with RPM
                const targetTemp = 85 + (rpm.value - 800) / 200;
                coolantTemp.value += (targetTemp - coolantTemp.value) * 0.01;
                coolantTemp.value = Math.max(60, Math.min(120, coolantTemp.value));
                
                // Update other parameters
                obdSource.data.get('fuel_level').value = Math.max(0, 75 - time * 0.001);
                obdSource.data.get('oil_pressure').value = 20 + rpm.value * 0.002 + Math.random() * 5;
                obdSource.data.get('boost_pressure').value = Math.max(-5, (rpm.value - 2000) * 0.01);
                
                obdSource.lastUpdate = Date.now();
            }

            // Schedule next update
            setTimeout(simulateOBDData, obdSource?.updateRate || 100);
        };

        simulateOBDData();
        console.log('Data simulation started');
    }

    /**
     * Stop data simulation
     */
    stopDataSimulation() {
        // Data simulation stops naturally when animation.running becomes false
        console.log('Data simulation stopped');
    }

    /**
     * Bind gauge to data source
     */
    bindGaugeData(gaugeId, sourceId, parameterKey) {
        const gauge = this.gauges.get(gaugeId);
        const source = this.dataSources.get(sourceId);
        
        if (!gauge || !source) {
            return false;
        }

        // Set gauge data binding info
        gauge.dataBinding = {
            sourceId: sourceId,
            parameter: parameterKey
        };

        const bindingId = `${gaugeId}_${sourceId}_${parameterKey}`;
        this.dataBindings.set(bindingId, {
            gaugeId,
            sourceId,
            parameterKey,
            lastValue: null,
            updateCallback: (value) => gauge.setValue(value)
        });

        // Set initial value
        if (source.data && source.data.has(parameterKey)) {
            const parameter = source.data.get(parameterKey);
            gauge.setValue(parameter.value);
            gauge.setRange(parameter.min, parameter.max);
            gauge.setUnit(parameter.unit);
        }

        console.log(`Bound gauge '${gaugeId}' to ${sourceId}.${parameterKey}`);
        this.emit('dataBindingCreated', { bindingId, gaugeId, sourceId, parameterKey });
        return true;
    }

    /**
     * Unbind gauge from data source
     */
    unbindGaugeData(gaugeId) {
        const gauge = this.gauges.get(gaugeId);
        if (!gauge) return false;

        // Reset gauge data binding
        gauge.dataBinding = {
            sourceId: null,
            parameter: null
        };

        // Remove from dataBindings map
        for (const [bindingId, binding] of this.dataBindings) {
            if (binding.gaugeId === gaugeId) {
                this.dataBindings.delete(bindingId);
            }
        }

        return true;
    }

    /**
     * Update gauge values from data sources
     */
    updateGaugeValues() {
        const startTime = performance.now();

        for (const [id, gauge] of this.gauges) {
            if (gauge.dataBinding && gauge.dataBinding.sourceId) {
                const source = this.dataSources.get(gauge.dataBinding.sourceId);
                if (source && source.data && source.data.has(gauge.dataBinding.parameter)) {
                    const param = source.data.get(gauge.dataBinding.parameter);
                    gauge.targetValue = param.value;
                    gauge.currentValue = param.value;
                }
            }
        }

        this.performance.updateTime = performance.now() - startTime;
    }

    /**
     * Update physics for all gauges
     */
    updatePhysics(deltaTime) {
        let activeAnimations = 0;

        for (const [id, gauge] of this.gauges) {
            if (gauge.isActive) {
                gauge.updatePhysics(deltaTime);
                if (gauge.isAnimating) {
                    activeAnimations++;
                }
            }
        }

        this.performance.activeAnimations = activeAnimations;
    }

    /**
     * Update data bindings
     */
    updateDataBindings() {
        for (const [bindingId, binding] of this.dataBindings) {
            const source = this.dataSources.get(binding.sourceId);
            if (source && source.data && source.data.has(binding.parameterKey)) {
                const parameter = source.data.get(binding.parameterKey);
                if (parameter.value !== binding.lastValue) {
                    binding.updateCallback(parameter.value);
                    binding.lastValue = parameter.value;
                }
            }
        }
    }

    /**
     * Update performance statistics
     */
    updatePerformanceStats() {
        this.performance.totalGauges = this.gauges.size;
        this.performance.activeAnimations = Array.from(this.gauges.values())
            .filter(gauge => gauge.isAnimating).length;
        
        // Update data bindings
        this.updateDataBindings();
    }

    /**
     * Handle canvas click events
     */
    handleCanvasClick(event) {
        const rect = this.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        
        // Check if click hit any gauge
        for (const gauge of this.gauges.values()) {
            if (gauge.containsPoint(x, y)) {
                gauge.handleClick(x, y);
                this.emit('gaugeClicked', { gauge, x, y });
                break;
            }
        }
    }

    /**
     * Handle canvas mouse move events
     */
    handleCanvasMouseMove(event) {
        const rect = this.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        
        // Update hover states
        for (const gauge of this.gauges.values()) {
            const wasHovered = gauge.isHovered;
            gauge.isHovered = gauge.containsPoint(x, y);
            
            if (gauge.isHovered !== wasHovered) {
                this.emit(gauge.isHovered ? 'gaugeHoverEnter' : 'gaugeHoverLeave', { gauge, x, y });
            }
        }
    }

    /**
     * Handle canvas wheel events
     */
    handleCanvasWheel(event) {
        event.preventDefault();
        
        const rect = this.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        
        // Check if wheel event hits any gauge
        for (const gauge of this.gauges.values()) {
            if (gauge.containsPoint(x, y) && gauge.handleWheel) {
                gauge.handleWheel(event.deltaY, x, y);
                this.emit('gaugeWheel', { gauge, delta: event.deltaY, x, y });
                break;
            }
        }
    }

    /**
     * Handle window resize
     */
    handleWindowResize() {
        // Recalculate canvas size if needed
        if (this.config.responsive) {
            const newWidth = this.container.clientWidth;
            const newHeight = this.container.clientHeight;
            
            if (newWidth !== this.config.width || newHeight !== this.config.height) {
                this.resize(newWidth, newHeight);
            }
        }
    }

    /**
     * Handle visibility change
     */
    handleVisibilityChange() {
        if (document.hidden) {
            // Pause animation when tab is not visible
            if (this.animation.running && this.config.pauseOnHidden) {
                this.pause();
            }
        } else {
            // Resume animation when tab becomes visible
            if (!this.animation.running && this.wasPausedOnHidden) {
                this.resume();
            }
        }
    }

    /**
     * Resize canvas
     */
    resize(width, height) {
        this.config.width = width;
        this.config.height = height;
        
        this.canvas.width = width * this.config.pixelRatio;
        this.canvas.height = height * this.config.pixelRatio;
        this.canvas.style.width = width + 'px';
        this.canvas.style.height = height + 'px';
        
        this.ctx.scale(this.config.pixelRatio, this.config.pixelRatio);
        
        if (this.config.antiAliasing) {
            this.ctx.imageSmoothingEnabled = true;
            this.ctx.imageSmoothingQuality = 'high';
        }
        
        // Notify gauges of resize
        for (const gauge of this.gauges.values()) {
            if (gauge.onResize) {
                gauge.onResize(width, height);
            }
        }
        
        this.emit('canvasResized', { width, height });
    }

    /**
     * Pause simulation
     */
    pause() {
        if (this.animation.running) {
            this.wasPausedOnHidden = true;
            this.stop();
        }
    }

    /**
     * Resume simulation
     */
    resume() {
        if (!this.animation.running) {
            this.wasPausedOnHidden = false;
            this.start();
        }
    }

    /**
     * Get engine capabilities
     */
    getEngineCapabilities() {
        return {
            maxGauges: 50,
            supportedTypes: ['analog', 'digital', 'bar', 'hybrid'],
            renderingEngine: 'HTML5 Canvas',
            maxFrameRate: this.config.frameRate,
            antiAliasing: this.config.antiAliasing,
            responsive: this.config.responsive || false,
            interactivity: true,
            dataBinding: true,
            customTemplates: true
        };
    }

    /**
     * Export gauge configuration
     */
    exportConfiguration() {
        const config = {
            engine: {
                version: '2.6.0',
                timestamp: new Date().toISOString(),
                config: { ...this.config }
            },
            canvas: {
                width: this.config.width,
                height: this.config.height,
                backgroundColor: this.config.backgroundColor
            },
            gauges: [],
            dataSources: [],
            bindings: []
        };

        // Export gauges
        for (const [id, gauge] of this.gauges) {
            config.gauges.push({
                id,
                template: gauge.templateId,
                position: gauge.getPosition(),
                configuration: gauge.getConfiguration(),
                isActive: this.activeGauges.has(id)
            });
        }

        // Export data sources
        for (const [id, source] of this.dataSources) {
            config.dataSources.push({
                id,
                type: source.type,
                name: source.name,
                connected: source.connected,
                configuration: source
            });
        }

        // Export bindings
        for (const [bindingId, binding] of this.dataBindings) {
            config.bindings.push({
                id: bindingId,
                gaugeId: binding.gaugeId,
                sourceId: binding.sourceId,
                parameterKey: binding.parameterKey
            });
        }

        return config;
    }

    /**
     * Import gauge configuration
     */
    importConfiguration(config) {
        console.log('Importing gauge configuration...');
        
        // Validate configuration
        if (!config || !config.gauges || !Array.isArray(config.gauges)) {
            throw new Error('Invalid configuration: missing gauges array');
        }
        
        // Clear existing setup
        this.stop();
        this.gauges.clear();
        this.activeGauges.clear();
        this.dataBindings.clear();
        
        // Import gauges
        for (const gaugeConfig of config.gauges) {
            try {
                const gauge = this.createGauge(gaugeConfig.id, gaugeConfig.template, {
                    position: gaugeConfig.position,
                    ...gaugeConfig.configuration
                });
                
                if (!gaugeConfig.isActive) {
                    this.activeGauges.delete(gaugeConfig.id);
                }
            } catch (error) {
                console.error(`Failed to import gauge '${gaugeConfig.id}':`, error);
            }
        }

        // Import data bindings
        if (config.bindings) {
            for (const binding of config.bindings) {
                try {
                    this.bindGaugeData(binding.gaugeId, binding.sourceId, binding.parameterKey);
                } catch (error) {
                    console.error(`Failed to import binding '${binding.id}':`, error);
                }
            }
        }

        // Re-apply preserved gauge properties AFTER bindings (bindings may override values)
        for (const gaugeConfig of config.gauges) {
            const gauge = this.getGauge(gaugeConfig.id);
            if (gauge && gaugeConfig.configuration) {
                if (gaugeConfig.configuration.targetValue !== undefined) {
                    gauge.setTargetValue(gaugeConfig.configuration.targetValue);
                }
                if (gaugeConfig.configuration.rotation !== undefined) {
                    gauge.rotation = gaugeConfig.configuration.rotation;
                }
                if (gaugeConfig.configuration.scale !== undefined) {
                    gauge.scale = gaugeConfig.configuration.scale;
                }
            }
        }

        console.log(`Imported configuration with ${this.gauges.size} gauges and ${this.dataBindings.size} bindings`);
        this.emit('configurationImported', config);
    }

    /**
     * Event system
     */
    on(event, callback) {
        if (!this.events.has(event)) {
            this.events.set(event, []);
        }
        this.events.get(event).push(callback);
    }

    off(event, callback) {
        if (this.events.has(event)) {
            const callbacks = this.events.get(event);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    emit(event, data) {
        if (this.events.has(event)) {
            for (const callback of this.events.get(event)) {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`Error in event callback for '${event}':`, error);
                }
            }
        }

        // Also emit as DOM event
        if (typeof window !== 'undefined' && window.dispatchEvent) {
            window.dispatchEvent(new CustomEvent(`gaugeforge:simulation`, {
                detail: { event, data, timestamp: Date.now() }
            }));
        }
    }

    /**
     * Cleanup and destroy engine
     */
    destroy() {
        console.log('Destroying Gauge Simulation Engine...');
        
        this.stop();
        
        // Destroy all gauges
        for (const gauge of this.gauges.values()) {
            gauge.destroy();
        }
        this.gauges.clear();
        this.activeGauges.clear();
        
        // Clear data
        this.dataSources.clear();
        this.dataBindings.clear();
        this.events.clear();
        
        // Remove canvas
        if (this.canvas && this.canvas.parentNode) {
            this.canvas.parentNode.removeChild(this.canvas);
        }
        
        console.log('Gauge Simulation Engine destroyed');
    }
}

/**
 * Individual Gauge Instance
 */
class GaugeInstance {
    constructor(id, template, options = {}, templateKey = null) {
        this.id = id;
        this.templateId = templateKey || template.name || 'unknown';
        this.template = { ...template };
        this.options = { ...options };
        this.engine = null;
        
        // Data binding
        this.dataBinding = {
            sourceId: null,
            parameter: null
        };
        
        // Position and size
        this.position = {
            x: options.x || (options.position && options.position.x) || 100,
            y: options.y || (options.position && options.position.y) || 100
        };
        this.size = {
            width: options.width || template.size?.width || 200,
            height: options.height || template.size?.height || 200
        };
        
        // Value and range
        this.currentValue = options.value || 0;
        this.targetValue = options.targetValue || 0;
        this.minValue = template.range?.min || 0;
        this.maxValue = template.range?.max || 100;
        this.unit = template.unit || '';
        
        // Animation properties
        this.isAnimating = false;
        this.animationSpeed = options.animationSpeed || 0.1;
        this.momentum = 0;
        this.damping = options.damping || 0.9;
        this.inertia = options.inertia || 0.05;
        
        // Visual properties
        this.isVisible = options.visible !== false && options.isVisible !== false;
        this.isActive = options.active !== false && options.isActive !== false;
        this.isHovered = false;
        this.opacity = options.opacity || 1.0;
        this.rotation = options.rotation || 0;
        this.scale = options.scale || 1.0;
        
        // Physics simulation
        this.physics = {
            velocity: 0,
            acceleration: 0,
            mass: options.mass || 1.0,
            springConstant: options.springConstant || 0.2,
            dampingRatio: options.dampingRatio || 0.8
        };
        
        console.log(`Gauge instance '${id}' created`);
    }

    /**
     * Get/set velocity (proxy to physics.velocity)
     */
    get velocity() {
        return this.physics.velocity;
    }
    set velocity(val) {
        this.physics.velocity = val;
    }

    /**
     * Set engine reference
     */
    setEngine(engine) {
        this.engine = engine;
    }

    /**
     * Update gauge (called each frame)
     */
    update(deltaTime) {
        if (!this.isActive) return;
        this.updatePhysics(deltaTime);
    }

    /**
     * Set target value with clamping
     */
    setTargetValue(value) {
        this.targetValue = Math.max(this.minValue, Math.min(this.maxValue, value));
    }

    /**
     * Update physics simulation
     */
    updatePhysics(deltaTime) {
        // Apply damping to velocity always
        this.physics.velocity *= this.damping;

        // Physics-based animation
        if (this.currentValue !== this.targetValue) {
            this.isAnimating = true;
            
            const displacement = this.targetValue - this.currentValue;
            
            // Add spring contribution to velocity (small factor to not dominate damping)
            this.physics.velocity += displacement * this.animationSpeed * 0.01;
            
            // Move toward target using animation speed as interpolation factor
            this.currentValue += displacement * this.animationSpeed;
            
            // Stop animation when close enough
            if (Math.abs(this.targetValue - this.currentValue) < 0.01) {
                this.currentValue = this.targetValue;
                this.physics.velocity = 0;
                this.physics.acceleration = 0;
                this.isAnimating = false;
            }
        } else {
            this.isAnimating = false;
        }
    }

    /**
     * Render gauge (called each frame)
     */
    render(ctx) {
        if (!this.isVisible) return;

        try {
            ctx.save();
            
            // Apply transformations
            ctx.translate(this.position.x + this.size.width / 2, this.position.y + this.size.height / 2);
            ctx.rotate(this.rotation);
            ctx.scale(this.scale, this.scale);
            ctx.globalAlpha = this.opacity;
            
            // Render based on gauge type
            switch (this.template.type) {
                case 'analog':
                    this.renderAnalogGauge(ctx);
                    break;
                case 'digital':
                    this.renderDigitalGauge(ctx);
                    break;
                case 'bar':
                    this.renderBarGauge(ctx);
                    break;
                default:
                    this.renderDefaultGauge(ctx);
            }
            
            ctx.restore();
        } catch (error) {
            console.error(`Error rendering gauge '${this.id}':`, error);
            try { ctx.restore(); } catch (e) { /* ignore */ }
        }
    }

    /**
     * Render analog gauge
     */
    renderAnalogGauge(ctx) {
        const centerX = 0;
        const centerY = 0;
        const radius = Math.min(this.size.width, this.size.height) / 2 - 10;
        
        // Draw gauge face
        this.drawGaugeFace(ctx, centerX, centerY, radius);
        
        // Draw scale markings
        this.drawScale(ctx, centerX, centerY, radius);
        
        // Draw needle
        this.drawNeedle(ctx, centerX, centerY, radius);
        
        // Draw center cap
        this.drawCenterCap(ctx, centerX, centerY);
        
        // Draw value display
        if (this.template.showValue !== false) {
            this.drawValueDisplay(ctx, centerX, centerY + radius * 0.4);
        }
    }

    /**
     * Draw gauge face
     */
    drawGaugeFace(ctx, centerX, centerY, radius) {
        const face = this.template.face || {};
        
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        
        // Background
        if (face.backgroundColor) {
            if (face.backgroundColor.includes('gradient')) {
                // Handle gradient backgrounds
                const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
                gradient.addColorStop(0, '#2c3e50');
                gradient.addColorStop(1, '#34495e');
                ctx.fillStyle = gradient;
            } else {
                ctx.fillStyle = face.backgroundColor;
            }
        } else {
            ctx.fillStyle = '#000000';
        }
        ctx.fill();
        
        // Border
        if (face.borderWidth && face.borderWidth > 0) {
            ctx.strokeStyle = face.borderColor || '#ffffff';
            ctx.lineWidth = face.borderWidth;
            ctx.stroke();
        }
    }

    /**
     * Draw scale markings
     */
    drawScale(ctx, centerX, centerY, radius) {
        const face = this.template.face || {};
        const majorTicks = this.template.majorTicks || 8;
        const minorTicks = this.template.minorTicks || 2;
        
        const startAngle = -Math.PI * 0.75; // -135 degrees
        const endAngle = Math.PI * 0.75;    // 135 degrees
        const totalAngle = endAngle - startAngle;
        
        // Major tick marks
        ctx.strokeStyle = face.tickColor || '#ffffff';
        ctx.fillStyle = face.labelColor || '#ffffff';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        for (let i = 0; i <= majorTicks; i++) {
            const angle = startAngle + (i / majorTicks) * totalAngle;
            const value = this.minValue + (i / majorTicks) * (this.maxValue - this.minValue);
            
            // Tick mark
            const tickStart = radius * 0.85;
            const tickEnd = radius * 0.95;
            
            ctx.beginPath();
            ctx.lineWidth = 2;
            ctx.moveTo(
                centerX + Math.cos(angle) * tickStart,
                centerY + Math.sin(angle) * tickStart
            );
            ctx.lineTo(
                centerX + Math.cos(angle) * tickEnd,
                centerY + Math.sin(angle) * tickEnd
            );
            ctx.stroke();
            
            // Label
            const labelRadius = radius * 0.75;
            const labelX = centerX + Math.cos(angle) * labelRadius;
            const labelY = centerY + Math.sin(angle) * labelRadius;
            
            ctx.fillText(Math.round(value).toString(), labelX, labelY);
            
            // Minor tick marks
            if (i < majorTicks && minorTicks > 0) {
                for (let j = 1; j <= minorTicks; j++) {
                    const minorAngle = angle + (j / (minorTicks + 1)) * (totalAngle / majorTicks);
                    const minorTickStart = radius * 0.9;
                    const minorTickEnd = radius * 0.95;
                    
                    ctx.beginPath();
                    ctx.lineWidth = 1;
                    ctx.moveTo(
                        centerX + Math.cos(minorAngle) * minorTickStart,
                        centerY + Math.sin(minorAngle) * minorTickStart
                    );
                    ctx.lineTo(
                        centerX + Math.cos(minorAngle) * minorTickEnd,
                        centerY + Math.sin(minorAngle) * minorTickEnd
                    );
                    ctx.stroke();
                }
            }
        }
    }

    /**
     * Draw needle
     */
    drawNeedle(ctx, centerX, centerY, radius) {
        const needle = this.template.needle || {};
        const needleLength = radius * (needle.length || 0.8);
        
        // Calculate needle angle based on current value
        const valueRange = this.maxValue - this.minValue;
        const valueRatio = (this.currentValue - this.minValue) / valueRange;
        const startAngle = -Math.PI * 0.75;
        const totalAngle = Math.PI * 1.5;
        const needleAngle = startAngle + valueRatio * totalAngle;
        
        ctx.save();
        
        // Needle shadow
        ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
        ctx.shadowBlur = 3;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;
        
        // Draw needle
        ctx.beginPath();
        ctx.strokeStyle = needle.color || '#ff0000';
        ctx.lineWidth = needle.width || 3;
        ctx.lineCap = 'round';
        
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(
            centerX + Math.cos(needleAngle) * needleLength,
            centerY + Math.sin(needleAngle) * needleLength
        );
        ctx.stroke();
        
        // Add needle tip
        ctx.beginPath();
        ctx.fillStyle = needle.color || '#ff0000';
        ctx.arc(
            centerX + Math.cos(needleAngle) * needleLength,
            centerY + Math.sin(needleAngle) * needleLength,
            needle.width / 2 || 1.5,
            0, 2 * Math.PI
        );
        ctx.fill();
        
        ctx.restore();
    }

    /**
     * Draw center cap
     */
    drawCenterCap(ctx, centerX, centerY) {
        const needle = this.template.needle || {};
        const capSize = needle.centerSize || 8;
        
        ctx.beginPath();
        ctx.arc(centerX, centerY, capSize, 0, 2 * Math.PI);
        ctx.fillStyle = needle.centerColor || '#ffffff';
        ctx.fill();
        ctx.strokeStyle = needle.color || '#ff0000';
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    /**
     * Draw value display
     */
    drawValueDisplay(ctx, centerX, centerY) {
        const displayValue = this.currentValue.toFixed(this.template.precision || 0);
        const displayText = `${displayValue} ${this.unit}`.trim();
        
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // Background
        const textWidth = ctx.measureText(displayText).width;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(centerX - textWidth / 2 - 5, centerY - 10, textWidth + 10, 20);
        
        // Text
        ctx.fillStyle = '#ffffff';
        ctx.fillText(displayText, centerX, centerY);
    }

    /**
     * Render digital gauge
     */
    renderDigitalGauge(ctx) {
        const centerX = 0;
        const centerY = 0;
        
        // Background
        ctx.fillStyle = this.template.backgroundColor || '#000000';
        ctx.fillRect(
            -this.size.width / 2,
            -this.size.height / 2,
            this.size.width,
            this.size.height
        );
        
        // Border
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 2;
        ctx.strokeRect(
            -this.size.width / 2,
            -this.size.height / 2,
            this.size.width,
            this.size.height
        );
        
        // Value text
        const displayValue = this.currentValue.toFixed(this.template.precision || 1);
        const displayText = this.template.format ?
            this.template.format.replace('{value}', displayValue).replace('{unit}', this.unit) :
            `${displayValue} ${this.unit}`.trim();
        
        ctx.fillStyle = this.template.textColor || '#00ff00';
        ctx.font = `${this.template.fontSize || 24}px ${this.template.fontFamily || 'monospace'}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(displayText, centerX, centerY);
    }

    /**
     * Render bar gauge
     */
    renderBarGauge(ctx) {
        const centerX = 0;
        const centerY = 0;
        const isHorizontal = this.template.orientation === 'horizontal';
        
        // Background
        ctx.fillStyle = this.template.backgroundColor || '#333333';
        ctx.fillRect(
            -this.size.width / 2,
            -this.size.height / 2,
            this.size.width,
            this.size.height
        );
        
        // Border
        ctx.strokeStyle = '#666666';
        ctx.lineWidth = 1;
        ctx.strokeRect(
            -this.size.width / 2,
            -this.size.height / 2,
            this.size.width,
            this.size.height
        );
        
        // Fill bar
        const valueRatio = (this.currentValue - this.minValue) / (this.maxValue - this.minValue);
        const clampedRatio = Math.max(0, Math.min(1, valueRatio));
        
        // Determine fill color based on thresholds
        let fillColor = this.template.fillColor || '#2ecc71';
        if (this.template.criticalThreshold && this.currentValue >= this.template.criticalThreshold) {
            fillColor = this.template.criticalColor || '#e74c3c';
        } else if (this.template.warningThreshold && this.currentValue >= this.template.warningThreshold) {
            fillColor = this.template.warningColor || '#f39c12';
        }
        
        ctx.fillStyle = fillColor;
        
        if (isHorizontal) {
            const fillWidth = (this.size.width - 4) * clampedRatio;
            ctx.fillRect(-this.size.width / 2 + 2, -this.size.height / 2 + 2, fillWidth, this.size.height - 4);
        } else {
            const fillHeight = (this.size.height - 4) * clampedRatio;
            ctx.fillRect(-this.size.width / 2 + 2, this.size.height / 2 - 2 - fillHeight, this.size.width - 4, fillHeight);
        }
        
        // Value text
        if (this.template.showValue) {
            const displayValue = this.currentValue.toFixed(this.template.precision || 0);
            const displayText = `${displayValue} ${this.unit}`.trim();
            
            ctx.fillStyle = '#ffffff';
            ctx.font = '12px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(displayText, centerX, centerY);
        }
    }

    /**
     * Render default gauge (fallback)
     */
    renderDefaultGauge(ctx) {
        const centerX = 0;
        const centerY = 0;
        
        // Simple rectangle with value
        ctx.fillStyle = '#333333';
        ctx.fillRect(-this.size.width / 2, -this.size.height / 2, this.size.width, this.size.height);
        
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(-this.size.width / 2, -this.size.height / 2, this.size.width, this.size.height);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '16px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.currentValue.toFixed(1), centerX, centerY);
    }

    /**
     * Set gauge value with animation
     */
    setValue(value) {
        this.targetValue = Math.max(this.minValue, Math.min(this.maxValue, value));
    }

    /**
     * Set value range
     */
    setRange(min, max) {
        this.minValue = min;
        this.maxValue = max;
    }

    /**
     * Set unit
     */
    setUnit(unit) {
        this.unit = unit || '';
    }

    /**
     * Set position
     */
    setPosition(x, y) {
        this.position.x = x;
        this.position.y = y;
    }

    /**
     * Get position
     */
    getPosition() {
        return { ...this.position };
    }

    /**
     * Set size
     */
    setSize(width, height) {
        this.size.width = width;
        this.size.height = height;
    }

    /**
     * Check if point is within gauge bounds
     */
    containsPoint(x, y) {
        return x >= this.position.x &&
               x <= this.position.x + this.size.width &&
               y >= this.position.y &&
               y <= this.position.y + this.size.height;
    }

    /**
     * Handle click events
     */
    handleClick(x, y) {
        console.log(`Gauge '${this.id}' clicked at (${x}, ${y})`);
        // Override in subclasses for custom behavior
    }

    /**
     * Handle wheel events
     */
    handleWheel(delta, x, y) {
        // Example: adjust value with mouse wheel
        const adjustment = delta > 0 ? -1 : 1;
        const newValue = this.targetValue + adjustment;
        this.setValue(newValue);
    }

    /**
     * Get gauge configuration
     */
    getConfiguration() {
        return {
            templateId: this.templateId,
            value: this.currentValue,
            targetValue: this.targetValue,
            minValue: this.minValue,
            maxValue: this.maxValue,
            unit: this.unit,
            position: this.getPosition(),
            size: { ...this.size },
            animationSpeed: this.animationSpeed,
            damping: this.damping,
            isVisible: this.isVisible,
            isActive: this.isActive,
            opacity: this.opacity,
            rotation: this.rotation,
            scale: this.scale
        };
    }

    /**
     * Handle resize events
     */
    onResize(canvasWidth, canvasHeight) {
        // Adjust position/size if needed for responsive gauges
        // Override in subclasses for custom behavior
    }

    /**
     * Destroy gauge instance
     */
    destroy() {
        console.log(`Gauge instance '${this.id}' destroyed`);
        // Clean up any resources
        this.isActive = false;
        this.isVisible = false;
        this.engine = null;
    }
}

// Export for use in main application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GaugeSimulationEngine, GaugeInstance };
} else if (typeof window !== 'undefined') {
    window.GaugeSimulationEngine = GaugeSimulationEngine;
    window.GaugeInstance = GaugeInstance;
}