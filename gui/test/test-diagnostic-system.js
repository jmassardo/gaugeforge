/**
 * Diagnostic Trouble Code System Tests
 * Comprehensive test suite for DTC system functionality
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

const DiagnosticTroubleCodeSystem = require('../modules/diagnostic-trouble-codes');

// Mock OBD interface for testing
class MockOBDInterface {
    constructor() {
        this.connected = true;
        this.responses = new Map();
        this.commandHistory = [];
    }

    isConnected() {
        return this.connected;
    }

    setResponse(command, response) {
        this.responses.set(command, response);
    }

    async sendCommand(command) {
        this.commandHistory.push(command);
        
        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, 10));
        
        if (!this.connected) {
            throw new Error('OBD interface not connected');
        }
        
        const response = this.responses.get(command);
        if (!response) {
            throw new Error(`No response configured for command: ${command}`);
        }
        
        return response;
    }

    getCommandHistory() {
        return [...this.commandHistory];
    }

    clearHistory() {
        this.commandHistory = [];
    }

    disconnect() {
        this.connected = false;
    }

    connect() {
        this.connected = true;
    }
}

describe('DiagnosticTroubleCodeSystem', () => {
    let dtcSystem;
    let mockOBD;

    beforeEach(() => {
        mockOBD = new MockOBDInterface();
        dtcSystem = new DiagnosticTroubleCodeSystem(mockOBD);
        
        // Set up default responses
        mockOBD.setResponse('03', '43 01 01 02 02'); // Mock DTCs: P0101, P0202
        mockOBD.setResponse('0101', '41 01 80 07 65 04'); // MIL on, 0 DTCs
        mockOBD.setResponse('0106', '41 06 80'); // Fuel trim 0%
        mockOBD.setResponse('0107', '41 07 80'); // Fuel trim 0%
        mockOBD.setResponse('0130', '41 30 05'); // Tests since cleared
        mockOBD.setResponse('0131', '41 31 00 64'); // Distance since cleared: 100km
        mockOBD.setResponse('04', '44'); // Clear codes response
    });

    afterEach(() => {
        if (dtcSystem.activeScanTimer) {
            dtcSystem.stopContinuousMonitoring();
        }
    });

    describe('Initialization', () => {
        test('should initialize with empty DTC collections', () => {
            expect(dtcSystem.activeDTCs.size).toBe(0);
            expect(dtcSystem.historicalDTCs.size).toBe(0);
            expect(dtcSystem.freezeFrameData.size).toBe(0);
        });

        test('should load comprehensive DTC database', () => {
            expect(dtcSystem.dtcDatabase.size).toBeGreaterThan(100);
            
            // Test some specific DTCs
            expect(dtcSystem.dtcDatabase.has('P0100')).toBe(true);
            expect(dtcSystem.dtcDatabase.has('P0300')).toBe(true);
            expect(dtcSystem.dtcDatabase.has('P0420')).toBe(true);
            
            // Test GM-specific DTCs
            expect(dtcSystem.dtcDatabase.has('P1101')).toBe(true);
            expect(dtcSystem.dtcDatabase.has('P1516')).toBe(true);
        });

        test('should initialize diagnostic monitors', () => {
            expect(dtcSystem.diagnosticMonitors.size).toBeGreaterThan(5);
            
            const misfireMonitor = dtcSystem.diagnosticMonitors.get('misfire');
            expect(misfireMonitor).toBeDefined();
            expect(misfireMonitor.name).toBe('Misfire Detection');
            expect(misfireMonitor.enabled).toBe(true);
        });

        test('should initialize emissions readiness', () => {
            expect(dtcSystem.emissionsReadiness).toBeDefined();
            expect(dtcSystem.emissionsReadiness.milStatus).toBe(false);
            expect(dtcSystem.emissionsReadiness.dtcCount).toBe(0);
        });
    });

    describe('DTC Database', () => {
        test('should provide correct DTC information', () => {
            const p0100 = dtcSystem.getDTCInfo('P0100');
            expect(p0100.description).toContain('Mass or Volume Air Flow');
            expect(p0100.severity).toBe('medium');
            expect(p0100.system).toBe('intake');
            expect(p0100.isGeneric).toBe(true);
        });

        test('should handle unknown DTCs gracefully', () => {
            const unknown = dtcSystem.getDTCInfo('P9999');
            expect(unknown.description).toContain('Unknown DTC');
            expect(unknown.severity).toBe('unknown');
            expect(unknown.system).toBe('unknown');
        });

        test('should differentiate between generic and manufacturer DTCs', () => {
            const genericDTC = dtcSystem.getDTCInfo('P0100');
            const gmDTC = dtcSystem.getDTCInfo('P1101');
            
            expect(genericDTC.isGeneric).toBe(true);
            expect(gmDTC.isGeneric).toBe(false);
            expect(gmDTC.manufacturer).toBe('GM');
        });
    });

    describe('DTC Scanning', () => {
        test('should scan and parse DTCs correctly', async () => {
            await dtcSystem.scanActiveDTCs();
            
            expect(mockOBD.getCommandHistory()).toContain('03');
            expect(dtcSystem.activeDTCs.size).toBe(2);
            expect(dtcSystem.activeDTCs.has('P0101')).toBe(true);
            expect(dtcSystem.activeDTCs.has('P0202')).toBe(true);
        });

        test('should handle empty DTC response', async () => {
            mockOBD.setResponse('03', '43 00 00 00 00');
            
            await dtcSystem.scanActiveDTCs();
            
            expect(dtcSystem.activeDTCs.size).toBe(0);
        });

        test('should handle DTC scanning errors', async () => {
            mockOBD.setResponse('03', null);
            
            await expect(dtcSystem.scanActiveDTCs()).rejects.toThrow();
        });
    });

    describe('DTC Conversion', () => {
        test('should convert hex to DTC codes correctly', () => {
            // P0101 = 0x0101
            expect(dtcSystem.convertHexToDTC('0101')).toBe('P0101');
            
            // P0300 = 0x0300  
            expect(dtcSystem.convertHexToDTC('0300')).toBe('P0300');
            
            // P1125 = 0x1125
            expect(dtcSystem.convertHexToDTC('1125')).toBe('P1125');
        });

        test('should handle zero hex values', () => {
            expect(dtcSystem.convertHexToDTC('0000')).toBe(null);
        });

        test('should handle different DTC categories', () => {
            // Powertrain generic
            expect(dtcSystem.convertHexToDTC('0101')).toBe('P0101');
            
            // Powertrain manufacturer  
            expect(dtcSystem.convertHexToDTC('1101')).toBe('P1101');
            
            // Body generic (if implemented)
            expect(dtcSystem.convertHexToDTC('8000')).toBe('B0000');
        });
    });

    describe('Emissions Readiness', () => {
        test('should update emissions readiness status', async () => {
            await dtcSystem.updateEmissionsReadiness();
            
            expect(mockOBD.getCommandHistory()).toContain('0101');
            expect(dtcSystem.emissionsReadiness.milStatus).toBe(true); // Based on mock data
        });

        test('should calculate readiness percentage correctly', () => {
            dtcSystem.emissionsReadiness.monitorsSupported = 8;
            dtcSystem.emissionsReadiness.monitorsReady = 6;
            
            const percentage = dtcSystem.calculateEmissionsReadinessPercentage();
            expect(percentage).toBe(75);
        });

        test('should handle zero supported monitors', () => {
            dtcSystem.emissionsReadiness.monitorsSupported = 0;
            dtcSystem.emissionsReadiness.monitorsReady = 0;
            
            const percentage = dtcSystem.calculateEmissionsReadinessPercentage();
            expect(percentage).toBe(100);
        });
    });

    describe('Monitor Management', () => {
        test('should check fuel system monitor', async () => {
            const monitor = dtcSystem.diagnosticMonitors.get('fuel_system');
            await dtcSystem.checkFuelSystemMonitor(monitor);
            
            expect(monitor.status).toBe('ready');
            expect(monitor.lastCheck).toBeDefined();
        });

        test('should detect fuel system problems', async () => {
            // Set extreme fuel trim values
            mockOBD.setResponse('0106', '41 06 E0'); // -25% trim
            mockOBD.setResponse('0107', '41 07 E0'); // -25% trim
            
            const monitor = dtcSystem.diagnosticMonitors.get('fuel_system');
            await dtcSystem.checkFuelSystemMonitor(monitor);
            
            expect(monitor.status).toBe('not_ready');
        });

        test('should parse fuel trim values correctly', () => {
            // Test various fuel trim values
            expect(dtcSystem.parseFuelTrim('41 06 80')).toBe(0); // 0%
            expect(dtcSystem.parseFuelTrim('41 06 C0')).toBe(25); // +25%
            expect(dtcSystem.parseFuelTrim('41 06 40')).toBe(-25); // -25%
        });
    });

    describe('DTC Clearing', () => {
        test('should clear DTCs successfully', async () => {
            // First populate some DTCs
            await dtcSystem.scanActiveDTCs();
            expect(dtcSystem.activeDTCs.size).toBe(2);
            
            // Clear DTCs
            await dtcSystem.clearDTCs();
            
            expect(mockOBD.getCommandHistory()).toContain('04');
            expect(dtcSystem.activeDTCs.size).toBe(0);
            expect(dtcSystem.freezeFrameData.size).toBe(0);
        });

        test('should handle clear DTC errors', async () => {
            mockOBD.disconnect();
            
            await expect(dtcSystem.clearDTCs()).rejects.toThrow();
        });
    });

    describe('Continuous Monitoring', () => {
        test('should start continuous monitoring', () => {
            dtcSystem.startContinuousMonitoring();
            
            expect(dtcSystem.activeScanTimer).not.toBe(null);
        });

        test('should stop continuous monitoring', () => {
            dtcSystem.startContinuousMonitoring();
            dtcSystem.stopContinuousMonitoring();
            
            expect(dtcSystem.activeScanTimer).toBe(null);
        });

        test('should restart monitoring when already active', () => {
            dtcSystem.startContinuousMonitoring();
            const firstTimer = dtcSystem.activeScanTimer;
            
            dtcSystem.startContinuousMonitoring();
            const secondTimer = dtcSystem.activeScanTimer;
            
            expect(firstTimer).not.toBe(secondTimer);
            
            dtcSystem.stopContinuousMonitoring();
        });
    });

    describe('Diagnostic Summary', () => {
        test('should provide accurate diagnostic summary', async () => {
            // Set up test data
            mockOBD.setResponse('03', '43 03 00 03 01 01 71'); // P0300, P0301, P0171
            
            await dtcSystem.scanActiveDTCs();
            
            const summary = dtcSystem.getDiagnosticSummary();
            
            expect(summary.totalDTCs).toBe(3);
            expect(summary.criticalDTCs).toBeGreaterThanOrEqual(0);
            expect(summary.highDTCs).toBeGreaterThan(0); // P0300, P0301 are high
            expect(summary.systemStatus).toBeDefined();
        });

        test('should determine system status correctly', async () => {
            // Test healthy system
            mockOBD.setResponse('03', '43 00 00 00 00');
            await dtcSystem.scanActiveDTCs();
            
            dtcSystem.emissionsReadiness.monitorsSupported = 8;
            dtcSystem.emissionsReadiness.monitorsReady = 8;
            
            expect(dtcSystem.getOverallSystemStatus()).toBe('healthy');
            
            // Test critical system
            mockOBD.setResponse('03', '43 03 35'); // P0335 (critical)
            await dtcSystem.scanActiveDTCs();
            
            expect(dtcSystem.getOverallSystemStatus()).toBe('critical');
        });
    });

    describe('Report Generation', () => {
        test('should generate comprehensive diagnostic report', async () => {
            await dtcSystem.scanActiveDTCs();
            
            const report = dtcSystem.generateDiagnosticReport();
            
            expect(report.generatedAt).toBeDefined();
            expect(report.summary).toBeDefined();
            expect(report.activeDTCs).toHaveLength(2);
            expect(report.monitorStatus).toBeDefined();
            expect(report.emissionsReadiness).toBeDefined();
            expect(report.recommendations).toBeDefined();
        });

        test('should generate appropriate recommendations', async () => {
            // Test critical DTC recommendations
            mockOBD.setResponse('03', '43 03 35'); // P0335 (critical)
            await dtcSystem.scanActiveDTCs();
            
            const summary = dtcSystem.getDiagnosticSummary();
            const recommendations = dtcSystem.generateRecommendations(
                Array.from(dtcSystem.activeDTCs.values()), 
                summary
            );
            
            expect(recommendations.length).toBeGreaterThan(0);
            expect(recommendations[0].priority).toBe('critical');
            expect(recommendations[0].action).toContain('Immediate Service');
        });

        test('should export reports in different formats', async () => {
            await dtcSystem.scanActiveDTCs();
            
            // Test JSON export
            const jsonExport = dtcSystem.exportDiagnosticData('json');
            expect(jsonExport.filename).toContain('.json');
            expect(jsonExport.mimeType).toBe('application/json');
            expect(() => JSON.parse(jsonExport.data)).not.toThrow();
            
            // Test CSV export
            const csvExport = dtcSystem.exportDiagnosticData('csv');
            expect(csvExport.filename).toContain('.csv');
            expect(csvExport.mimeType).toBe('text/csv');
            expect(csvExport.data).toContain('DTC Code');
            
            // Test text export
            const textExport = dtcSystem.exportDiagnosticData('txt');
            expect(textExport.filename).toContain('.txt');
            expect(textExport.mimeType).toBe('text/plain');
            expect(textExport.data).toContain('DIAGNOSTIC TROUBLE CODE REPORT');
        });

        test('should handle unsupported export formats', () => {
            expect(() => {
                dtcSystem.exportDiagnosticData('pdf');
            }).toThrow('Unsupported export format: pdf');
        });
    });

    describe('Configuration Management', () => {
        test('should update scan interval', () => {
            const originalInterval = dtcSystem.scanInterval;
            
            dtcSystem.updateConfiguration({ scanInterval: 60000 });
            
            expect(dtcSystem.scanInterval).toBe(60000);
            expect(dtcSystem.scanInterval).not.toBe(originalInterval);
        });

        test('should restart monitoring with new interval', () => {
            dtcSystem.startContinuousMonitoring();
            const originalTimer = dtcSystem.activeScanTimer;
            
            dtcSystem.updateConfiguration({ scanInterval: 60000 });
            
            expect(dtcSystem.activeScanTimer).not.toBe(originalTimer);
            expect(dtcSystem.activeScanTimer).not.toBe(null);
            
            dtcSystem.stopContinuousMonitoring();
        });
    });

    describe('Error Handling', () => {
        test('should handle OBD interface disconnection', async () => {
            mockOBD.disconnect();
            
            await expect(dtcSystem.performInitialScan()).rejects.toThrow('OBD interface not available');
        });

        test('should handle invalid DTC responses gracefully', async () => {
            mockOBD.setResponse('03', 'INVALID RESPONSE');
            
            await dtcSystem.scanActiveDTCs();
            
            // Should not crash, but may not find any DTCs
            expect(dtcSystem.activeDTCs.size).toBe(0);
        });

        test('should handle missing freeze frame data', async () => {
            const freezeFrame = await dtcSystem.getFreezeFrameData('P0100');
            
            // Should return null for missing data, not throw
            expect(freezeFrame).toBe(null);
        });
    });

    describe('Event System', () => {
        test('should notify diagnostic events', (done) => {
            // Mock window for event testing
            global.window = {
                dispatchEvent: jest.fn((event) => {
                    expect(event.type).toBe('gaugeforge:diagnostic');
                    expect(event.detail.eventType).toBe('test_event');
                    done();
                })
            };
            
            dtcSystem.notifyDiagnosticEvent('test_event', { test: 'data' });
            
            delete global.window;
        });
    });

    describe('Status Reporting', () => {
        test('should provide current system status', () => {
            const status = dtcSystem.getStatus();
            
            expect(status.isScanning).toBe(false);
            expect(status.continuousMonitoring).toBe(false);
            expect(status.activeDTCs).toBe(0);
            expect(status.summary).toBeDefined();
        });

        test('should reflect monitoring state in status', () => {
            dtcSystem.startContinuousMonitoring();
            
            const status = dtcSystem.getStatus();
            expect(status.continuousMonitoring).toBe(true);
            
            dtcSystem.stopContinuousMonitoring();
        });
    });
});

describe('Integration Tests', () => {
    let dtcSystem;
    let mockOBD;

    beforeEach(() => {
        mockOBD = new MockOBDInterface();
        dtcSystem = new DiagnosticTroubleCodeSystem(mockOBD);
    });

    test('should perform complete diagnostic workflow', async () => {
        // Set up complex scenario
        mockOBD.setResponse('03', '43 01 01 03 00 04 20'); // Multiple DTCs
        mockOBD.setResponse('0101', '41 01 82 04 65 04'); // MIL on, 2 DTCs
        mockOBD.setResponse('0106', '41 06 90'); // Lean fuel trim
        mockOBD.setResponse('0107', '41 07 70'); // Rich fuel trim
        
        // Perform initial scan
        await dtcSystem.performInitialScan();
        
        // Verify results
        expect(dtcSystem.activeDTCs.size).toBe(3);
        expect(dtcSystem.emissionsReadiness.milStatus).toBe(true);
        
        // Generate report
        const report = dtcSystem.generateDiagnosticReport();
        expect(report.activeDTCs.length).toBe(3);
        expect(report.recommendations.length).toBeGreaterThan(0);
        
        // Clear codes
        await dtcSystem.clearDTCs();
        expect(dtcSystem.activeDTCs.size).toBe(0);
    });

    test('should handle real-world DTC scenarios', async () => {
        // Scenario: Engine misfire with fuel system issues
        mockOBD.setResponse('03', '43 03 00 03 01 01 71 01 72'); // P0300, P0301, P0171, P0172
        
        await dtcSystem.scanActiveDTCs();
        
        const summary = dtcSystem.getDiagnosticSummary();
        expect(summary.totalDTCs).toBe(4);
        expect(summary.systemStatus).toBe('warning'); // High priority DTCs
        
        const report = dtcSystem.generateDiagnosticReport();
        const misfireRec = report.recommendations.find(r => r.action.includes('misfire') || r.action.includes('Immediate'));
        const fuelRec = report.recommendations.find(r => r.action.includes('Fuel'));
        
        expect(misfireRec || fuelRec).toBeDefined();
    });
});

// Performance Tests
describe('Performance Tests', () => {
    let dtcSystem;
    let mockOBD;

    beforeEach(() => {
        mockOBD = new MockOBDInterface();
        dtcSystem = new DiagnosticTroubleCodeSystem(mockOBD);
    });

    test('should handle large number of DTCs efficiently', async () => {
        // Create response with many DTCs
        const manyDTCs = Array.from({ length: 20 }, (_, i) => {
            const code = (0x0100 + i).toString(16).padStart(4, '0');
            return code;
        }).join('');
        
        mockOBD.setResponse('03', '43' + manyDTCs);
        
        const startTime = Date.now();
        await dtcSystem.scanActiveDTCs();
        const endTime = Date.now();
        
        expect(endTime - startTime).toBeLessThan(1000); // Should complete within 1 second
        expect(dtcSystem.activeDTCs.size).toBe(20);
    });

    test('should generate reports quickly', async () => {
        mockOBD.setResponse('03', '43 01 01 03 00 04 20');
        await dtcSystem.scanActiveDTCs();
        
        const startTime = Date.now();
        const report = dtcSystem.generateDiagnosticReport();
        const endTime = Date.now();
        
        expect(endTime - startTime).toBeLessThan(100); // Should be nearly instant
        expect(report.activeDTCs.length).toBeGreaterThan(0);
    });
});

module.exports = {
    DiagnosticTroubleCodeSystem,
    MockOBDInterface
};