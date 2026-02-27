/**
 * Performance Test Report Generator
 * 
 * Generates comprehensive performance testing reports with visualizations,
 * trend analysis, and optimization recommendations for the GaugeForge system.
 * 
 * @author Performance Test Engineer
 * @version 1.0.0
 */

const fs = require('fs').promises;
const path = require('path');

/**
 * Performance Report Generator Class
 */
class PerformanceReportGenerator {
  constructor(options = {}) {
    this.config = {
      outputDir: options.outputDir || './performance-reports',
      includeVisualizations: options.includeVisualizations !== false,
      includeRawData: options.includeRawData !== false,
      reportFormats: options.reportFormats || ['html', 'json', 'csv'],
      ...options
    };

    this.reportData = {
      testSuites: [],
      aggregatedMetrics: {},
      trends: [],
      regressions: [],
      recommendations: [],
      environment: {}
    };

    this.initializeReportStructure();
  }

  /**
   * Initialize report structure and environment info
   */
  initializeReportStructure() {
    this.reportData.environment = {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      timestamp: new Date().toISOString(),
      testExecutionId: `perf_test_${Date.now()}`
    };

    console.log(`Performance Report Generator initialized for ${this.reportData.environment.testExecutionId}`);
  }

  /**
   * Add test suite results to report
   */
  addTestSuiteResults(testSuiteName, testResults) {
    const suiteData = {
      name: testSuiteName,
      timestamp: new Date().toISOString(),
      results: testResults,
      summary: this.generateTestSuiteSummary(testResults),
      metrics: this.extractMetricsFromResults(testResults),
      duration: testResults.totalDuration || 0
    };

    this.reportData.testSuites.push(suiteData);
    this.updateAggregatedMetrics(suiteData);

    console.log(`Added test suite results: ${testSuiteName} (${testResults.length || 0} tests)`);
  }

  /**
   * Generate summary for a test suite
   */
  generateTestSuiteSummary(testResults) {
    if (!Array.isArray(testResults)) {
      testResults = [testResults];
    }

    const summary = {
      totalTests: testResults.length,
      passedTests: 0,
      failedTests: 0,
      avgExecutionTime: 0,
      criticalIssues: 0,
      warnings: 0
    };

    let totalExecutionTime = 0;

    testResults.forEach(result => {
      if (result.status === 'passed' || result.success === true) {
        summary.passedTests++;
      } else {
        summary.failedTests++;
      }

      if (result.executionTime) {
        totalExecutionTime += result.executionTime;
      }

      if (result.criticalIssues) {
        summary.criticalIssues += result.criticalIssues.length || 0;
      }

      if (result.warnings) {
        summary.warnings += result.warnings.length || 0;
      }
    });

    summary.avgExecutionTime = summary.totalTests > 0 ? totalExecutionTime / summary.totalTests : 0;
    summary.passRate = summary.totalTests > 0 ? (summary.passedTests / summary.totalTests) * 100 : 0;

    return summary;
  }

  /**
   * Extract performance metrics from test results
   */
  extractMetricsFromResults(testResults) {
    if (!Array.isArray(testResults)) {
      testResults = [testResults];
    }

    const metrics = {
      responseTime: { samples: [], avg: 0, min: Infinity, max: 0 },
      throughput: { samples: [], avg: 0, min: Infinity, max: 0 },
      cpuUsage: { samples: [], avg: 0, min: Infinity, max: 0 },
      memoryUsage: { samples: [], avg: 0, min: Infinity, max: 0 },
      gaugeRenderTime: { samples: [], avg: 0, min: Infinity, max: 0 }
    };

    testResults.forEach(result => {
      // Extract metrics from various result structures
      this.extractMetricValues(result, metrics);
    });

    // Calculate statistics for each metric
    Object.keys(metrics).forEach(metricName => {
      const metric = metrics[metricName];
      if (metric.samples.length > 0) {
        metric.avg = metric.samples.reduce((a, b) => a + b, 0) / metric.samples.length;
        metric.min = Math.min(...metric.samples);
        metric.max = Math.max(...metric.samples);
        metric.count = metric.samples.length;
        
        // Calculate percentiles
        const sortedSamples = [...metric.samples].sort((a, b) => a - b);
        metric.p50 = this.calculatePercentile(sortedSamples, 50);
        metric.p90 = this.calculatePercentile(sortedSamples, 90);
        metric.p95 = this.calculatePercentile(sortedSamples, 95);
        metric.p99 = this.calculatePercentile(sortedSamples, 99);
      }
    });

    return metrics;
  }

