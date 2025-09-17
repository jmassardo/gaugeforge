/**
 * Intelligent PID Polling Optimization System
 * GaugeForge Phase 2.2 - Advanced PID Management
 * 
 * Provides dynamic scheduling and optimization for PID polling based on:
 * - Priority levels and categories
 * - Response time analysis
 * - Error rate monitoring
 * - Adaptive interval adjustment
 * - Bandwidth optimization
 */

const EventEmitter = require('events');

/**
 * Polling strategies for different scenarios
 */
const POLLING_STRATEGIES = {
  BALANCED: {
    name: 'Balanced Performance',
    description: 'Balance between responsiveness and system load',
    maxConcurrentRequests: 3,
    adaptiveIntervals: true,
    priorityBoost: 1.2,
    errorBackoff: 1.5
  },
  PERFORMANCE: {
    name: 'High Performance',
    description: 'Maximize data throughput and responsiveness',
    maxConcurrentRequests: 5,
    adaptiveIntervals: true,
    priorityBoost: 1.5,
    errorBackoff: 1.2
  },
  CONSERVATIVE: {
    name: 'Conservative',
    description: 'Minimize system load and bandwidth usage',
    maxConcurrentRequests: 2,
    adaptiveIntervals: true,
    priorityBoost: 1.0,
    errorBackoff: 2.0
  },
  BANDWIDTH_LIMITED: {
    name: 'Bandwidth Limited',
    description: 'Optimize for slow or unreliable connections',
    maxConcurrentRequests: 1,
    adaptiveIntervals: true,
    priorityBoost: 0.8,
    errorBackoff: 3.0
  }
};

/**
 * Performance metrics tracking
 */
class PerformanceMetrics {
  constructor() {
    this.metrics = new Map();
    this.globalMetrics = {
      totalRequests: 0,
      totalErrors: 0,
      avgResponseTime: 0,
      maxResponseTime: 0,
      minResponseTime: Infinity,
      bandwidthUtilization: 0,
      requestsPerSecond: 0,
      lastResetTime: Date.now()
    };
  }

  /**
   * Record a PID request/response
   */
  recordRequest(pidCode, responseTime, success, dataSize = 0) {
    // Initialize PID metrics if needed
    if (!this.metrics.has(pidCode)) {
      this.metrics.set(pidCode, {
        totalRequests: 0,
        successfulRequests: 0,
        totalResponseTime: 0,
        avgResponseTime: 0,
        maxResponseTime: 0,
        minResponseTime: Infinity,
        errorCount: 0,
        errorRate: 0,
        lastRequestTime: 0,
        consecutiveErrors: 0,
        dataTransferred: 0,
        priority: 3
      });
    }

    const pidMetrics = this.metrics.get(pidCode);
    
    // Update PID-specific metrics
    pidMetrics.totalRequests++;
    pidMetrics.lastRequestTime = Date.now();
    pidMetrics.dataTransferred += dataSize;
    
    if (success) {
      pidMetrics.successfulRequests++;
      pidMetrics.totalResponseTime += responseTime;
      pidMetrics.avgResponseTime = pidMetrics.totalResponseTime / pidMetrics.successfulRequests;
      pidMetrics.maxResponseTime = Math.max(pidMetrics.maxResponseTime, responseTime);
      pidMetrics.minResponseTime = Math.min(pidMetrics.minResponseTime, responseTime);
      pidMetrics.consecutiveErrors = 0;
    } else {
      pidMetrics.errorCount++;
      pidMetrics.consecutiveErrors++;
    }
    
    pidMetrics.errorRate = pidMetrics.errorCount / pidMetrics.totalRequests;
    
    // Update global metrics
    this.globalMetrics.totalRequests++;
    if (success) {
      const currentAvg = this.globalMetrics.avgResponseTime;
      const totalSuccessful = this.globalMetrics.totalRequests - this.globalMetrics.totalErrors;
      this.globalMetrics.avgResponseTime = (currentAvg * (totalSuccessful - 1) + responseTime) / totalSuccessful;
      this.globalMetrics.maxResponseTime = Math.max(this.globalMetrics.maxResponseTime, responseTime);
      this.globalMetrics.minResponseTime = Math.min(this.globalMetrics.minResponseTime, responseTime);
    } else {
      this.globalMetrics.totalErrors++;
    }
    
    // Calculate requests per second
    const timeSinceReset = (Date.now() - this.globalMetrics.lastResetTime) / 1000;
    this.globalMetrics.requestsPerSecond = this.globalMetrics.totalRequests / timeSinceReset;
  }

