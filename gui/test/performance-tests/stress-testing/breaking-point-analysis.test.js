/**
 * Stress Testing Suite for GaugeForge
 * 
 * Pushes the system beyond normal operating limits to identify breaking points,
 * failure modes, and resource exhaustion scenarios. Tests system recovery and
 * graceful degradation under extreme conditions.
 * 
 * @author Performance Test Engineer
 * @version 1.0.0
 */

const { expect } = require('@jest/globals');
const { OBDSimulator } = require('../utilities/obd-simulator');
const { PerformanceMetricsCollector } = require('../utilities/performance-metrics');

// Mock Electron and system components
jest.mock('electron', () => ({
  app: { isPackaged: false, getPath: jest.fn(() => '/tmp/gaugeforge-test') },
  ipcMain: { handle: jest.fn(), on: jest.fn() },
  BrowserWindow: jest.fn()
}));

// Enhanced mock system for stress testing
const mockSystemResources = {
  cpuUsage: 0,
  memoryUsage: 200,
  maxMemoryUsage: 1000,
  isUnderStress: false,
  
  simulateStress: function(level) {
    this.isUnderStress = true;
    this.cpuUsage = Math.min(100, level * 20);
    this.memoryUsage = Math.min(this.maxMemoryUsage, 200 + (level * 150));
  },
  
  reset: function() {
    this.isUnderStress = false;
    this.cpuUsage = 0;
    this.memoryUsage = 200;
  }
};

const mockGaugeRenderer = {
  renderQueue: [],
  maxRenderTime: 100,
  droppedFrames: 0,
  
  processRenderQueue: function(gaugeCount, complexity = 1) {
    const renderTime = Math.min(this.maxRenderTime, gaugeCount * complexity * 5);
    
    if (renderTime > 33) { // Above 30fps threshold
      this.droppedFrames++;
      return Math.min(renderTime, 100); // Cap at 100ms
    }
    
    return renderTime;
  },
  
  reset: function() {
    this.renderQueue = [];
    this.droppedFrames = 0;
  }
};