  /**
   * Extract metric values from test result objects
   */
  extractMetricValues(result, metrics) {
    // Handle various result structures
    const metricMappings = [
      { source: 'avgResponseTime', target: 'responseTime' },
      { source: 'responseTime', target: 'responseTime' },
      { source: 'latency', target: 'responseTime' },
      { source: 'throughput', target: 'throughput' },
      { source: 'actualFrequency', target: 'throughput' },
      { source: 'cpuUsage', target: 'cpuUsage' },
      { source: 'memoryUsage', target: 'memoryUsage' },
      { source: 'avgMemoryUsage', target: 'memoryUsage' },
      { source: 'avgRenderTime', target: 'gaugeRenderTime' },
      { source: 'renderTime', target: 'gaugeRenderTime' }
    ];

    metricMappings.forEach(mapping => {
      const value = this.getNestedProperty(result, mapping.source);
      if (typeof value === 'number' && !isNaN(value)) {
        metrics[mapping.target].samples.push(value);
      }
    });

    // Handle arrays of measurements
    if (result.measurements && Array.isArray(result.measurements)) {
      result.measurements.forEach(measurement => {
        this.extractMetricValues(measurement, metrics);
      });
    }

    // Handle performance summary objects
    if (result.performanceSummary) {
      this.extractMetricValues(result.performanceSummary, metrics);
    }
  }

  /**
   * Get nested property value from object
   */
  getNestedProperty(obj, path) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  /**
   * Calculate percentile from sorted array
   */
  calculatePercentile(sortedArray, percentile) {
    if (sortedArray.length === 0) return 0;
    
    const index = Math.ceil((percentile / 100) * sortedArray.length) - 1;
    return sortedArray[Math.max(0, Math.min(index, sortedArray.length - 1))];
  }

  /**
   * Update aggregated metrics across all test suites
   */
  updateAggregatedMetrics(suiteData) {
    if (!this.reportData.aggregatedMetrics.responseTime) {
      this.reportData.aggregatedMetrics = {
        responseTime: { samples: [], testSuites: 0 },
        throughput: { samples: [], testSuites: 0 },
        cpuUsage: { samples: [], testSuites: 0 },
        memoryUsage: { samples: [], testSuites: 0 },
        gaugeRenderTime: { samples: [], testSuites: 0 }
      };
    }

    // Aggregate metrics from suite
    Object.keys(suiteData.metrics).forEach(metricName => {
      if (this.reportData.aggregatedMetrics[metricName]) {
        const suiteMetric = suiteData.metrics[metricName];
        const aggregatedMetric = this.reportData.aggregatedMetrics[metricName];
        
        aggregatedMetric.samples.push(...suiteMetric.samples);
        aggregatedMetric.testSuites++;
      }
    });
  }

  /**
   * Add performance trend analysis
   */
  addTrendAnalysis(trendData) {
    const trend = {
      timestamp: new Date().toISOString(),
      metric: trendData.metric,
      direction: trendData.direction,
      slope: trendData.slope,
      confidence: trendData.confidence,
      dataPoints: trendData.dataPoints,
      timeRange: trendData.timeRange,
      significance: this.calculateTrendSignificance(trendData)
    };

    this.reportData.trends.push(trend);
    console.log(`Added trend analysis: ${trend.metric} trending ${trend.direction}`);
  }

  /**
   * Calculate trend significance
   */
  calculateTrendSignificance(trendData) {
    if (!trendData.confidence || !trendData.slope) {
      return 'insignificant';
    }

    const absSlope = Math.abs(trendData.slope);
    const confidence = trendData.confidence;

    if (confidence > 0.8 && absSlope > 1.0) {
      return 'high';
    } else if (confidence > 0.6 && absSlope > 0.5) {
      return 'medium';
    } else if (confidence > 0.4 && absSlope > 0.2) {
      return 'low';
    }

    return 'insignificant';
  }

  /**
   * Add performance regression detection results
   */
  addRegressionAnalysis(regressionData) {
    const regression = {
      timestamp: new Date().toISOString(),
      metric: regressionData.metric,
      baseline: regressionData.baseline,
      current: regressionData.current,
      change: regressionData.change,
      percentageChange: regressionData.percentageChange,
      severity: regressionData.severity || this.calculateRegressionSeverity(regressionData),
      impact: this.assessRegressionImpact(regressionData)
    };

    this.reportData.regressions.push(regression);
    console.log(`Added regression analysis: ${regression.metric} regression (${regression.severity})`);
  }

