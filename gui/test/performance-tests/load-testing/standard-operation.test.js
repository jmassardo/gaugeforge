/**
 * Load Testing Suite for GaugeForge
 * 
 * Comprehensive load testing scenarios that simulate realistic OBD-II data
 * streams and gauge configurations to validate performance under normal
 * and peak operating conditions.
 * 
 * @author Performance Test Engineer
 * @version 1.0.0
 */

const { expect } = require('@jest/globals');
const { OBDSimulator } = require('../utilities/obd-simulator');
const { PerformanceMetricsCollector } = require('../utilities/performance-metrics');

// Mock Electron components for testing
jest.mock('electron', () => ({
  app: {
    isPackaged: false,
    getPath: jest.fn(() => '/tmp/gaugeforge-test')
  },
  ipcMain: {
    handle: jest.fn(),
    on: jest.fn()
  },
  BrowserWindow: jest.fn()
}));

// Mock performance monitor 
const mockPerformanceMonitor = {
  recordPidQuery: jest.fn(),
  recordGaugeUpdate: jest.fn(),
  recordMetric: jest.fn(),
  getMetricValue: jest.fn(() => 0),
  getAllMetrics: jest.fn(() => ({}))
};

// Mock gauge components
const mockGaugeManager = {
  updateGauge: jest.fn(),
  renderGauges: jest.fn(),
  getActiveGauges: jest.fn(() => []),
  processDataUpdate: jest.fn()
};

