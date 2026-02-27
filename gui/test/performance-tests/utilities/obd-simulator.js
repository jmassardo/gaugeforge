/**
 * OBD-II Data Simulator for Performance Testing
 * 
 * This module simulates realistic OBD-II data streams for testing the GaugeForge
 * system under various load conditions. It provides configurable data patterns,
 * frequencies, and scenarios to comprehensively test performance.
 * 
 * @author Performance Test Engineer
 * @version 1.0.0
 */

const EventEmitter = require('events');

/**
 * Realistic PID data patterns for different driving scenarios
 */
const PID_PATTERNS = {
  // Idle conditions - engine running, stationary
  idle: {
    speed: { base: 0, variance: 0, pattern: 'constant' },
    rpm: { base: 750, variance: 50, pattern: 'oscillating' },
    engine_load: { base: 15, variance: 5, pattern: 'stable' },
    throttle_position: { base: 0, variance: 2, pattern: 'stable' },
    coolant_temp: { base: 190, variance: 3, pattern: 'stable' },
    fuel_level: { base: 75, variance: 0, pattern: 'constant' },
    map: { base: 30, variance: 2, pattern: 'stable' },
    intake_temp: { base: 85, variance: 5, pattern: 'stable' }
  },

  // City driving - frequent stops, variable speeds
  city_driving: {
    speed: { base: 25, variance: 15, pattern: 'variable' },
    rpm: { base: 2000, variance: 800, pattern: 'variable' },
    engine_load: { base: 35, variance: 20, pattern: 'variable' },
    throttle_position: { base: 25, variance: 25, pattern: 'variable' },
    coolant_temp: { base: 195, variance: 5, pattern: 'gradual_increase' },
    fuel_level: { base: 70, variance: 0, pattern: 'gradual_decrease' },
    map: { base: 45, variance: 15, pattern: 'variable' },
    intake_temp: { base: 95, variance: 10, pattern: 'variable' }
  },

  // Highway cruising - steady high speeds
  highway_cruising: {
    speed: { base: 70, variance: 5, pattern: 'stable' },
    rpm: { base: 2200, variance: 100, pattern: 'stable' },
    engine_load: { base: 45, variance: 5, pattern: 'stable' },
    throttle_position: { base: 20, variance: 3, pattern: 'stable' },
    coolant_temp: { base: 200, variance: 2, pattern: 'stable' },
    fuel_level: { base: 65, variance: 0, pattern: 'gradual_decrease' },
    map: { base: 50, variance: 3, pattern: 'stable' },
    intake_temp: { base: 100, variance: 3, pattern: 'stable' }
  },

  // Rapid acceleration - performance testing
  rapid_acceleration: {
    speed: { base: 40, variance: 30, pattern: 'rapid_increase' },
    rpm: { base: 4000, variance: 2000, pattern: 'rapid_increase' },
    engine_load: { base: 85, variance: 10, pattern: 'high' },
    throttle_position: { base: 90, variance: 10, pattern: 'high' },
    coolant_temp: { base: 210, variance: 5, pattern: 'gradual_increase' },
    fuel_level: { base: 60, variance: 0, pattern: 'rapid_decrease' },
    map: { base: 95, variance: 5, pattern: 'high' },
    intake_temp: { base: 120, variance: 15, pattern: 'rapid_increase' }
  },

  // High RPM operation - track/racing conditions
  high_rpm_operation: {
    speed: { base: 85, variance: 15, pattern: 'high_variable' },
    rpm: { base: 6000, variance: 1500, pattern: 'high_variable' },
    engine_load: { base: 90, variance: 5, pattern: 'high' },
    throttle_position: { base: 85, variance: 15, pattern: 'high_variable' },
    coolant_temp: { base: 220, variance: 8, pattern: 'high' },
    fuel_level: { base: 50, variance: 0, pattern: 'rapid_decrease' },
    map: { base: 98, variance: 2, pattern: 'high' },
    intake_temp: { base: 140, variance: 20, pattern: 'high' }
  }
};

/**
 * OBD-II Data Simulator Class
 */
