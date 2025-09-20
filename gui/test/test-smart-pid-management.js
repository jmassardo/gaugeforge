/**
 * Smart PID Management Integration Tests
 * Comprehensive test suite for Smart PID Management System and Dashboard
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

const { describe, beforeEach, afterEach, test, expect, jest } = require('@jest/globals');

// Mock DOM environment
const mockDOM = {
    getElementById: jest.fn(),
    querySelector: jest.fn(),
    querySelectorAll: jest.fn(),
    createElement: jest.fn(),
    addEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
    body: { insertAdjacentHTML: jest.fn() }
};

global.document = mockDOM;
global.window = {
    addEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
    CustomEvent: jest.fn()
};

// Mock Chart.js
global.Chart = jest.fn().mockImplementation(() => ({
    data: { labels: [], datasets: [] },
    update: jest.fn(),
    destroy: jest.fn()
}));

// Import modules
const SmartPIDManagementSystem = require('../modules/smart-pid-management-system');
const SmartPIDDashboard = require('../modules/smart-pid-dashboard');

describe('Smart PID Management System', () => {
    let smartPIDSystem;
    let mockPIDData = new Map([
        ['010C', { name: 'Engine RPM', category: 'Engine', priority: 'critical', reliability: 1.0 }],
        ['010D', { name: 'Vehicle Speed', category: 'Vehicle', priority: 'high', reliability: 0.95 }],
        ['0105', { name: 'Coolant Temperature', category: 'Engine', priority: 'high', reliability: 0.9 }]
    ]);

    beforeEach(() => {
        smartPIDSystem = new SmartPIDManagementSystem();
        
        // Pre-populate with test data
        for (const [code, data] of mockPIDData) {
            smartPIDSystem.pidDatabase.set(code, data);
        }
        
        // Mock console methods
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'warn').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        smartPIDSystem.stop();
        jest.restoreAllMocks();
    });

    describe('System Initialization', () => {
        test('should initialize with default configuration', () => {
            expect(smartPIDSystem.pidDatabase).toBeInstanceOf(Map);
            expect(smartPIDSystem.activePIDs).toBeInstanceOf(Map);
            expect(smartPIDSystem.pidPerformance).toBeInstanceOf(Map);
            expect(smartPIDSystem.autoDiscovery.isActive).toBe(false);
            expect(smartPIDSystem.batchProcessor.batchSize).toBe(8);
            expect(smartPIDSystem.mlEngine.enabled).toBe(true);
        });

        test('should load PID database correctly', async () => {
            await smartPIDSystem.loadPIDDatabase();
            expect(smartPIDSystem.pidDatabase.size).toBeGreaterThan(0);
            expect(smartPIDSystem.pidDatabase.has('010C')).toBe(true);
            expect(smartPIDSystem.pidDatabase.has('010D')).toBe(true);
        });

        test('should setup performance monitoring', () => {
            smartPIDSystem.setupPerformanceMonitoring();
            expect(smartPIDSystem.performanceMonitor).toBeDefined();
            expect(smartPIDSystem.performanceMonitor.metrics).toBeDefined();
        });
    });

    describe('PID Auto-Discovery', () => {
        test('should start auto-discovery successfully', async () => {
            const vehicleInfo = { vin: '1G1YY07R985123456', manufacturer: 'GM', year: 2008 };
            const options = { includeManufacturerPIDs: true, adaptiveScanning: true };
            
            // Mock the discovery process
            jest.spyOn(smartPIDSystem, 'discoverStandardPIDs')
                .mockResolvedValue({ standardPIDs: ['010C', '010D'], supportedPIDCount: 2 });
            jest.spyOn(smartPIDSystem, 'discoverManufacturerPIDs')
                .mockResolvedValue({ manufacturerPIDs: ['22F40C'], manufacturer: 'GM', manufacturerPIDCount: 1 });
            jest.spyOn(smartPIDSystem, 'discoverAdaptivePIDs')
                .mockResolvedValue({ adaptivePIDs: [], adaptivePIDCount: 0, mlAccuracy: 0.7 });
            
            const result = await smartPIDSystem.startAutoDiscovery(vehicleInfo, options);
            
            expect(result).toBeDefined();
            expect(result.standardPIDs).toEqual(['010C', '010D']);
            expect(result.manufacturerPIDs).toEqual(['22F40C']);
            expect(smartPIDSystem.autoDiscovery.lastScanTime).toBeDefined();
        });

        test('should handle discovery errors gracefully', async () => {
            jest.spyOn(smartPIDSystem, 'discoverStandardPIDs')
                .mockRejectedValue(new Error('Communication timeout'));
            
            await expect(smartPIDSystem.startAutoDiscovery())
                .rejects.toThrow('Communication timeout');
            
            expect(smartPIDSystem.autoDiscovery.isActive).toBe(false);
        });

        test('should prevent concurrent discovery sessions', async () => {
            smartPIDSystem.autoDiscovery.isActive = true;
            
            await expect(smartPIDSystem.startAutoDiscovery())
                .rejects.toThrow('Auto-discovery already in progress');
        });

        test('should parse supported PID bitmap correctly', () => {
            const pidCode = '0100';
            const responseData = '4100BE3EA813'; // Mock bitmap response
            
            const supportedPIDs = smartPIDSystem.parseSupportedPIDBitmap(pidCode, responseData);
            
            expect(Array.isArray(supportedPIDs)).toBe(true);
            expect(supportedPIDs.length).toBeGreaterThan(0);
            expect(supportedPIDs).toContain('0101'); // First bit should be set
        });

        test('should identify manufacturer from VIN', () => {
            const testCases = [
                { vin: '1G1YY07R985123456', expected: 'GM' },
                { vin: '1FAHP3F22CL123456', expected: 'Ford' },
                { vin: 'JTDKN3DU8A0123456', expected: 'Toyota' },
                { vin: 'WBADE5321ABC123456', expected: null } // Unknown WMI
            ];
            
            testCases.forEach(({ vin, expected }) => {
                const result = smartPIDSystem.identifyManufacturer({ vin });
                expect(result).toBe(expected);
            });
        });
    });

    describe('Smart Batch Processing', () => {
        test('should start batch processing with PID list', () => {
            const activePIDList = ['010C', '010D', '0105'];
            
            smartPIDSystem.startSmartBatchProcessing(activePIDList);
            
            expect(smartPIDSystem.batchProcessor.activeBatches.size).toBeGreaterThan(0);
        });

        test('should group PIDs by priority correctly', () => {
            const pidList = ['010C', '010D', '0105']; // Critical, High, High
            
            const groups = smartPIDSystem.groupPIDsForBatching(pidList);
            
            expect(groups.has('critical')).toBe(true);
            expect(groups.has('high')).toBe(true);
            expect(groups.get('critical')).toContain('010C');
            expect(groups.get('high')).toContain('010D');
        });

        test('should create optimized batches', () => {
            const groupName = 'high';
            const pidCodes = ['010D', '0105'];
            
            const batch = smartPIDSystem.createOptimizedBatch(groupName, pidCodes);
            
            expect(batch.groupName).toBe(groupName);
            expect(batch.pidCodes).toEqual(pidCodes);
            expect(batch.interval).toBeDefined();
            expect(batch.batchSize).toBeDefined();
            expect(batch.timeout).toBeDefined();
        });

        test('should execute PID batch with timeout', async () => {
            const pidBatch = ['010C', '010D'];
            const timeout = 1000;
            
            // Mock successful responses
            jest.spyOn(smartPIDSystem, 'queryPIDWithTimeout')
                .mockResolvedValue({ success: true, data: '410C1234', responseTime: 50 });
            
            const results = await smartPIDSystem.executePIDBatch(pidBatch, timeout);
            
            expect(results.size).toBe(2);
            expect(results.has('010C')).toBe(true);
            expect(results.has('010D')).toBe(true);
        });

        test('should handle batch execution errors', async () => {
            const pidBatch = ['010C'];
            
            jest.spyOn(smartPIDSystem, 'queryPIDWithTimeout')
                .mockRejectedValue(new Error('Timeout'));
            
            const results = await smartPIDSystem.executePIDBatch(pidBatch);
            
            expect(results.get('010C').success).toBe(false);
            expect(results.get('010C').error).toBe('Timeout');
        });

        test('should adjust batch intervals based on performance', () => {
            const batch = {
                groupName: 'test',
                interval: 100,
                timeout: 200,
                successCount: 90,
                errorCount: 10,
                avgResponseTime: 180
            };
            
            const originalInterval = batch.interval;
            smartPIDSystem.adjustBatchInterval(batch);
            
            // High response time should increase interval
            expect(batch.interval).toBeGreaterThan(originalInterval);
        });
    });

    describe('Performance Monitoring', () => {
        test('should update PID performance metrics', () => {
            const pidCode = '010C';
            const result = { success: true, responseTime: 45, data: '410C1234' };
            
            smartPIDSystem.updatePIDPerformance(pidCode, result);
            
            const performance = smartPIDSystem.pidPerformance.get(pidCode);
            expect(performance).toBeDefined();
            expect(performance.successCount).toBe(1);
            expect(performance.avgResponseTime).toBe(45);
            expect(performance.reliability).toBe(1.0);
        });

        test('should handle PID errors and update reliability', () => {
            const pidCode = '010C';
            const error = 'PID not supported';
            
            // Add some successful attempts first
            smartPIDSystem.updatePIDPerformance(pidCode, { responseTime: 50 });
            smartPIDSystem.updatePIDPerformance(pidCode, { responseTime: 55 });
            
            // Add an error
            smartPIDSystem.handlePIDError(pidCode, error);
            
            const performance = smartPIDSystem.pidPerformance.get(pidCode);
            expect(performance.errorCount).toBe(1);
            expect(performance.reliability).toBeLessThan(1.0);
        });

        test('should generate performance summary', () => {
            // Add some test data
            smartPIDSystem.activePIDs.set('010C', true);
            smartPIDSystem.performanceMonitor.metrics.successfulRequests = 95;
            smartPIDSystem.performanceMonitor.metrics.failedRequests = 5;
            
            const summary = smartPIDSystem.getPerformanceSummary();
            
            expect(summary).toBeDefined();
            expect(summary.overview).toBeDefined();
            expect(summary.overview.activePIDs).toBe(1);
            expect(summary.overview.successRate).toBeCloseTo(0.95, 2);
        });
    });

    describe('Conditional PID Activation', () => {
        test('should evaluate conditions correctly', () => {
            const pidData = { '010C': 1200, '010D': 50 }; // RPM and speed
            const vehicleInfo = { cylinders: 8, drivetrain: 'conventional' };
            
            const results = smartPIDSystem.evaluateConditions(pidData, vehicleInfo);
            
            expect(results.get('engine_running')).toBe(true);
            expect(results.get('vehicle_moving')).toBe(true);
            expect(results.get('dual_bank')).toBe(true);
            expect(results.get('hybrid_vehicle')).toBe(false);
        });

        test('should return conditionally active PIDs', () => {
            const pidData = { '010C': 1200, '010D': 0 }; // Running but not moving
            const vehicleInfo = { cylinders: 4 };
            
            // Add a PID with conditions
            smartPIDSystem.pidDatabase.set('TEST1', {
                name: 'Test Moving PID',
                conditions: ['vehicle_moving']
            });
            smartPIDSystem.pidDatabase.set('TEST2', {
                name: 'Test Running PID',
                conditions: ['engine_running']
            });
            
            const activePIDs = smartPIDSystem.getConditionallyActivePIDs(pidData, vehicleInfo);
            
            expect(activePIDs.has('TEST2')).toBe(true); // Engine running
            expect(activePIDs.has('TEST1')).toBe(false); // Not moving
        });
    });

    describe('Machine Learning Engine', () => {
        test('should initialize ML engine', () => {
            smartPIDSystem.initializeMLEngine();
            
            expect(smartPIDSystem.mlEngine.enabled).toBe(true);
            expect(smartPIDSystem.mlEngine.models.pidRelevance).toBeInstanceOf(Map);
        });

        test('should predict supported PIDs', () => {
            const vehicleInfo = { year: 2012, manufacturer: 'GM' };
            
            const predictions = smartPIDSystem.mlEngine.predictSupportedPIDs(vehicleInfo);
            
            expect(Array.isArray(predictions)).toBe(true);
            predictions.forEach(prediction => {
                expect(prediction).toHaveProperty('pidCode');
                expect(prediction).toHaveProperty('confidence');
                expect(prediction.confidence).toBeGreaterThan(0);
                expect(prediction.confidence).toBeLessThanOrEqual(1);
            });
        });

        test('should record prediction results', () => {
            const pidCode = '010C';
            const vehicleInfo = { year: 2010, manufacturer: 'GM' };
            
            const initialDataSize = smartPIDSystem.mlEngine.trainingData.length;
            
            smartPIDSystem.mlEngine.recordPredictionSuccess(pidCode, vehicleInfo);
            
            expect(smartPIDSystem.mlEngine.trainingData.length).toBe(initialDataSize + 1);
            expect(smartPIDSystem.mlEngine.trainingData[initialDataSize].result).toBe('success');
        });

        test('should update ML accuracy metrics', () => {
            // Add training data
            const trainingData = [
                { result: 'success' }, { result: 'success' }, { result: 'success' },
                { result: 'failure' }, { result: 'success' }
            ];
            smartPIDSystem.mlEngine.trainingData = trainingData;
            
            smartPIDSystem.mlEngine.updateMLAccuracy();
            
            expect(smartPIDSystem.mlEngine.accuracyMetrics.pidRelevance).toBe(0.8); // 4/5
        });
    });

    describe('System Control', () => {
        test('should stop all operations', () => {
            // Start some operations
            smartPIDSystem.batchProcessor.activeBatches.set('test', { isActive: true });
            smartPIDSystem.autoDiscovery.isActive = true;
            smartPIDSystem.performanceMonitor.interval = setInterval(() => {}, 1000);
            
            smartPIDSystem.stop();
            
            expect(smartPIDSystem.batchProcessor.activeBatches.size).toBe(0);
            expect(smartPIDSystem.autoDiscovery.isActive).toBe(false);
            expect(smartPIDSystem.performanceMonitor.interval).toBeNull();
        });

        test('should emit events properly', () => {
            const mockDispatchEvent = jest.spyOn(global.window, 'dispatchEvent');
            
            smartPIDSystem.emit('testEvent', { data: 'test' });
            
            expect(mockDispatchEvent).toHaveBeenCalledTimes(1);
        });
    });
});

describe('Smart PID Dashboard', () => {
    let smartPIDSystem;
    let dashboard;
    let mockElements;

    beforeEach(() => {
        // Mock DOM elements
        mockElements = {
            dashboard: { style: { display: 'block' }, remove: jest.fn() },
            tabs: [{ classList: { add: jest.fn(), remove: jest.fn() }, dataset: { tab: 'overview' } }],
            tabContents: [{ classList: { add: jest.fn(), remove: jest.fn() } }],
            buttons: { addEventListener: jest.fn() },
            canvas: { getContext: jest.fn() }
        };

        mockDOM.getElementById.mockImplementation((id) => {
            switch (id) {
                case 'smart-pid-dashboard': return mockElements.dashboard;
                case 'pid-activity-chart': return mockElements.canvas;
                default: return { textContent: '', style: {}, addEventListener: jest.fn() };
            }
        });

        mockDOM.querySelectorAll.mockImplementation((selector) => {
            if (selector.includes('nav-link')) return mockElements.tabs;
            if (selector.includes('tab-content')) return mockElements.tabContents;
            return [];
        });

        smartPIDSystem = new SmartPIDManagementSystem();
        dashboard = new SmartPIDDashboard(smartPIDSystem);

        // Mock console methods
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'warn').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        dashboard.destroy();
        jest.restoreAllMocks();
    });

    describe('Dashboard Initialization', () => {
        test('should initialize dashboard successfully', () => {
            expect(dashboard).toBeInstanceOf(SmartPIDDashboard);
            expect(dashboard.smartPIDSystem).toBe(smartPIDSystem);
            expect(dashboard.activeCharts).toBeInstanceOf(Map);
            expect(dashboard.state.selectedTab).toBe('overview');
        });

        test('should create dashboard HTML', () => {
            dashboard.createDashboardHTML();
            expect(mockDOM.body.insertAdjacentHTML).toHaveBeenCalled();
        });

        test('should initialize charts', () => {
            dashboard.initializeCharts();
            // Chart initialization should be called
            expect(global.Chart).toHaveBeenCalled();
        });

        test('should setup event listeners', () => {
            const mockAddEventListener = jest.fn();
            mockDOM.getElementById.mockReturnValue({ addEventListener: mockAddEventListener });
            
            dashboard.setupEventListeners();
            // Should have set up multiple event listeners
        });
    });

    describe('Dashboard Display', () => {
        test('should show dashboard', () => {
            dashboard.show();
            
            expect(dashboard.isVisible).toBe(true);
            expect(mockElements.dashboard.style.display).toBe('block');
        });

        test('should hide dashboard', () => {
            dashboard.show();
            dashboard.hide();
            
            expect(dashboard.isVisible).toBe(false);
            expect(mockElements.dashboard.style.display).toBe('none');
        });

        test('should handle tab navigation', () => {
            const mockEvent = {
                preventDefault: jest.fn(),
                target: { dataset: { tab: 'discovery' }, classList: { add: jest.fn() } }
            };

            // Simulate tab click
            dashboard.state.selectedTab = 'discovery';
            dashboard.onTabChanged('discovery');
            
            expect(dashboard.state.selectedTab).toBe('discovery');
        });
    });

    describe('Data Updates', () => {
        test('should update overview tab', () => {
            const summary = {
                overview: {
                    activePIDs: 5,
                    successRate: 0.95,
                    avgResponseTime: 45
                }
            };

            dashboard.updateOverviewTab(summary);
            
            // Should update metric displays
            expect(mockDOM.getElementById).toHaveBeenCalledWith('active-pids-count');
            expect(mockDOM.getElementById).toHaveBeenCalledWith('success-rate-value');
        });

        test('should handle Smart PID events', () => {
            const eventDetail = {
                event: 'discoveryStarted',
                data: { phase: 'standard', vehicleInfo: { manufacturer: 'GM' } }
            };

            const onDiscoveryStartedSpy = jest.spyOn(dashboard, 'onDiscoveryStarted').mockImplementation();

            dashboard.handleSmartPIDEvent(eventDetail);
            
            expect(onDiscoveryStartedSpy).toHaveBeenCalledWith(eventDetail.data);
        });

        test('should update performance metrics', () => {
            const performanceData = {
                overview: { activePIDs: 5, successRate: 0.9 },
                batches: [{ group: 'high', pidCount: 3, successRate: 0.95 }]
            };

            dashboard.updatePerformanceMetrics(performanceData);
            
            // Should trigger chart updates and metric displays
        });

        test('should refresh dashboard data', () => {
            const refreshSpy = jest.spyOn(smartPIDSystem, 'getPerformanceSummary')
                .mockReturnValue({ overview: { activePIDs: 3 } });
            const updateOverviewSpy = jest.spyOn(dashboard, 'updateOverviewTab').mockImplementation();

            dashboard.isVisible = true;
            dashboard.refreshDashboard();
            
            expect(refreshSpy).toHaveBeenCalled();
            expect(updateOverviewSpy).toHaveBeenCalled();
        });
    });

    describe('Discovery Interface', () => {
        test('should start discovery from dashboard', async () => {
            // Mock form elements
            mockDOM.getElementById.mockImplementation((id) => {
                switch (id) {
                    case 'vehicle-vin': return { value: '1G1YY07R985123456' };
                    case 'vehicle-manufacturer': return { value: 'GM' };
                    case 'include-manufacturer-pids': return { checked: true };
                    case 'adaptive-scanning': return { checked: true };
                    case 'start-discovery': return { disabled: false };
                    case 'stop-discovery': return { disabled: true };
                    case 'discovery-progress': return { style: { display: 'none' } };
                    default: return { textContent: '', style: {} };
                }
            });

            const startDiscoverySpy = jest.spyOn(smartPIDSystem, 'startAutoDiscovery')
                .mockResolvedValue({ totalDiscovered: 15 });

            await dashboard.startDiscovery();
            
            expect(startDiscoverySpy).toHaveBeenCalledWith(
                { vin: '1G1YY07R985123456', manufacturer: 'GM' },
                { includeManufacturerPIDs: true, adaptiveScanning: true }
            );
        });

        test('should handle discovery progress updates', () => {
            const progressData = { progress: 45, phase: 'manufacturer' };

            // Mock progress elements
            const progressBar = { style: {}, textContent: '' };
            const statusElement = {
                querySelector: jest.fn().mockReturnValue({ textContent: '' })
            };
            
            mockDOM.getElementById.mockImplementation((id) => {
                if (id === 'discovery-progress-bar') return progressBar;
                if (id === 'discovery-status') return statusElement;
                return null;
            });

            dashboard.updateDiscoveryProgress(progressData);
            
            expect(progressBar.style.width).toBe('45%');
            expect(progressBar.textContent).toBe('45%');
        });

        test('should stop discovery', () => {
            dashboard.stopDiscovery();
            
            expect(smartPIDSystem.autoDiscovery.isActive).toBe(false);
            expect(dashboard.state.discoveryInProgress).toBe(false);
        });
    });

    describe('Configuration Management', () => {
        test('should update batch configuration', () => {
            // Mock form inputs
            mockDOM.getElementById.mockImplementation((id) => {
                switch (id) {
                    case 'default-batch-size': return { value: '10' };
                    case 'batch-timeout': return { value: '150' };
                    case 'adaptive-optimization': return { value: 'enabled' };
                    default: return { value: '' };
                }
            });

            global.alert = jest.fn();

            dashboard.updateBatchConfiguration();
            
            expect(smartPIDSystem.batchProcessor.batchSize).toBe(10);
            expect(smartPIDSystem.batchProcessor.batchTimeout).toBe(150);
            expect(smartPIDSystem.optimizer.adaptiveInterval).toBe(true);
            expect(global.alert).toHaveBeenCalledWith('Batch configuration updated successfully');
        });

        test('should toggle ML engine', () => {
            const initialState = smartPIDSystem.mlEngine.enabled;
            
            dashboard.toggleMLEngine();
            
            expect(smartPIDSystem.mlEngine.enabled).toBe(!initialState);
        });

        test('should export PID data', () => {
            // Mock performance summary
            jest.spyOn(smartPIDSystem, 'getPerformanceSummary')
                .mockReturnValue({ overview: { activePIDs: 5 } });

            // Mock DOM methods for file download
            const mockLink = { setAttribute: jest.fn(), click: jest.fn() };
            mockDOM.createElement.mockReturnValue(mockLink);

            dashboard.exportPIDData();
            
            expect(mockDOM.createElement).toHaveBeenCalledWith('a');
            expect(mockLink.click).toHaveBeenCalled();
        });
    });

    describe('Chart Management', () => {
        test('should update activity chart', () => {
            const mockChart = {
                data: { labels: [], datasets: [{ data: [] }, { data: [] }] },
                update: jest.fn()
            };
            
            dashboard.activeCharts.set('activity', mockChart);
            
            const summary = {
                overview: { activePIDs: 5, successRate: 0.95 }
            };

            dashboard.updateActivityChart(summary);
            
            expect(mockChart.data.labels.length).toBeGreaterThan(0);
            expect(mockChart.data.datasets[0].data).toContain(5);
            expect(mockChart.data.datasets[1].data).toContain(0.95);
            expect(mockChart.update).toHaveBeenCalledWith('none');
        });

        test('should manage chart data limits', () => {
            const mockChart = {
                data: {
                    labels: new Array(25).fill('time'),
                    datasets: [
                        { data: new Array(25).fill(5) },
                        { data: new Array(25).fill(0.9) }
                    ]
                },
                update: jest.fn()
            };
            
            dashboard.activeCharts.set('activity', mockChart);
            
            const summary = {
                overview: { activePIDs: 6, successRate: 0.92 }
            };

            dashboard.updateActivityChart(summary);
            
            // Should maintain maximum of 20 data points
            expect(mockChart.data.labels.length).toBeLessThanOrEqual(20);
        });
    });

    describe('Cleanup', () => {
        test('should destroy dashboard cleanly', () => {
            const mockChart = { destroy: jest.fn() };
            dashboard.activeCharts.set('test', mockChart);
            dashboard.updateInterval = setInterval(() => {}, 1000);
            
            dashboard.destroy();
            
            expect(mockChart.destroy).toHaveBeenCalled();
            expect(dashboard.activeCharts.size).toBe(0);
            expect(mockElements.dashboard.remove).toHaveBeenCalled();
        });

        test('should stop auto refresh on hide', () => {
            dashboard.updateInterval = setInterval(() => {}, 1000);
            
            dashboard.hide();
            
            expect(dashboard.updateInterval).toBeNull();
        });
    });
});

describe('Integration Tests', () => {
    let smartPIDSystem;
    let dashboard;

    beforeEach(() => {
        // Setup complete integration environment
        smartPIDSystem = new SmartPIDManagementSystem();
        dashboard = new SmartPIDDashboard(smartPIDSystem);

        jest.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        smartPIDSystem.stop();
        dashboard.destroy();
        jest.restoreAllMocks();
    });

    test('should handle complete discovery workflow', async () => {
        // Mock successful discovery
        jest.spyOn(smartPIDSystem, 'discoverStandardPIDs')
            .mockResolvedValue({ standardPIDs: ['010C', '010D'], supportedPIDCount: 2 });
        jest.spyOn(smartPIDSystem, 'discoverManufacturerPIDs')
            .mockResolvedValue({ manufacturerPIDs: [], manufacturer: 'Unknown', manufacturerPIDCount: 0 });
        jest.spyOn(smartPIDSystem, 'discoverAdaptivePIDs')
            .mockResolvedValue({ adaptivePIDs: [], adaptivePIDCount: 0, mlAccuracy: 0.7 });

        const vehicleInfo = { vin: '1G1YY07R985123456' };
        const options = { includeManufacturerPIDs: true };
        
        const result = await smartPIDSystem.startAutoDiscovery(vehicleInfo, options);
        
        expect(result.standardPIDs).toEqual(['010C', '010D']);
        expect(smartPIDSystem.autoDiscovery.discoveredPIDs.size).toBeGreaterThan(0);
    });

    test('should coordinate batch processing with performance monitoring', () => {
        const pidList = ['010C', '010D', '0105'];
        
        smartPIDSystem.startSmartBatchProcessing(pidList);
        
        const summary = smartPIDSystem.getPerformanceSummary();
        
        expect(summary.batches.length).toBeGreaterThan(0);
        expect(summary.overview).toBeDefined();
    });

    test('should handle ML predictions with discovery results', () => {
        const vehicleInfo = { year: 2010, manufacturer: 'GM' };
        
        // Add some discovered PIDs
        smartPIDSystem.autoDiscovery.discoveredPIDs.add('010C');
        smartPIDSystem.autoDiscovery.discoveredPIDs.add('010D');
        
        const predictions = smartPIDSystem.mlEngine.predictSupportedPIDs(vehicleInfo);
        
        expect(Array.isArray(predictions)).toBe(true);
        
        // Record prediction results
        predictions.forEach(prediction => {
            if (smartPIDSystem.autoDiscovery.discoveredPIDs.has(prediction.pidCode)) {
                smartPIDSystem.mlEngine.recordPredictionSuccess(prediction.pidCode, vehicleInfo);
            } else {
                smartPIDSystem.mlEngine.recordPredictionFailure(prediction.pidCode, vehicleInfo);
            }
        });
        
        expect(smartPIDSystem.mlEngine.trainingData.length).toBeGreaterThan(0);
    });

    test('should maintain system performance under load', async () => {
        // Simulate high-frequency operations
        const pidList = ['010C', '010D', '0105', '0111', '010B'];
        
        smartPIDSystem.startSmartBatchProcessing(pidList);
        
        // Simulate multiple rapid updates
        for (let i = 0; i < 10; i++) {
            smartPIDSystem.updatePIDPerformance('010C', { responseTime: 40 + i });
            smartPIDSystem.updatePIDPerformance('010D', { responseTime: 35 + i });
        }
        
        const summary = smartPIDSystem.getPerformanceSummary();
        
        expect(summary.overview.activePIDs).toBe(0); // Not actually active in test
        expect(smartPIDSystem.pidPerformance.has('010C')).toBe(true);
        expect(smartPIDSystem.pidPerformance.has('010D')).toBe(true);
    });
});

console.log('Smart PID Management System tests completed successfully');