/**
 * PID Performance Profiling System
 * GaugeForge Phase 2.3 - Smart PID Features
 * 
 * Comprehensive analysis and optimization system for PID performance including:
 * - Response time tracking and analysis
 * - Bandwidth utilization monitoring
 * - Error rate and reliability metrics
 * - Performance trend analysis
 * - Optimization recommendations
 * - Real-time performance dashboards
 */

const EventEmitter = require('events');

/**
 * Performance metrics collector and analyzer
 */
class PerformanceMetrics {
  constructor() {
    this.metrics = {
      responseTime: {
        current: 0,
        average: 0,
        min: Infinity,
        max: 0,
        samples: [],
        percentiles: { p50: 0, p90: 0, p95: 0, p99: 0 }
      },
      errorRate: {
        total: 0,
        errors: 0,
        rate: 0,
        recentErrors: [],
        errorTypes: {}
      },
      bandwidth: {
        bytesPerSecond: 0,
        messagesPerSecond: 0,
        utilization: 0,
        peak: 0,
        history: []
      },
      reliability: {
        successRate: 100,
        consecutiveFailures: 0,
        maxConsecutiveFailures: 0,
        uptime: 100,
        downtimeEvents: []
      }
    };

    this.sampleWindow = 100; // Keep last 100 samples for rolling calculations
    this.historyWindow = 300; // Keep 5 minutes of history (assuming 1 sample per second)
  }

  /**
   * Record a successful response
   */
  recordSuccess(responseTime, dataSize = 0) {
    this.updateResponseTime(responseTime);
    this.updateBandwidth(dataSize, responseTime);
    this.updateReliability(true);
    this.metrics.errorRate.total++;
  }

  /**
   * Record an error
   */
  recordError(errorType = 'unknown', responseTime = 0) {
    this.metrics.errorRate.total++;
    this.metrics.errorRate.errors++;
    this.metrics.errorRate.rate = (this.metrics.errorRate.errors / this.metrics.errorRate.total) * 100;

    // Track error types
    if (!this.metrics.errorRate.errorTypes[errorType]) {
      this.metrics.errorRate.errorTypes[errorType] = 0;
    }
    this.metrics.errorRate.errorTypes[errorType]++;

    // Track recent errors
    this.metrics.errorRate.recentErrors.push({
      timestamp: Date.now(),
      type: errorType,
      responseTime
    });

    // Keep only recent errors (last hour)
    const oneHourAgo = Date.now() - 3600000;
    this.metrics.errorRate.recentErrors = this.metrics.errorRate.recentErrors
      .filter(error => error.timestamp > oneHourAgo);

    // Record response time for failed queries (e.g. timeouts) for accurate performance assessment
    if (responseTime > 0) {
      this.updateResponseTime(responseTime);
    }

    this.updateReliability(false);
  }

  /**
   * Update response time metrics
   */
  updateResponseTime(responseTime) {
    const rt = this.metrics.responseTime;
    
    rt.current = responseTime;
    rt.samples.push(responseTime);
    
    // Keep only recent samples
    if (rt.samples.length > this.sampleWindow) {
      rt.samples.shift();
    }
    
    // Update statistics
    rt.min = Math.min(rt.min, responseTime);
    rt.max = Math.max(rt.max, responseTime);
    rt.average = rt.samples.reduce((sum, sample) => sum + sample, 0) / rt.samples.length;
    
    // Calculate percentiles
    const sorted = [...rt.samples].sort((a, b) => a - b);
    rt.percentiles = {
      p50: this.getPercentile(sorted, 0.50),
      p90: this.getPercentile(sorted, 0.90),
      p95: this.getPercentile(sorted, 0.95),
      p99: this.getPercentile(sorted, 0.99)
    };
  }