  /**
   * Calculate regression severity
   */
  calculateRegressionSeverity(regressionData) {
    const absPercentageChange = Math.abs(regressionData.percentageChange);

    if (absPercentageChange > 50) {
      return 'critical';
    } else if (absPercentageChange > 25) {
      return 'high';
    } else if (absPercentageChange > 10) {
      return 'medium';
    }

    return 'low';
  }

  /**
   * Assess regression impact
   */
  assessRegressionImpact(regressionData) {
    const metric = regressionData.metric;
    const percentageChange = regressionData.percentageChange;

    // Impact varies by metric type
    const impactAssessments = {
      responseTime: percentageChange > 0 ? 'negative' : 'positive',
      throughput: percentageChange < 0 ? 'negative' : 'positive',
      cpuUsage: percentageChange > 0 ? 'negative' : 'positive',
      memoryUsage: percentageChange > 0 ? 'negative' : 'positive',
      gaugeRenderTime: percentageChange > 0 ? 'negative' : 'positive'
    };

    return impactAssessments[metric] || 'neutral';
  }

  /**
   * Add optimization recommendations
   */
  addRecommendation(recommendation) {
    const rec = {
      timestamp: new Date().toISOString(),
      category: recommendation.category,
      priority: recommendation.priority,
      title: recommendation.title,
      description: recommendation.description,
      expectedImprovement: recommendation.expectedImprovement,
      implementationEffort: recommendation.implementationEffort,
      relatedMetrics: recommendation.relatedMetrics || []
    };

    this.reportData.recommendations.push(rec);
    console.log(`Added recommendation: ${rec.title} (${rec.priority} priority)`);
  }

  /**
   * Generate comprehensive performance report
   */
  async generateReport() {
    console.log('Generating comprehensive performance report...');

    // Finalize aggregated metrics calculations
    this.finalizeAggregatedMetrics();

    // Generate executive summary
    const executiveSummary = this.generateExecutiveSummary();

    // Generate detailed analysis
    const detailedAnalysis = this.generateDetailedAnalysis();

    // Create complete report structure
    const completeReport = {
      metadata: {
        generatedAt: new Date().toISOString(),
        testExecutionId: this.reportData.environment.testExecutionId,
        environment: this.reportData.environment,
        reportVersion: '1.0.0'
      },
      executiveSummary,
      detailedAnalysis,
      testSuites: this.reportData.testSuites,
      aggregatedMetrics: this.reportData.aggregatedMetrics,
      trends: this.reportData.trends,
      regressions: this.reportData.regressions,
      recommendations: this.reportData.recommendations,
      rawData: this.config.includeRawData ? this.reportData : null
    };

    // Ensure output directory exists
    await this.ensureOutputDirectory();

    // Generate reports in requested formats
    const generatedFiles = [];
    
    for (const format of this.config.reportFormats) {
      const filePath = await this.generateReportFormat(completeReport, format);
      generatedFiles.push(filePath);
    }

    console.log(`Performance report generated: ${generatedFiles.join(', ')}`);
    return {
      report: completeReport,
      files: generatedFiles,
      summary: executiveSummary
    };
  }

  /**
   * Finalize aggregated metrics calculations
   */
  finalizeAggregatedMetrics() {
    Object.keys(this.reportData.aggregatedMetrics).forEach(metricName => {
      const metric = this.reportData.aggregatedMetrics[metricName];
      
      if (metric.samples.length > 0) {
        metric.avg = metric.samples.reduce((a, b) => a + b, 0) / metric.samples.length;
        metric.min = Math.min(...metric.samples);
        metric.max = Math.max(...metric.samples);
        metric.count = metric.samples.length;
        
        // Calculate percentiles
        const sortedSamples = [...metric.samples].sort((a, b) => a - b);
        metric.p50 = this.calculatePercentile(sortedSamples, 50);
        metric.p90 = this.calculatePercentile(sortedSamples, 90);
        metric.p95 = this.calculatePercentile(sortedSamples, 95);
        metric.p99 = this.calculatePercentile(sortedSamples, 99);

        // Calculate standard deviation
        const variance = metric.samples.reduce((sum, value) => 
          sum + Math.pow(value - metric.avg, 2), 0) / metric.samples.length;
        metric.stdDev = Math.sqrt(variance);
      }
    });
  }

