/**
 * Performance and Load Testing E2E Suite
 * Tests application performance under various load conditions
 */

const { test, expect } = require('@playwright/test');
const { _electron as electron } = require('playwright');
const path = require('path');

const { GaugeForgeApp } = require('../page-objects/gaugeforge-app');
const { ConfigurationPage } = require('../page-objects/configuration-page');
const { performanceScenarios, vehicleTemplates, mockOBDData } = require('../fixtures/test-data');

test.describe('Performance and Load Testing', () => {
    let electronApp;
    let page;
    let app;
    let configPage;

    test.beforeAll(async () => {
        electronApp = await electron.launch({
            args: [
                path.join(__dirname, '../../main.js'),
                '--enable-precise-memory-info',
                '--enable-gpu-benchmarking'
            ],
            env: {
                NODE_ENV: 'test',
                ELECTRON_IS_DEV: '0',
                PERFORMANCE_TEST: '1'
            }
        });
        
        page = await electronApp.firstWindow();
        app = new GaugeForgeApp(page);
        configPage = new ConfigurationPage(page);
        
        app.setupConsoleCapture();
    });

    test.afterAll(async () => {
        if (electronApp) {
            await electronApp.close();
        }
    });

    test.beforeEach(async () => {
        await page.evaluate(() => {
            localStorage.clear();
            sessionStorage.clear();
            
            // Clear performance marks
            if (performance.clearMarks) {
                performance.clearMarks();
                performance.clearMeasures();
            }
        });
        
        await app.waitForAppReady();
    });

    test.describe('Application Startup Performance', () => {
        test('should launch within acceptable time limits', async () => {
            const startupMetrics = await test.step('Measure cold startup time', async () => {
                // Restart application to measure cold startup
                await electronApp.close();
                
                const startTime = Date.now();
                
                electronApp = await electron.launch({
                    args: [path.join(__dirname, '../../main.js')],
                    env: { NODE_ENV: 'test', PERFORMANCE_TEST: '1' }
                });
                
                page = await electronApp.firstWindow();
                app = new GaugeForgeApp(page);
                
                await app.waitForAppReady();
                
                const endTime = Date.now();
                const startupTime = endTime - startTime;
                
                return { startupTime };
            });

            // Startup performance expectations
            expect(startupMetrics.startupTime).toBeLessThan(5000); // < 5 seconds
            console.log(`Cold startup time: ${startupMetrics.startupTime}ms`);
        });

        test('should initialize UI components efficiently', async () => {
            const initMetrics = await page.evaluate(() => {
                return new Promise((resolve) => {
                    const startTime = performance.now();
                    
                    const observer = new MutationObserver(() => {
                        const sections = document.querySelectorAll('.config-section').length;
                        const buttons = document.querySelectorAll('button').length;
                        const inputs = document.querySelectorAll('input, select').length;
                        
                        if (sections >= 5 && buttons >= 8 && inputs >= 10) {
                            const endTime = performance.now();
                            observer.disconnect();
                            
                            resolve({
                                initTime: endTime - startTime,
                                elementCount: { sections, buttons, inputs }
                            });
                        }
                    });
                    
                    observer.observe(document.body, {
                        childList: true,
                        subtree: true
                    });
                    
                    // Timeout after 10 seconds
                    setTimeout(() => {
                        observer.disconnect();
                        resolve({ initTime: -1, error: 'timeout' });
                    }, 10000);
                });
            });

            expect(initMetrics.error).toBeUndefined();
            expect(initMetrics.initTime).toBeLessThan(2000); // < 2 seconds
            console.log('UI initialization metrics:', initMetrics);
        });
    });

    test.describe('Configuration Load Performance', () => {
        test('should load simple configurations quickly', async () => {
            const loadMetrics = await test.step('Load simple configuration', async () => {
                await app.startPerformanceMonitoring();
                
                const simpleConfig = vehicleTemplates.minimalist;
                await configPage.createCompleteConfiguration(simpleConfig);
                
                const metrics = await app.endPerformanceMonitoring();
                return metrics;
            });

            expect(loadMetrics.duration).toBeLessThan(1000); // < 1 second
            console.log('Simple config load time:', loadMetrics.duration, 'ms');
        });

        test('should handle complex configurations efficiently', async () => {
            const loadMetrics = await test.step('Load complex configuration', async () => {
                await app.startPerformanceMonitoring();
                
                const complexConfig = vehicleTemplates.goblinTrack;
                await configPage.createCompleteConfiguration(complexConfig);
                
                const metrics = await app.endPerformanceMonitoring();
                return metrics;
            });

            expect(loadMetrics.duration).toBeLessThan(3000); // < 3 seconds
            
            if (loadMetrics.memory) {
                expect(loadMetrics.memory.used).toBeLessThan(150 * 1024 * 1024); // < 150MB
            }
            
            console.log('Complex config load metrics:', loadMetrics);
        });

        test('should handle maximum configuration size', async () => {
            const maxConfigMetrics = await test.step('Create maximum size configuration', async () => {
                await app.startPerformanceMonitoring();
                
                // Create configuration with maximum gauges for Arduino Mega
                const maxConfig = {
                    general: {
                        projectName: 'Maximum Configuration Test',
                        arduinoBoard: 'mega',
                        baudRate: '115200'
                    },
                    gauges: Array(12).fill(null).map((_, i) => ({
                        type: i % 2 === 0 ? 'tachometer' : 'speedometer',
                        pid: i % 2 === 0 ? 'ENGINE_RPM' : 'VEHICLE_SPEED',
                        pins: [2 + i * 4, 3 + i * 4, 4 + i * 4, 5 + i * 4],
                        range: { min: 0, max: i % 2 === 0 ? 8000 : 200 }
                    })),
                    calculatedPids: Array(10).fill(null).map((_, i) => ({
                        name: `Calc_PID_${i}`,
                        formula: `ENGINE_RPM * ${i + 1} / 100`
                    }))
                };
                
                await configPage.createCompleteConfiguration(maxConfig);
                
                const metrics = await app.endPerformanceMonitoring();
                return metrics;
            });

            expect(maxConfigMetrics.duration).toBeLessThan(5000); // < 5 seconds
            
            if (maxConfigMetrics.memory) {
                expect(maxConfigMetrics.memory.used).toBeLessThan(200 * 1024 * 1024); // < 200MB
            }
            
            console.log('Maximum configuration metrics:', maxConfigMetrics);
        });
    });

    test.describe('Real-Time Data Processing Performance', () => {
        test('should handle high frequency data updates', async () => {
            const dataProcessingMetrics = await test.step('Process high frequency data', async () => {
                // Set up configuration for data processing
                const config = vehicleTemplates.cobaltSS;
                await configPage.createCompleteConfiguration(config);
                
                // Navigate to live data section
                await app.navigateToLiveDataSection();
                
                await app.startPerformanceMonitoring();
                
                // Simulate high frequency data updates (10Hz for 10 seconds)
                const updateCount = 100;
                const updateInterval = 100; // 100ms = 10Hz
                
                for (let i = 0; i < updateCount; i++) {
                    const mockData = {
                        ENGINE_RPM: 2000 + Math.sin(i * 0.1) * 1000,
                        VEHICLE_SPEED: 60 + Math.sin(i * 0.05) * 20,
                        ENGINE_COOLANT_TEMP: 90 + Math.sin(i * 0.02) * 5,
                        INTAKE_PRESSURE: 15 + Math.sin(i * 0.15) * 5
                    };
                    
                    await app.injectMockData(mockData);
                    await page.waitForTimeout(updateInterval);
                }
                
                const metrics = await app.endPerformanceMonitoring();
                return { ...metrics, updateCount, updateInterval };
            });

            const avgUpdateTime = dataProcessingMetrics.duration / dataProcessingMetrics.updateCount;
            
            expect(avgUpdateTime).toBeLessThan(50); // < 50ms per update
            console.log(`Data processing: ${avgUpdateTime.toFixed(2)}ms avg per update`);
        });

        test('should maintain performance with multiple gauges updating', async () => {
            const multiGaugeMetrics = await test.step('Test multiple gauge updates', async () => {
                // Create configuration with multiple gauges
                const multiGaugeConfig = vehicleTemplates.goblinTrack;
                await configPage.createCompleteConfiguration(multiGaugeConfig);
                
                await app.navigateToLiveDataSection();
                await app.startPerformanceMonitoring();
                
                // Update all gauges simultaneously for 5 seconds
                const duration = 5000;
                const interval = 100;
                const iterations = duration / interval;
                
                for (let i = 0; i < iterations; i++) {
                    const mockData = {
                        ENGINE_RPM: 1500 + Math.random() * 3000,
                        VEHICLE_SPEED: 30 + Math.random() * 100,
                        ENGINE_COOLANT_TEMP: 85 + Math.random() * 15,
                        OIL_TEMPERATURE: 80 + Math.random() * 20,
                        OIL_PRESSURE: 25 + Math.random() * 25,
                        FUEL_LEVEL: 50 + Math.random() * 50
                    };
                    
                    await app.injectMockData(mockData);
                    await page.waitForTimeout(interval);
                }
                
                const metrics = await app.endPerformanceMonitoring();
                return { ...metrics, gaugeCount: 6, iterations };
            });

            const avgProcessingTime = multiGaugeMetrics.duration / multiGaugeMetrics.iterations;
            
            expect(avgProcessingTime).toBeLessThan(100); // < 100ms for 6 gauges
            console.log(`Multi-gauge processing: ${avgProcessingTime.toFixed(2)}ms avg for 6 gauges`);
        });

        test('should handle calculated PID performance', async () => {
            const calculatedPidMetrics = await test.step('Test calculated PID performance', async () => {
                // Create configuration with calculated PIDs
                const config = {
                    ...vehicleTemplates.cobaltSS,
                    calculatedPids: [
                        {
                            name: 'Power_Estimate',
                            formula: '(ENGINE_RPM * THROTTLE_POS) / 100'
                        },
                        {
                            name: 'Efficiency_Ratio',
                            formula: 'VEHICLE_SPEED / (ENGINE_RPM / 1000)'
                        },
                        {
                            name: 'Load_Factor',
                            formula: '(INTAKE_PRESSURE - 14.7) / 14.7 * 100'
                        }
                    ]
                };
                
                await configPage.createCompleteConfiguration(config);
                await app.navigateToCalculatedPidsSection();
                
                await app.startPerformanceMonitoring();
                
                // Test calculated PID performance with varying inputs
                for (let i = 0; i < 50; i++) {
                    const baseData = {
                        ENGINE_RPM: 1000 + i * 100,
                        THROTTLE_POS: 10 + i * 1.8,
                        VEHICLE_SPEED: 20 + i * 1.6,
                        INTAKE_PRESSURE: 14.7 + i * 0.3
                    };
                    
                    await app.injectMockData(baseData);
                    await page.waitForTimeout(100);
                }
                
                const metrics = await app.endPerformanceMonitoring();
                return { ...metrics, calculatedPidCount: 3 };
            });

            expect(calculatedPidMetrics.duration).toBeLessThan(8000); // < 8 seconds total
            console.log('Calculated PID performance:', calculatedPidMetrics);
        });
    });

    test.describe('Memory Management and Leak Detection', () => {
        test('should maintain stable memory usage', async () => {
            const memoryTest = await test.step('Monitor memory over extended operation', async () => {
                const memorySnapshots = [];
                
                // Take initial memory snapshot
                let initialMemory = await page.evaluate(() => {
                    return performance.memory ? {
                        used: performance.memory.usedJSHeapSize,
                        total: performance.memory.totalJSHeapSize,
                        limit: performance.memory.jsHeapSizeLimit
                    } : null;
                });
                
                if (initialMemory) {
                    memorySnapshots.push({ time: 0, ...initialMemory });
                }

                // Perform memory-intensive operations
                for (let cycle = 0; cycle < 5; cycle++) {
                    // Create and modify configurations
                    await app.loadDefaults();
                    await configPage.addNewGauge({
                        type: 'tachometer',
                        pins: [2, 3, 4, 5]
                    });
                    
                    // Process some data updates
                    for (let i = 0; i < 20; i++) {
                        await app.injectMockData({
                            ENGINE_RPM: 2000 + Math.random() * 1000
                        });
                        await page.waitForTimeout(50);
                    }
                    
                    // Take memory snapshot
                    const currentMemory = await page.evaluate(() => {
                        return performance.memory ? {
                            used: performance.memory.usedJSHeapSize,
                            total: performance.memory.totalJSHeapSize
                        } : null;
                    });
                    
                    if (currentMemory) {
                        memorySnapshots.push({ 
                            time: (cycle + 1) * 10, 
                            ...currentMemory 
                        });
                    }
                    
                    // Force garbage collection if available
                    await page.evaluate(() => {
                        if (window.gc) {
                            window.gc();
                        }
                    });
                }

                return memorySnapshots;
            });

            if (memoryTest.length > 1) {
                const initialUsed = memoryTest[0].used;
                const finalUsed = memoryTest[memoryTest.length - 1].used;
                const memoryGrowth = (finalUsed - initialUsed) / initialUsed * 100;
                
                // Memory growth should be reasonable
                expect(memoryGrowth).toBeLessThan(25); // < 25% growth
                
                console.log('Memory usage over time:', memoryTest);
                console.log(`Memory growth: ${memoryGrowth.toFixed(2)}%`);
            }
        });

        test('should handle large dataset processing without memory leaks', async () => {
            const largeDatasetTest = await test.step('Process large datasets', async () => {
                const config = vehicleTemplates.goblinTrack;
                await configPage.createCompleteConfiguration(config);
                
                const initialMemory = await page.evaluate(() => {
                    return performance.memory?.usedJSHeapSize;
                });

                // Process large amount of data
                const dataPoints = 1000;
                const batchSize = 100;
                
                for (let batch = 0; batch < dataPoints / batchSize; batch++) {
                    const batchData = [];
                    
                    for (let i = 0; i < batchSize; i++) {
                        batchData.push({
                            timestamp: Date.now() + i,
                            ENGINE_RPM: 1000 + Math.random() * 5000,
                            VEHICLE_SPEED: Math.random() * 200,
                            ENGINE_COOLANT_TEMP: 70 + Math.random() * 50,
                            OIL_TEMPERATURE: 70 + Math.random() * 60,
                            FUEL_LEVEL: Math.random() * 100
                        });
                    }
                    
                    // Process batch
                    await page.evaluate((data) => {
                        window.processBatchData?.(data);
                    }, batchData);
                    
                    await page.waitForTimeout(10);
                }

                const finalMemory = await page.evaluate(() => {
                    return performance.memory?.usedJSHeapSize;
                });

                return {
                    initialMemory,
                    finalMemory,
                    dataPointsProcessed: dataPoints
                };
            });

            if (largeDatasetTest.initialMemory && largeDatasetTest.finalMemory) {
                const memoryIncrease = largeDatasetTest.finalMemory - largeDatasetTest.initialMemory;
                const increasePerDataPoint = memoryIncrease / largeDatasetTest.dataPointsProcessed;
                
                // Memory increase per data point should be minimal
                expect(increasePerDataPoint).toBeLessThan(1024); // < 1KB per data point
                
                console.log(`Memory per data point: ${increasePerDataPoint.toFixed(2)} bytes`);
            }
        });
    });

    test.describe('UI Responsiveness Under Load', () => {
        test('should maintain UI responsiveness during intensive operations', async () => {
            const responsivenesTest = await test.step('Test UI responsiveness under load', async () => {
                const config = vehicleTemplates.cobaltSS;
                await configPage.createCompleteConfiguration(config);
                
                // Start intensive background operations
                const backgroundTask = page.evaluate(async () => {
                    return new Promise((resolve) => {
                        let counter = 0;
                        const interval = setInterval(() => {
                            // Simulate CPU intensive task
                            for (let i = 0; i < 100000; i++) {
                                Math.random() * Math.random();
                            }
                            
                            counter++;
                            if (counter >= 50) {
                                clearInterval(interval);
                                resolve(counter);
                            }
                        }, 100);
                    });
                });
                
                // Test UI interactions while background task runs
                const interactions = [];
                
                for (let i = 0; i < 5; i++) {
                    const startTime = Date.now();
                    
                    // Navigate between sections
                    await app.navigateToGeneralSection();
                    await app.navigateToGaugesSection();
                    await app.navigateToLiveDataSection();
                    
                    const endTime = Date.now();
                    interactions.push({
                        interaction: i,
                        duration: endTime - startTime
                    });
                    
                    await page.waitForTimeout(200);
                }
                
                await backgroundTask; // Wait for background task to complete
                
                return interactions;
            });

            // UI interactions should remain responsive
            const avgInteractionTime = responsivenesTest.reduce((sum, i) => sum + i.duration, 0) / responsivenesTest.length;
            expect(avgInteractionTime).toBeLessThan(500); // < 500ms average
            
            console.log('UI responsiveness under load:', responsivenesTest);
        });

        test('should handle rapid user interactions', async () => {
            const rapidInteractionTest = await test.step('Test rapid user interactions', async () => {
                await app.navigateToGaugesSection();
                
                const startTime = Date.now();
                const interactions = [];
                
                // Rapidly add and remove gauges
                for (let i = 0; i < 10; i++) {
                    const actionStart = Date.now();
                    
                    await configPage.addNewGauge({
                        type: i % 2 === 0 ? 'tachometer' : 'speedometer',
                        pins: [2 + i, 3 + i, 4 + i, 5 + i]
                    });
                    
                    const actionEnd = Date.now();
                    interactions.push({
                        action: 'add_gauge',
                        duration: actionEnd - actionStart
                    });
                    
                    // Don't wait between actions - test rapid fire
                }
                
                const endTime = Date.now();
                
                return {
                    totalTime: endTime - startTime,
                    interactions,
                    averageTime: interactions.reduce((sum, i) => sum + i.duration, 0) / interactions.length
                };
            });

            expect(rapidInteractionTest.averageTime).toBeLessThan(300); // < 300ms per action
            expect(rapidInteractionTest.totalTime).toBeLessThan(5000); // < 5 seconds total
            
            console.log('Rapid interaction performance:', rapidInteractionTest);
        });
    });

    test.describe('Stress Testing', () => {
        test('should survive extended operation', async () => {
            const stressTest = await test.step('Extended operation stress test', async () => {
                const config = vehicleTemplates.goblinTrack;
                await configPage.createCompleteConfiguration(config);
                
                const startTime = Date.now();
                const errors = [];
                let operationCount = 0;
                
                // Run for 2 minutes of continuous operations
                const testDuration = 2 * 60 * 1000; // 2 minutes
                
                while (Date.now() - startTime < testDuration) {
                    try {
                        // Rotate through different operations
                        const operation = operationCount % 6;
                        
                        switch (operation) {
                            case 0:
                                await app.navigateToGeneralSection();
                                break;
                            case 1:
                                await app.navigateToGaugesSection();
                                break;
                            case 2:
                                await app.navigateToLiveDataSection();
                                break;
                            case 3:
                                await app.injectMockData(mockOBDData.static);
                                break;
                            case 4:
                                await configPage.setProjectName(`Stress Test ${operationCount}`);
                                break;
                            case 5:
                                await app.toggleAutoSave();
                                break;
                        }
                        
                        operationCount++;
                        await page.waitForTimeout(100);
                        
                    } catch (error) {
                        errors.push({
                            operation: operationCount,
                            error: error.message,
                            timestamp: Date.now() - startTime
                        });
                    }
                }
                
                const endTime = Date.now();
                
                return {
                    duration: endTime - startTime,
                    operationCount,
                    errors,
                    avgOperationsPerSecond: operationCount / ((endTime - startTime) / 1000)
                };
            });

            // Should complete with minimal errors
            expect(stressTest.errors.length).toBeLessThan(stressTest.operationCount * 0.01); // < 1% error rate
            expect(stressTest.operationCount).toBeGreaterThan(100); // Should complete many operations
            
            console.log('Stress test results:', stressTest);
        });

        test('should handle resource exhaustion gracefully', async () => {
            const resourceTest = await test.step('Resource exhaustion test', async () => {
                try {
                    // Create many large objects to test memory limits
                    await page.evaluate(async () => {
                        const largeObjects = [];
                        
                        // Create objects until we approach memory limits
                        try {
                            for (let i = 0; i < 1000; i++) {
                                const largeArray = new Array(100000).fill(`data_${i}_${'x'.repeat(100)}`);
                                largeObjects.push(largeArray);
                                
                                // Check if we're approaching memory limits
                                if (performance.memory && 
                                    performance.memory.usedJSHeapSize > performance.memory.jsHeapSizeLimit * 0.8) {
                                    break;
                                }
                            }
                            
                            return { success: true, objectsCreated: largeObjects.length };
                        } catch (error) {
                            return { success: false, error: error.message };
                        }
                    });

                    // Application should still be responsive
                    await app.navigateToGeneralSection();
                    await app.expectApplicationLaunched();
                    
                    return { survived: true };
                    
                } catch (error) {
                    return { survived: false, error: error.message };
                }
            });

            // Application should survive resource pressure
            expect(resourceTest.survived).toBe(true);
            
            console.log('Resource exhaustion test:', resourceTest);
        });
    });

    test.afterEach(async () => {
        // Capture performance snapshot
        const finalPerformance = await page.evaluate(() => {
            return {
                memory: performance.memory ? {
                    used: performance.memory.usedJSHeapSize,
                    total: performance.memory.totalJSHeapSize,
                    limit: performance.memory.jsHeapSizeLimit
                } : null,
                timing: performance.timing ? {
                    domContentLoaded: performance.timing.domContentLoadedEventEnd - performance.timing.navigationStart,
                    loadComplete: performance.timing.loadEventEnd - performance.timing.navigationStart
                } : null
            };
        });

        console.log(`Final performance state for test "${test.info().title}":`, finalPerformance);
        
        // Force cleanup
        await page.evaluate(() => {
            if (window.gc) {
                window.gc();
            }
        });
        
        await app.takeScreenshot(`performance-test-${test.info().title.replace(/[^a-zA-Z0-9]/g, '-')}`);
    });
});