  /**
   * Update bandwidth metrics
   */
  updateBandwidth(dataSize, responseTime) {
    const bw = this.metrics.bandwidth;
    const timestamp = Date.now();
    
    // Calculate current rates
    if (responseTime > 0) {
      const bytesPerSecond = (dataSize * 1000) / responseTime;
      const messagesPerSecond = 1000 / responseTime;
      
      bw.bytesPerSecond = bytesPerSecond;
      bw.messagesPerSecond = messagesPerSecond;
      bw.peak = Math.max(bw.peak, bytesPerSecond);
    }
    
    // Store history
    bw.history.push({
      timestamp,
      bytesPerSecond: bw.bytesPerSecond,
      messagesPerSecond: bw.messagesPerSecond,
      dataSize,
      responseTime
    });
    
    // Keep only recent history
    if (bw.history.length > this.historyWindow) {
      bw.history.shift();
    }
    
    // Calculate utilization (assuming max theoretical throughput)
    const maxTheoreticalThroughput = 100000; // 100KB/s as reference
    bw.utilization = Math.min((bw.bytesPerSecond / maxTheoreticalThroughput) * 100, 100);
  }

  /**
   * Update reliability metrics
   */
  updateReliability(success) {
    const rel = this.metrics.reliability;
    
    if (success) {
      rel.consecutiveFailures = 0;
    } else {
      rel.consecutiveFailures++;
      rel.maxConsecutiveFailures = Math.max(rel.maxConsecutiveFailures, rel.consecutiveFailures);
      
      // Record downtime event
      rel.downtimeEvents.push({
        timestamp: Date.now(),
        consecutiveFailures: rel.consecutiveFailures
      });
    }
    
    // Calculate success rate
    const total = this.metrics.errorRate.total;
    const errors = this.metrics.errorRate.errors;
    rel.successRate = total > 0 ? ((total - errors) / total) * 100 : 100;
    
    // Calculate uptime (simplified)
    rel.uptime = rel.successRate;
  }

  /**
   * Get percentile value from sorted array
   */
  getPercentile(sortedArray, percentile) {
    if (sortedArray.length === 0) return 0;
    
    const index = Math.ceil(sortedArray.length * percentile) - 1;
    return sortedArray[Math.max(0, index)];
  }

  /**
   * Get current metrics snapshot
   */
  getSnapshot() {
    return JSON.parse(JSON.stringify(this.metrics));
  }

  /**
   * Reset metrics
   */
  reset() {
    this.metrics = {
      responseTime: {
        current: 0,
        average: 0,
        min: Infinity,
        max: 0,
        samples: [],
        percentiles: { p50: 0, p90: 0, p95: 0, p99: 0 }
      },
      errorRate: {
        total: 0,
        errors: 0,
        rate: 0,
        recentErrors: [],
        errorTypes: {}
      },
      bandwidth: {
        bytesPerSecond: 0,
        messagesPerSecond: 0,
        utilization: 0,
        peak: 0,
        history: []
      },
      reliability: {
        successRate: 100,
        consecutiveFailures: 0,
        maxConsecutiveFailures: 0,
        uptime: 100,
        downtimeEvents: []
      }
    };
  }
}

/**
 * Individual PID performance tracker
 */
class PIDPerformanceTracker {
  constructor(pidCode, pidName = 'Unknown') {
    this.pidCode = pidCode;
    this.pidName = pidName;
    this.metrics = new PerformanceMetrics();
    this.queryHistory = [];
    this.lastQuery = null;
    this.isActive = true;
    this.priority = 'normal';
    this.category = 'standard';
    
    // PID-specific settings
    this.settings = {
      expectedResponseSize: 8, // bytes
      timeout: 2000, // ms
      retryAttempts: 2,
      pollingInterval: 1000, // ms
      isRealTime: false,
      isCritical: false
    };
    
    // Performance thresholds
    this.thresholds = {
      responseTime: { good: 100, acceptable: 500, poor: 1000 },
      errorRate: { good: 1, acceptable: 5, poor: 10 },
      reliability: { good: 99, acceptable: 95, poor: 90 }
    };
    
    // Trend analysis
    this.trends = {
      responseTime: 'stable',
      errorRate: 'stable',
      reliability: 'stable',
      lastAnalysis: Date.now()
    };
  }