  /**
   * Generate executive summary
   */
  generateExecutiveSummary() {
    const summary = {
      overallStatus: this.assessOverallPerformanceStatus(),
      keyMetrics: this.generateKeyMetricsSummary(),
      criticalIssues: this.identifyCriticalIssues(),
      recommendations: this.prioritizeRecommendations(),
      testCoverage: this.assessTestCoverage()
    };

    return summary;
  }

  /**
   * Assess overall performance status
   */
  assessOverallPerformanceStatus() {
    let criticalCount = 0;
    let warningCount = 0;
    let successCount = 0;

    // Check regressions
    this.reportData.regressions.forEach(regression => {
      if (regression.severity === 'critical' || regression.severity === 'high') {
        criticalCount++;
      } else if (regression.severity === 'medium') {
        warningCount++;
      }
    });

    // Check test suite results
    this.reportData.testSuites.forEach(suite => {
      if (suite.summary.failedTests > 0) {
        criticalCount += suite.summary.failedTests;
      }
      successCount += suite.summary.passedTests;
    });

    // Determine overall status
    if (criticalCount > 0) {
      return {
        status: 'critical',
        message: `${criticalCount} critical issues detected`,
        severity: 'high'
      };
    } else if (warningCount > 3) {
      return {
        status: 'warning',
        message: `${warningCount} performance warnings`,
        severity: 'medium'
      };
    } else {
      return {
        status: 'healthy',
        message: 'Performance within acceptable limits',
        severity: 'low'
      };
    }
  }

  /**
   * Generate key metrics summary
   */
  generateKeyMetricsSummary() {
    const keyMetrics = {};

    Object.keys(this.reportData.aggregatedMetrics).forEach(metricName => {
      const metric = this.reportData.aggregatedMetrics[metricName];
      
      if (metric.count > 0) {
        keyMetrics[metricName] = {
          average: Math.round(metric.avg * 100) / 100,
          median: Math.round(metric.p50 * 100) / 100,
          p95: Math.round(metric.p95 * 100) / 100,
          range: {
            min: Math.round(metric.min * 100) / 100,
            max: Math.round(metric.max * 100) / 100
          },
          variability: Math.round(metric.stdDev * 100) / 100,
          sampleCount: metric.count,
          assessmentStatus: this.assessMetricStatus(metricName, metric)
        };
      }
    });

    return keyMetrics;
  }

  /**
   * Assess individual metric status
   */
  assessMetricStatus(metricName, metric) {
    // Define thresholds for different metrics
    const thresholds = {
      responseTime: { good: 200, warning: 500, critical: 1000 },
      throughput: { good: 10, warning: 5, critical: 2 },
      cpuUsage: { good: 30, warning: 60, critical: 90 },
      memoryUsage: { good: 200, warning: 400, critical: 800 },
      gaugeRenderTime: { good: 33, warning: 66, critical: 100 }
    };

    const threshold = thresholds[metricName];
    if (!threshold) return 'unknown';

    const value = metric.avg;

    // For metrics where lower is better
    if (['responseTime', 'cpuUsage', 'memoryUsage', 'gaugeRenderTime'].includes(metricName)) {
      if (value <= threshold.good) return 'good';
      if (value <= threshold.warning) return 'warning';
      return 'critical';
    }

    // For metrics where higher is better (throughput)
    if (metricName === 'throughput') {
      if (value >= threshold.good) return 'good';
      if (value >= threshold.warning) return 'warning';
      return 'critical';
    }

    return 'unknown';
  }

  /**
   * Identify critical issues
   */
  identifyCriticalIssues() {
    const criticalIssues = [];

    // Critical regressions
    this.reportData.regressions.forEach(regression => {
      if (regression.severity === 'critical' || regression.severity === 'high') {
        criticalIssues.push({
          type: 'regression',
          severity: regression.severity,
          metric: regression.metric,
          description: `${regression.metric} has regressed by ${regression.percentageChange.toFixed(1)}%`,
          impact: regression.impact
        });
      }
    });

    // Critical trends
    this.reportData.trends.forEach(trend => {
      if (trend.significance === 'high' && 
          ((trend.metric === 'responseTime' && trend.direction === 'increasing') ||
           (trend.metric === 'memoryUsage' && trend.direction === 'increasing') ||
           (trend.metric === 'throughput' && trend.direction === 'decreasing'))) {
        criticalIssues.push({
          type: 'trend',
          severity: 'high',
          metric: trend.metric,
          description: `${trend.metric} shows concerning ${trend.direction} trend`,
          impact: 'performance degradation'
        });
      }
    });

    // Failed tests
    this.reportData.testSuites.forEach(suite => {
      if (suite.summary.failedTests > 0) {
        criticalIssues.push({
          type: 'test_failure',
          severity: 'high',
          testSuite: suite.name,
          description: `${suite.summary.failedTests} tests failed in ${suite.name}`,
          impact: 'test coverage gap'
        });
      }
    });

    return criticalIssues.slice(0, 10); // Limit to top 10 critical issues
  }