class OBDSimulator extends EventEmitter {
  constructor(options = {}) {
    super();
    
    this.config = {
      frequency: options.frequency || 10, // Hz
      scenario: options.scenario || 'idle',
      duration: options.duration || 60000, // ms
      jitter: options.jitter !== undefined ? options.jitter : true,
      errorRate: options.errorRate || 0.01, // 1% default error rate
      timeoutRate: options.timeoutRate || 0.005, // 0.5% timeout rate
      latencyMin: options.latencyMin || 20, // ms
      latencyMax: options.latencyMax || 200, // ms
      burstMode: options.burstMode || false,
      ...options
    };

    this.isRunning = false;
    this.startTime = null;
    this.dataCount = 0;
    this.errorCount = 0;
    this.timeoutCount = 0;
    
    this.currentScenario = PID_PATTERNS[this.config.scenario] || PID_PATTERNS.idle;
    this.pidValues = this.initializePidValues();
    
    // Performance tracking
    this.metrics = {
      totalQueries: 0,
      successfulQueries: 0,
      errorQueries: 0,
      timeoutQueries: 0,
      averageLatency: 0,
      totalLatency: 0,
      minLatency: Infinity,
      maxLatency: 0
    };

    console.log(`OBD Simulator initialized: ${this.config.frequency}Hz, scenario: ${this.config.scenario}`);
  }

  /**
   * Initialize PID values based on current scenario
   */
  initializePidValues() {
    const values = {};
    for (const [pid, config] of Object.entries(this.currentScenario)) {
      values[pid] = config.base;
    }
    return values;
  }

  /**
   * Start the OBD simulation
   */
  start() {
    if (this.isRunning) {
      console.warn('OBD Simulator is already running');
      return;
    }

    this.isRunning = true;
    this.startTime = Date.now();
    this.dataCount = 0;
    this.errorCount = 0;
    this.timeoutCount = 0;

    const interval = 1000 / this.config.frequency;
    this.simulationTimer = setInterval(() => {
      this.generateDataPoint();
    }, interval);

    // Auto-stop after duration
    if (this.config.duration > 0) {
      this.durationTimer = setTimeout(() => {
        this.stop();
      }, this.config.duration);
    }

    this.emit('started', { timestamp: this.startTime, config: this.config });
    console.log(`OBD Simulation started: ${this.config.frequency}Hz for ${this.config.duration}ms`);
  }

  /**
   * Stop the OBD simulation
   */
  stop() {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    
    if (this.simulationTimer) {
      clearInterval(this.simulationTimer);
    }
    
    if (this.durationTimer) {
      clearTimeout(this.durationTimer);
    }

    const endTime = Date.now();
    const duration = endTime - this.startTime;
    const summary = this.getPerformanceSummary();

    this.emit('stopped', { 
      timestamp: endTime, 
      duration, 
      summary 
    });

    console.log(`OBD Simulation stopped after ${duration}ms`);
    console.log(`Generated ${this.dataCount} data points with ${this.errorCount} errors`);
  }

  /**
   * Generate a single data point based on current scenario
   */
  generateDataPoint() {
    const timestamp = Date.now();
    
    // Simulate network/processing latency
    const latency = this.generateLatency();
    
    // Simulate errors and timeouts
    if (Math.random() < this.config.errorRate) {
      this.simulateError(timestamp, latency);
      return;
    }
    
    if (Math.random() < this.config.timeoutRate) {
      this.simulateTimeout(timestamp, latency);
      return;
    }

    // Generate realistic PID data
    const pidData = this.generatePidData(timestamp);
    
    // Add jitter if enabled
    if (this.config.jitter) {
      this.addJitter(pidData);
    }

    // Simulate processing delay
    setTimeout(() => {
      this.dataCount++;
      this.metrics.totalQueries++;
      this.metrics.successfulQueries++;
      this.updateLatencyMetrics(latency);
      
      this.emit('data', {
        timestamp,
        latency,
        pids: pidData,
        dataPoint: this.dataCount
      });
    }, latency);
  }