  /**
   * Record a query attempt
   */
  recordQuery(success, responseTime, dataSize = 0, errorType = null) {
    const queryRecord = {
      timestamp: Date.now(),
      success,
      responseTime,
      dataSize,
      errorType
    };

    this.queryHistory.push(queryRecord);
    this.lastQuery = queryRecord;

    // Keep limited history
    if (this.queryHistory.length > 500) {
      this.queryHistory.shift();
    }

    // Update metrics
    if (success) {
      this.metrics.recordSuccess(responseTime, dataSize);
    } else {
      this.metrics.recordError(errorType, responseTime);
    }

    // Analyze trends periodically
    if (Date.now() - this.trends.lastAnalysis > 30000) { // Every 30 seconds
      this.analyzeTrends();
    }
  }

  /**
   * Analyze performance trends
   */
  analyzeTrends() {
    const recentQueries = this.queryHistory.slice(-50); // Last 50 queries
    if (recentQueries.length < 10) return;

    const olderQueries = recentQueries.slice(0, 25);
    const newerQueries = recentQueries.slice(-25);

    // Analyze response time trend
    const olderAvgResponseTime = olderQueries.reduce((sum, q) => sum + q.responseTime, 0) / olderQueries.length;
    const newerAvgResponseTime = newerQueries.reduce((sum, q) => sum + q.responseTime, 0) / newerQueries.length;
    
    const rtChange = ((newerAvgResponseTime - olderAvgResponseTime) / olderAvgResponseTime) * 100;
    
    if (rtChange > 20) {
      this.trends.responseTime = 'degrading';
    } else if (rtChange < -20) {
      this.trends.responseTime = 'improving';
    } else {
      this.trends.responseTime = 'stable';
    }

    // Analyze error rate trend
    const olderErrorRate = (olderQueries.filter(q => !q.success).length / olderQueries.length) * 100;
    const newerErrorRate = (newerQueries.filter(q => !q.success).length / newerQueries.length) * 100;
    
    if (newerErrorRate > olderErrorRate + 2) {
      this.trends.errorRate = 'degrading';
    } else if (newerErrorRate < olderErrorRate - 2) {
      this.trends.errorRate = 'improving';
    } else {
      this.trends.errorRate = 'stable';
    }

    // Analyze reliability trend
    const recentSuccessRate = (recentQueries.filter(q => q.success).length / recentQueries.length) * 100;
    
    if (recentSuccessRate < this.thresholds.reliability.acceptable) {
      this.trends.reliability = 'degrading';
    } else if (recentSuccessRate > this.thresholds.reliability.good) {
      this.trends.reliability = 'good';
    } else {
      this.trends.reliability = 'stable';
    }

    this.trends.lastAnalysis = Date.now();
  }

  /**
   * Get performance assessment
   */
  getPerformanceAssessment() {
    const metrics = this.metrics.getSnapshot();
    
    const assessment = {
      overall: 'good',
      responseTime: this.assessResponseTime(metrics.responseTime.average),
      errorRate: this.assessErrorRate(metrics.errorRate.rate),
      reliability: this.assessReliability(metrics.reliability.successRate),
      bandwidth: this.assessBandwidth(metrics.bandwidth.utilization),
      trends: this.trends,
      recommendations: []
    };

    // Determine overall assessment
    const scores = [assessment.responseTime, assessment.errorRate, assessment.reliability].map(score => {
      switch (score) {
        case 'good': return 3;
        case 'acceptable': return 2;
        case 'poor': return 1;
        default: return 0;
      }
    });
    
    const avgScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    
    if (avgScore >= 2.5) {
      assessment.overall = 'good';
    } else if (avgScore >= 1.5) {
      assessment.overall = 'acceptable';
    } else {
      assessment.overall = 'poor';
    }

    // Generate recommendations
    assessment.recommendations = this.generateRecommendations(assessment);

    return assessment;
  }