  /**
   * Prioritize recommendations
   */
  prioritizeRecommendations() {
    const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
    
    return this.reportData.recommendations
      .sort((a, b) => {
        const aPriority = priorityOrder[a.priority] || 0;
        const bPriority = priorityOrder[b.priority] || 0;
        return bPriority - aPriority;
      })
      .slice(0, 8); // Top 8 recommendations
  }

  /**
   * Assess test coverage
   */
  assessTestCoverage() {
    const testTypes = new Set();
    let totalTests = 0;
    let passedTests = 0;

    this.reportData.testSuites.forEach(suite => {
      testTypes.add(suite.name);
      totalTests += suite.summary.totalTests;
      passedTests += suite.summary.passedTests;
    });

    return {
      testSuites: this.reportData.testSuites.length,
      testTypes: Array.from(testTypes),
      totalTests: totalTests,
      passRate: totalTests > 0 ? (passedTests / totalTests) * 100 : 0,
      coverage: this.assessCoverageCompleteness(testTypes)
    };
  }

  /**
   * Assess coverage completeness
   */
  assessCoverageCompleteness(testTypes) {
    const expectedTestTypes = [
      'load-testing',
      'stress-testing',
      'volume-testing',
      'spike-testing',
      'endurance-testing'
    ];

    const coverage = testTypes.length / expectedTestTypes.length;
    const missingTypes = expectedTestTypes.filter(type => 
      !testTypes.some(t => t.includes(type))
    );

    return {
      percentage: Math.round(coverage * 100),
      missingTestTypes: missingTypes,
      status: coverage >= 0.8 ? 'good' : coverage >= 0.6 ? 'warning' : 'inadequate'
    };
  }

  /**
   * Generate detailed analysis section
   */
  generateDetailedAnalysis() {
    return {
      performanceTrends: this.analyzePerformanceTrends(),
      resourceUtilization: this.analyzeResourceUtilization(),
      scalabilityAssessment: this.assessScalability(),
      reliabilityMetrics: this.analyzeReliability(),
      optimizationOpportunities: this.identifyOptimizationOpportunities()
    };
  }

  /**
   * Analyze performance trends
   */
  analyzePerformanceTrends() {
    const trendAnalysis = {
      summary: `Analyzed ${this.reportData.trends.length} performance trends`,
      significantTrends: this.reportData.trends.filter(t => t.significance !== 'insignificant'),
      concerningTrends: this.reportData.trends.filter(t => 
        (t.metric === 'responseTime' && t.direction === 'increasing') ||
        (t.metric === 'memoryUsage' && t.direction === 'increasing')
      ),
      positiveTrends: this.reportData.trends.filter(t =>
        (t.metric === 'responseTime' && t.direction === 'decreasing') ||
        (t.metric === 'throughput' && t.direction === 'increasing')
      )
    };

    return trendAnalysis;
  }

  /**
   * Analyze resource utilization
   */
  analyzeResourceUtilization() {
    const cpuMetric = this.reportData.aggregatedMetrics.cpuUsage;
    const memoryMetric = this.reportData.aggregatedMetrics.memoryUsage;

    return {
      cpu: cpuMetric ? {
        average: cpuMetric.avg,
        peak: cpuMetric.max,
        utilization: this.assessResourceUtilization('cpu', cpuMetric.avg)
      } : null,
      memory: memoryMetric ? {
        average: memoryMetric.avg,
        peak: memoryMetric.max,
        utilization: this.assessResourceUtilization('memory', memoryMetric.avg)
      } : null,
      recommendations: this.generateResourceRecommendations()
    };
  }

  /**
   * Assess resource utilization level
   */
  assessResourceUtilization(resourceType, value) {
    const thresholds = {
      cpu: { low: 30, medium: 60, high: 90 },
      memory: { low: 200, medium: 400, high: 800 }
    };

    const threshold = thresholds[resourceType];
    if (!threshold) return 'unknown';

    if (value <= threshold.low) return 'low';
    if (value <= threshold.medium) return 'medium';
    return 'high';
  }

