/**
 * Advanced Performance Metrics Collection System
 * 
 * Comprehensive performance measurement and analysis toolkit for GaugeForge
 * testing. Provides detailed metrics collection, trend analysis, and 
 * performance regression detection.
 * 
 * @author Performance Test Engineer
 * @version 1.0.0
 */

const EventEmitter = require('events');
const os = require('os');

/**
 * Performance metrics categories and their measurement specifications
 */
const METRIC_SPECIFICATIONS = {
  // Response time metrics
  response_time: {
    unit: 'ms',
    target: 200,
    warning: 500,
    critical: 1000,
    percentiles: [50, 90, 95, 99]
  },
  
  // Throughput metrics  
  throughput: {
    unit: 'ops/sec',
    target: 10,
    warning: 5,
    critical: 2,
    direction: 'higher_better'
  },
  
  // Resource utilization
  cpu_usage: {
    unit: '%',
    target: 30,
    warning: 60,
    critical: 90,
    direction: 'lower_better'
  },
  
  memory_usage: {
    unit: 'MB',
    target: 200,
    warning: 400,
    critical: 800,
    direction: 'lower_better'
  },
  
  // Gauge-specific metrics
  gauge_render_time: {
    unit: 'ms',
    target: 16,  // 60fps target
    warning: 33, // 30fps
    critical: 66, // 15fps
    percentiles: [50, 90, 95, 99]
  },
  
  gauge_update_frequency: {
    unit: 'fps',
    target: 60,
    warning: 30,
    critical: 15,
    direction: 'higher_better'
  }
};

/**
 * Advanced Performance Metrics Collector
 */
class PerformanceMetricsCollector extends EventEmitter {
  constructor(options = {}) {
    super();
    
    this.config = {
      sampleInterval: options.sampleInterval || 1000, // ms
      historyRetention: options.historyRetention || 300000, // 5 minutes
      calculatePercentiles: options.calculatePercentiles !== false,
      enableTrendAnalysis: options.enableTrendAnalysis !== false,
      enableRegressionDetection: options.enableRegressionDetection !== false,
      ...options
    };

    // Metrics storage
    this.metrics = new Map();
    this.historicalData = [];
    this.baselines = new Map();
    this.trends = new Map();
    
    // Collection state
    this.isCollecting = false;
    this.collectionStartTime = null;
    this.sampleCount = 0;
    
    // Performance tracking
    this.performanceStats = {
      totalSamples: 0,
      totalMetrics: 0,
      collectionOverhead: 0,
      lastCollectionTime: 0
    };

    this.initializeMetrics();
    console.log('Performance Metrics Collector initialized');
  }

  /**
   * Initialize metric containers based on specifications
   */
  initializeMetrics() {
    for (const [metricName, spec] of Object.entries(METRIC_SPECIFICATIONS)) {
      this.metrics.set(metricName, {
        specification: spec,
        samples: [],
        current: null,
        statistics: {
          count: 0,
          sum: 0,
          min: Infinity,
          max: -Infinity,
          mean: 0,
          variance: 0,
          standardDeviation: 0,
          percentiles: spec.percentiles ? {} : null
        },
        trend: {
          direction: 'stable',
          slope: 0,
          confidence: 0,
          recentSamples: []
        },
        alerts: {
          currentLevel: 'normal',
          lastAlert: null,
          alertHistory: []
        }
      });
    }
  }

  /**
   * Start metrics collection
   */
  startCollection() {
    if (this.isCollecting) {
      console.warn('Metrics collection already in progress');
      return;
    }

    this.isCollecting = true;
    this.collectionStartTime = Date.now();
    this.sampleCount = 0;
    
    // Start system metrics collection
    this.systemMetricsInterval = setInterval(() => {
      this.collectSystemMetrics();
    }, this.config.sampleInterval);

    // Start historical data cleanup
    this.cleanupInterval = setInterval(() => {
      this.cleanupHistoricalData();
    }, this.config.historyRetention / 10); // Cleanup every 10% of retention period

    this.emit('collectionStarted', {
      timestamp: this.collectionStartTime,
      config: { ...this.config }
    });

    console.log('Performance metrics collection started');
  }