  /**
   * Assess response time performance
   */
  assessResponseTime(avgResponseTime) {
    if (avgResponseTime <= this.thresholds.responseTime.good) return 'good';
    if (avgResponseTime <= this.thresholds.responseTime.acceptable) return 'acceptable';
    return 'poor';
  }

  /**
   * Assess error rate performance
   */
  assessErrorRate(errorRate) {
    if (errorRate <= this.thresholds.errorRate.good) return 'good';
    if (errorRate <= this.thresholds.errorRate.acceptable) return 'acceptable';
    return 'poor';
  }

  /**
   * Assess reliability performance
   */
  assessReliability(successRate) {
    if (successRate >= this.thresholds.reliability.good) return 'good';
    if (successRate >= this.thresholds.reliability.acceptable) return 'acceptable';
    return 'poor';
  }

  /**
   * Assess bandwidth performance
   */
  assessBandwidth(utilization) {
    if (utilization < 50) return 'good';
    if (utilization < 80) return 'acceptable';
    return 'poor';
  }

  /**
   * Generate performance recommendations
   */
  generateRecommendations(assessment) {
    const recommendations = [];

    if (assessment.responseTime === 'poor') {
      recommendations.push({
        type: 'performance',
        priority: 'high',
        message: `Response time is poor (${this.metrics.metrics.responseTime.average.toFixed(0)}ms)`,
        suggestions: [
          'Increase polling interval to reduce load',
          'Check OBD adapter connection quality',
          'Consider using batch queries if supported'
        ]
      });
    }

    if (assessment.errorRate === 'poor') {
      recommendations.push({
        type: 'reliability',
        priority: 'high',
        message: `Error rate is high (${this.metrics.metrics.errorRate.rate.toFixed(1)}%)`,
        suggestions: [
          'Check if PID is supported by this vehicle',
          'Increase retry attempts',
          'Review PID query format'
        ]
      });
    }

    if (this.trends.responseTime === 'degrading') {
      recommendations.push({
        type: 'trend',
        priority: 'medium',
        message: 'Response time is degrading over time',
        suggestions: [
          'Monitor for connection issues',
          'Consider reducing query frequency',
          'Check for interference from other processes'
        ]
      });
    }

    if (this.trends.errorRate === 'degrading') {
      recommendations.push({
        type: 'trend',
        priority: 'medium',
        message: 'Error rate is increasing',
        suggestions: [
          'Investigate recent system changes',
          'Check vehicle ECU health',
          'Consider temporary PID deactivation'
        ]
      });
    }

    return recommendations;
  }

  /**
   * Get optimal polling interval based on performance
   */
  getOptimalPollingInterval() {
    const assessment = this.getPerformanceAssessment();
    const currentInterval = this.settings.pollingInterval;
    let recommendedInterval = currentInterval;

    if (assessment.overall === 'poor') {
      // Increase interval by 50% for poor performance
      recommendedInterval = Math.min(currentInterval * 1.5, 10000);
    } else if (assessment.overall === 'good' && currentInterval > 100) {
      // Decrease interval by 20% for good performance, but not below 100ms
      recommendedInterval = Math.max(currentInterval * 0.8, 100);
    }

    // Adjust based on PID priority
    if (this.settings.isCritical) {
      recommendedInterval = Math.max(recommendedInterval * 0.5, 50);
    } else if (this.priority === 'low') {
      recommendedInterval = Math.min(recommendedInterval * 2, 30000);
    }

    return Math.round(recommendedInterval);
  }
}

/**
 * Main PID Performance Profiling System
 */