  /**
   * Generate resource optimization recommendations
   */
  generateResourceRecommendations() {
    const recommendations = [];

    const cpuMetric = this.reportData.aggregatedMetrics.cpuUsage;
    if (cpuMetric && cpuMetric.avg > 60) {
      recommendations.push('Consider CPU optimization or load balancing');
    }

    const memoryMetric = this.reportData.aggregatedMetrics.memoryUsage;
    if (memoryMetric && memoryMetric.avg > 400) {
      recommendations.push('Implement memory optimization strategies');
    }

    return recommendations;
  }

  /**
   * Assess system scalability
   */
  assessScalability() {
    // Analyze how metrics change under different loads
    const scalabilityInsights = {
      loadHandling: 'Analysis based on available test data',
      bottlenecks: this.identifyScalabilityBottlenecks(),
      capacity: this.estimateSystemCapacity()
    };

    return scalabilityInsights;
  }

  /**
   * Identify scalability bottlenecks
   */
  identifyScalabilityBottlenecks() {
    const bottlenecks = [];

    // Check if response time increases significantly with load
    const responseTimeMetric = this.reportData.aggregatedMetrics.responseTime;
    if (responseTimeMetric && responseTimeMetric.stdDev > responseTimeMetric.avg * 0.5) {
      bottlenecks.push('Response time variability indicates potential bottlenecks');
    }

    // Check memory growth patterns
    const memoryMetric = this.reportData.aggregatedMetrics.memoryUsage;
    if (memoryMetric && memoryMetric.max > memoryMetric.avg * 2) {
      bottlenecks.push('Memory usage spikes may indicate memory management issues');
    }

    return bottlenecks;
  }

  /**
   * Estimate system capacity
   */
  estimateSystemCapacity() {
    // Basic capacity estimation based on performance metrics
    const responseTime = this.reportData.aggregatedMetrics.responseTime;
    const throughput = this.reportData.aggregatedMetrics.throughput;

    if (responseTime && throughput) {
      return {
        estimatedMaxThroughput: throughput.max * 1.2,
        recommendedOperatingPoint: throughput.avg * 0.8,
        capacityUtilization: (throughput.avg / throughput.max) * 100
      };
    }

    return { message: 'Insufficient data for capacity estimation' };
  }

  /**
   * Analyze system reliability
   */
  analyzeReliability() {
    let totalTests = 0;
    let passedTests = 0;
    let avgSuccessRate = 0;
    let testSuiteCount = 0;

    this.reportData.testSuites.forEach(suite => {
      totalTests += suite.summary.totalTests;
      passedTests += suite.summary.passedTests;
      if (suite.metrics && suite.metrics.successRate) {
        avgSuccessRate += suite.metrics.successRate;
        testSuiteCount++;
      }
    });

    const overallPassRate = totalTests > 0 ? (passedTests / totalTests) * 100 : 0;
    const avgSystemSuccessRate = testSuiteCount > 0 ? avgSuccessRate / testSuiteCount : 0;

    return {
      testPassRate: overallPassRate,
      systemSuccessRate: avgSystemSuccessRate,
      reliabilityStatus: this.assessReliabilityStatus(overallPassRate, avgSystemSuccessRate),
      failurePatterns: this.analyzeFailurePatterns()
    };
  }

  /**
   * Assess reliability status
   */
  assessReliabilityStatus(testPassRate, systemSuccessRate) {
    if (testPassRate >= 95 && systemSuccessRate >= 95) {
      return 'excellent';
    } else if (testPassRate >= 90 && systemSuccessRate >= 90) {
      return 'good';
    } else if (testPassRate >= 80 && systemSuccessRate >= 80) {
      return 'acceptable';
    } else {
      return 'poor';
    }
  }

  /**
   * Analyze failure patterns
   */
  analyzeFailurePatterns() {
    const patterns = [];
    
    // Look for test suites with high failure rates
    this.reportData.testSuites.forEach(suite => {
      if (suite.summary.failedTests > 0) {
        const failureRate = (suite.summary.failedTests / suite.summary.totalTests) * 100;
        if (failureRate > 20) {
          patterns.push(`High failure rate in ${suite.name}: ${failureRate.toFixed(1)}%`);
        }
      }
    });

    return patterns;
  }