  /**
   * Get metrics for a specific PID
   */
  getPIDMetrics(pidCode) {
    return this.metrics.get(pidCode) || null;
  }

  /**
   * Get global performance metrics
   */
  getGlobalMetrics() {
    return { ...this.globalMetrics };
  }

  /**
   * Get top performing PIDs
   */
  getTopPerformingPIDs(limit = 10) {
    const sorted = Array.from(this.metrics.entries())
      .sort(([, a], [, b]) => {
        // Sort by success rate and response time
        const aScore = (1 - a.errorRate) * (1000 / (a.avgResponseTime || 1000));
        const bScore = (1 - b.errorRate) * (1000 / (b.avgResponseTime || 1000));
        return bScore - aScore;
      })
      .slice(0, limit);
    
    return sorted.map(([pidCode, metrics]) => ({ pidCode, ...metrics }));
  }

  /**
   * Get problematic PIDs
   */
  getProblematicPIDs(errorThreshold = 0.2) {
    const problematic = Array.from(this.metrics.entries())
      .filter(([, metrics]) => metrics.errorRate > errorThreshold || metrics.avgResponseTime > 5000)
      .sort(([, a], [, b]) => (b.errorRate + b.avgResponseTime / 10000) - (a.errorRate + a.avgResponseTime / 10000));
    
    return problematic.map(([pidCode, metrics]) => ({ pidCode, ...metrics }));
  }

  /**
   * Reset metrics
   */
  reset() {
    this.metrics.clear();
    this.globalMetrics = {
      totalRequests: 0,
      totalErrors: 0,
      avgResponseTime: 0,
      maxResponseTime: 0,
      minResponseTime: Infinity,
      bandwidthUtilization: 0,
      requestsPerSecond: 0,
      lastResetTime: Date.now()
    };
  }
}

/**
 * Intelligent PID Polling Scheduler
 */
class IntelligentPIDScheduler extends EventEmitter {
  constructor(obdManager, strategy = 'BALANCED') {
    super();
    
    this.obdManager = obdManager;
    this.strategy = POLLING_STRATEGIES[strategy] || POLLING_STRATEGIES.BALANCED;
    this.metrics = new PerformanceMetrics();
    
    // Scheduling state
    this.activePIDs = new Map(); // pidCode -> pidConfig
    this.pollingQueues = new Map(); // priority -> PID queue
    this.isPolling = false;
    this.currentPollingLoop = null;
    
    // Adaptive configuration
    this.baseIntervals = new Map(); // priority -> base interval
    this.adaptiveIntervals = new Map(); // priority -> current interval
    this.queueProcessors = new Map(); // priority -> processor function
    
    // Performance monitoring
    this.performanceCheckInterval = null;
    this.lastOptimization = Date.now();
    this.optimizationInterval = 30000; // 30 seconds
    
    this.initialize();
  }

  /**
   * Initialize the scheduler
   */
  initialize() {
    // Setup priority queues (1 = highest, 5 = lowest)
    for (let priority = 1; priority <= 5; priority++) {
      this.pollingQueues.set(priority, []);
      this.baseIntervals.set(priority, this.calculateBaseInterval(priority));
      this.adaptiveIntervals.set(priority, this.baseIntervals.get(priority));
    }
    
    console.log('Intelligent PID Scheduler initialized with strategy:', this.strategy.name);
  }

  /**
   * Calculate base interval for priority level
   */
  calculateBaseInterval(priority) {
    // Base intervals in milliseconds
    const intervals = {
      1: 50,   // Critical: 20 Hz
      2: 100,  // High: 10 Hz
      3: 200,  // Normal: 5 Hz
      4: 500,  // Low: 2 Hz
      5: 1000  // Lowest: 1 Hz
    };
    
    return intervals[priority] || 200;
  }

  /**
   * Add PID to polling schedule
   */
  addPID(pidCode, config) {
    const pidConfig = {
      code: pidCode,
      priority: config.priority || 3,
      category: config.category || 'PERFORMANCE',
      updateRate: config.updateRate || 'medium',
      expectedResponseBytes: config.responseBytes || 1,
      timeout: config.timeout || 3000,
      formula: config.formula,
      validation: config.validation || {},
      lastPollTime: 0,
      pollCount: 0,
      adaptiveInterval: this.baseIntervals.get(config.priority || 3),
      isActive: true
    };

    this.activePIDs.set(pidCode, pidConfig);
    
    // Add to appropriate priority queue
    const queue = this.pollingQueues.get(pidConfig.priority);
    if (queue && !queue.find(p => p.code === pidCode)) {
      queue.push(pidConfig);
      
      // Sort queue by adaptive interval (faster PIDs first)
      queue.sort((a, b) => a.adaptiveInterval - b.adaptiveInterval);
    }
    
    this.emit('pidAdded', { pidCode, priority: pidConfig.priority });
    
    // Start polling if not already running
    if (!this.isPolling && this.activePIDs.size > 0) {
      this.startPolling();
    }
  }