class PIDPerformanceProfiler extends EventEmitter {
  constructor(options = {}) {
    super();

    this.options = {
      enableTrendAnalysis: options.enableTrendAnalysis !== false,
      enableAutoOptimization: options.enableAutoOptimization !== false,
      profileUpdateInterval: options.profileUpdateInterval || 30000, // 30 seconds
      maxTrackedPIDs: options.maxTrackedPIDs || 200,
      enableDetailedLogging: options.enableDetailedLogging || false,
      ...options
    };

    // PID trackers
    this.pidTrackers = new Map();
    this.globalMetrics = new PerformanceMetrics();
    
    // System performance state
    this.systemState = {
      isActive: false,
      startTime: null,
      totalQueries: 0,
      activePIDs: 0,
      systemLoad: 0,
      memoryUsage: 0,
      averageSystemResponseTime: 0
    };

    // Optimization engine
    this.optimizationEngine = {
      lastOptimization: null,
      optimizationHistory: [],
      currentStrategy: 'balanced',
      strategies: ['performance', 'balanced', 'conservative', 'aggressive']
    };

    // Performance dashboard data
    this.dashboardData = {
      summary: {},
      topPerformers: [],
      worstPerformers: [],
      systemHealth: 'good',
      alerts: [],
      trends: {}
    };

    // Start background tasks
    if (this.options.enableTrendAnalysis) {
      this.startTrendAnalysis();
    }

    if (this.options.enableAutoOptimization) {
      this.startAutoOptimization();
    }

    console.log('PID Performance Profiler initialized');
  }

  /**
   * Register a PID for performance tracking
   */
  registerPID(pidCode, pidName = 'Unknown', settings = {}) {
    if (this.pidTrackers.has(pidCode)) {
      console.warn(`PID ${pidCode} already registered`);
      return this.pidTrackers.get(pidCode);
    }

    if (this.pidTrackers.size >= this.options.maxTrackedPIDs) {
      throw new Error(`Maximum tracked PIDs limit reached (${this.options.maxTrackedPIDs})`);
    }

    const tracker = new PIDPerformanceTracker(pidCode, pidName);
    
    // Apply custom settings
    Object.assign(tracker.settings, settings);

    this.pidTrackers.set(pidCode, tracker);
    this.systemState.activePIDs = this.pidTrackers.size;

    this.emit('pidRegistered', { pidCode, pidName });

    if (this.options.enableDetailedLogging) {
      console.log(`Registered PID ${pidCode} (${pidName}) for performance tracking`);
    }

    return tracker;
  }

  /**
   * Record a PID query result
   */
  recordPIDQuery(pidCode, success, responseTime, dataSize = 0, errorType = null) {
    const tracker = this.pidTrackers.get(pidCode);
    if (!tracker) {
      console.warn(`PID ${pidCode} not registered for tracking`);
      return;
    }

    // Record in individual tracker
    tracker.recordQuery(success, responseTime, dataSize, errorType);

    // Record in global metrics
    if (success) {
      this.globalMetrics.recordSuccess(responseTime, dataSize);
    } else {
      this.globalMetrics.recordError(errorType, responseTime);
    }

    // Update system state
    this.systemState.totalQueries++;
    this.updateSystemMetrics();

    // Emit performance event
    this.emit('pidQueryRecorded', {
      pidCode,
      success,
      responseTime,
      dataSize,
      errorType
    });

    // Check for performance alerts
    this.checkPerformanceAlerts(tracker);
  }

  /**
   * Start performance profiling
   */
  startProfiling() {
    if (this.systemState.isActive) {
      console.warn('Performance profiling already active');
      return;
    }

    this.systemState.isActive = true;
    this.systemState.startTime = Date.now();

    // Reset all metrics
    this.globalMetrics.reset();
    for (const tracker of this.pidTrackers.values()) {
      tracker.metrics.reset();
    }

    this.emit('profilingStarted');
    console.log('PID Performance Profiling started');
  }