  /**
   * Identify optimization opportunities
   */
  identifyOptimizationOpportunities() {
    const opportunities = [];

    // Response time optimization
    const responseTime = this.reportData.aggregatedMetrics.responseTime;
    if (responseTime && responseTime.avg > 300) {
      opportunities.push({
        area: 'response_time',
        potential: 'high',
        description: 'Response time optimization could improve user experience',
        expectedImprovement: '30-50% response time reduction'
      });
    }

    // Memory optimization
    const memory = this.reportData.aggregatedMetrics.memoryUsage;
    if (memory && memory.avg > 300) {
      opportunities.push({
        area: 'memory_usage',
        potential: 'medium',
        description: 'Memory optimization could reduce resource requirements',
        expectedImprovement: '20-30% memory reduction'
      });
    }

    // Gauge rendering optimization
    const gaugeRender = this.reportData.aggregatedMetrics.gaugeRenderTime;
    if (gaugeRender && gaugeRender.avg > 50) {
      opportunities.push({
        area: 'gauge_rendering',
        potential: 'high',
        description: 'Gauge rendering optimization could improve frame rate',
        expectedImprovement: '40-60% render time reduction'
      });
    }

    return opportunities;
  }

  /**
   * Ensure output directory exists
   */
  async ensureOutputDirectory() {
    try {
      await fs.mkdir(this.config.outputDir, { recursive: true });
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }
  }

  /**
   * Generate report in specific format
   */
  async generateReportFormat(report, format) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `performance-report-${timestamp}.${format}`;
    const filepath = path.join(this.config.outputDir, filename);

    switch (format) {
      case 'json':
        await fs.writeFile(filepath, JSON.stringify(report, null, 2), 'utf8');
        break;

      case 'html':
        const htmlContent = this.generateHTMLReport(report);
        await fs.writeFile(filepath, htmlContent, 'utf8');
        break;

      case 'csv':
        const csvContent = this.generateCSVReport(report);
        await fs.writeFile(filepath, csvContent, 'utf8');
        break;

      default:
        throw new Error(`Unsupported report format: ${format}`);
    }