  /**
   * Generate realistic PID data based on current scenario and time
   */
  generatePidData(timestamp) {
    const elapsedTime = timestamp - this.startTime;
    const pidData = {};

    for (const [pidName, config] of Object.entries(this.currentScenario)) {
      let value = this.pidValues[pidName];
      
      switch (config.pattern) {
        case 'constant':
          // Value stays constant
          break;
          
        case 'stable':
          // Small random variations around base
          value = config.base + (Math.random() - 0.5) * config.variance;
          break;
          
        case 'oscillating':
          // Sinusoidal oscillation
          const oscillation = Math.sin(elapsedTime / 1000) * (config.variance / 2);
          value = config.base + oscillation;
          break;
          
        case 'variable':
          // Random walk with bounds
          const change = (Math.random() - 0.5) * (config.variance / 5);
          value = Math.max(0, Math.min(config.base + config.variance, value + change));
          break;
          
        case 'gradual_increase':
          // Slow increase over time
          const increaseRate = config.variance / (this.config.duration / 1000);
          value = config.base + (elapsedTime / 1000) * increaseRate;
          break;
          
        case 'gradual_decrease':
          // Slow decrease over time
          const decreaseRate = config.variance / (this.config.duration / 1000);
          value = config.base - (elapsedTime / 1000) * decreaseRate;
          break;
          
        case 'rapid_increase':
          // Fast increase with bounds
          const rapidIncrease = Math.min(config.variance, (elapsedTime / 1000) * config.variance / 10);
          value = config.base + rapidIncrease;
          break;
          
        case 'rapid_decrease':
          // Fast decrease with bounds
          const rapidDecrease = Math.min(config.variance, (elapsedTime / 1000) * config.variance / 30);
          value = Math.max(0, config.base - rapidDecrease);
          break;
          
        case 'high':
          // Stay at high values with small variations
          value = config.base + (Math.random() - 0.5) * (config.variance / 2);
          break;
          
        case 'high_variable':
          // High values with larger variations
          value = config.base + (Math.random() - 0.5) * config.variance;
          break;
      }

      // Ensure realistic bounds
      value = Math.max(0, Math.round(value * 10) / 10);
      this.pidValues[pidName] = value;
      pidData[pidName] = value;
    }

    return pidData;
  }

  /**
   * Add realistic jitter to PID data
   */
  addJitter(pidData) {
    for (const [pidName, value] of Object.entries(pidData)) {
      const jitterAmount = value * 0.02; // 2% jitter
      const jitter = (Math.random() - 0.5) * jitterAmount;
      pidData[pidName] = Math.max(0, Math.round((value + jitter) * 10) / 10);
    }
  }

  /**
   * Generate realistic latency values
   */
  generateLatency() {
    const { latencyMin, latencyMax } = this.config;
    const baseLatency = latencyMin + Math.random() * (latencyMax - latencyMin);
    
    // Add occasional spikes (10% chance of 2-5x latency)
    if (Math.random() < 0.1) {
      return Math.round(baseLatency * (2 + Math.random() * 3));
    }
    
    return Math.round(baseLatency);
  }

  /**
   * Simulate OBD communication error
   */
  simulateError(timestamp, latency) {
    this.errorCount++;
    this.metrics.totalQueries++;
    this.metrics.errorQueries++;
    
    setTimeout(() => {
      this.emit('error', {
        timestamp,
        latency,
        errorType: this.generateErrorType(),
        errorCount: this.errorCount
      });
    }, latency);
  }

  /**
   * Simulate OBD communication timeout
   */
  simulateTimeout(timestamp, latency) {
    this.timeoutCount++;
    this.metrics.totalQueries++;
    this.metrics.timeoutQueries++;
    
    // Timeout after extended delay
    const timeoutDelay = latency * 5;
    
    setTimeout(() => {
      this.emit('timeout', {
        timestamp,
        latency: timeoutDelay,
        timeoutCount: this.timeoutCount
      });
    }, timeoutDelay);
  }

  /**
   * Generate realistic OBD error types
   */
  generateErrorType() {
    const errorTypes = [
      'NO_DATA',
      'BUS_BUSY', 
      'CAN_ERROR',
      'BUFFER_FULL',
      'UNABLE_TO_CONNECT',
      'DATA_ERROR',
      'STOPPED',
      'NO_RESPONSE'
    ];
    
    return errorTypes[Math.floor(Math.random() * errorTypes.length)];
  }

  /**
   * Update latency metrics
   */
  updateLatencyMetrics(latency) {
    this.metrics.totalLatency += latency;
    this.metrics.averageLatency = this.metrics.totalLatency / this.metrics.successfulQueries;
    this.metrics.minLatency = Math.min(this.metrics.minLatency, latency);
    this.metrics.maxLatency = Math.max(this.metrics.maxLatency, latency);
  }

  /**
   * Change scenario during simulation
   */
  changeScenario(newScenario) {
    if (!PID_PATTERNS[newScenario]) {
      console.warn(`Unknown scenario: ${newScenario}`);
      return;
    }
    
    this.config.scenario = newScenario;
    this.currentScenario = PID_PATTERNS[newScenario];
    
    this.emit('scenarioChanged', {
      timestamp: Date.now(),
      newScenario,
      pidValues: { ...this.pidValues }
    });
    
    console.log(`OBD Simulation scenario changed to: ${newScenario}`);
  }