  /**
   * Stop performance profiling
   */
  stopProfiling() {
    if (!this.systemState.isActive) {
      console.warn('Performance profiling not active');
      return;
    }

    this.systemState.isActive = false;

    const report = this.generatePerformanceReport();
    this.emit('profilingStopped', report);
    
    console.log('PID Performance Profiling stopped');
    return report;
  }

  /**
   * Get comprehensive performance report
   */
  generatePerformanceReport() {
    const report = {
      timestamp: Date.now(),
      systemState: { ...this.systemState },
      globalMetrics: this.globalMetrics.getSnapshot(),
      pidPerformance: {},
      summary: {},
      recommendations: [],
      optimizationHistory: [...this.optimizationEngine.optimizationHistory]
    };

    // Generate individual PID reports
    for (const [pidCode, tracker] of this.pidTrackers) {
      report.pidPerformance[pidCode] = {
        pidName: tracker.pidName,
        metrics: tracker.metrics.getSnapshot(),
        assessment: tracker.getPerformanceAssessment(),
        optimalInterval: tracker.getOptimalPollingInterval(),
        settings: tracker.settings,
        trends: tracker.trends
      };
    }

    // Generate summary statistics
    const assessments = Object.values(report.pidPerformance).map(p => p.assessment);
    report.summary = {
      totalPIDs: this.pidTrackers.size,
      goodPerformance: assessments.filter(a => a.overall === 'good').length,
      acceptablePerformance: assessments.filter(a => a.overall === 'acceptable').length,
      poorPerformance: assessments.filter(a => a.overall === 'poor').length,
      averageResponseTime: this.globalMetrics.metrics.responseTime.average,
      globalErrorRate: this.globalMetrics.metrics.errorRate.rate,
      systemReliability: this.globalMetrics.metrics.reliability.successRate,
      bandwidthUtilization: this.globalMetrics.metrics.bandwidth.utilization
    };

    // Generate system-level recommendations
    report.recommendations = this.generateSystemRecommendations(report);

    return report;
  }

  /**
   * Update system-level metrics
   */
  updateSystemMetrics() {
    // Calculate average system response time
    const allResponseTimes = [];
    for (const tracker of this.pidTrackers.values()) {
      allResponseTimes.push(...tracker.metrics.metrics.responseTime.samples);
    }

    if (allResponseTimes.length > 0) {
      this.systemState.averageSystemResponseTime = 
        allResponseTimes.reduce((sum, rt) => sum + rt, 0) / allResponseTimes.length;
    }

    // Calculate system load (simplified)
    const activePIDs = Array.from(this.pidTrackers.values()).filter(t => t.isActive).length;
    const totalBandwidth = this.globalMetrics.metrics.bandwidth.bytesPerSecond;
    this.systemState.systemLoad = Math.min((totalBandwidth / 50000) * 100, 100); // Normalize to 50KB/s max

    // Update dashboard data
    this.updateDashboard();
  }

  /**
   * Update dashboard data
   */
  updateDashboard() {
    const allTrackers = Array.from(this.pidTrackers.values());
    
    // Top performers
    this.dashboardData.topPerformers = allTrackers
      .map(t => ({ pidCode: t.pidCode, pidName: t.pidName, assessment: t.getPerformanceAssessment() }))
      .filter(p => p.assessment.overall === 'good')
      .sort((a, b) => a.assessment.responseTime - b.assessment.responseTime)
      .slice(0, 5);

    // Worst performers
    this.dashboardData.worstPerformers = allTrackers
      .map(t => ({ pidCode: t.pidCode, pidName: t.pidName, assessment: t.getPerformanceAssessment() }))
      .filter(p => p.assessment.overall === 'poor')
      .sort((a, b) => b.assessment.errorRate - a.assessment.errorRate)
      .slice(0, 5);

    // System health
    const globalAssessment = this.assessGlobalPerformance();
    this.dashboardData.systemHealth = globalAssessment.overall;

    // Update summary
    this.dashboardData.summary = {
      activePIDs: this.systemState.activePIDs,
      totalQueries: this.systemState.totalQueries,
      systemLoad: this.systemState.systemLoad,
      averageResponseTime: this.systemState.averageSystemResponseTime,
      globalErrorRate: this.globalMetrics.metrics.errorRate.rate,
      uptime: this.systemState.startTime ? Date.now() - this.systemState.startTime : 0
    };
  }

