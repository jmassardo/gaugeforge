/**
 * Optimized Renderer - High-Performance Canvas and DOM Rendering
 * 
 * Provides optimized rendering capabilities for gauges and UI elements including:
 * - Efficient canvas rendering with caching
 * - Smooth 60fps animations
 * - View frustum culling
 * - Offscreen canvas optimization
 * - WebGL acceleration where available
 * 
 * @author GaugeForge Team
 * @version 1.0.0
 */

class OptimizedRenderer {
    constructor(canvas, options = {}) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.renderQueue = [];
        this.lastFrameTime = 0;
        this.frameCount = 0;
        this.currentFPS = 0;
        
        this.config = {
            targetFPS: options.targetFPS || 60,
            enableCaching: options.enableCaching !== false,
            enableFrustumCulling: options.enableFrustumCulling !== false,
            enableWebGL: options.enableWebGL !== false,
            maxRenderObjects: options.maxRenderObjects || 100,
            cacheThreshold: options.cacheThreshold || 50, // milliseconds
            ...options
        };
        
        this.frameTime = 1000 / this.config.targetFPS;
        this.renderBudget = this.frameTime * 0.8; // Use 80% of frame time for rendering
        
        // Caching system
        this.staticCanvas = null;
        this.staticCtx = null;
        this.gaugeTemplates = new Map();
        this.cachedElements = new Map();
        this.cacheStats = { hits: 0, misses: 0, creates: 0, invalidations: 0 };
        
        // Animation system
        this.animations = new Map();
        this.animationId = null;
        this.isRendering = false;
        
        // Performance tracking
        this.performance = {
            renderTime: 0,
            updateTime: 0,
            cacheHitRate: 0,
            objectsRendered: 0,
            objectsCulled: 0
        };
        
        // Viewport and culling
        this.viewport = {
            x: 0,
            y: 0,
            width: canvas.width,
            height: canvas.height
        };
        