    return filepath;
  }

  /**
   * Generate HTML report
   */
  generateHTMLReport(report) {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>GaugeForge Performance Test Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background-color: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { text-align: center; border-bottom: 2px solid #007acc; padding-bottom: 20px; margin-bottom: 30px; }
        .status-badge { display: inline-block; padding: 5px 15px; border-radius: 15px; color: white; font-weight: bold; text-transform: uppercase; }
        .status-healthy { background-color: #28a745; }
        .status-warning { background-color: #ffc107; color: #212529; }
        .status-critical { background-color: #dc3545; }
        .metrics-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin: 20px 0; }
        .metric-card { background: #f8f9fa; padding: 15px; border-radius: 5px; border-left: 4px solid #007acc; }
        .metric-value { font-size: 24px; font-weight: bold; color: #007acc; }
        .metric-label { font-size: 14px; color: #666; text-transform: uppercase; }
        .section { margin: 30px 0; }
        .section h2 { color: #007acc; border-bottom: 1px solid #ddd; padding-bottom: 10px; }
        .recommendations { background: #e7f3ff; padding: 15px; border-radius: 5px; border-left: 4px solid #0066cc; }
        .critical-issues { background: #ffebee; padding: 15px; border-radius: 5px; border-left: 4px solid #f44336; }
        table { width: 100%; border-collapse: collapse; margin: 15px 0; }
        th, td { padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
        th { background-color: #f8f9fa; font-weight: bold; }
        .trend-up { color: #28a745; }
        .trend-down { color: #dc3545; }
        .trend-stable { color: #6c757d; }
        .footer { text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>GaugeForge Performance Test Report</h1>
            <p>Generated: ${report.metadata.generatedAt}</p>
            <p>Test Execution ID: ${report.metadata.testExecutionId}</p>
            <span class="status-badge status-${report.executiveSummary.overallStatus.status}">
                ${report.executiveSummary.overallStatus.status}
            </span>
        </div>

        <div class="section">
            <h2>Executive Summary</h2>
            <p><strong>Overall Status:</strong> ${report.executiveSummary.overallStatus.message}</p>
            
            <div class="metrics-grid">
                ${Object.entries(report.executiveSummary.keyMetrics).map(([metric, data]) => `
                    <div class="metric-card">
                        <div class="metric-value">${data.average.toFixed(2)}</div>
                        <div class="metric-label">${metric.replace(/([A-Z])/g, ' $1').toLowerCase()}</div>
                        <small>P95: ${data.p95.toFixed(2)} | Samples: ${data.sampleCount}</small>
                    </div>
                `).join('')}
            </div>
        </div>

        ${report.executiveSummary.criticalIssues.length > 0 ? `
        <div class="section">
            <h2>Critical Issues</h2>
            <div class="critical-issues">
                <ul>
                    ${report.executiveSummary.criticalIssues.map(issue => `
                        <li><strong>${issue.type}:</strong> ${issue.description}</li>
                    `).join('')}
                </ul>
            </div>
        </div>
        ` : ''}

        <div class="section">
            <h2>Test Results Summary</h2>
            <table>
                <thead>
                    <tr>
                        <th>Test Suite</th>
                        <th>Total Tests</th>
                        <th>Passed</th>
                        <th>Failed</th>
                        <th>Pass Rate</th>
                        <th>Avg Execution Time</th>
                    </tr>
                </thead>
                <tbody>
                    ${report.testSuites.map(suite => `
                        <tr>
                            <td>${suite.name}</td>
                            <td>${suite.summary.totalTests}</td>
                            <td style="color: #28a745;">${suite.summary.passedTests}</td>
                            <td style="color: #dc3545;">${suite.summary.failedTests}</td>
                            <td>${suite.summary.passRate.toFixed(1)}%</td>
                            <td>${suite.summary.avgExecutionTime.toFixed(0)}ms</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        ${report.recommendations.length > 0 ? `
        <div class="section">
            <h2>Optimization Recommendations</h2>
            <div class="recommendations">
                <ol>
                    ${report.executiveSummary.recommendations.slice(0, 5).map(rec => `
                        <li>
                            <strong>[${rec.priority.toUpperCase()}]</strong> ${rec.title || rec.description}
                            ${rec.expectedImprovement ? `<br><small>Expected improvement: ${rec.expectedImprovement}</small>` : ''}
                        </li>
                    `).join('')}
                </ol>
            </div>
        </div>
        ` : ''}

        <div class="section">
            <h2>Performance Trends</h2>
            ${report.trends.length > 0 ? `
                <table>
                    <thead>
                        <tr>
                            <th>Metric</th>
                            <th>Trend Direction</th>
                            <th>Significance</th>
                            <th>Confidence</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${report.trends.map(trend => `
                            <tr>
                                <td>${trend.metric}</td>
                                <td class="trend-${trend.direction === 'increasing' ? 'up' : trend.direction === 'decreasing' ? 'down' : 'stable'}">
                                    ${trend.direction}
                                </td>
                                <td>${trend.significance}</td>
                                <td>${(trend.confidence * 100).toFixed(0)}%</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            ` : '<p>No significant trends detected.</p>'}
        </div>

        <div class="footer">
            <p>Report generated by GaugeForge Performance Test Suite v1.0.0</p>
            <p>Environment: ${report.metadata.environment.platform} ${report.metadata.environment.arch} | Node.js ${report.metadata.environment.nodeVersion}</p>
        </div>
    </div>
</body>
</html>
    `;
  }

  /**
   * Generate CSV report
   */
  generateCSVReport(report) {
    const lines = ['Section,Metric,Value,Unit,Status'];
    
    // Add key metrics
    Object.entries(report.executiveSummary.keyMetrics).forEach(([metric, data]) => {
      lines.push(`Key Metrics,${metric},${data.average},,${data.assessmentStatus}`);
      lines.push(`Key Metrics,${metric}_p95,${data.p95},,`);
      lines.push(`Key Metrics,${metric}_samples,${data.sampleCount},count,`);
    });

    // Add test suite results
    report.testSuites.forEach(suite => {
      lines.push(`Test Results,${suite.name}_total,${suite.summary.totalTests},tests,`);
      lines.push(`Test Results,${suite.name}_passed,${suite.summary.passedTests},tests,`);
      lines.push(`Test Results,${suite.name}_failed,${suite.summary.failedTests},tests,`);
      lines.push(`Test Results,${suite.name}_pass_rate,${suite.summary.passRate},%,`);
    });

    // Add regressions
    report.regressions.forEach(regression => {
      lines.push(`Regressions,${regression.metric},${regression.percentageChange},%,${regression.severity}`);
    });

    return lines.join('\n');
  }
}

module.exports = PerformanceReportGenerator;