  /**
   * Assess global performance
   */
  assessGlobalPerformance() {
    const globalMetrics = this.globalMetrics.getSnapshot();
    
    const assessment = {
      overall: 'good',
      responseTime: globalMetrics.responseTime.average <= 500 ? 'good' : 
                   globalMetrics.responseTime.average <= 1000 ? 'acceptable' : 'poor',
      errorRate: globalMetrics.errorRate.rate <= 2 ? 'good' : 
                globalMetrics.errorRate.rate <= 5 ? 'acceptable' : 'poor',
      reliability: globalMetrics.reliability.successRate >= 98 ? 'good' : 
                  globalMetrics.reliability.successRate >= 95 ? 'acceptable' : 'poor',
      bandwidth: globalMetrics.bandwidth.utilization <= 60 ? 'good' : 
                globalMetrics.bandwidth.utilization <= 85 ? 'acceptable' : 'poor'
    };

    // Determine overall assessment
    const scores = Object.values(assessment).slice(1).map(score => {
      switch (score) {
        case 'good': return 3;
        case 'acceptable': return 2;
        case 'poor': return 1;
        default: return 0;
      }
    });
    
    const avgScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    
    if (avgScore >= 2.5) {
      assessment.overall = 'good';
    } else if (avgScore >= 1.5) {
      assessment.overall = 'acceptable';
    } else {
      assessment.overall = 'poor';
    }

    return assessment;
  }

  /**
   * Check for performance alerts
   */
  checkPerformanceAlerts(tracker) {
    const assessment = tracker.getPerformanceAssessment();
    const now = Date.now();

    // Clear old alerts for this PID
    this.dashboardData.alerts = this.dashboardData.alerts.filter(
      alert => alert.pidCode !== tracker.pidCode || (now - alert.timestamp) < 300000 // 5 minutes
    );

    // Check for new alerts
    if (assessment.overall === 'poor') {
      this.dashboardData.alerts.push({
        level: 'error',
        pidCode: tracker.pidCode,
        pidName: tracker.pidName,
        message: `PID ${tracker.pidCode} performance is poor`,
        timestamp: now,
        details: assessment
      });

      this.emit('performanceAlert', {
        level: 'error',
        pidCode: tracker.pidCode,
        assessment
      });
    } else if (assessment.trends.responseTime === 'degrading') {
      this.dashboardData.alerts.push({
        level: 'warning',
        pidCode: tracker.pidCode,
        pidName: tracker.pidName,
        message: `PID ${tracker.pidCode} response time degrading`,
        timestamp: now,
        details: assessment
      });

      this.emit('performanceAlert', {
        level: 'warning',
        pidCode: tracker.pidCode,
        assessment
      });
    }
  }

  /**
   * Generate system-level recommendations
   */
  generateSystemRecommendations(report) {
    const recommendations = [];

    // System load recommendations
    if (this.systemState.systemLoad > 80) {
      recommendations.push({
        type: 'system',
        priority: 'high',
        message: 'System load is high',
        suggestions: [
          'Reduce polling frequency for non-critical PIDs',
          'Implement PID batching to reduce overhead',
          'Consider disabling least important PIDs temporarily'
        ]
      });
    }

    // Error rate recommendations
    if (report.globalMetrics.errorRate.rate > 10) {
      recommendations.push({
        type: 'reliability',
        priority: 'high',
        message: 'Global error rate is high',
        suggestions: [
          'Check OBD adapter connection',
          'Review vehicle compatibility settings',
          'Consider reducing concurrent PID queries'
        ]
      });
    }

    // Performance optimization recommendations
    if (report.summary.poorPerformance > report.summary.goodPerformance) {
      recommendations.push({
        type: 'optimization',
        priority: 'medium',
        message: 'More PIDs have poor performance than good',
        suggestions: [
          'Run auto-optimization to adjust polling strategies',
          'Review PID priority settings',
          'Consider upgrading OBD hardware'
        ]
      });
    }

    return recommendations;
  }