  /**
   * Remove PID from polling schedule
   */
  removePID(pidCode) {
    const pidConfig = this.activePIDs.get(pidCode);
    if (pidConfig) {
      pidConfig.isActive = false;
      this.activePIDs.delete(pidCode);
      
      // Remove from queue
      const queue = this.pollingQueues.get(pidConfig.priority);
      if (queue) {
        const index = queue.findIndex(p => p.code === pidCode);
        if (index !== -1) {
          queue.splice(index, 1);
        }
      }
      
      this.emit('pidRemoved', { pidCode });
      
      // Stop polling if no active PIDs
      if (this.activePIDs.size === 0 && this.isPolling) {
        this.stopPolling();
      }
    }
  }

  /**
   * Start intelligent polling
   */
  startPolling() {
    if (this.isPolling) return;
    
    this.isPolling = true;
    console.log('Starting intelligent PID polling...');
    
    // Start queue processors for each priority level
    for (let priority = 1; priority <= 5; priority++) {
      const queue = this.pollingQueues.get(priority);
      if (queue && queue.length > 0) {
        this.startQueueProcessor(priority);
      }
    }
    
    // Start performance monitoring
    this.startPerformanceMonitoring();
    
    this.emit('pollingStarted', {
      totalPIDs: this.activePIDs.size,
      strategy: this.strategy.name
    });
  }

  /**
   * Stop polling
   */
  stopPolling() {
    if (!this.isPolling) return;
    
    this.isPolling = false;
    console.log('Stopping intelligent PID polling...');
    
    // Stop all queue processors
    this.queueProcessors.forEach((processor, priority) => {
      if (processor.timeout) {
        clearTimeout(processor.timeout);
      }
    });
    this.queueProcessors.clear();
    
    // Stop performance monitoring
    if (this.performanceCheckInterval) {
      clearInterval(this.performanceCheckInterval);
      this.performanceCheckInterval = null;
    }
    
    this.emit('pollingStopped');
  }

  /**
   * Start queue processor for a priority level
   */
  startQueueProcessor(priority) {
    const queue = this.pollingQueues.get(priority);
    if (!queue || queue.length === 0) return;
    
    const processQueue = async () => {
      if (!this.isPolling) return;
      
      const currentTime = Date.now();
      const interval = this.adaptiveIntervals.get(priority);
      
      // Find next PID to poll in this priority level
      let nextPID = null;
      let shortestWait = Infinity;
      
      for (const pidConfig of queue) {
        if (!pidConfig.isActive) continue;
        
        const timeSinceLastPoll = currentTime - pidConfig.lastPollTime;
        const timeUntilNextPoll = pidConfig.adaptiveInterval - timeSinceLastPoll;
        
        if (timeUntilNextPoll <= 0) {
          nextPID = pidConfig;
          break;
        } else if (timeUntilNextPoll < shortestWait) {
          shortestWait = timeUntilNextPoll;
        }
      }
      
      // Poll the PID if ready
      if (nextPID) {
        await this.pollPID(nextPID);
        
        // Immediately schedule next check
        setTimeout(processQueue, 1);
      } else {
        // Schedule next check based on shortest wait time
        const nextCheck = Math.min(shortestWait, interval);
        setTimeout(processQueue, Math.max(nextCheck, 10));
      }
    };
    
    // Store processor reference for cleanup
    this.queueProcessors.set(priority, { process: processQueue });
    
    // Start processing
    processQueue();
  }

