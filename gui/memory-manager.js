/**
 * Memory Manager - Advanced Memory Management and Leak Detection
 * 
 * Provides comprehensive memory management for the GaugeForge application including:
 * - Memory leak detection and prevention
 * - Object pooling for frequently created objects
 * - Garbage collection optimization
 * - Memory usage monitoring and alerting
 * - Efficient data structures
 * 
 * @author GaugeForge Team
 * @version 1.0.0
 */

class MemoryManager {
    constructor(options = {}) {
        this.objectPools = new Map();
        this.memoryStats = {
            heapUsed: 0,
            heapTotal: 0,
            external: 0,
            rss: 0,
            arrayBuffers: 0
        };
        
        this.config = {
            maxMemoryMB: options.maxMemoryMB || 512,
            gcThresholdMB: options.gcThresholdMB || 400,
            monitoringInterval: options.monitoringInterval || 30000,
            historyRetention: options.historyRetention || 300, // 5 minutes
            poolCleanupInterval: options.poolCleanupInterval || 120000, // 2 minutes
            alertThresholds: {
                warning: options.warningThresholdMB || 350,
                critical: options.criticalThresholdMB || 450
            },
            ...options
        };
        
        // Memory usage history
        this.memoryHistory = [];
        this.growthTracker = {
            samples: [],
            lastGrowthAlert: 0
        };
        
        // Object pools configuration
        this.poolConfigs = new Map([
            ['gauge-data', { maxSize: 1000, cleanupThreshold: 0.8 }],
            ['pid-response', { maxSize: 500, cleanupThreshold: 0.7 }],
            ['chart-points', { maxSize: 2000, cleanupThreshold: 0.9 }],
            ['event-objects', { maxSize: 200, cleanupThreshold: 0.6 }],
            ['dom-elements', { maxSize: 100, cleanupThreshold: 0.5 }]
        ]);
        
        // Event callbacks
        this.callbacks = new Map();
        
        // Intervals
        this.intervals = {
            monitoring: null,
            cleanup: null
        };
        
        // Performance counters
        this.counters = {
            poolHits: 0,
            poolMisses: 0,
            gcForced: 0,
            leaksDetected: 0
        };
        
        this.init();
    }
    
    /**
     * Initialize memory manager
     */
    init() {
        this.initializeObjectPools();
        this.startMemoryMonitoring();
        this.setupGlobalErrorHandling();
        console.log('✅ MemoryManager initialized');
    }
    
    /**
     * Initialize object pools
     */
    initializeObjectPools() {
        this.poolConfigs.forEach((config, poolName) => {
            this.objectPools.set(poolName, {
                objects: [],
                maxSize: config.maxSize,
                cleanupThreshold: config.cleanupThreshold,
                hits: 0,
                misses: 0,
                created: 0,
                cleaned: 0
            });
        });
        
        console.log(`📦 Initialized ${this.objectPools.size} object pools`);
    }
    
    /**
     * Start memory monitoring
     */
    startMemoryMonitoring() {
        // Main memory monitoring
        this.intervals.monitoring = setInterval(() => {
            this.collectMemoryStats();
            this.detectMemoryLeaks();
            this.manageGarbageCollection();
        }, this.config.monitoringInterval);
        
        // Pool cleanup
        this.intervals.cleanup = setInterval(() => {
            this.cleanupObjectPools();
        }, this.config.poolCleanupInterval);
        
        console.log('🔍 Memory monitoring started');
    }
    
    /**
     * Stop memory monitoring
     */
    stopMemoryMonitoring() {
        Object.values(this.intervals).forEach(interval => {
            if (interval) clearInterval(interval);
        });
        console.log('⏹️  Memory monitoring stopped');
    }
    
    /**
     * Collect memory statistics
     */
    collectMemoryStats() {
        try {
            // Browser environment
            if (typeof window !== 'undefined' && window.performance && window.performance.memory) {
                const memory = window.performance.memory;
                this.memoryStats = {
                    heapUsed: memory.usedJSHeapSize,
                    heapTotal: memory.totalJSHeapSize,
                    heapLimit: memory.jsHeapSizeLimit,
                    external: 0,
                    rss: 0,
                    arrayBuffers: 0
                };
            }
            // Node.js environment
            else if (typeof process !== 'undefined' && process.memoryUsage) {
                const memory = process.memoryUsage();
                this.memoryStats = {
                    heapUsed: memory.heapUsed,
                    heapTotal: memory.heapTotal,
                    external: memory.external,
                    rss: memory.rss,
                    arrayBuffers: memory.arrayBuffers || 0
                };
            }
            
            // Add to history
            const timestamp = Date.now();
            this.memoryHistory.push({
                timestamp,
                ...this.memoryStats
            });
            
            // Limit history size
            const cutoff = timestamp - (this.config.historyRetention * 1000);
            this.memoryHistory = this.memoryHistory.filter(entry => entry.timestamp >= cutoff);
            
            // Trigger callbacks
            this.triggerCallback('stats-updated', this.memoryStats);
            
        } catch (error) {
            console.warn('⚠️  Could not collect memory stats:', error.message);
        }
    }
    