  /**
   * Start trend analysis background task
   */
  startTrendAnalysis() {
    setInterval(() => {
      if (this.systemState.isActive) {
        this.performTrendAnalysis();
      }
    }, 60000); // Every minute
  }

  /**
   * Perform trend analysis
   */
  performTrendAnalysis() {
    for (const tracker of this.pidTrackers.values()) {
      tracker.analyzeTrends();
    }

    this.emit('trendAnalysisComplete');
  }

  /**
   * Start auto-optimization background task
   */
  startAutoOptimization() {
    setInterval(() => {
      if (this.systemState.isActive && this.options.enableAutoOptimization) {
        this.performAutoOptimization();
      }
    }, this.options.profileUpdateInterval);
  }

  /**
   * Perform automatic optimization
   */
  performAutoOptimization() {
    const optimizations = [];
    
    for (const [pidCode, tracker] of this.pidTrackers) {
      const assessment = tracker.getPerformanceAssessment();
      const currentInterval = tracker.settings.pollingInterval;
      const optimalInterval = tracker.getOptimalPollingInterval();

      if (Math.abs(currentInterval - optimalInterval) > 100) {
        optimizations.push({
          pidCode,
          pidName: tracker.pidName,
          currentInterval,
          optimalInterval,
          reason: assessment.overall === 'poor' ? 'poor performance' : 'optimization opportunity'
        });

        // Apply optimization
        tracker.settings.pollingInterval = optimalInterval;
      }
    }

    if (optimizations.length > 0) {
      this.optimizationEngine.optimizationHistory.push({
        timestamp: Date.now(),
        optimizations,
        strategy: this.optimizationEngine.currentStrategy
      });

      // Keep only last 20 optimizations
      if (this.optimizationEngine.optimizationHistory.length > 20) {
        this.optimizationEngine.optimizationHistory.shift();
      }

      this.optimizationEngine.lastOptimization = Date.now();

      this.emit('autoOptimizationApplied', optimizations);

      if (this.options.enableDetailedLogging) {
        console.log(`Applied ${optimizations.length} performance optimizations`);
      }
    }
  }

  /**
   * Get real-time dashboard data
   */
  getDashboardData() {
    return JSON.parse(JSON.stringify(this.dashboardData));
  }

  /**
   * Get PID tracker by code
   */
  getPIDTracker(pidCode) {
    return this.pidTrackers.get(pidCode);
  }

  /**
   * Get all PID trackers
   */
  getAllPIDTrackers() {
    return Array.from(this.pidTrackers.values());
  }

  /**
   * Remove PID tracker
   */
  unregisterPID(pidCode) {
    if (this.pidTrackers.delete(pidCode)) {
      this.systemState.activePIDs = this.pidTrackers.size;
      this.emit('pidUnregistered', { pidCode });
      
      if (this.options.enableDetailedLogging) {
        console.log(`Unregistered PID ${pidCode} from performance tracking`);
      }
      
      return true;
    }
    return false;
  }

  /**
   * Clear all performance data
   */
  clearAllData() {
    this.pidTrackers.clear();
    this.globalMetrics.reset();
    this.systemState.totalQueries = 0;
    this.systemState.activePIDs = 0;
    this.dashboardData.alerts = [];
    this.optimizationEngine.optimizationHistory = [];
    
    this.emit('allDataCleared');
    console.log('All performance tracking data cleared');
  }
}

module.exports = {
  PIDPerformanceProfiler,
  PIDPerformanceTracker,
  PerformanceMetrics
};