  /**
   * Enable burst mode for spike testing
   */
  enableBurstMode(burstConfig = {}) {
    const config = {
      frequency: burstConfig.frequency || this.config.frequency * 5,
      duration: burstConfig.duration || 5000,
      interval: burstConfig.interval || 30000,
      ...burstConfig
    };

    if (this.burstInterval) {
      clearInterval(this.burstInterval);
    }

    this.burstInterval = setInterval(() => {
      if (this.isRunning) {
        this.executeBurst(config);
      }
    }, config.interval);

    console.log(`Burst mode enabled: ${config.frequency}Hz bursts every ${config.interval}ms`);
  }

  /**
   * Execute a data burst for spike testing
   */
  executeBurst(burstConfig) {
    const originalFrequency = this.config.frequency;
    const burstInterval = 1000 / burstConfig.frequency;

    this.emit('burstStarted', {
      timestamp: Date.now(),
      frequency: burstConfig.frequency,
      duration: burstConfig.duration
    });

    // Clear normal interval
    if (this.simulationTimer) {
      clearInterval(this.simulationTimer);
    }

    // Start burst interval
    const burstTimer = setInterval(() => {
      this.generateDataPoint();
    }, burstInterval);

    // Return to normal frequency after burst
    setTimeout(() => {
      clearInterval(burstTimer);
      
      // Resume normal interval
      this.simulationTimer = setInterval(() => {
        this.generateDataPoint();
      }, 1000 / originalFrequency);

      this.emit('burstEnded', {
        timestamp: Date.now(),
        resumedFrequency: originalFrequency
      });
    }, burstConfig.duration);
  }

  /**
   * Get current performance metrics
   */
  getPerformanceSummary() {
    const runtime = this.isRunning ? Date.now() - this.startTime : 0;
    const actualFrequency = runtime > 0 ? (this.dataCount / runtime) * 1000 : 0;
    
    return {
      runtime,
      configuredFrequency: this.config.frequency,
      actualFrequency: Math.round(actualFrequency * 10) / 10,
      totalDataPoints: this.dataCount,
      totalErrors: this.errorCount,
      totalTimeouts: this.timeoutCount,
      successRate: this.metrics.totalQueries > 0 ? 
        (this.metrics.successfulQueries / this.metrics.totalQueries) * 100 : 0,
      errorRate: this.metrics.totalQueries > 0 ? 
        (this.metrics.errorQueries / this.metrics.totalQueries) * 100 : 0,
      timeoutRate: this.metrics.totalQueries > 0 ? 
        (this.metrics.timeoutQueries / this.metrics.totalQueries) * 100 : 0,
      latency: {
        average: Math.round(this.metrics.averageLatency * 10) / 10,
        min: this.metrics.minLatency === Infinity ? 0 : this.metrics.minLatency,
        max: this.metrics.maxLatency
      },
      scenario: this.config.scenario
    };
  }

  /**
   * Generate comprehensive test report
   */
  generateTestReport() {
    const summary = this.getPerformanceSummary();
    
    return {
      testConfiguration: { ...this.config },
      performanceSummary: summary,
      detailedMetrics: { ...this.metrics },
      pidDataSample: { ...this.pidValues },
      timestamp: new Date().toISOString(),
      recommendations: this.generateRecommendations(summary)
    };
  }

  /**
   * Generate performance recommendations based on test results
   */
  generateRecommendations(summary) {
    const recommendations = [];

    if (summary.errorRate > 5) {
      recommendations.push({
        type: 'reliability',
        severity: 'high',
        message: `Error rate (${summary.errorRate.toFixed(1)}%) exceeds acceptable threshold`,
        suggestion: 'Check OBD adapter connection and reduce query frequency'
      });
    }

    if (summary.latency.average > 300) {
      recommendations.push({
        type: 'performance',
        severity: 'medium',
        message: `Average latency (${summary.latency.average}ms) is high`,
        suggestion: 'Consider optimizing OBD communication protocol'
      });
    }

    if (summary.actualFrequency < summary.configuredFrequency * 0.8) {
      recommendations.push({
        type: 'throughput',
        severity: 'medium',
        message: `Actual frequency (${summary.actualFrequency}Hz) significantly lower than configured (${summary.configuredFrequency}Hz)`,
        suggestion: 'System may be overloaded - reduce query frequency or optimize processing'
      });
    }

    return recommendations;
  }
}

module.exports = { OBDSimulator, PID_PATTERNS };