  /**
   * Stop metrics collection
   */
  stopCollection() {
    if (!this.isCollecting) {
      return;
    }

    this.isCollecting = false;
    
    if (this.systemMetricsInterval) {
      clearInterval(this.systemMetricsInterval);
    }
    
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }

    const endTime = Date.now();
    const duration = endTime - this.collectionStartTime;
    
    this.emit('collectionStopped', {
      timestamp: endTime,
      duration,
      totalSamples: this.sampleCount,
      summary: this.generateCollectionSummary()
    });

    console.log(`Performance metrics collection stopped after ${duration}ms`);
  }

  /**
   * Record a performance metric sample
   */
  recordMetric(metricName, value, timestamp = null) {
    const recordTime = Date.now();
    const sampleTimestamp = timestamp || recordTime;
    
    if (!this.metrics.has(metricName)) {
      console.warn(`Unknown metric: ${metricName}`);
      return;
    }

    const metric = this.metrics.get(metricName);
    const sample = {
      value,
      timestamp: sampleTimestamp,
      recordTime
    };

    // Add sample to metric
    metric.samples.push(sample);
    metric.current = value;
    
    // Update statistics
    this.updateStatistics(metric, value);
    
    // Update trend analysis if enabled
    if (this.config.enableTrendAnalysis) {
      this.updateTrendAnalysis(metricName, metric, value, sampleTimestamp);
    }
    
    // Check alert thresholds
    this.checkAlertThresholds(metricName, metric, value);
    
    // Add to historical data
    this.historicalData.push({
      metric: metricName,
      value,
      timestamp: sampleTimestamp
    });
    
    this.sampleCount++;
    this.performanceStats.totalSamples++;
    this.performanceStats.totalMetrics++;
    this.performanceStats.lastCollectionTime = recordTime;

    // Calculate collection overhead
    const overhead = Date.now() - recordTime;
    this.performanceStats.collectionOverhead = 
      (this.performanceStats.collectionOverhead + overhead) / 2;

    this.emit('metricRecorded', {
      metric: metricName,
      value,
      timestamp: sampleTimestamp,
      statistics: { ...metric.statistics }
    });
  }

  /**
   * Record multiple metrics at once (batch operation)
   */
  recordMetricsBatch(metricsData, timestamp = null) {
    const batchTimestamp = timestamp || Date.now();
    
    for (const [metricName, value] of Object.entries(metricsData)) {
      this.recordMetric(metricName, value, batchTimestamp);
    }
    
    this.emit('batchRecorded', {
      timestamp: batchTimestamp,
      metricCount: Object.keys(metricsData).length,
      metrics: metricsData
    });
  }

  /**
   * Update statistical calculations for a metric
   */
  updateStatistics(metric, value) {
    const stats = metric.statistics;
    
    stats.count++;
    stats.sum += value;
    stats.min = Math.min(stats.min, value);
    stats.max = Math.max(stats.max, value);
    stats.mean = stats.sum / stats.count;
    
    // Calculate running variance (Welford's online algorithm)
    if (stats.count === 1) {
      stats.variance = 0;
      stats.standardDeviation = 0;
    } else {
      const delta = value - stats.mean;
      const delta2 = value - stats.mean; // After mean update
      stats.variance += delta * delta2;
      const sampleVariance = stats.variance / (stats.count - 1);
      stats.standardDeviation = Math.sqrt(sampleVariance);
    }
    
    // Calculate percentiles if enabled
    if (this.config.calculatePercentiles && metric.specification.percentiles) {
      this.calculatePercentiles(metric);
    }
  }

  /**
   * Calculate percentiles for a metric
   */
  calculatePercentiles(metric) {
    const values = metric.samples.map(s => s.value).sort((a, b) => a - b);
    const percentiles = metric.specification.percentiles;
    
    for (const p of percentiles) {
      const index = Math.ceil((p / 100) * values.length) - 1;
      metric.statistics.percentiles[`p${p}`] = values[Math.max(0, index)] || 0;
    }
  }

  /**
   * Update trend analysis for a metric
   */
  updateTrendAnalysis(metricName, metric, value, timestamp) {
    const trend = metric.trend;
    const maxTrendSamples = 20;
    
    // Add to recent samples
    trend.recentSamples.push({ value, timestamp });
    
    // Maintain sliding window
    if (trend.recentSamples.length > maxTrendSamples) {
      trend.recentSamples.shift();
    }
    
    // Calculate trend if we have enough samples
    if (trend.recentSamples.length >= 5) {
      const trendAnalysis = this.calculateTrend(trend.recentSamples);
      trend.direction = trendAnalysis.direction;
      trend.slope = trendAnalysis.slope;
      trend.confidence = trendAnalysis.confidence;
      
      // Store trend in trends map for historical tracking
      if (!this.trends.has(metricName)) {
        this.trends.set(metricName, []);
      }
      
      this.trends.get(metricName).push({
        timestamp,
        direction: trend.direction,
        slope: trend.slope,
        confidence: trend.confidence
      });
    }
  }

  /**
   * Calculate trend direction and slope using linear regression
   */
  calculateTrend(samples) {
    const n = samples.length;
    if (n < 2) return { direction: 'stable', slope: 0, confidence: 0 };
    
    // Convert timestamps to relative time (seconds from first sample)
    const startTime = samples[0].timestamp;
    const dataPoints = samples.map(s => ({
      x: (s.timestamp - startTime) / 1000, // seconds
      y: s.value
    }));
    
    // Linear regression calculation
    const sumX = dataPoints.reduce((sum, p) => sum + p.x, 0);
    const sumY = dataPoints.reduce((sum, p) => sum + p.y, 0);
    const sumXY = dataPoints.reduce((sum, p) => sum + (p.x * p.y), 0);
    const sumXX = dataPoints.reduce((sum, p) => sum + (p.x * p.x), 0);
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    
    // Calculate correlation coefficient for confidence
    const meanX = sumX / n;
    const meanY = sumY / n;
    
    const numerator = dataPoints.reduce((sum, p) => 
      sum + (p.x - meanX) * (p.y - meanY), 0);
    const denomX = Math.sqrt(dataPoints.reduce((sum, p) => 
      sum + Math.pow(p.x - meanX, 2), 0));
    const denomY = Math.sqrt(dataPoints.reduce((sum, p) => 
      sum + Math.pow(p.y - meanY, 2), 0));
    
    const correlation = denomX === 0 || denomY === 0 ? 0 : numerator / (denomX * denomY);
    const confidence = Math.abs(correlation);
    
    // Determine trend direction
    let direction = 'stable';
    if (Math.abs(slope) > 0.1 && confidence > 0.3) { // Thresholds for significance
      direction = slope > 0 ? 'increasing' : 'decreasing';
    }
    
    return {
      direction,
      slope: Math.round(slope * 1000) / 1000, // Round to 3 decimal places
      confidence: Math.round(confidence * 100) / 100 // Round to 2 decimal places
    };
  }

  /**
   * Check alert thresholds and trigger alerts if necessary
   */
  checkAlertThresholds(metricName, metric, value) {
    const spec = metric.specification;
    const alerts = metric.alerts;
    
    let alertLevel = 'normal';
    
    if (spec.critical !== undefined) {
      if ((spec.direction === 'lower_better' && value >= spec.critical) ||
          (spec.direction === 'higher_better' && value <= spec.critical) ||
          (!spec.direction && value >= spec.critical)) {
        alertLevel = 'critical';
      }
    }
    
    if (alertLevel === 'normal' && spec.warning !== undefined) {
      if ((spec.direction === 'lower_better' && value >= spec.warning) ||
          (spec.direction === 'higher_better' && value <= spec.warning) ||
          (!spec.direction && value >= spec.warning)) {
        alertLevel = 'warning';
      }
    }
    
    // Trigger alert if level changed
    if (alertLevel !== alerts.currentLevel) {
      const previousLevel = alerts.currentLevel;
      alerts.currentLevel = alertLevel;
      alerts.lastAlert = Date.now();
      
      const alert = {
        timestamp: alerts.lastAlert,
        metric: metricName,
        value,
        level: alertLevel,
        previousLevel,
        specification: spec
      };
      
      alerts.alertHistory.push(alert);
      
      this.emit('alert', alert);
      
      if (alertLevel !== 'normal') {
        console.warn(`Performance Alert [${alertLevel.toUpperCase()}]: ${metricName} = ${value}${spec.unit} (threshold: ${spec[alertLevel]}${spec.unit})`);
      }
    }
  }

  /**
   * Collect system-level performance metrics
   */
  collectSystemMetrics() {
    try {
      // CPU usage (approximation)
      const cpuUsage = this.estimateCpuUsage();
      if (cpuUsage !== null) {
        this.recordMetric('cpu_usage', cpuUsage);
      }
      
      // Memory usage
      const memoryInfo = process.memoryUsage();
      const memoryUsageMB = Math.round(memoryInfo.rss / 1024 / 1024);
      this.recordMetric('memory_usage', memoryUsageMB);
      
      // System load average (Unix systems)
      if (os.loadavg) {
        const [load1min] = os.loadavg();
        this.recordMetric('system_load', Math.round(load1min * 100) / 100);
      }
      
    } catch (error) {
      console.warn('Error collecting system metrics:', error.message);
    }
  }

  /**
   * Estimate CPU usage (simplified approach)
   */
  estimateCpuUsage() {
    try {
      if (!this.lastCpuUsage) {
        this.lastCpuUsage = process.cpuUsage();
        return null; // Need baseline
      }
      
      const currentUsage = process.cpuUsage(this.lastCpuUsage);
      const totalTime = currentUsage.user + currentUsage.system;
      
      // Convert to percentage (approximation)
      const cpuPercent = (totalTime / (this.config.sampleInterval * 1000)) * 100;
      
      this.lastCpuUsage = process.cpuUsage();
      
      return Math.min(100, Math.max(0, Math.round(cpuPercent * 10) / 10));
      
    } catch (error) {
      return null;
    }
  }

  /**
   * Set performance baseline for regression detection
   */
  setBaseline(baselineName, metrics = null) {
    const baselineMetrics = metrics || this.getCurrentMetrics();
    
    this.baselines.set(baselineName, {
      timestamp: Date.now(),
      metrics: baselineMetrics,
      metricCount: Object.keys(baselineMetrics).length,
      environment: this.captureEnvironmentInfo()
    });
    
    console.log(`Performance baseline '${baselineName}' set with ${Object.keys(baselineMetrics).length} metrics`);
    
    this.emit('baselineSet', {
      name: baselineName,
      metrics: baselineMetrics,
      timestamp: Date.now()
    });
  }

  /**
   * Compare current metrics against a baseline
   */
  compareToBaseline(baselineName, currentMetrics = null) {
    const baseline = this.baselines.get(baselineName);
    if (!baseline) {
      throw new Error(`Baseline '${baselineName}' not found`);
    }
    
    const current = currentMetrics || this.getCurrentMetrics();
    const comparison = {
      baselineName,
      timestamp: Date.now(),
      regressions: [],
      improvements: [],
      stable: [],
      summary: {
        totalMetrics: 0,
        regressedMetrics: 0,
        improvedMetrics: 0,
        stableMetrics: 0
      }
    };
    
    for (const [metricName, currentValue] of Object.entries(current)) {
      const baselineValue = baseline.metrics[metricName];
      if (baselineValue === undefined) continue;
      
      comparison.summary.totalMetrics++;
      
      const percentageChange = ((currentValue - baselineValue) / baselineValue) * 100;
      const metricSpec = METRIC_SPECIFICATIONS[metricName];
      
      // Determine if this is a regression, improvement, or stable
      let category = 'stable';
      const significanceThreshold = 5; // 5% change threshold
      
      if (Math.abs(percentageChange) > significanceThreshold) {
        if (metricSpec && metricSpec.direction === 'lower_better') {
          category = percentageChange > 0 ? 'regression' : 'improvement';
        } else if (metricSpec && metricSpec.direction === 'higher_better') {
          category = percentageChange < 0 ? 'regression' : 'improvement';
        } else {
          // For metrics without clear direction, treat increases as potential regressions
          category = percentageChange > 0 ? 'regression' : 'improvement';
        }
      }
      
      const metricComparison = {
        metric: metricName,
        baseline: baselineValue,
        current: currentValue,
        change: currentValue - baselineValue,
        percentageChange: Math.round(percentageChange * 100) / 100,
        category,
        specification: metricSpec
      };
      
      comparison[category === 'regression' ? 'regressions' : 
                  category === 'improvement' ? 'improvements' : 'stable'].push(metricComparison);
      
      comparison.summary[`${category === 'regression' ? 'regressed' : 
                           category === 'improvement' ? 'improved' : 'stable'}Metrics`]++;
    }
    
    // Emit regression alert if any found
    if (comparison.regressions.length > 0) {
      this.emit('performanceRegression', comparison);
    }
    
    return comparison;
  }

  /**
   * Get current snapshot of all metrics
   */
  getCurrentMetrics() {
    const currentMetrics = {};
    
    for (const [metricName, metric] of this.metrics.entries()) {
      currentMetrics[metricName] = {
        current: metric.current,
        mean: metric.statistics.mean,
        min: metric.statistics.min === Infinity ? null : metric.statistics.min,
        max: metric.statistics.max === -Infinity ? null : metric.statistics.max,
        count: metric.statistics.count,
        standardDeviation: metric.statistics.standardDeviation,
        percentiles: metric.statistics.percentiles,
        trend: { ...metric.trend },
        alertLevel: metric.alerts.currentLevel
      };
    }
    
    return currentMetrics;
  }

  /**
   * Capture environment information for baselines
   */
  captureEnvironmentInfo() {
    return {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      cpuCount: os.cpus().length,
      totalMemory: Math.round(os.totalmem() / 1024 / 1024), // MB
      loadAverage: os.loadavg(),
      timestamp: Date.now()
    };
  }

  /**
   * Clean up old historical data
   */
  cleanupHistoricalData() {
    const cutoffTime = Date.now() - this.config.historyRetention;
    const initialLength = this.historicalData.length;
    
    this.historicalData = this.historicalData.filter(
      data => data.timestamp >= cutoffTime
    );
    
    // Clean up metric samples as well
    for (const metric of this.metrics.values()) {
      metric.samples = metric.samples.filter(
        sample => sample.timestamp >= cutoffTime
      );
    }
    
    const cleanedCount = initialLength - this.historicalData.length;
    if (cleanedCount > 0) {
      console.log(`Cleaned up ${cleanedCount} old performance data points`);
    }
  }

  /**
   * Generate comprehensive collection summary
   */
  generateCollectionSummary() {
    const summary = {
      collectionStats: {
        duration: Date.now() - this.collectionStartTime,
        totalSamples: this.sampleCount,
        averageCollectionOverhead: this.performanceStats.collectionOverhead,
        metricsTracked: this.metrics.size
      },
      currentMetrics: this.getCurrentMetrics(),
      alerts: this.getAlertSummary(),
      trends: this.getTrendSummary(),
      recommendations: this.generateRecommendations()
    };
    
    return summary;
  }

  /**
   * Get summary of all alerts
   */
  getAlertSummary() {
    const alertSummary = {
      active: { normal: 0, warning: 0, critical: 0 },
      history: [],
      totalAlerts: 0
    };
    
    for (const [metricName, metric] of this.metrics.entries()) {
      alertSummary.active[metric.alerts.currentLevel]++;
      alertSummary.totalAlerts += metric.alerts.alertHistory.length;
      
      // Add recent alerts to history
      metric.alerts.alertHistory.forEach(alert => {
        alertSummary.history.push({
          ...alert,
          metric: metricName
        });
      });
    }
    
    // Sort history by timestamp (most recent first)
    alertSummary.history.sort((a, b) => b.timestamp - a.timestamp);
    
    return alertSummary;
  }

  /**
   * Get summary of trend analysis
   */
  getTrendSummary() {
    const trendSummary = { increasing: 0, decreasing: 0, stable: 0 };
    
    for (const metric of this.metrics.values()) {
      if (metric.trend.direction) {
        trendSummary[metric.trend.direction]++;
      }
    }
    
    return trendSummary;
  }

  /**
   * Generate performance recommendations
   */
  generateRecommendations() {
    const recommendations = [];
    
    for (const [metricName, metric] of this.metrics.entries()) {
      const stats = metric.statistics;
      const spec = metric.specification;
      
      // High variability recommendation
      if (stats.count > 10 && stats.standardDeviation > stats.mean * 0.3) {
        recommendations.push({
          type: 'stability',
          metric: metricName,
          severity: 'medium',
          message: `High variability in ${metricName} (σ=${stats.standardDeviation.toFixed(2)})`,
          suggestion: 'Investigate causes of inconsistent performance'
        });
      }
      
      // Trend-based recommendations
      if (metric.trend.confidence > 0.7) {
        if (metric.trend.direction === 'decreasing' && spec.direction === 'higher_better') {
          recommendations.push({
            type: 'performance_degradation',
            metric: metricName,
            severity: 'high',
            message: `${metricName} showing declining trend`,
            suggestion: 'Performance optimization needed'
          });
        } else if (metric.trend.direction === 'increasing' && spec.direction === 'lower_better') {
          recommendations.push({
            type: 'performance_degradation',
            metric: metricName,
            severity: 'high',
            message: `${metricName} showing increasing trend (negative)`,
            suggestion: 'Resource usage optimization needed'
          });
        }
      }
    }
    
    return recommendations;
  }

  /**
   * Export metrics data for analysis
   */
  exportMetricsData(format = 'json') {
    const exportData = {
      timestamp: new Date().toISOString(),
      config: { ...this.config },
      metrics: this.getCurrentMetrics(),
      historicalData: this.historicalData,
      baselines: Object.fromEntries(this.baselines),
      trends: Object.fromEntries(this.trends),
      environment: this.captureEnvironmentInfo(),
      summary: this.generateCollectionSummary()
    };
    
    if (format === 'json') {
      return JSON.stringify(exportData, null, 2);
    } else if (format === 'csv') {
      return this.convertToCSV(exportData);
    }
    
    return exportData;
  }

  /**
   * Convert metrics data to CSV format
   */
  convertToCSV(data) {
    const lines = ['Timestamp,Metric,Value,Unit,Category'];
    
    data.historicalData.forEach(point => {
      const spec = METRIC_SPECIFICATIONS[point.metric];
      const unit = spec ? spec.unit : '';
      lines.push([
        new Date(point.timestamp).toISOString(),
        point.metric,
        point.value,
        unit,
        'historical'
      ].join(','));
    });
    
    return lines.join('\n');
  }
}

module.exports = { 
  PerformanceMetricsCollector, 
  METRIC_SPECIFICATIONS 
};