    /**
     * Detect memory leaks
     */
    detectMemoryLeaks() {
        const heapUsedMB = this.memoryStats.heapUsed / 1024 / 1024;
        
        // Check absolute memory usage
        if (heapUsedMB > this.config.alertThresholds.critical) {
            this.triggerMemoryAlert('critical', `Critical memory usage: ${heapUsedMB.toFixed(2)}MB`);
            this.analyzeMemoryUsage();
        } else if (heapUsedMB > this.config.alertThresholds.warning) {
            this.triggerMemoryAlert('warning', `High memory usage: ${heapUsedMB.toFixed(2)}MB`);
        }
        
        // Track memory growth over time
        this.trackMemoryGrowth(heapUsedMB);
        
        // Check for abnormal growth patterns
        this.checkGrowthPatterns();
    }
    
    /**
     * Track memory growth over time
     */
    trackMemoryGrowth(currentMB) {
        const now = Date.now();
        this.growthTracker.samples.push({ timestamp: now, memory: currentMB });
        
        // Keep only recent samples (last 10 minutes)
        const cutoff = now - 600000;
        this.growthTracker.samples = this.growthTracker.samples.filter(s => s.timestamp >= cutoff);
        
        // Analyze growth trend
        if (this.growthTracker.samples.length >= 10) {
            const growthRate = this.calculateGrowthRate();
            
            if (growthRate > 5 && (now - this.growthTracker.lastGrowthAlert) > 300000) { // 5MB/min growth
                this.triggerMemoryAlert('warning', `High memory growth rate: ${growthRate.toFixed(2)}MB/min`);
                this.growthTracker.lastGrowthAlert = now;
                this.counters.leaksDetected++;
            }
        }
    }
    
    /**
     * Calculate memory growth rate (MB per minute)
     */
    calculateGrowthRate() {
        const samples = this.growthTracker.samples;
        if (samples.length < 2) return 0;
        
        const recent = samples.slice(-5); // Last 5 samples
        const timeSpan = recent[recent.length - 1].timestamp - recent[0].timestamp;
        const memoryDiff = recent[recent.length - 1].memory - recent[0].memory;
        
        if (timeSpan === 0) return 0;
        return (memoryDiff / timeSpan) * 60000; // Convert to MB per minute
    }
    
    /**
     * Check for abnormal growth patterns
     */
    checkGrowthPatterns() {
        if (this.memoryHistory.length < 5) return;
        
        const recent = this.memoryHistory.slice(-5);
        const oldestHeap = recent[0].heapUsed / 1024 / 1024;
        const newestHeap = recent[recent.length - 1].heapUsed / 1024 / 1024;
        
        // Check for steady increase without decreases (potential leak)
        let steadyIncrease = true;
        for (let i = 1; i < recent.length; i++) {
            if (recent[i].heapUsed < recent[i - 1].heapUsed) {
                steadyIncrease = false;
                break;
            }
        }
        
        if (steadyIncrease && (newestHeap - oldestHeap) > 50) {
            this.triggerMemoryAlert('warning', 'Potential memory leak detected: steady memory increase without cleanup');
        }
    }
    
    /**
     * Manage garbage collection
     */
    manageGarbageCollection() {
        const heapUsedMB = this.memoryStats.heapUsed / 1024 / 1024;
        
        if (heapUsedMB > this.config.gcThresholdMB) {
            // Try to force garbage collection if available
            if (typeof global !== 'undefined' && global.gc) {
                console.log('🗑️  Forcing garbage collection');
                global.gc();
                this.counters.gcForced++;
            } else if (typeof window !== 'undefined' && window.gc) {
                console.log('🗑️  Forcing garbage collection');
                window.gc();
                this.counters.gcForced++;
            } else {
                console.warn('⚠️  Cannot force garbage collection - not available');
            }
            
            // Cleanup object pools more aggressively
            this.cleanupObjectPools(true);
            
            this.triggerCallback('gc-triggered', { heapUsedMB, forced: true });
        }
    }
    