describe('Load Testing Suite', () => {
  let obdSimulator;
  let metricsCollector;
  let testStartTime;
  
  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();
    
    // Initialize test environment
    testStartTime = Date.now();
    console.log(`\n=== Starting Load Test at ${new Date(testStartTime).toISOString()} ===`);
  });

  afterEach(() => {
    // Cleanup
    if (obdSimulator && obdSimulator.isRunning) {
      obdSimulator.stop();
    }
    
    if (metricsCollector && metricsCollector.isCollecting) {
      metricsCollector.stopCollection();
    }
    
    const testEndTime = Date.now();
    const testDuration = testEndTime - testStartTime;
    console.log(`=== Load Test completed in ${testDuration}ms ===\n`);
  });

  describe('Standard Operation Load Testing', () => {
    test('should handle normal driving conditions with 6 gauges at 10Hz', async () => {
      // Test configuration
      const testConfig = {
        name: 'standard_operation_6_gauges',
        duration: 30000, // 30 seconds for faster testing
        frequency: 10, // Hz
        scenario: 'city_driving',
        expectedGauges: 6,
        performanceTargets: {
          avgResponseTime: 200, // ms
          maxResponseTime: 500, // ms
          successRate: 95, // %
          cpuUsage: 30, // %
          memoryUsage: 200 // MB
        }
      };

      console.log(`Running ${testConfig.name} test...`);

      // Initialize components
      obdSimulator = new OBDSimulator({
        frequency: testConfig.frequency,
        scenario: testConfig.scenario,
        duration: testConfig.duration,
        errorRate: 0.02, // 2% error rate
        latencyMin: 50,
        latencyMax: 150
      });

      metricsCollector = new PerformanceMetricsCollector({
        sampleInterval: 1000,
        enableTrendAnalysis: true,
        enableRegressionDetection: true
      });

      // Set up data processing simulation
      const processedDataPoints = [];
      const responseTimeData = [];
      const gaugeUpdateTimes = [];

      obdSimulator.on('data', (data) => {
        const processingStartTime = Date.now();
        
        // Simulate gauge updates for 6 gauges
        for (let i = 0; i < testConfig.expectedGauges; i++) {
          const gaugeUpdateStart = Date.now();
          
          // Simulate gauge processing (realistic delays)
          mockGaugeManager.processDataUpdate(data.pids);
          mockGaugeManager.updateGauge(`gauge_${i}`, data.pids);
          
          const gaugeUpdateTime = Date.now() - gaugeUpdateStart;
          gaugeUpdateTimes.push(gaugeUpdateTime);
          
          // Record gauge update performance
          mockPerformanceMonitor.recordGaugeUpdate(`gauge_${i}`, gaugeUpdateTime);
        }

        const processingTime = Date.now() - processingStartTime;
        processedDataPoints.push({
          timestamp: data.timestamp,
          latency: data.latency,
          processingTime,
          pidCount: Object.keys(data.pids).length
        });

        responseTimeData.push(data.latency);

        // Record performance metrics
        metricsCollector.recordMetricsBatch({
          response_time: data.latency,
          throughput: testConfig.frequency, // Approximate
          gauge_render_time: Math.max(...gaugeUpdateTimes.slice(-6)) || 0, // Max of last 6 updates
          gauge_update_frequency: testConfig.frequency * testConfig.expectedGauges
        });

        // Record PID query performance
        mockPerformanceMonitor.recordPidQuery('test_pid', data.latency, true);
      });

      obdSimulator.on('error', (error) => {
        console.log(`OBD Error: ${error.errorType} at ${new Date(error.timestamp).toISOString()}`);
        metricsCollector.recordMetric('response_time', error.latency);
        mockPerformanceMonitor.recordPidQuery('test_pid', error.latency, false);
      });

      obdSimulator.on('timeout', (timeout) => {
        console.log(`OBD Timeout: ${timeout.latency}ms at ${new Date(timeout.timestamp).toISOString()}`);
        metricsCollector.recordMetric('response_time', timeout.latency);
        mockPerformanceMonitor.recordPidQuery('test_pid', timeout.latency, false, true);
      });

      // Start test execution
      metricsCollector.startCollection();
      obdSimulator.start();

      // Wait for test completion
      await new Promise(resolve => {
        obdSimulator.on('stopped', resolve);
      });

      // Analyze results
      const performanceSummary = obdSimulator.getPerformanceSummary();
      const metricsReport = metricsCollector.generateCollectionSummary();
      
      console.log('\n--- Standard Operation Test Results ---');
      console.log(`Test Duration: ${performanceSummary.runtime}ms`);
      console.log(`Data Points Generated: ${performanceSummary.totalDataPoints}`);
      console.log(`Success Rate: ${performanceSummary.successRate.toFixed(2)}%`);
      console.log(`Average Response Time: ${performanceSummary.latency.average}ms`);
      console.log(`Max Response Time: ${performanceSummary.latency.max}ms`);
      console.log(`Processed Data Points: ${processedDataPoints.length}`);

      // Performance Assertions
      expect(performanceSummary.successRate).toBeGreaterThanOrEqual(testConfig.performanceTargets.successRate);
      expect(performanceSummary.latency.average).toBeLessThanOrEqual(testConfig.performanceTargets.avgResponseTime);
      expect(performanceSummary.latency.max).toBeLessThanOrEqual(testConfig.performanceTargets.maxResponseTime);
      expect(processedDataPoints.length).toBeGreaterThan(0);
      
      // Gauge performance assertions
      const avgGaugeUpdateTime = gaugeUpdateTimes.reduce((a, b) => a + b, 0) / gaugeUpdateTimes.length;
      console.log(`Average Gauge Update Time: ${avgGaugeUpdateTime.toFixed(2)}ms`);
      expect(avgGaugeUpdateTime).toBeLessThanOrEqual(50); // Should be under 50ms for smooth updates

      // Verify all gauges were updated
      expect(mockGaugeManager.updateGauge).toHaveBeenCalledTimes(
        processedDataPoints.length * testConfig.expectedGauges
      );
      
      console.log('✓ Standard Operation Load Test Passed');
    });

    test('should handle highway cruising scenario with consistent performance', async () => {
      const testConfig = {
        name: 'highway_cruising_stable_load',
        duration: 20000, // 20 seconds
        frequency: 8, // Hz - slightly lower for highway
        scenario: 'highway_cruising',
        expectedGauges: 5, // Speed, RPM, Fuel, Temp, MAP
        performanceTargets: {
          avgResponseTime: 150, // Should be better than city driving
          variability: 30, // Low variability expected
          successRate: 98 // Higher success rate expected
        }
      };

      console.log(`Running ${testConfig.name} test...`);

      obdSimulator = new OBDSimulator({
        frequency: testConfig.frequency,
        scenario: testConfig.scenario,
        duration: testConfig.duration,
        errorRate: 0.01, // Lower error rate for highway
        latencyMin: 30,
        latencyMax: 100
      });

      metricsCollector = new PerformanceMetricsCollector({
        sampleInterval: 500, // More frequent sampling
        enableTrendAnalysis: true
      });

      const responseTimeSamples = [];
      let dataPointsProcessed = 0;

      obdSimulator.on('data', (data) => {
        dataPointsProcessed++;
        responseTimeSamples.push(data.latency);
        
        // Simulate consistent gauge updates
        for (let i = 0; i < testConfig.expectedGauges; i++) {
          mockGaugeManager.updateGauge(`highway_gauge_${i}`, data.pids);
        }

        metricsCollector.recordMetric('response_time', data.latency);
      });

      metricsCollector.startCollection();
      obdSimulator.start();

      await new Promise(resolve => {
        obdSimulator.on('stopped', resolve);
      });

      const performanceSummary = obdSimulator.getPerformanceSummary();
      
      // Calculate variability (standard deviation)
      const avgResponseTime = responseTimeSamples.reduce((a, b) => a + b, 0) / responseTimeSamples.length;
      const variance = responseTimeSamples.reduce((sum, time) => 
        sum + Math.pow(time - avgResponseTime, 2), 0) / responseTimeSamples.length;
      const standardDeviation = Math.sqrt(variance);

      console.log('\n--- Highway Cruising Test Results ---');
      console.log(`Average Response Time: ${avgResponseTime.toFixed(2)}ms`);
      console.log(`Response Time Variability (σ): ${standardDeviation.toFixed(2)}ms`);
      console.log(`Success Rate: ${performanceSummary.successRate.toFixed(2)}%`);

      // Assertions for stable performance
      expect(avgResponseTime).toBeLessThanOrEqual(testConfig.performanceTargets.avgResponseTime);
      expect(standardDeviation).toBeLessThanOrEqual(testConfig.performanceTargets.variability);
      expect(performanceSummary.successRate).toBeGreaterThanOrEqual(testConfig.performanceTargets.successRate);
      
      console.log('✓ Highway Cruising Load Test Passed');
    });
  });

  describe('High-Performance Configuration Load Testing', () => {
    test('should handle 12 gauges at 15Hz with acceptable performance', async () => {
      const testConfig = {
        name: 'high_performance_12_gauges',
        duration: 25000, // 25 seconds
        frequency: 15, // Hz - higher frequency
        scenario: 'rapid_acceleration',
        expectedGauges: 12, // Maximum supported
        performanceTargets: {
          avgResponseTime: 300, // Higher threshold for heavy load
          maxResponseTime: 800,
          successRate: 90, // Slightly lower due to load
          maxGaugeUpdateTime: 100 // ms
        }
      };

      console.log(`Running ${testConfig.name} test...`);

      obdSimulator = new OBDSimulator({
        frequency: testConfig.frequency,
        scenario: testConfig.scenario,
        duration: testConfig.duration,
        errorRate: 0.03, // Higher error rate under load
        latencyMin: 80,
        latencyMax: 250
      });

      metricsCollector = new PerformanceMetricsCollector({
        sampleInterval: 800,
        enableTrendAnalysis: true
      });

      const gaugeUpdateTimes = [];
      const concurrentGaugeUpdates = [];
      let totalGaugeUpdates = 0;

      obdSimulator.on('data', (data) => {
        const batchUpdateStart = Date.now();
        
        // Simulate updating all 12 gauges
        const updatePromises = [];
        for (let i = 0; i < testConfig.expectedGauges; i++) {
          const gaugeUpdateStart = Date.now();
          
          // Simulate different gauge types with varying complexity
          const complexity = i < 6 ? 'simple' : 'complex';
          const expectedUpdateTime = complexity === 'simple' ? 10 : 25;
          
          // Mock gauge update with realistic processing time
          setTimeout(() => {
            mockGaugeManager.updateGauge(`perf_gauge_${i}`, data.pids);
            const updateTime = Date.now() - gaugeUpdateStart;
            gaugeUpdateTimes.push(updateTime);
          }, expectedUpdateTime);
          
          totalGaugeUpdates++;
        }

        const batchUpdateTime = Date.now() - batchUpdateStart;
        concurrentGaugeUpdates.push(batchUpdateTime);

        metricsCollector.recordMetricsBatch({
          response_time: data.latency,
          throughput: testConfig.frequency,
          gauge_render_time: batchUpdateTime,
          gauge_update_frequency: testConfig.frequency * testConfig.expectedGauges
        });
      });

      metricsCollector.startCollection();
      obdSimulator.start();

      await new Promise(resolve => {
        obdSimulator.on('stopped', resolve);
      });

      // Wait a bit for gauge updates to complete
      await new Promise(resolve => setTimeout(resolve, 1000));

      const performanceSummary = obdSimulator.getPerformanceSummary();
      const avgGaugeUpdateTime = gaugeUpdateTimes.reduce((a, b) => a + b, 0) / gaugeUpdateTimes.length;
      const maxGaugeUpdateTime = Math.max(...gaugeUpdateTimes);
      const avgBatchUpdateTime = concurrentGaugeUpdates.reduce((a, b) => a + b, 0) / concurrentGaugeUpdates.length;

      console.log('\n--- High-Performance Configuration Test Results ---');
      console.log(`Total Gauge Updates: ${totalGaugeUpdates}`);
      console.log(`Average Single Gauge Update Time: ${avgGaugeUpdateTime.toFixed(2)}ms`);
      console.log(`Max Single Gauge Update Time: ${maxGaugeUpdateTime}ms`);
      console.log(`Average Batch Update Time: ${avgBatchUpdateTime.toFixed(2)}ms`);
      console.log(`System Response Time: ${performanceSummary.latency.average}ms`);
      console.log(`Success Rate: ${performanceSummary.successRate.toFixed(2)}%`);

      // Performance assertions
      expect(performanceSummary.latency.average).toBeLessThanOrEqual(testConfig.performanceTargets.avgResponseTime);
      expect(performanceSummary.latency.max).toBeLessThanOrEqual(testConfig.performanceTargets.maxResponseTime);
      expect(performanceSummary.successRate).toBeGreaterThanOrEqual(testConfig.performanceTargets.successRate);
      expect(maxGaugeUpdateTime).toBeLessThanOrEqual(testConfig.performanceTargets.maxGaugeUpdateTime);
      
      // Verify gauge update volume
      expect(totalGaugeUpdates).toBeGreaterThan(performanceSummary.totalDataPoints * 10); // At least 10 gauges worth

      console.log('✓ High-Performance Configuration Load Test Passed');
    });

    test('should handle rapid data bursts during performance scenarios', async () => {
      const testConfig = {
        name: 'performance_burst_handling',
        duration: 15000, // 15 seconds
        baseFrequency: 10, // Hz
        burstFrequency: 30, // Hz during bursts
        burstDuration: 2000, // 2 seconds
        burstInterval: 5000, // Every 5 seconds
        expectedGauges: 8,
        performanceTargets: {
          burstResponseTime: 400, // Higher during bursts
          normalResponseTime: 200,
          overallSuccessRate: 92
        }
      };

      console.log(`Running ${testConfig.name} test...`);

      obdSimulator = new OBDSimulator({
        frequency: testConfig.baseFrequency,
        scenario: 'high_rpm_operation',
        duration: testConfig.duration,
        errorRate: 0.025,
        latencyMin: 60,
        latencyMax: 200
      });

      // Enable burst mode
      obdSimulator.enableBurstMode({
        frequency: testConfig.burstFrequency,
        duration: testConfig.burstDuration,
        interval: testConfig.burstInterval
      });

      metricsCollector = new PerformanceMetricsCollector({
        sampleInterval: 500
      });

      const burstPeriods = [];
      const normalPeriods = [];
      let currentBurstState = false;

      obdSimulator.on('burstStarted', (burst) => {
        console.log(`Burst started: ${burst.frequency}Hz for ${burst.duration}ms`);
        currentBurstState = true;
      });

      obdSimulator.on('burstEnded', (burst) => {
        console.log(`Burst ended, resuming ${burst.resumedFrequency}Hz`);
        currentBurstState = false;
      });

      obdSimulator.on('data', (data) => {
        // Simulate gauge updates with burst awareness
        const updateStartTime = Date.now();
        
        for (let i = 0; i < testConfig.expectedGauges; i++) {
          mockGaugeManager.updateGauge(`burst_gauge_${i}`, data.pids);
        }

        const updateTime = Date.now() - updateStartTime;

        // Track performance during different states
        if (currentBurstState) {
          burstPeriods.push({ latency: data.latency, updateTime, timestamp: data.timestamp });
        } else {
          normalPeriods.push({ latency: data.latency, updateTime, timestamp: data.timestamp });
        }

        metricsCollector.recordMetricsBatch({
          response_time: data.latency,
          gauge_render_time: updateTime
        });
      });

      metricsCollector.startCollection();
      obdSimulator.start();

      await new Promise(resolve => {
        obdSimulator.on('stopped', resolve);
      });

      const performanceSummary = obdSimulator.getPerformanceSummary();

      // Analyze burst vs normal performance
      const avgBurstLatency = burstPeriods.reduce((sum, p) => sum + p.latency, 0) / burstPeriods.length;
      const avgNormalLatency = normalPeriods.reduce((sum, p) => sum + p.latency, 0) / normalPeriods.length;

      console.log('\n--- Performance Burst Handling Test Results ---');
      console.log(`Burst Periods Captured: ${burstPeriods.length}`);
      console.log(`Normal Periods Captured: ${normalPeriods.length}`);
      console.log(`Average Burst Latency: ${avgBurstLatency.toFixed(2)}ms`);
      console.log(`Average Normal Latency: ${avgNormalLatency.toFixed(2)}ms`);
      console.log(`Overall Success Rate: ${performanceSummary.successRate.toFixed(2)}%`);

      // Performance assertions
      expect(avgBurstLatency).toBeLessThanOrEqual(testConfig.performanceTargets.burstResponseTime);
      expect(avgNormalLatency).toBeLessThanOrEqual(testConfig.performanceTargets.normalResponseTime);
      expect(performanceSummary.successRate).toBeGreaterThanOrEqual(testConfig.performanceTargets.overallSuccessRate);
      
      // Verify we captured both states
      expect(burstPeriods.length).toBeGreaterThan(0);
      expect(normalPeriods.length).toBeGreaterThan(0);

      console.log('✓ Performance Burst Handling Test Passed');
    });
  });

  describe('Extended Monitoring Load Testing', () => {
    test('should maintain performance during extended monitoring session', async () => {
      const testConfig = {
        name: 'extended_monitoring_session',
        duration: 60000, // 1 minute (scaled down for testing)
        frequency: 8, // Hz - conservative for longevity
        scenario: 'city_driving', // Mixed scenario
        expectedGauges: 6,
        performanceTargets: {
          memoryGrowth: 50, // MB maximum growth
          performanceDegradation: 20, // % maximum degradation
          successRateStability: 95 // Maintain high success rate
        }
      };

      console.log(`Running ${testConfig.name} test...`);

      obdSimulator = new OBDSimulator({
        frequency: testConfig.frequency,
        scenario: testConfig.scenario,
        duration: testConfig.duration,
        errorRate: 0.015,
        latencyMin: 40,
        latencyMax: 120
      });

      metricsCollector = new PerformanceMetricsCollector({
        sampleInterval: 2000, // Less frequent for long test
        historyRetention: testConfig.duration + 10000,
        enableTrendAnalysis: true
      });

      // Track performance metrics over time
      const performanceSnapshots = [];
      const memorySnapshots = [];
      let snapshotCount = 0;

      // Take performance snapshots every 10 seconds
      const snapshotInterval = setInterval(() => {
        const snapshot = {
          timestamp: Date.now(),
          memoryUsage: process.memoryUsage().rss / 1024 / 1024, // MB
          currentMetrics: metricsCollector.getCurrentMetrics()
        };
        
        performanceSnapshots.push(snapshot);
        memorySnapshots.push(snapshot.memoryUsage);
        snapshotCount++;
        
        console.log(`Snapshot ${snapshotCount}: Memory=${snapshot.memoryUsage.toFixed(1)}MB`);
      }, 10000);

      let totalDataPoints = 0;
      let totalGaugeUpdates = 0;

      obdSimulator.on('data', (data) => {
        totalDataPoints++;
        
        // Simulate gauge updates
        for (let i = 0; i < testConfig.expectedGauges; i++) {
          mockGaugeManager.updateGauge(`extended_gauge_${i}`, data.pids);
          totalGaugeUpdates++;
        }

        // Simulate data accumulation (realistic for monitoring)
        if (totalDataPoints % 100 === 0) {
          // Periodic cleanup simulation
          global.gc && global.gc();
        }

        metricsCollector.recordMetric('response_time', data.latency);
      });

      metricsCollector.startCollection();
      obdSimulator.start();

      await new Promise(resolve => {
        obdSimulator.on('stopped', () => {
          clearInterval(snapshotInterval);
          resolve();
        });
      });

      // Final snapshot
      const finalSnapshot = {
        timestamp: Date.now(),
        memoryUsage: process.memoryUsage().rss / 1024 / 1024,
        currentMetrics: metricsCollector.getCurrentMetrics()
      };
      performanceSnapshots.push(finalSnapshot);

      const performanceSummary = obdSimulator.getPerformanceSummary();

      // Analyze memory growth
      const initialMemory = memorySnapshots[0];
      const finalMemory = memorySnapshots[memorySnapshots.length - 1];
      const memoryGrowth = finalMemory - initialMemory;

      // Analyze performance stability
      const firstHalfSnapshots = performanceSnapshots.slice(0, Math.floor(performanceSnapshots.length / 2));
      const secondHalfSnapshots = performanceSnapshots.slice(Math.floor(performanceSnapshots.length / 2));

      const firstHalfAvgResponse = firstHalfSnapshots
        .map(s => s.currentMetrics.response_time?.mean || 0)
        .filter(r => r > 0)
        .reduce((a, b) => a + b, 0) / Math.max(1, firstHalfSnapshots.length);

      const secondHalfAvgResponse = secondHalfSnapshots
        .map(s => s.currentMetrics.response_time?.mean || 0)
        .filter(r => r > 0)
        .reduce((a, b) => a + b, 0) / Math.max(1, secondHalfSnapshots.length);

      const performanceDegradation = firstHalfAvgResponse > 0 ? 
        ((secondHalfAvgResponse - firstHalfAvgResponse) / firstHalfAvgResponse) * 100 : 0;

      console.log('\n--- Extended Monitoring Session Test Results ---');
      console.log(`Test Duration: ${testConfig.duration}ms`);
      console.log(`Total Data Points: ${totalDataPoints}`);
      console.log(`Total Gauge Updates: ${totalGaugeUpdates}`);
      console.log(`Performance Snapshots: ${performanceSnapshots.length}`);
      console.log(`Memory Growth: ${memoryGrowth.toFixed(1)}MB`);
      console.log(`Performance Degradation: ${performanceDegradation.toFixed(1)}%`);
      console.log(`Final Success Rate: ${performanceSummary.successRate.toFixed(2)}%`);

      // Stability assertions
      expect(memoryGrowth).toBeLessThanOrEqual(testConfig.performanceTargets.memoryGrowth);
      expect(Math.abs(performanceDegradation)).toBeLessThanOrEqual(testConfig.performanceTargets.performanceDegradation);
      expect(performanceSummary.successRate).toBeGreaterThanOrEqual(testConfig.performanceTargets.successRateStability);
      
      // Volume assertions
      expect(totalDataPoints).toBeGreaterThan(400); // Should process significant volume
      expect(totalGaugeUpdates).toBeGreaterThan(2000); // Should handle many gauge updates

      console.log('✓ Extended Monitoring Session Test Passed');
    });
  });

  describe('Load Testing Report Generation', () => {
    test('should generate comprehensive load test performance report', async () => {
      console.log('\n--- Generating Comprehensive Load Test Report ---');

      // Create a short test for report generation
      obdSimulator = new OBDSimulator({
        frequency: 12,
        scenario: 'mixed_conditions',
        duration: 10000, // 10 seconds
        errorRate: 0.02
      });

      metricsCollector = new PerformanceMetricsCollector({
        sampleInterval: 1000,
        enableTrendAnalysis: true,
        enableRegressionDetection: true
      });

      // Set a baseline for comparison
      metricsCollector.setBaseline('load_test_baseline', {
        response_time: 150,
        throughput: 12,
        gauge_render_time: 20,
        memory_usage: 180
      });

      const reportData = {
        testExecutionSummary: [],
        performanceMetrics: [],
        alertsGenerated: 0
      };

      obdSimulator.on('data', (data) => {
        metricsCollector.recordMetricsBatch({
          response_time: data.latency,
          throughput: 12,
          gauge_render_time: Math.random() * 30 + 10, // Simulated
          memory_usage: 180 + Math.random() * 20
        });
      });

      metricsCollector.on('alert', (alert) => {
        reportData.alertsGenerated++;
        console.log(`Performance Alert: ${alert.metric} = ${alert.value}${alert.specification.unit}`);
      });

      metricsCollector.startCollection();
      obdSimulator.start();

      await new Promise(resolve => {
        obdSimulator.on('stopped', resolve);
      });

      // Generate comprehensive report
      const performanceSummary = obdSimulator.getPerformanceSummary();
      const metricsReport = metricsCollector.generateCollectionSummary();
      const baselineComparison = metricsCollector.compareToBaseline('load_test_baseline');

      const comprehensiveReport = {
        testInfo: {
          timestamp: new Date().toISOString(),
          testDuration: performanceSummary.runtime,
          testConfiguration: obdSimulator.config
        },
        performanceSummary,
        detailedMetrics: metricsReport,
        baselineComparison,
        recommendations: [
          ...performanceSummary.recommendations,
          ...metricsReport.recommendations
        ]
      };

      console.log('\n--- Load Test Performance Report ---');
      console.log(JSON.stringify(comprehensiveReport, null, 2));

      // Verify report completeness
      expect(comprehensiveReport.testInfo).toBeDefined();
      expect(comprehensiveReport.performanceSummary).toBeDefined();
      expect(comprehensiveReport.detailedMetrics).toBeDefined();
      expect(comprehensiveReport.baselineComparison).toBeDefined();
      expect(comprehensiveReport.recommendations).toBeInstanceOf(Array);
      
      // Verify baseline comparison worked
      expect(baselineComparison.summary.totalMetrics).toBeGreaterThan(0);
      
      console.log('✓ Load Test Report Generation Passed');
    });
  });
});