  /**
   * Poll a specific PID with performance tracking
   */
  async pollPID(pidConfig) {
    const startTime = Date.now();
    let success = false;
    let dataSize = 0;
    
    try {
      // Perform the actual OBD request
      const response = await this.obdManager.readPID(pidConfig.code);
      
      if (response && response.success) {
        success = true;
        dataSize = response.rawData ? response.rawData.length : 0;
        
        // Update PID configuration
        pidConfig.lastPollTime = Date.now();
        pidConfig.pollCount++;
        
        // Emit data event
        this.emit('pidData', {
          pidCode: pidConfig.code,
          value: response.value,
          timestamp: response.timestamp,
          responseTime: Date.now() - startTime
        });
        
        // Adaptive interval adjustment for successful requests
        if (this.strategy.adaptiveIntervals) {
          this.adjustIntervalForSuccess(pidConfig);
        }
        
      } else {
        throw new Error('Invalid response from OBD manager');
      }
      
    } catch (error) {
      console.error(`Error polling PID ${pidConfig.code}:`, error.message);
      
      // Update error tracking
      pidConfig.lastPollTime = Date.now();
      pidConfig.pollCount++;
      
      // Adaptive interval adjustment for errors
      if (this.strategy.adaptiveIntervals) {
        this.adjustIntervalForError(pidConfig);
      }
      
      this.emit('pidError', {
        pidCode: pidConfig.code,
        error: error.message,
        responseTime: Date.now() - startTime
      });
    }
    
    // Record performance metrics
    const responseTime = Date.now() - startTime;
    this.metrics.recordRequest(pidConfig.code, responseTime, success, dataSize);
  }

  /**
   * Adjust polling interval after successful request
   */
  adjustIntervalForSuccess(pidConfig) {
    const metrics = this.metrics.getPIDMetrics(pidConfig.code);
    if (!metrics) return;
    
    // If response times are consistently fast, increase polling rate
    if (metrics.avgResponseTime < 500 && metrics.consecutiveErrors === 0) {
      pidConfig.adaptiveInterval = Math.max(
        pidConfig.adaptiveInterval * 0.95, // Slightly increase rate
        this.baseIntervals.get(pidConfig.priority) * 0.5 // But not more than 2x base rate
      );
    }
    
    // Priority boost for critical PIDs
    if (pidConfig.priority <= 2) {
      pidConfig.adaptiveInterval *= this.strategy.priorityBoost;
    }
  }

  /**
   * Adjust polling interval after error
   */
  adjustIntervalForError(pidConfig) {
    const metrics = this.metrics.getPIDMetrics(pidConfig.code);
    if (!metrics) return;
    
    // Back off on consecutive errors
    if (metrics.consecutiveErrors > 0) {
      const backoffMultiplier = Math.min(
        Math.pow(this.strategy.errorBackoff, metrics.consecutiveErrors),
        5.0 // Maximum 5x backoff
      );
      
      pidConfig.adaptiveInterval = Math.min(
        this.baseIntervals.get(pidConfig.priority) * backoffMultiplier,
        10000 // Maximum 10 second interval
      );
    }
  }

  /**
   * Start performance monitoring and optimization
   */
  startPerformanceMonitoring() {
    this.performanceCheckInterval = setInterval(() => {
      this.optimizePerformance();
    }, this.optimizationInterval);
  }

  /**
   * Optimize polling performance based on metrics
   */
  optimizePerformance() {
    const globalMetrics = this.metrics.getGlobalMetrics();
    const problematicPIDs = this.metrics.getProblematicPIDs(0.3); // 30% error threshold
    
    console.log('Performance optimization check:', {
      totalRequests: globalMetrics.totalRequests,
      avgResponseTime: Math.round(globalMetrics.avgResponseTime),
      errorRate: Math.round((globalMetrics.totalErrors / globalMetrics.totalRequests) * 100) + '%',
      problematicPIDs: problematicPIDs.length
    });
    
    // Adjust strategy based on overall performance
    if (globalMetrics.avgResponseTime > 2000) {
      // Slow responses - reduce concurrent requests
      this.strategy.maxConcurrentRequests = Math.max(1, this.strategy.maxConcurrentRequests - 1);
      console.log('Reduced concurrent requests due to slow responses');
    } else if (globalMetrics.avgResponseTime < 500 && globalMetrics.totalErrors < globalMetrics.totalRequests * 0.05) {
      // Fast responses with low errors - can increase throughput
      this.strategy.maxConcurrentRequests = Math.min(5, this.strategy.maxConcurrentRequests + 1);
      console.log('Increased concurrent requests due to good performance');
    }
    
    // Handle problematic PIDs
    problematicPIDs.forEach(pidData => {
      const pidConfig = this.activePIDs.get(pidData.pidCode);
      if (pidConfig) {
        // Temporarily reduce priority for problematic PIDs
        const newPriority = Math.min(5, pidConfig.priority + 1);
        if (newPriority !== pidConfig.priority) {
          console.log(`Reducing priority for problematic PID ${pidData.pidCode}: ${pidConfig.priority} -> ${newPriority}`);
          this.changePIDPriority(pidData.pidCode, newPriority);
        }
      }
    });
    
    this.emit('performanceOptimized', {
      globalMetrics,
      problematicPIDs: problematicPIDs.length,
      strategy: this.strategy.name
    });
    
    this.lastOptimization = Date.now();
  }