    /**
     * Analyze memory usage patterns
     */
    analyzeMemoryUsage() {
        const analysis = {
            timestamp: Date.now(),
            currentUsage: this.memoryStats.heapUsed / 1024 / 1024,
            poolUsage: this.getPoolUsageStats(),
            growthRate: this.calculateGrowthRate(),
            recommendations: []
        };
        
        // Generate recommendations
        if (analysis.currentUsage > 300) {
            analysis.recommendations.push('Consider reducing the number of active gauges');
            analysis.recommendations.push('Clear unused configuration data');
        }
        
        if (analysis.growthRate > 3) {
            analysis.recommendations.push('Check for event listener leaks');
            analysis.recommendations.push('Review DOM element cleanup');
        }
        
        const poolStats = analysis.poolUsage;
        Object.entries(poolStats).forEach(([poolName, stats]) => {
            if (stats.efficiency < 0.5) {
                analysis.recommendations.push(`Optimize ${poolName} object pool usage`);
            }
        });
        
        this.triggerCallback('memory-analysis', analysis);
        return analysis;
    }
    
    /**
     * Get pooled object from specified pool
     */
    getPooledObject(poolName, createFn) {
        const pool = this.objectPools.get(poolName);
        if (!pool) {
            console.warn(`⚠️  Object pool '${poolName}' not found`);
            this.counters.poolMisses++;
            return createFn ? createFn() : {};
        }
        
        if (pool.objects.length > 0) {
            const obj = pool.objects.pop();
            pool.hits++;
            this.counters.poolHits++;
            this.resetObject(obj);
            return obj;
        } else {
            pool.misses++;
            pool.created++;
            this.counters.poolMisses++;
            return createFn ? createFn() : {};
        }
    }
    
    /**
     * Release object back to pool
     */
    releasePooledObject(poolName, obj) {
        const pool = this.objectPools.get(poolName);
        if (!pool) {
            console.warn(`⚠️  Object pool '${poolName}' not found`);
            return false;
        }
        
        if (pool.objects.length < pool.maxSize) {
            this.resetObject(obj);
            pool.objects.push(obj);
            return true;
        } else {
            // Pool is full, object will be garbage collected
            return false;
        }
    }
    
    /**
     * Reset object to clean state
     */
    resetObject(obj) {
        if (!obj || typeof obj !== 'object') return;
        
        // Clear common properties
        const keysToReset = ['data', 'value', 'timestamp', 'id', 'cached', 'dirty'];
        keysToReset.forEach(key => {
            if (key in obj) {
                delete obj[key];
            }
        });
        
        // Clear arrays
        Object.keys(obj).forEach(key => {
            if (Array.isArray(obj[key])) {
                obj[key].length = 0;
            }
        });
    }
    
    /**
     * Cleanup object pools
     */
    cleanupObjectPools(aggressive = false) {
        let totalCleaned = 0;
        
        this.objectPools.forEach((pool, poolName) => {
            const targetSize = aggressive ? 
                Math.floor(pool.maxSize * 0.2) : 
                Math.floor(pool.maxSize * pool.cleanupThreshold);
            
            if (pool.objects.length > targetSize) {
                const toRemove = pool.objects.length - targetSize;
                pool.objects.splice(0, toRemove);
                pool.cleaned += toRemove;
                totalCleaned += toRemove;
            }
        });
        
        if (totalCleaned > 0) {
            console.log(`🧹 Cleaned ${totalCleaned} objects from pools`);
            this.triggerCallback('pools-cleaned', { totalCleaned, aggressive });
        }
    }
    
    /**
     * Get pool usage statistics
     */
    getPoolUsageStats() {
        const stats = {};
        
        this.objectPools.forEach((pool, poolName) => {
            const totalRequests = pool.hits + pool.misses;
            stats[poolName] = {
                size: pool.objects.length,
                maxSize: pool.maxSize,
                utilization: pool.objects.length / pool.maxSize,
                hits: pool.hits,
                misses: pool.misses,
                efficiency: totalRequests > 0 ? pool.hits / totalRequests : 0,
                created: pool.created,
                cleaned: pool.cleaned
            };
        });
        
        return stats;
    }
    