        this.init();
    }
    
    /**
     * Initialize renderer
     */
    init() {
        this.setupOffscreenCanvases();
        this.setupWebGL();
        this.setupEventListeners();
        console.log('✅ OptimizedRenderer initialized');
    }
    
    /**
     * Setup offscreen canvases for caching
     */
    setupOffscreenCanvases() {
        if (!this.config.enableCaching) return;
        
        // Create offscreen canvas for static elements
        this.staticCanvas = document.createElement('canvas');
        this.staticCanvas.width = this.canvas.width;
        this.staticCanvas.height = this.canvas.height;
        this.staticCtx = this.staticCanvas.getContext('2d');
        
        console.log('📦 Offscreen canvases created');
    }
    
    /**
     * Setup WebGL context if available
     */
    setupWebGL() {
        if (!this.config.enableWebGL) return;
        
        try {
            this.webglCanvas = document.createElement('canvas');
            this.webglCanvas.width = this.canvas.width;
            this.webglCanvas.height = this.canvas.height;
            
            this.gl = this.webglCanvas.getContext('webgl') || 
                     this.webglCanvas.getContext('experimental-webgl');
            
            if (this.gl) {
                this.setupWebGLShaders();
                console.log('🎮 WebGL context initialized');
            }
        } catch (error) {
            console.warn('⚠️  WebGL not available:', error.message);
            this.gl = null;
        }
    }
    
    /**
     * Setup WebGL shaders
     */
    setupWebGLShaders() {
        if (!this.gl) return;
        
        // Vertex shader
        const vertexShaderSource = `
            attribute vec2 a_position;
            attribute vec2 a_texCoord;
            uniform vec2 u_resolution;
            varying vec2 v_texCoord;
            
            void main() {
                vec2 zeroToOne = a_position / u_resolution;
                vec2 zeroToTwo = zeroToOne * 2.0;
                vec2 clipSpace = zeroToTwo - 1.0;
                gl_Position = vec4(clipSpace * vec2(1, -1), 0, 1);
                v_texCoord = a_texCoord;
            }
        `;
        
        // Fragment shader
        const fragmentShaderSource = `
            precision mediump float;
            uniform sampler2D u_texture;
            varying vec2 v_texCoord;
            
            void main() {
                gl_FragColor = texture2D(u_texture, v_texCoord);
            }
        `;
        
        this.shaderProgram = this.createWebGLProgram(vertexShaderSource, fragmentShaderSource);
        
        if (this.shaderProgram) {
            this.gl.useProgram(this.shaderProgram);
            console.log('🎨 WebGL shaders compiled');
        }
    }
    
    /**
     * Create WebGL shader program
     */
    createWebGLProgram(vertexSource, fragmentSource) {
        const gl = this.gl;
        
        const vertexShader = this.createShader(gl.VERTEX_SHADER, vertexSource);
        const fragmentShader = this.createShader(gl.FRAGMENT_SHADER, fragmentSource);
        
        if (!vertexShader || !fragmentShader) return null;
        
        const program = gl.createProgram();
        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragmentShader);
        gl.linkProgram(program);
        
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.error('WebGL program link error:', gl.getProgramInfoLog(program));
            return null;
        }
        
        return program;
    }
    
    /**
     * Create WebGL shader
     */
    createShader(type, source) {
        const gl = this.gl;
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error('WebGL shader compile error:', gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }
        
        return shader;
    }
    
    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Handle canvas resize
        const resizeObserver = new ResizeObserver(entries => {
            for (const entry of entries) {
                if (entry.target === this.canvas) {
                    this.handleResize();
                }
            }
        });
        resizeObserver.observe(this.canvas);
        
        // Handle visibility changes
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.pauseRendering();
            } else {
                this.resumeRendering();
            }
        });
    }
    
    /**
     * Handle canvas resize
     */
    handleResize() {
        this.viewport.width = this.canvas.width;
        this.viewport.height = this.canvas.height;
        
        // Resize offscreen canvases
        if (this.staticCanvas) {
            this.staticCanvas.width = this.canvas.width;
            this.staticCanvas.height = this.canvas.height;
        }
        
        if (this.webglCanvas) {
            this.webglCanvas.width = this.canvas.width;
            this.webglCanvas.height = this.canvas.height;
            
            if (this.gl) {
                this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
            }
        }
        
        // Invalidate cached elements that depend on size
        this.invalidateCache(['background', 'static-elements']);
        
        console.log(`📐 Canvas resized to ${this.canvas.width}x${this.canvas.height}`);
    }
    
    /**
     * Start render loop
     */
    startRenderLoop() {
        if (this.isRendering) return;
        
        this.isRendering = true;
        this.lastFrameTime = performance.now();
        
        const renderFrame = (currentTime) => {
            if (!this.isRendering) return;
            
            const deltaTime = currentTime - this.lastFrameTime;
            
            if (deltaTime >= this.frameTime) {
                const startTime = performance.now();
                
                this.updateAnimations(deltaTime);
                this.renderFrame(deltaTime);
                
                const endTime = performance.now();
                this.performance.renderTime = endTime - startTime;
                this.updateFPS(currentTime);
                
                this.lastFrameTime = currentTime;
            }
            
            this.animationId = requestAnimationFrame(renderFrame);
        };
        
        this.animationId = requestAnimationFrame(renderFrame);
        console.log('🎬 Render loop started');
    }
    
    /**
     * Stop render loop
     */
    stopRenderLoop() {
        this.isRendering = false;
        
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        
        console.log('⏹️  Render loop stopped');
    }
    
    /**
     * Pause rendering (for performance)
     */
    pauseRendering() {
        this.stopRenderLoop();
        console.log('⏸️  Rendering paused');
    }
    
    /**
     * Resume rendering
     */
    resumeRendering() {
        this.startRenderLoop();
        console.log('▶️  Rendering resumed');
    }
    
    /**
     * Update FPS counter
     */
    updateFPS(currentTime) {
        this.frameCount++;
        
        if (!this.lastFPSUpdate) {
            this.lastFPSUpdate = currentTime;
        }
        
        if (currentTime - this.lastFPSUpdate >= 1000) {
            this.currentFPS = this.frameCount;
            this.frameCount = 0;
            this.lastFPSUpdate = currentTime;
        }
    }
    
    /**
     * Render a single frame
     */
    renderFrame(deltaTime) {
        const startTime = performance.now();
        
        // Clear canvas
        this.clearCanvas();
        
        // Render static elements (cached)
        this.renderStaticElements();
        
        // Render dynamic elements
        this.renderDynamicElements(deltaTime);
        
        // Process render queue
        this.processRenderQueue();
        
        // Update performance metrics
        const endTime = performance.now();
        this.performance.renderTime = endTime - startTime;
        this.performance.objectsRendered = this.renderQueue.length;
        
        // Clear render queue for next frame
        this.renderQueue = [];
    }
    
    /**
     * Clear canvas
     */
    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
    
    /**
     * Render static elements (cached)
     */
    renderStaticElements() {
        if (!this.config.enableCaching || !this.staticCanvas) return;
        
        const cacheKey = 'static-background';
        
        if (!this.cachedElements.has(cacheKey)) {
            this.renderStaticBackground();
            this.cacheStats.creates++;
        } else {
            this.cacheStats.hits++;
        }
        
        // Draw cached static elements
        this.ctx.drawImage(this.staticCanvas, 0, 0);
    }
    
    /**
     * Render static background elements
     */
    renderStaticBackground() {
        if (!this.staticCtx) return;
        
        // Clear static canvas
        this.staticCtx.clearRect(0, 0, this.staticCanvas.width, this.staticCanvas.height);
        
        // Render grid if enabled
        this.renderGrid(this.staticCtx);
        
        // Cache the result
        this.cachedElements.set('static-background', {
            timestamp: Date.now(),
            size: this.staticCanvas.width * this.staticCanvas.height * 4 // RGBA
        });
    }
    
    /**
     * Render grid background
     */
    renderGrid(ctx) {
        const gridSize = 50;
        const width = ctx.canvas.width;
        const height = ctx.canvas.height;
        
        ctx.strokeStyle = '#f0f0f0';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        
        // Vertical lines
        for (let x = 0; x <= width; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
        }
        
        // Horizontal lines
        for (let y = 0; y <= height; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }
        
        ctx.setLineDash([]);
    }
    
    /**
     * Render dynamic elements
     */
    renderDynamicElements(deltaTime) {
        // This would be implemented by specific gauge types
        // For now, we'll just process any queued render operations
    }
    
    /**
     * Process render queue
     */
    processRenderQueue() {
        const startTime = performance.now();
        let objectsRendered = 0;
        let objectsCulled = 0;
        
        for (const renderOp of this.renderQueue) {
            // Check if we're running out of frame budget
            if (performance.now() - startTime > this.renderBudget) {
                console.warn('⚠️  Render budget exceeded, dropping remaining operations');
                break;
            }
            
            // Frustum culling
            if (this.config.enableFrustumCulling && !this.isInViewport(renderOp)) {
                objectsCulled++;
                continue;
            }
            
            // Execute render operation
            try {
                this.executeRenderOperation(renderOp);
                objectsRendered++;
            } catch (error) {
                console.error('Render operation failed:', error);
            }
        }
        
        this.performance.objectsRendered = objectsRendered;
        this.performance.objectsCulled = objectsCulled;
    }
    
    /**
     * Check if object is in viewport (frustum culling)
     */
    isInViewport(renderOp) {
        if (!renderOp.bounds) return true; // No bounds info, assume visible
        
        const { x, y, width, height } = renderOp.bounds;
        const vp = this.viewport;
        
        return !(x + width < vp.x || 
                x > vp.x + vp.width ||
                y + height < vp.y ||
                y > vp.y + vp.height);
    }
    
    /**
     * Execute render operation
     */
    executeRenderOperation(renderOp) {
        switch (renderOp.type) {
            case 'gauge':
                this.renderGauge(renderOp);
                break;
            case 'text':
                this.renderText(renderOp);
                break;
            case 'shape':
                this.renderShape(renderOp);
                break;
            default:
                console.warn('Unknown render operation type:', renderOp.type);
        }
    }
    
    /**
     * Render gauge with caching
     */
    renderGauge(renderOp) {
        const { gauge, x, y } = renderOp;
        const cacheKey = `gauge_${gauge.type}_${gauge.size}`;
        
        // Check if we have a cached template
        if (!this.gaugeTemplates.has(cacheKey)) {
            this.prerenderGaugeTemplate(gauge, cacheKey);
            this.cacheStats.creates++;
        } else {
            this.cacheStats.hits++;
        }
        
        // Get cached template
        const template = this.gaugeTemplates.get(cacheKey);
        
        // Draw cached template
        this.ctx.drawImage(template.canvas, x, y);
        
        // Render dynamic elements (needle, value display)
        this.renderGaugeDynamic(gauge, x, y);
    }
    
    /**
     * Pre-render gauge template to cache
     */
    prerenderGaugeTemplate(gauge, cacheKey) {
        const templateCanvas = document.createElement('canvas');
        templateCanvas.width = gauge.size || 200;
        templateCanvas.height = gauge.size || 200;
        const templateCtx = templateCanvas.getContext('2d');
        
        // Render static gauge elements
        this.renderGaugeFace(templateCtx, gauge);
        this.renderGaugeMarkings(templateCtx, gauge);
        this.renderGaugeLabels(templateCtx, gauge);
        
        // Cache the template
        this.gaugeTemplates.set(cacheKey, {
            canvas: templateCanvas,
            timestamp: Date.now(),
            size: templateCanvas.width * templateCanvas.height * 4
        });
    }
    
    /**
     * Render gauge face
     */
    renderGaugeFace(ctx, gauge) {
        const centerX = ctx.canvas.width / 2;
        const centerY = ctx.canvas.height / 2;
        const radius = Math.min(centerX, centerY) - 10;
        
        // Outer circle
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        ctx.fillStyle = gauge.backgroundColor || '#ffffff';
        ctx.fill();
        ctx.strokeStyle = gauge.borderColor || '#333333';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // Inner circle
        ctx.beginPath();
        ctx.arc(centerX, centerY, 10, 0, 2 * Math.PI);
        ctx.fillStyle = '#333333';
        ctx.fill();
    }
    
    /**
     * Render gauge markings
     */
    renderGaugeMarkings(ctx, gauge) {
        const centerX = ctx.canvas.width / 2;
        const centerY = ctx.canvas.height / 2;
        const radius = Math.min(centerX, centerY) - 10;
        
        const startAngle = gauge.startAngle || -Math.PI * 0.75;
        const endAngle = gauge.endAngle || Math.PI * 0.75;
        const range = endAngle - startAngle;
        const divisions = gauge.divisions || 10;
        
        ctx.strokeStyle = gauge.markingColor || '#333333';
        ctx.lineWidth = 1;
        
        for (let i = 0; i <= divisions; i++) {
            const angle = startAngle + (range * i / divisions);
            const isMainTick = i % 2 === 0;
            const tickLength = isMainTick ? 15 : 8;
            
            const x1 = centerX + (radius - tickLength) * Math.cos(angle);
            const y1 = centerY + (radius - tickLength) * Math.sin(angle);
            const x2 = centerX + radius * Math.cos(angle);
            const y2 = centerY + radius * Math.sin(angle);
            
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
        }
    }
    
    /**
     * Render gauge labels
     */
    renderGaugeLabels(ctx, gauge) {
        const centerX = ctx.canvas.width / 2;
        const centerY = ctx.canvas.height / 2;
        const radius = Math.min(centerX, centerY) - 30;
        
        const startAngle = gauge.startAngle || -Math.PI * 0.75;
        const endAngle = gauge.endAngle || Math.PI * 0.75;
        const range = endAngle - startAngle;
        const min = gauge.min || 0;
        const max = gauge.max || 100;
        const valueRange = max - min;
        const divisions = gauge.divisions || 10;
        
        ctx.fillStyle = gauge.textColor || '#333333';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        for (let i = 0; i <= divisions; i += 2) {
            const angle = startAngle + (range * i / divisions);
            const value = min + (valueRange * i / divisions);
            
            const x = centerX + radius * Math.cos(angle);
            const y = centerY + radius * Math.sin(angle);
            
            ctx.fillText(Math.round(value).toString(), x, y);
        }
        
        // Gauge title
        if (gauge.title) {
            ctx.font = 'bold 14px Arial';
            ctx.fillText(gauge.title, centerX, centerY + 40);
        }
    }
    
    /**
     * Render dynamic gauge elements (needle, current value)
     */
    renderGaugeDynamic(gauge, x, y) {
        const centerX = x + (gauge.size || 200) / 2;
        const centerY = y + (gauge.size || 200) / 2;
        const radius = Math.min(gauge.size || 200, gauge.size || 200) / 2 - 20;
        
        // Calculate needle angle
        const min = gauge.min || 0;
        const max = gauge.max || 100;
        const value = Math.max(min, Math.min(max, gauge.currentValue || 0));
        const valuePercent = (value - min) / (max - min);
        
        const startAngle = gauge.startAngle || -Math.PI * 0.75;
        const endAngle = gauge.endAngle || Math.PI * 0.75;
        const needleAngle = startAngle + (endAngle - startAngle) * valuePercent;
        
        // Render needle
        this.ctx.strokeStyle = gauge.needleColor || '#cc0000';
        this.ctx.lineWidth = 3;
        this.ctx.lineCap = 'round';
        
        this.ctx.beginPath();
        this.ctx.moveTo(centerX, centerY);
        this.ctx.lineTo(
            centerX + (radius - 10) * Math.cos(needleAngle),
            centerY + (radius - 10) * Math.sin(needleAngle)
        );
        this.ctx.stroke();
        
        // Current value display
        if (gauge.showValue !== false) {
            this.ctx.fillStyle = gauge.valueColor || '#333333';
            this.ctx.font = 'bold 16px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(
                value.toFixed(gauge.precision || 0), 
                centerX, 
                centerY - 25
            );
            
            // Units
            if (gauge.units) {
                this.ctx.font = '12px Arial';
                this.ctx.fillText(gauge.units, centerX, centerY - 10);
            }
        }
    }
    
    /**
     * Render text
     */
    renderText(renderOp) {
        const { text, x, y, font, color, align } = renderOp;
        
        this.ctx.fillStyle = color || '#333333';
        this.ctx.font = font || '12px Arial';
        this.ctx.textAlign = align || 'left';
        this.ctx.fillText(text, x, y);
    }
    
    /**
     * Render shape
     */
    renderShape(renderOp) {
        const { shape, x, y, width, height, color } = renderOp;
        
        this.ctx.fillStyle = color || '#cccccc';
        
        switch (shape) {
            case 'rectangle':
                this.ctx.fillRect(x, y, width, height);
                break;
            case 'circle':
                this.ctx.beginPath();
                this.ctx.arc(x, y, width / 2, 0, 2 * Math.PI);
                this.ctx.fill();
                break;
        }
    }
    
    /**
     * Add render operation to queue
     */
    addRenderOperation(renderOp) {
        if (this.renderQueue.length >= this.config.maxRenderObjects) {
            console.warn('⚠️  Render queue full, dropping operation');
            return false;
        }
        
        this.renderQueue.push(renderOp);
        return true;
    }
    
    /**
     * Update animations
     */
    updateAnimations(deltaTime) {
        const startTime = performance.now();
        
        this.animations.forEach((animation, id) => {
            if (animation.active) {
                animation.update(deltaTime);
                
                if (animation.completed) {
                    this.animations.delete(id);
                }
            }
        });
        
        this.performance.updateTime = performance.now() - startTime;
    }
    
    /**
     * Add animation
     */
    addAnimation(id, animation) {
        this.animations.set(id, animation);
    }
    
    /**
     * Remove animation
     */
    removeAnimation(id) {
        this.animations.delete(id);
    }
    
    /**
     * Invalidate cache
     */
    invalidateCache(keys = []) {
        if (keys.length === 0) {
            // Invalidate all cache
            this.cachedElements.clear();
            this.gaugeTemplates.clear();
            this.cacheStats.invalidations++;
        } else {
            // Invalidate specific keys
            keys.forEach(key => {
                if (this.cachedElements.has(key)) {
                    this.cachedElements.delete(key);
                    this.cacheStats.invalidations++;
                }
                
                // Handle wildcard patterns
                if (key.includes('*')) {
                    const pattern = key.replace('*', '.*');
                    const regex = new RegExp(pattern);
                    
                    this.cachedElements.forEach((value, cacheKey) => {
                        if (regex.test(cacheKey)) {
                            this.cachedElements.delete(cacheKey);
                            this.cacheStats.invalidations++;
                        }
                    });
                }
            });
        }
        
        console.log(`🗑️  Cache invalidated: ${keys.join(', ') || 'all'}`);
    }
    
    /**
     * Get performance statistics
     */
    getPerformanceStats() {
        this.performance.cacheHitRate = this.cacheStats.hits + this.cacheStats.misses > 0 ?
            this.cacheStats.hits / (this.cacheStats.hits + this.cacheStats.misses) : 0;
            
        return {
            ...this.performance,
            currentFPS: this.currentFPS,
            targetFPS: this.config.targetFPS,
            cacheStats: { ...this.cacheStats },
            memoryUsage: this.calculateCacheMemoryUsage(),
            activeAnimations: this.animations.size
        };
    }
    
    /**
     * Calculate cache memory usage
     */
    calculateCacheMemoryUsage() {
        let totalSize = 0;
        
        this.cachedElements.forEach(cache => {
            totalSize += cache.size || 0;
        });
        
        this.gaugeTemplates.forEach(template => {
            totalSize += template.size || 0;
        });
        
        return Math.round(totalSize / 1024 / 1024 * 100) / 100; // MB
    }
    
    /**
     * Cleanup old cache entries
     */
    cleanupCache(maxAge = 300000) { // 5 minutes default
        const now = Date.now();
        let cleaned = 0;
        
        this.cachedElements.forEach((cache, key) => {
            if (now - cache.timestamp > maxAge) {
                this.cachedElements.delete(key);
                cleaned++;
            }
        });
        
        this.gaugeTemplates.forEach((template, key) => {
            if (now - template.timestamp > maxAge) {
                this.gaugeTemplates.delete(key);
                cleaned++;
            }
        });
        
        if (cleaned > 0) {
            console.log(`🧹 Cleaned ${cleaned} old cache entries`);
        }
        
        return cleaned;
    }
    
    /**
     * Destroy renderer and cleanup resources
     */
    destroy() {
        this.stopRenderLoop();
        
        // Clear caches
        this.cachedElements.clear();
        this.gaugeTemplates.clear();
        this.animations.clear();
        
        // Clean up WebGL resources
        if (this.gl && this.shaderProgram) {
            this.gl.deleteProgram(this.shaderProgram);
        }
        
        console.log('🗑️  OptimizedRenderer destroyed');
    }
}

// Export for both Node.js and browser environments
if (typeof module !== 'undefined' && module.exports) {
    module.exports = OptimizedRenderer;
}
if (typeof window !== 'undefined') {
    window.OptimizedRenderer = OptimizedRenderer;
}