describe('Stress Testing Suite', () => {
  let obdSimulator;
  let metricsCollector;
  let testStartTime;
  
  beforeEach(() => {
    jest.clearAllMocks();
    mockSystemResources.reset();
    mockGaugeRenderer.reset();
    testStartTime = Date.now();
    console.log(`\n=== Starting Stress Test at ${new Date(testStartTime).toISOString()} ===`);
  });

  afterEach(() => {
    if (obdSimulator && obdSimulator.isRunning) {
      obdSimulator.stop();
    }
    
    if (metricsCollector && metricsCollector.isCollecting) {
      metricsCollector.stopCollection();
    }
    
    const testEndTime = Date.now();
    const testDuration = testEndTime - testStartTime;
    console.log(`=== Stress Test completed in ${testDuration}ms ===\n`);
  });

  describe('Breaking Point Analysis', () => {
    test('should identify maximum gauge capacity before performance degradation', async () => {
      const testConfig = {
        name: 'maximum_gauge_capacity_stress',
        maxGauges: 25,
        frequency: 20, // Hz
        duration: 15000, // 15 seconds
        performanceDegradationThreshold: 50, // % increase in response time
        acceptableDroppedFrames: 10 // % of total frames
      };

      console.log(`Running ${testConfig.name} test - Finding breaking point...`);

      const testResults = [];
      let currentGaugeCount = 5; // Start with baseline
      let breakingPointFound = false;
      let breakingPointGauges = 0;

      while (currentGaugeCount <= testConfig.maxGauges && !breakingPointFound) {
        console.log(`\n--- Testing ${currentGaugeCount} gauges ---`);

        obdSimulator = new OBDSimulator({
          frequency: testConfig.frequency,
          scenario: 'high_rpm_operation',
          duration: 5000, // Shorter duration per iteration
          errorRate: 0.02,
          latencyMin: 50,
          latencyMax: 200
        });

        metricsCollector = new PerformanceMetricsCollector({
          sampleInterval: 500,
          enableTrendAnalysis: false // Disable for performance
        });

        let totalRenderTime = 0;
        let renderOperations = 0;
        let droppedFrames = 0;
        const responseTimesSample = [];

        // Simulate resource stress based on gauge count
        const stressLevel = Math.floor(currentGaugeCount / 5);
        mockSystemResources.simulateStress(stressLevel);

        obdSimulator.on('data', (data) => {
          responseTimesSample.push(data.latency);

          // Simulate rendering load for current gauge count
          const renderStartTime = Date.now();
          const complexity = currentGaugeCount > 15 ? 2 : 1; // Complex gauges at higher counts
          
          const renderTime = mockGaugeRenderer.processRenderQueue(currentGaugeCount, complexity);
          totalRenderTime += renderTime;
          renderOperations++;

          if (renderTime > 33) { // Dropped frame (below 30fps)
            droppedFrames++;
          }

          // Record performance with simulated system stress
          metricsCollector.recordMetricsBatch({
            response_time: data.latency + (stressLevel * 10), // Add stress penalty
            gauge_render_time: renderTime,
            cpu_usage: mockSystemResources.cpuUsage,
            memory_usage: mockSystemResources.memoryUsage
          });
        });

        metricsCollector.startCollection();
        obdSimulator.start();

        await new Promise(resolve => {
          obdSimulator.on('stopped', resolve);
        });

        // Analyze results for this gauge count
        const performanceSummary = obdSimulator.getPerformanceSummary();
        const avgRenderTime = renderOperations > 0 ? totalRenderTime / renderOperations : 0;
        const droppedFramePercentage = renderOperations > 0 ? (droppedFrames / renderOperations) * 100 : 0;

        const testResult = {
          gaugeCount: currentGaugeCount,
          avgResponseTime: performanceSummary.latency.average,
          avgRenderTime: avgRenderTime,
          droppedFramePercentage: droppedFramePercentage,
          cpuUsage: mockSystemResources.cpuUsage,
          memoryUsage: mockSystemResources.memoryUsage,
          successRate: performanceSummary.successRate
        };

        testResults.push(testResult);

        console.log(`Gauges: ${currentGaugeCount}, Response: ${testResult.avgResponseTime.toFixed(1)}ms, ` +
                   `Render: ${testResult.avgRenderTime.toFixed(1)}ms, ` +
                   `Dropped Frames: ${testResult.droppedFramePercentage.toFixed(1)}%`);

        // Check if we've reached breaking point
        if (testResults.length > 1) {
          const previousResult = testResults[testResults.length - 2];
          const performanceDegradation = 
            ((testResult.avgResponseTime - previousResult.avgResponseTime) / previousResult.avgResponseTime) * 100;

          if (performanceDegradation > testConfig.performanceDegradationThreshold || 
              droppedFramePercentage > testConfig.acceptableDroppedFrames) {
            breakingPointFound = true;
            breakingPointGauges = currentGaugeCount;
            console.log(`\n🚨 BREAKING POINT DETECTED at ${currentGaugeCount} gauges!`);
            console.log(`Performance degradation: ${performanceDegradation.toFixed(1)}%`);
            console.log(`Dropped frames: ${droppedFramePercentage.toFixed(1)}%`);
          }
        }

        currentGaugeCount += 3; // Increment by 3 for faster testing

        // Clean up for next iteration
        obdSimulator = null;
        metricsCollector = null;
        await new Promise(resolve => setTimeout(resolve, 1000)); // Cool down
      }

      console.log('\n--- Breaking Point Analysis Results ---');
      console.log(`Maximum tested gauge count: ${testResults[testResults.length - 1].gaugeCount}`);
      console.log(`Breaking point detected: ${breakingPointFound ? 'Yes' : 'No'}`);
      if (breakingPointFound) {
        console.log(`Breaking point at: ${breakingPointGauges} gauges`);
      }

      // Print summary table
      console.log('\nGauge Count | Response Time | Render Time | Dropped Frames | CPU % | Memory MB');
      console.log('------------|---------------|-------------|----------------|-------|----------');
      testResults.forEach(result => {
        console.log(
          `${result.gaugeCount.toString().padStart(11)} | ` +
          `${result.avgResponseTime.toFixed(1).padStart(13)} | ` +
          `${result.avgRenderTime.toFixed(1).padStart(11)} | ` +
          `${result.droppedFramePercentage.toFixed(1).padStart(14)}% | ` +
          `${result.cpuUsage.toString().padStart(5)} | ` +
          `${result.memoryUsage.toString().padStart(9)}`
        );
      });

      // Assertions
      expect(testResults.length).toBeGreaterThan(2); // Should test multiple configurations
      expect(testResults[0].gaugeCount).toBeLessThan(testResults[testResults.length - 1].gaugeCount); // Should scale up
      
      if (breakingPointFound) {
        expect(breakingPointGauges).toBeGreaterThan(5); // Should handle at least 5 gauges
        expect(breakingPointGauges).toBeLessThanOrEqual(testConfig.maxGauges);
      }

      // Performance should generally degrade with more gauges
      const firstResult = testResults[0];
      const lastResult = testResults[testResults.length - 1];
      expect(lastResult.avgRenderTime).toBeGreaterThan(firstResult.avgRenderTime);

      console.log('✓ Breaking Point Analysis Completed');
    });

    test('should handle extreme frequency stress (50+ Hz)', async () => {
      const testConfig = {
        name: 'extreme_frequency_stress',
        testFrequencies: [20, 30, 40, 50, 60], // Hz
        gaugeCount: 8,
        testDuration: 8000, // 8 seconds per frequency
        maxAcceptableLatency: 1000, // ms
        minAcceptableSuccessRate: 80 // %
      };

      console.log(`Running ${testConfig.name} test...`);

      const frequencyResults = [];

      for (const frequency of testConfig.testFrequencies) {
        console.log(`\n--- Testing ${frequency}Hz frequency ---`);

        obdSimulator = new OBDSimulator({
          frequency: frequency,
          scenario: 'rapid_acceleration',
          duration: testConfig.testDuration,
          errorRate: Math.min(0.1, 0.01 + (frequency / 1000)), // Error rate increases with frequency
          latencyMin: Math.max(20, 200 - frequency * 2), // Latency improves with frequency
          latencyMax: Math.min(500, 100 + frequency * 5)
        });

        metricsCollector = new PerformanceMetricsCollector({
          sampleInterval: Math.max(200, 1000 / frequency), // Faster sampling for high frequencies
          enableTrendAnalysis: false
        });

        let dataPointsReceived = 0;
        let totalProcessingTime = 0;
        let maxConsecutiveErrors = 0;
        let currentConsecutiveErrors = 0;

        obdSimulator.on('data', (data) => {
          dataPointsReceived++;
          currentConsecutiveErrors = 0; // Reset error count

          const processingStart = Date.now();

          // Simulate gauge updates for stress test
          for (let i = 0; i < testConfig.gaugeCount; i++) {
            mockGaugeRenderer.processRenderQueue(1, 1);
          }

          const processingTime = Date.now() - processingStart;
          totalProcessingTime += processingTime;

          metricsCollector.recordMetricsBatch({
            response_time: data.latency,
            throughput: frequency,
            gauge_render_time: processingTime
          });
        });

        obdSimulator.on('error', (error) => {
          currentConsecutiveErrors++;
          maxConsecutiveErrors = Math.max(maxConsecutiveErrors, currentConsecutiveErrors);
        });

        obdSimulator.on('timeout', (timeout) => {
          currentConsecutiveErrors++;
          maxConsecutiveErrors = Math.max(maxConsecutiveErrors, currentConsecutiveErrors);
        });

        metricsCollector.startCollection();
        obdSimulator.start();

        await new Promise(resolve => {
          obdSimulator.on('stopped', resolve);
        });

        const performanceSummary = obdSimulator.getPerformanceSummary();
        const avgProcessingTime = dataPointsReceived > 0 ? totalProcessingTime / dataPointsReceived : 0;
        const actualThroughput = performanceSummary.actualFrequency;

        const result = {
          configuredFrequency: frequency,
          actualFrequency: actualThroughput,
          throughputEfficiency: (actualThroughput / frequency) * 100,
          avgResponseTime: performanceSummary.latency.average,
          maxResponseTime: performanceSummary.latency.max,
          avgProcessingTime: avgProcessingTime,
          successRate: performanceSummary.successRate,
          maxConsecutiveErrors: maxConsecutiveErrors,
          dataPointsReceived: dataPointsReceived
        };

        frequencyResults.push(result);

        console.log(`Configured: ${frequency}Hz, Actual: ${actualThroughput.toFixed(1)}Hz ` +
                   `(${result.throughputEfficiency.toFixed(1)}% efficiency)`);
        console.log(`Response: ${result.avgResponseTime.toFixed(1)}ms (max: ${result.maxResponseTime}ms)`);
        console.log(`Success Rate: ${result.successRate.toFixed(1)}%`);

        // Clean up for next iteration
        obdSimulator = null;
        metricsCollector = null;
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      console.log('\n--- Extreme Frequency Stress Test Results ---');
      console.log('Freq (Hz) | Actual | Efficiency | Avg Response | Max Response | Success Rate');
      console.log('----------|--------|------------|--------------|--------------|-------------');
      frequencyResults.forEach(result => {
        console.log(
          `${result.configuredFrequency.toString().padStart(9)} | ` +
          `${result.actualFrequency.toFixed(1).padStart(6)} | ` +
          `${result.throughputEfficiency.toFixed(1).padStart(10)}% | ` +
          `${result.avgResponseTime.toFixed(1).padStart(12)} | ` +
          `${result.maxResponseTime.toString().padStart(12)} | ` +
          `${result.successRate.toFixed(1).padStart(11)}%`
        );
      });

      // Assertions
      expect(frequencyResults.length).toBe(testConfig.testFrequencies.length);
      
      // All tests should maintain minimum success rate
      frequencyResults.forEach(result => {
        expect(result.successRate).toBeGreaterThanOrEqual(testConfig.minAcceptableSuccessRate);
        expect(result.avgResponseTime).toBeLessThanOrEqual(testConfig.maxAcceptableLatency);
      });

      // Should receive substantial data at high frequencies
      const highestFreqResult = frequencyResults[frequencyResults.length - 1];
      expect(highestFreqResult.dataPointsReceived).toBeGreaterThan(100);

      // Efficiency should generally decrease at higher frequencies
      const lowFreqEfficiency = frequencyResults[0].throughputEfficiency;
      const highFreqEfficiency = frequencyResults[frequencyResults.length - 1].throughputEfficiency;
      expect(highFreqEfficiency).toBeLessThanOrEqual(lowFreqEfficiency + 10); // Allow some tolerance

      console.log('✓ Extreme Frequency Stress Test Passed');
    });
  });

  describe('Resource Exhaustion Testing', () => {
    test('should handle memory pressure gracefully', async () => {
      const testConfig = {
        name: 'memory_pressure_stress',
        duration: 20000, // 20 seconds
        frequency: 15, // Hz
        gaugeCount: 10,
        memoryStressLevels: [200, 400, 600, 800], // MB
        criticalMemoryThreshold: 900 // MB
      };

      console.log(`Running ${testConfig.name} test...`);

      const memoryStressResults = [];

      for (const memoryLimit of testConfig.memoryStressLevels) {
        console.log(`\n--- Testing with ${memoryLimit}MB memory pressure ---`);

        // Simulate memory pressure
        mockSystemResources.memoryUsage = memoryLimit;
        mockSystemResources.maxMemoryUsage = testConfig.criticalMemoryThreshold;

        obdSimulator = new OBDSimulator({
          frequency: testConfig.frequency,
          scenario: 'city_driving',
          duration: 5000, // Shorter duration per memory level
          errorRate: 0.02 + (memoryLimit / 10000), // Error rate increases with memory pressure
          latencyMin: 60 + (memoryLimit / 10),
          latencyMax: 180 + (memoryLimit / 5)
        });

        metricsCollector = new PerformanceMetricsCollector({
          sampleInterval: 1000,
          historyRetention: 10000 // Shorter retention under memory pressure
        });

        const memorySnapshots = [];
        let dataProcessingErrors = 0;
        let memoryWarnings = 0;

        // Simulate memory snapshots
        const memoryMonitor = setInterval(() => {
          const currentMemory = mockSystemResources.memoryUsage + Math.random() * 50;
          memorySnapshots.push({
            timestamp: Date.now(),
            memoryUsage: currentMemory
          });

          if (currentMemory > testConfig.criticalMemoryThreshold * 0.9) {
            memoryWarnings++;
            console.log(`⚠️  Memory warning: ${currentMemory.toFixed(1)}MB`);
          }
        }, 1000);

        obdSimulator.on('data', (data) => {
          try {
            // Simulate memory-intensive operations
            const largeDataStructure = new Array(Math.floor(memoryLimit * 100)).fill(data);
            
            // Simulate gauge updates with memory pressure
            for (let i = 0; i < testConfig.gaugeCount; i++) {
              const renderTime = mockGaugeRenderer.processRenderQueue(1, 1);
              
              // Add memory pressure penalty
              const memoryPenalty = memoryLimit > 600 ? Math.random() * 20 : 0;
              const adjustedRenderTime = renderTime + memoryPenalty;
              
              metricsCollector.recordMetric('gauge_render_time', adjustedRenderTime);
            }

            // Simulate cleanup (garbage collection)
            if (Math.random() < 0.1) {
              largeDataStructure.splice(0, largeDataStructure.length / 2);
            }

            metricsCollector.recordMetric('response_time', data.latency);
            metricsCollector.recordMetric('memory_usage', mockSystemResources.memoryUsage);

          } catch (error) {
            dataProcessingErrors++;
            console.error(`Data processing error under memory pressure: ${error.message}`);
          }
        });

        metricsCollector.startCollection();
        obdSimulator.start();

        await new Promise(resolve => {
          obdSimulator.on('stopped', () => {
            clearInterval(memoryMonitor);
            resolve();
          });
        });

        const performanceSummary = obdSimulator.getPerformanceSummary();
        const avgMemoryUsage = memorySnapshots.reduce((sum, s) => sum + s.memoryUsage, 0) / memorySnapshots.length;
        const maxMemoryUsage = Math.max(...memorySnapshots.map(s => s.memoryUsage));

        const result = {
          memoryPressureLevel: memoryLimit,
          avgMemoryUsage: avgMemoryUsage,
          maxMemoryUsage: maxMemoryUsage,
          avgResponseTime: performanceSummary.latency.average,
          successRate: performanceSummary.successRate,
          dataProcessingErrors: dataProcessingErrors,
          memoryWarnings: memoryWarnings,
          memorySnapshots: memorySnapshots.length
        };

        memoryStressResults.push(result);

        console.log(`Memory Level: ${memoryLimit}MB, Avg Usage: ${avgMemoryUsage.toFixed(1)}MB`);
        console.log(`Response Time: ${result.avgResponseTime.toFixed(1)}ms, Success: ${result.successRate.toFixed(1)}%`);
        console.log(`Processing Errors: ${dataProcessingErrors}, Memory Warnings: ${memoryWarnings}`);

        // Clean up
        obdSimulator = null;
        metricsCollector = null;
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      console.log('\n--- Memory Pressure Stress Test Results ---');
      console.log('Pressure | Avg Memory | Max Memory | Response Time | Success Rate | Errors');
      console.log('---------|------------|------------|---------------|--------------|-------');
      memoryStressResults.forEach(result => {
        console.log(
          `${result.memoryPressureLevel.toString().padStart(8)}MB | ` +
          `${result.avgMemoryUsage.toFixed(1).padStart(10)}MB | ` +
          `${result.maxMemoryUsage.toFixed(1).padStart(10)}MB | ` +
          `${result.avgResponseTime.toFixed(1).padStart(13)}ms | ` +
          `${result.successRate.toFixed(1).padStart(11)}% | ` +
          `${result.dataProcessingErrors.toString().padStart(6)}`
        );
      });

      // Assertions
      expect(memoryStressResults.length).toBe(testConfig.memoryStressLevels.length);
      
      // System should maintain functionality even under memory pressure
      memoryStressResults.forEach((result, index) => {
        expect(result.successRate).toBeGreaterThan(70); // Should maintain reasonable success rate
        expect(result.dataProcessingErrors).toBeLessThan(50); // Should handle most data
        
        // Earlier tests should perform better than later ones
        if (index > 0) {
          const previousResult = memoryStressResults[index - 1];
          expect(result.avgResponseTime).toBeGreaterThanOrEqual(previousResult.avgResponseTime);
        }
      });

      console.log('✓ Memory Pressure Stress Test Passed');
    });

    test('should recover from resource exhaustion scenarios', async () => {
      const testConfig = {
        name: 'resource_exhaustion_recovery',
        phases: [
          { name: 'normal', duration: 5000, frequency: 10, gauges: 6, stress: 0 },
          { name: 'stress', duration: 8000, frequency: 25, gauges: 15, stress: 4 },
          { name: 'recovery', duration: 5000, frequency: 8, gauges: 6, stress: 1 }
        ]
      };

      console.log(`Running ${testConfig.name} test with ${testConfig.phases.length} phases...`);

      const phaseResults = [];

      for (const [phaseIndex, phase] of testConfig.phases.entries()) {
        console.log(`\n--- Phase ${phaseIndex + 1}: ${phase.name} ---`);

        // Apply stress level
        mockSystemResources.simulateStress(phase.stress);

        obdSimulator = new OBDSimulator({
          frequency: phase.frequency,
          scenario: phase.stress > 2 ? 'high_rpm_operation' : 'city_driving',
          duration: phase.duration,
          errorRate: 0.01 + (phase.stress * 0.02),
          latencyMin: 40 + (phase.stress * 20),
          latencyMax: 120 + (phase.stress * 50)
        });

        metricsCollector = new PerformanceMetricsCollector({
          sampleInterval: 500,
          enableTrendAnalysis: true
        });

        let totalGaugeUpdates = 0;
        let resourceErrors = 0;
        let recoveryEvents = 0;

        obdSimulator.on('data', (data) => {
          try {
            // Simulate gauge updates based on phase configuration
            for (let i = 0; i < phase.gauges; i++) {
              const complexity = phase.stress > 2 ? 2 : 1;
              const renderTime = mockGaugeRenderer.processRenderQueue(1, complexity);
              
              if (renderTime > 50 && phase.name === 'recovery') {
                recoveryEvents++; // Count recovery actions
              }
              
              totalGaugeUpdates++;
            }

            metricsCollector.recordMetricsBatch({
              response_time: data.latency,
              gauge_render_time: Math.random() * 40 + 10,
              cpu_usage: mockSystemResources.cpuUsage,
              memory_usage: mockSystemResources.memoryUsage
            });

          } catch (error) {
            resourceErrors++;
            console.error(`Resource error in ${phase.name} phase: ${error.message}`);
          }
        });

        metricsCollector.startCollection();
        obdSimulator.start();

        await new Promise(resolve => {
          obdSimulator.on('stopped', resolve);
        });

        const performanceSummary = obdSimulator.getPerformanceSummary();
        const metricsReport = metricsCollector.getCurrentMetrics();

        const phaseResult = {
          phaseName: phase.name,
          phaseIndex: phaseIndex,
          duration: phase.duration,
          avgResponseTime: performanceSummary.latency.average,
          maxResponseTime: performanceSummary.latency.max,
          successRate: performanceSummary.successRate,
          totalGaugeUpdates: totalGaugeUpdates,
          resourceErrors: resourceErrors,
          recoveryEvents: recoveryEvents,
          cpuUsage: mockSystemResources.cpuUsage,
          memoryUsage: mockSystemResources.memoryUsage
        };

        phaseResults.push(phaseResult);

        console.log(`Phase: ${phase.name}, Response: ${phaseResult.avgResponseTime.toFixed(1)}ms`);
        console.log(`Success Rate: ${phaseResult.successRate.toFixed(1)}%, Gauge Updates: ${totalGaugeUpdates}`);
        console.log(`Resource Errors: ${resourceErrors}, Recovery Events: ${recoveryEvents}`);

        // Clean up for next phase
        obdSimulator = null;
        metricsCollector = null;
        await new Promise(resolve => setTimeout(resolve, 2000)); // Phase transition delay
      }

      console.log('\n--- Resource Exhaustion Recovery Test Results ---');
      console.log('Phase    | Response Time | Success Rate | Errors | CPU% | Memory');
      console.log('---------|---------------|--------------|--------|------|-------');
      phaseResults.forEach(result => {
        console.log(
          `${result.phaseName.padStart(8)} | ` +
          `${result.avgResponseTime.toFixed(1).padStart(13)} | ` +
          `${result.successRate.toFixed(1).padStart(11)}% | ` +
          `${result.resourceErrors.toString().padStart(6)} | ` +
          `${result.cpuUsage.toString().padStart(4)} | ` +
          `${result.memoryUsage.toString().padStart(6)}MB`
        );
      });

      // Assertions for recovery pattern
      expect(phaseResults.length).toBe(3);
      
      const [normalPhase, stressPhase, recoveryPhase] = phaseResults;

      // Stress phase should show degraded performance
      expect(stressPhase.avgResponseTime).toBeGreaterThan(normalPhase.avgResponseTime);
      expect(stressPhase.successRate).toBeLessThanOrEqual(normalPhase.successRate + 5); // Allow some variance

      // Recovery phase should show improvement from stress phase
      expect(recoveryPhase.avgResponseTime).toBeLessThan(stressPhase.avgResponseTime);
      expect(recoveryPhase.successRate).toBeGreaterThanOrEqual(stressPhase.successRate - 5);

      // Recovery should approach normal performance
      const recoveryImprovement = (stressPhase.avgResponseTime - recoveryPhase.avgResponseTime) / stressPhase.avgResponseTime;
      expect(recoveryImprovement).toBeGreaterThan(0.2); // At least 20% improvement

      console.log(`Recovery improvement: ${(recoveryImprovement * 100).toFixed(1)}%`);
      console.log('✓ Resource Exhaustion Recovery Test Passed');
    });
  });

  describe('Failure Mode Testing', () => {
    test('should handle cascading failures gracefully', async () => {
      const testConfig = {
        name: 'cascading_failure_handling',
        duration: 12000, // 12 seconds
        frequency: 12, // Hz
        gaugeCount: 8,
        failureScenarios: [
          { type: 'communication', probability: 0.1, impact: 'high' },
          { type: 'rendering', probability: 0.05, impact: 'medium' },
          { type: 'memory', probability: 0.03, impact: 'high' }
        ]
      };

      console.log(`Running ${testConfig.name} test...`);

      obdSimulator = new OBDSimulator({
        frequency: testConfig.frequency,
        scenario: 'rapid_acceleration',
        duration: testConfig.duration,
        errorRate: 0.05, // Higher error rate to trigger failures
        timeoutRate: 0.03,
        latencyMin: 70,
        latencyMax: 300
      });

      metricsCollector = new PerformanceMetricsCollector({
        sampleInterval: 1000,
        enableTrendAnalysis: true
      });

      const failureLog = [];
      const recoveryLog = [];
      let activeFailures = new Set();
      let cascadeEvents = 0;

      // Simulate failure injection
      const injectFailure = (type, impact) => {
        const failure = {
          type: type,
          impact: impact,
          timestamp: Date.now(),
          id: `${type}_${Date.now()}`
        };

        activeFailures.add(failure.id);
        failureLog.push(failure);

        console.log(`💥 Failure injected: ${type} (${impact} impact)`);

        // Simulate cascade effect
        if (activeFailures.size > 1) {
          cascadeEvents++;
          console.log(`⚡ Cascade event detected! Active failures: ${activeFailures.size}`);
        }

        return failure;
      };

      const attemptRecovery = (failureId) => {
        if (activeFailures.has(failureId)) {
          activeFailures.delete(failureId);
          recoveryLog.push({
            failureId: failureId,
            timestamp: Date.now(),
            recoveryTime: Math.random() * 2000 + 500 // 0.5-2.5s recovery
          });

          console.log(`🔧 Recovery attempt for ${failureId}`);
        }
      };

      let dataPointsProcessed = 0;
      let failedDataPoints = 0;

      obdSimulator.on('data', (data) => {
        dataPointsProcessed++;
        let processingSuccess = true;

        // Check for failure injection based on scenarios
        testConfig.failureScenarios.forEach(scenario => {
          if (Math.random() < scenario.probability) {
            const failure = injectFailure(scenario.type, scenario.impact);
            
            // Set recovery timer
            setTimeout(() => {
              attemptRecovery(failure.id);
            }, Math.random() * 5000 + 1000); // 1-6s recovery time
          }
        });

        // Simulate impact of active failures
        let performancePenalty = 0;
        activeFailures.forEach(failureId => {
          const failure = failureLog.find(f => f.id === failureId);
          if (failure) {
            performancePenalty += failure.impact === 'high' ? 100 : 50;
          }
        });

        // Apply failure impact to processing
        if (performancePenalty > 0) {
          processingSuccess = Math.random() > (performancePenalty / 1000);
        }

        if (!processingSuccess) {
          failedDataPoints++;
        } else {
          // Simulate gauge updates with failure impact
          for (let i = 0; i < testConfig.gaugeCount; i++) {
            const renderTime = mockGaugeRenderer.processRenderQueue(1, 1) + performancePenalty;
            metricsCollector.recordMetric('gauge_render_time', Math.min(renderTime, 500));
          }
        }

        metricsCollector.recordMetricsBatch({
          response_time: data.latency + performancePenalty,
          cpu_usage: Math.min(100, 20 + (performancePenalty / 10)),
          memory_usage: Math.min(1000, 200 + (performancePenalty / 5))
        });
      });

      obdSimulator.on('error', (error) => {
        console.log(`🚨 OBD Error during cascade test: ${error.errorType}`);
      });

      metricsCollector.startCollection();
      obdSimulator.start();

      await new Promise(resolve => {
        obdSimulator.on('stopped', resolve);
      });

      // Final recovery attempt for remaining failures
      activeFailures.forEach(failureId => {
        attemptRecovery(failureId);
      });

      const performanceSummary = obdSimulator.getPerformanceSummary();
      const finalActiveFailures = activeFailures.size;
      const recoveryRate = failureLog.length > 0 ? (recoveryLog.length / failureLog.length) * 100 : 100;

      console.log('\n--- Cascading Failure Handling Test Results ---');
      console.log(`Data Points Processed: ${dataPointsProcessed}`);
      console.log(`Failed Data Points: ${failedDataPoints} (${((failedDataPoints/dataPointsProcessed)*100).toFixed(1)}%)`);
      console.log(`Total Failures Injected: ${failureLog.length}`);
      console.log(`Cascade Events: ${cascadeEvents}`);
      console.log(`Recovery Rate: ${recoveryRate.toFixed(1)}%`);
      console.log(`Final Active Failures: ${finalActiveFailures}`);
      console.log(`System Success Rate: ${performanceSummary.successRate.toFixed(1)}%`);

      // Print failure timeline
      if (failureLog.length > 0) {
        console.log('\nFailure Timeline:');
        failureLog.forEach((failure, index) => {
          const recovery = recoveryLog.find(r => r.failureId === failure.id);
          const status = recovery ? `Recovered in ${recovery.recoveryTime.toFixed(0)}ms` : 'Not recovered';
          console.log(`${index + 1}. ${failure.type} (${failure.impact}) - ${status}`);
        });
      }

      // Assertions
      expect(dataPointsProcessed).toBeGreaterThan(50); // Should process substantial data
      expect(performanceSummary.successRate).toBeGreaterThan(60); // Should maintain reasonable performance despite failures
      expect(recoveryRate).toBeGreaterThan(70); // Should recover from most failures
      expect(finalActiveFailures).toBe(0); // All failures should eventually recover

      // System should handle cascades without complete failure
      if (cascadeEvents > 0) {
        console.log(`System survived ${cascadeEvents} cascade events`);
        expect(performanceSummary.successRate).toBeGreaterThan(50);
      }

      console.log('✓ Cascading Failure Handling Test Passed');
    });
  });
});