  /**
   * Change PID priority (move between queues)
   */
  changePIDPriority(pidCode, newPriority) {
    const pidConfig = this.activePIDs.get(pidCode);
    if (!pidConfig || pidConfig.priority === newPriority) return;
    
    // Remove from current queue
    const oldQueue = this.pollingQueues.get(pidConfig.priority);
    if (oldQueue) {
      const index = oldQueue.findIndex(p => p.code === pidCode);
      if (index !== -1) {
        oldQueue.splice(index, 1);
      }
    }
    
    // Update priority and add to new queue
    pidConfig.priority = newPriority;
    pidConfig.adaptiveInterval = this.baseIntervals.get(newPriority);
    
    const newQueue = this.pollingQueues.get(newPriority);
    if (newQueue) {
      newQueue.push(pidConfig);
      newQueue.sort((a, b) => a.adaptiveInterval - b.adaptiveInterval);
    }
    
    this.emit('pidPriorityChanged', { pidCode, oldPriority: pidConfig.priority, newPriority });
  }

  /**
   * Get current polling statistics
   */
  getPollingStatistics() {
    const stats = {
      isPolling: this.isPolling,
      strategy: this.strategy.name,
      totalActivePIDs: this.activePIDs.size,
      queueSizes: {},
      globalMetrics: this.metrics.getGlobalMetrics(),
      topPerforming: this.metrics.getTopPerformingPIDs(5),
      problematic: this.metrics.getProblematicPIDs(0.2)
    };
    
    // Get queue sizes
    for (let priority = 1; priority <= 5; priority++) {
      const queue = this.pollingQueues.get(priority);
      stats.queueSizes[`priority_${priority}`] = queue ? queue.length : 0;
    }
    
    return stats;
  }

  /**
   * Change polling strategy
   */
  changeStrategy(strategyName) {
    if (!POLLING_STRATEGIES[strategyName]) {
      throw new Error(`Unknown polling strategy: ${strategyName}`);
    }
    
    const oldStrategy = this.strategy.name;
    this.strategy = POLLING_STRATEGIES[strategyName];
    
    console.log(`Changed polling strategy from ${oldStrategy} to ${this.strategy.name}`);
    
    this.emit('strategyChanged', {
      oldStrategy,
      newStrategy: this.strategy.name
    });
  }

  /**
   * Get available polling strategies
   */
  getAvailableStrategies() {
    return Object.keys(POLLING_STRATEGIES).map(key => ({
      key,
      name: POLLING_STRATEGIES[key].name,
      description: POLLING_STRATEGIES[key].description
    }));
  }

  /**
   * Export performance data
   */
  exportPerformanceData() {
    return {
      timestamp: new Date().toISOString(),
      strategy: this.strategy,
      globalMetrics: this.metrics.getGlobalMetrics(),
      pidMetrics: Array.from(this.metrics.metrics.entries()).map(([pidCode, metrics]) => ({
        pidCode,
        ...metrics
      })),
      activePIDs: Array.from(this.activePIDs.entries()).map(([pidCode, config]) => ({
        pidCode,
        priority: config.priority,
        category: config.category,
        adaptiveInterval: config.adaptiveInterval,
        pollCount: config.pollCount
      }))
    };
  }

  /**
   * Reset all metrics and optimization state
   */
  reset() {
    this.metrics.reset();
    this.lastOptimization = Date.now();
    
    // Reset adaptive intervals to base values
    for (const [priority, baseInterval] of this.baseIntervals) {
      this.adaptiveIntervals.set(priority, baseInterval);
    }
    
    // Reset PID configurations
    for (const pidConfig of this.activePIDs.values()) {
      pidConfig.adaptiveInterval = this.baseIntervals.get(pidConfig.priority);
      pidConfig.pollCount = 0;
      pidConfig.lastPollTime = 0;
    }
    
    this.emit('metricsReset');
    console.log('PID scheduler metrics and state reset');
  }
}

module.exports = {
  IntelligentPIDScheduler,
  PerformanceMetrics,
  POLLING_STRATEGIES
};