    /**
     * Setup global error handling for memory issues
     */
    setupGlobalErrorHandling() {
        if (typeof window !== 'undefined') {
            window.addEventListener('error', (event) => {
                if (event.message && event.message.includes('out of memory')) {
                    this.handleOutOfMemoryError(event);
                }
            });
            
            window.addEventListener('unhandledrejection', (event) => {
                if (event.reason && event.reason.message && 
                    event.reason.message.includes('out of memory')) {
                    this.handleOutOfMemoryError(event.reason);
                }
            });
        }
    }
    
    /**
     * Handle out of memory errors
     */
    handleOutOfMemoryError(error) {
        console.error('💥 Out of memory error detected:', error);
        
        // Emergency cleanup
        this.emergencyCleanup();
        
        // Notify application
        this.triggerCallback('out-of-memory', { error, cleaned: true });
    }
    
    /**
     * Emergency cleanup procedures
     */
    emergencyCleanup() {
        console.log('🚨 Emergency memory cleanup initiated');
        
        // Aggressively clean all pools
        this.cleanupObjectPools(true);
        
        // Force garbage collection
        if ((typeof global !== 'undefined' && global.gc) || 
            (typeof window !== 'undefined' && window.gc)) {
            if (global.gc) global.gc();
            if (window.gc) window.gc();
        }
        
        // Clear memory history to free space
        this.memoryHistory = this.memoryHistory.slice(-10);
        this.growthTracker.samples = this.growthTracker.samples.slice(-5);
        
        console.log('🧹 Emergency cleanup completed');
    }
    
    /**
     * Trigger memory alert
     */
    triggerMemoryAlert(level, message) {
        const alert = {
            level,
            message,
            timestamp: Date.now(),
            memoryStats: { ...this.memoryStats },
            poolStats: this.getPoolUsageStats()
        };
        
        console.warn(`🚨 Memory Alert [${level.toUpperCase()}]: ${message}`);
        this.triggerCallback('memory-alert', alert);
    }
    
    /**
     * Register callback for memory events
     */
    on(event, callback) {
        if (!this.callbacks.has(event)) {
            this.callbacks.set(event, []);
        }
        this.callbacks.get(event).push(callback);
    }
    
    /**
     * Remove callback
     */
    off(event, callback) {
        if (this.callbacks.has(event)) {
            const callbacks = this.callbacks.get(event);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }
    
    /**
     * Trigger callback
     */
    triggerCallback(event, data) {
        if (this.callbacks.has(event)) {
            this.callbacks.get(event).forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`Error in memory callback for ${event}:`, error);
                }
            });
        }
    }
    
    /**
     * Get current memory statistics
     */
    getMemoryStats() {
        return {
            current: { ...this.memoryStats },
            history: [...this.memoryHistory],
            pools: this.getPoolUsageStats(),
            counters: { ...this.counters },
            config: { ...this.config }
        };
    }
    
    /**
     * Generate memory report
     */
    generateReport() {
        const stats = this.getMemoryStats();
        const analysis = this.analyzeMemoryUsage();
        
        return {
            timestamp: Date.now(),
            summary: {
                currentUsageMB: stats.current.heapUsed / 1024 / 1024,
                maxUsageMB: this.config.maxMemoryMB,
                utilizationPercent: (stats.current.heapUsed / 1024 / 1024 / this.config.maxMemoryMB) * 100,
                poolEfficiency: this.calculateOverallPoolEfficiency(),
                gcEvents: stats.counters.gcForced,
                leaksDetected: stats.counters.leaksDetected
            },
            detailed: stats,
            analysis: analysis,
            recommendations: analysis.recommendations
        };
    }
    
    /**
     * Calculate overall pool efficiency
     */
    calculateOverallPoolEfficiency() {
        const poolStats = this.getPoolUsageStats();
        const efficiencies = Object.values(poolStats).map(stats => stats.efficiency);
        return efficiencies.length > 0 ? 
            efficiencies.reduce((sum, eff) => sum + eff, 0) / efficiencies.length : 0;
    }
    
    /**
     * Destroy memory manager
     */
    destroy() {
        this.stopMemoryMonitoring();
        this.objectPools.clear();
        this.callbacks.clear();
        this.memoryHistory = [];
        this.growthTracker.samples = [];
        console.log('🗑️  MemoryManager destroyed');
    }
}

// Export for both Node.js and browser environments
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MemoryManager;
}
if (typeof window !== 'undefined') {
    window.MemoryManager = MemoryManager;
}