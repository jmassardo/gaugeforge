/**
 * Hardware Testing Interface Test Suite
 * Comprehensive tests for hardware testing system components
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

// Mock Serial Interface for testing
class MockSerialInterface {
    constructor() {
        this.connected = false;
        this.commandHistory = [];
        this.responseDelay = 50; // ms
        this.simulateErrors = false;
    }

    async connect() {
        this.connected = true;
        return { success: true };
    }

    async disconnect() {
        this.connected = false;
        return { success: true };
    }

    async sendCommand(command) {
        this.commandHistory.push({ command, timestamp: Date.now() });
        
        if (this.simulateErrors && Math.random() < 0.1) {
            throw new Error('Simulated communication error');
        }

        await new Promise(resolve => setTimeout(resolve, this.responseDelay));
        
        return {
            success: true,
            command: command,
            response: `OK_${command}`,
            timestamp: Date.now()
        };
    }

    getCommandHistory() {
        return [...this.commandHistory];
    }

    clearHistory() {
        this.commandHistory = [];
    }

    setErrorSimulation(enabled) {
        this.simulateErrors = enabled;
    }

    setResponseDelay(delay) {
        this.responseDelay = delay;
    }
}

// Load required modules
const HardwareTestingInterface = require('../modules/hardware-testing-interface.js');

describe('Hardware Testing Interface', () => {
    let hardwareTestInterface;
    let mockSerial;

    beforeEach(() => {
        mockSerial = new MockSerialInterface();
        hardwareTestInterface = new HardwareTestingInterface(mockSerial);
    });

    afterEach(() => {
        if (hardwareTestInterface.testProgressInterval) {
            clearInterval(hardwareTestInterface.testProgressInterval);
        }
    });

    describe('Initialization', () => {
        test('should initialize with default values', () => {
            expect(hardwareTestInterface.serialInterface).toBe(mockSerial);
            expect(hardwareTestInterface.testResults).toBeInstanceOf(Map);
            expect(hardwareTestInterface.activeTests).toBeInstanceOf(Map);
            expect(hardwareTestInterface.testHistory).toBeInstanceOf(Array);
            expect(hardwareTestInterface.isTestingInProgress).toBe(false);
            expect(hardwareTestInterface.currentTestSession).toBeDefined();
        });

        test('should setup test sequences', () => {
            const sequences = hardwareTestInterface.getAvailableTestSequences();
            expect(sequences).toHaveLength(5);
            
            const sequenceNames = sequences.map(s => s.name);
            expect(sequenceNames).toContain('Basic Functionality Test');
            expect(sequenceNames).toContain('Gauge Calibration');
            expect(sequenceNames).toContain('Hardware Stress Test');
            expect(sequenceNames).toContain('Pin Assignment Validation');
            expect(sequenceNames).toContain('Performance Benchmark');
        });

        test('should generate unique session IDs', () => {
            const session1 = hardwareTestInterface.generateSessionId();
            const session2 = hardwareTestInterface.generateSessionId();
            expect(session1).not.toBe(session2);
            expect(session1).toMatch(/^hwtest_\d+_[a-z0-9]+$/);
        });
    });

    describe('Test Sequence Management', () => {
        test('should get available test sequences', () => {
            const sequences = hardwareTestInterface.getAvailableTestSequences();
            
            sequences.forEach(sequence => {
                expect(sequence).toHaveProperty('id');
                expect(sequence).toHaveProperty('name');
                expect(sequence).toHaveProperty('description');
                expect(sequence).toHaveProperty('duration');
                expect(typeof sequence.duration).toBe('number');
            });
        });

        test('should validate configuration before testing', () => {
            const validConfig = {
                gauges: {
                    gauge1: {
                        name: 'Speedometer',
                        pin_a1: 2,
                        pin_a2: 3,
                        pin_b1: 4,
                        pin_b2: 5
                    }
                }
            };

            const validation = hardwareTestInterface.validateConfiguration(validConfig);
            expect(validation.valid).toBe(true);
            expect(validation.errors).toHaveLength(0);
        });

        test('should detect pin conflicts', () => {
            const conflictConfig = {
                gauges: {
                    gauge1: {
                        name: 'Speedometer',
                        pin_a1: 2,
                        pin_a2: 3,
                        pin_b1: 4,
                        pin_b2: 5
                    },
                    gauge2: {
                        name: 'Tachometer',
                        pin_a1: 2, // Conflict!
                        pin_a2: 6,
                        pin_b1: 7,
                        pin_b2: 8
                    }
                }
            };

            const validation = hardwareTestInterface.validateConfiguration(conflictConfig);
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.includes('Pin 2 assigned to multiple gauges'))).toBe(true);
        });

        test('should reject empty configuration', () => {
            const emptyConfig = {};
            const validation = hardwareTestInterface.validateConfiguration(emptyConfig);
            expect(validation.valid).toBe(false);
            expect(validation.errors).toContain('No gauges defined in configuration');
        });
    });

    describe('Test Execution', () => {
        const sampleConfig = {
            gauges: {
                speedometer: {
                    name: 'Speedometer',
                    type: 'speed',
                    pin_a1: 2,
                    pin_a2: 3,
                    pin_b1: 4,
                    pin_b2: 5,
                    min_value: 0,
                    max_value: 160
                },
                tachometer: {
                    name: 'Tachometer',
                    type: 'rpm',
                    pin_a1: 6,
                    pin_a2: 7,
                    pin_b1: 8,
                    pin_b2: 9,
                    min_value: 0,
                    max_value: 8000
                }
            }
        };

        test('should run basic functionality test', async () => {
            const result = await hardwareTestInterface.startTestSequence('basic_functionality', sampleConfig);
            
            expect(result.sequenceId).toBe('basic_functionality');
            expect(result.sequenceName).toBe('Basic Functionality Test');
            expect(result.status).toBe('completed');
            expect(result.steps).toHaveLength(4);
            expect(result.analysis).toBeDefined();
            expect(result.analysis.overallScore).toBeGreaterThanOrEqual(0);
            expect(result.analysis.overallScore).toBeLessThanOrEqual(100);
        }, 35000);

        test('should run calibration test', async () => {
            const result = await hardwareTestInterface.startTestSequence('calibration', sampleConfig);
            
            expect(result.sequenceId).toBe('calibration');
            expect(result.sequenceName).toBe('Gauge Calibration');
            expect(result.status).toBe('completed');
            expect(result.steps.some(step => step.action === 'calibrate')).toBe(true);
            expect(result.analysis.overallScore).toBeGreaterThanOrEqual(0);
        }, 50000);

        test('should run pin validation test', async () => {
            const result = await hardwareTestInterface.startTestSequence('pin_validation', sampleConfig);
            
            expect(result.sequenceId).toBe('pin_validation');
            expect(result.status).toBe('completed');
            
            const pinScanStep = result.steps.find(step => step.action === 'pin_scan');
            expect(pinScanStep).toBeDefined();
            expect(pinScanStep.data.scannedPins).toBeDefined();
            expect(pinScanStep.data.conflictsDetected).toBe(false);
        }, 25000);

        test('should handle test failures gracefully', async () => {
            mockSerial.setErrorSimulation(true);
            
            try {
                await hardwareTestInterface.startTestSequence('basic_functionality', sampleConfig);
                // Should not reach here if error simulation is working
                expect(true).toBe(false);
            } catch (error) {
                expect(error.message).toContain('Simulated communication error');
            }
        }, 10000);

        test('should prevent concurrent tests', async () => {
            // Start first test
            const firstTestPromise = hardwareTestInterface.startTestSequence('basic_functionality', sampleConfig);
            
            // Try to start second test immediately
            await expect(
                hardwareTestInterface.startTestSequence('calibration', sampleConfig)
            ).rejects.toThrow('Test already in progress');
            
            // Wait for first test to complete
            await firstTestPromise;
        }, 35000);
    });

    describe('Test Step Execution', () => {
        const sampleConfig = {
            gauges: {
                speedometer: {
                    name: 'Speedometer',
                    pin_a1: 2,
                    pin_a2: 3,
                    pin_b1: 4,
                    pin_b2: 5
                }
            }
        };

        test('should execute reset test step', async () => {
            const step = {
                action: 'reset',
                duration: 1000,
                description: 'Reset all gauges'
            };

            const result = await hardwareTestInterface.executeTestStep(step, sampleConfig);
            
            expect(result.action).toBe('reset');
            expect(result.status).toBe('completed');
            expect(result.data.gaugesReset).toBe(1);
        });

        test('should execute sweep test step', async () => {
            const step = {
                action: 'sweep',
                duration: 2000,
                description: 'Full sweep test'
            };

            const result = await hardwareTestInterface.executeTestStep(step, sampleConfig);
            
            expect(result.action).toBe('sweep');
            expect(result.status).toBe('completed');
            expect(result.data.sweepCompleted).toBe(true);
            expect(result.data.positionsTest).toBeGreaterThan(0);
        });

        test('should execute step test with targets', async () => {
            const step = {
                action: 'step',
                targets: [0, 25, 50, 75, 100],
                duration: 2000,
                description: 'Step through positions'
            };

            const result = await hardwareTestInterface.executeTestStep(step, sampleConfig);
            
            expect(result.action).toBe('step');
            expect(result.status).toBe('completed');
            expect(result.data.targetPositions).toEqual([0, 25, 50, 75, 100]);
            expect(result.data.responseTimes).toHaveLength(5);
            expect(result.data.averageResponseTime).toBeGreaterThan(0);
        });

        test('should handle invalid step actions', async () => {
            const step = {
                action: 'invalid_action',
                duration: 1000,
                description: 'Invalid action'
            };

            const result = await hardwareTestInterface.executeTestStep(step, sampleConfig);
            
            expect(result.status).toBe('failed');
            expect(result.errors).toContain('Unknown test action: invalid_action');
        });
    });

    describe('Result Analysis', () => {
        test('should analyze test results correctly', () => {
            const testResult = {
                sequenceId: 'basic_functionality',
                sequenceName: 'Basic Functionality Test',
                startTime: Date.now(),
                endTime: Date.now() + 30000,
                duration: 30000,
                status: 'completed',
                steps: [
                    {
                        action: 'reset',
                        status: 'completed',
                        data: { gaugesReset: 2 }
                    },
                    {
                        action: 'step',
                        status: 'completed',
                        data: { averageResponseTime: 50 }
                    },
                    {
                        action: 'calibrate',
                        status: 'completed',
                        data: { averageError: 1.2, linearityScore: 95 }
                    }
                ]
            };

            const analysis = hardwareTestInterface.analyzeTestResults(testResult);
            
            expect(analysis.overallScore).toBeGreaterThan(0);
            expect(analysis.overallScore).toBeLessThanOrEqual(100);
            expect(analysis.recommendations).toBeInstanceOf(Array);
            expect(analysis.issues).toBeInstanceOf(Array);
            expect(analysis.strengths).toBeInstanceOf(Array);
        });

        test('should calculate smoothness score', () => {
            const transitionData = [
                { from: 0, to: 100, time: 1000, steps: 100 },
                { from: 100, to: 50, time: 500, steps: 50 },
                { from: 50, to: 0, time: 500, steps: 50 }
            ];

            const score = hardwareTestInterface.calculateSmoothnessScore(transitionData);
            expect(score).toBeGreaterThan(0);
            expect(score).toBeLessThanOrEqual(100);
        });

        test('should calculate linearity score', () => {
            const calibrationData = [
                { target: 0, actual: 0.1 },
                { target: 25, actual: 24.8 },
                { target: 50, actual: 50.2 },
                { target: 75, actual: 74.9 },
                { target: 100, actual: 99.8 }
            ];

            const score = hardwareTestInterface.calculateLinearityScore(calibrationData);
            expect(score).toBeGreaterThan(90); // Should be high for linear data
            expect(score).toBeLessThanOrEqual(100);
        });
    });

    describe('Session Management', () => {
        test('should initialize test session', () => {
            hardwareTestInterface.initializeTestSession();
            const session = hardwareTestInterface.getCurrentSession();
            
            expect(session.id).toMatch(/^hwtest_\d+_[a-z0-9]+$/);
            expect(session.startTime).toBeInstanceOf(Number);
            expect(session.status).toBe('ready');
            expect(session.results).toBeInstanceOf(Map);
            expect(session.errors).toBeInstanceOf(Array);
        });

        test('should track test results', async () => {
            const config = {
                gauges: {
                    speedometer: { pin_a1: 2, pin_a2: 3, pin_b1: 4, pin_b2: 5 }
                }
            };

            await hardwareTestInterface.startTestSequence('pin_validation', config);
            
            const results = hardwareTestInterface.getTestResults();
            expect(results.length).toBeGreaterThan(0);
            
            const history = hardwareTestInterface.getTestHistory();
            expect(history.length).toBeGreaterThan(0);
            expect(history[0].sequenceName).toBe('Pin Assignment Validation');
        }, 25000);
    });

    describe('Data Export', () => {
        test('should export results as JSON', () => {
            // Add some test results
            hardwareTestInterface.testHistory.push({
                sequenceId: 'test',
                sequenceName: 'Test Sequence',
                startTime: Date.now(),
                endTime: Date.now() + 1000,
                duration: 1000,
                status: 'completed',
                steps: [],
                analysis: { overallScore: 95 }
            });

            const exportData = hardwareTestInterface.exportTestResults('json');
            
            expect(exportData.filename).toMatch(/^hardware_test_results_\d+\.json$/);
            expect(exportData.mimeType).toBe('application/json');
            
            const parsed = JSON.parse(exportData.data);
            expect(parsed.exportedAt).toBeDefined();
            expect(parsed.session).toBeDefined();
            expect(parsed.history).toBeInstanceOf(Array);
        });

        test('should export results as CSV', () => {
            // Add some test results
            hardwareTestInterface.testHistory.push({
                sequenceId: 'test',
                sequenceName: 'Test Sequence',
                startTime: Date.now(),
                endTime: Date.now() + 1000,
                duration: 1000,
                status: 'completed',
                steps: [],
                analysis: { overallScore: 95, issues: [], recommendations: [] }
            });

            const exportData = hardwareTestInterface.exportTestResults('csv');
            
            expect(exportData.filename).toMatch(/^hardware_test_results_\d+\.csv$/);
            expect(exportData.mimeType).toBe('text/csv');
            expect(exportData.data).toContain('Session ID,Test Name,Status');
            expect(exportData.data).toContain('Test Sequence');
        });

        test('should handle unsupported export format', () => {
            expect(() => {
                hardwareTestInterface.exportTestResults('xml');
            }).toThrow('Unsupported export format: xml');
        });
    });

    describe('Hardware Specifications', () => {
        test('should provide hardware specifications', () => {
            const specs = hardwareTestInterface.getHardwareSpecs();
            
            expect(specs.stepperMotor).toBeDefined();
            expect(specs.stepperMotor.type).toBe('X27');
            expect(specs.stepperMotor.stepsPerRevolution).toBe(940);
            expect(specs.stepperMotor.maxArc).toBe(315);
            
            expect(specs.arduino).toBeDefined();
            expect(specs.arduino.supportedBoards).toContain('Arduino Mega 2560');
            expect(specs.arduino.supportedBoards).toContain('Arduino Nano');
        });
    });

    describe('Event Handling', () => {
        test('should notify test events', (done) => {
            // Mock window for event dispatching
            global.window = {
                dispatchEvent: jest.fn()
            };

            hardwareTestInterface.notifyTestEvent('test_started', { sequence: 'Test' });
            
            expect(global.window.dispatchEvent).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: 'gaugeforge:hardware_test',
                    detail: expect.objectContaining({
                        eventType: 'test_started',
                        data: { sequence: 'Test' },
                        timestamp: expect.any(Number)
                    })
                })
            );

            done();
        });
    });

    describe('Performance Tests', () => {
        test('should handle multiple rapid test executions', async () => {
            const config = {
                gauges: {
                    speedometer: { pin_a1: 2, pin_a2: 3, pin_b1: 4, pin_b2: 5 }
                }
            };

            // Reduce response delay for faster testing
            mockSerial.setResponseDelay(1);

            const startTime = Date.now();
            
            // Run multiple quick tests
            for (let i = 0; i < 3; i++) {
                await hardwareTestInterface.startTestSequence('pin_validation', config);
            }
            
            const duration = Date.now() - startTime;
            expect(duration).toBeLessThan(30000); // Should complete within 30 seconds
            
            const history = hardwareTestInterface.getTestHistory();
            expect(history).toHaveLength(3);
        }, 35000);

        test('should maintain accuracy under load', async () => {
            const config = {
                gauges: {
                    gauge1: { pin_a1: 2, pin_a2: 3, pin_b1: 4, pin_b2: 5 },
                    gauge2: { pin_a1: 6, pin_a2: 7, pin_b1: 8, pin_b2: 9 }
                }
            };

            mockSerial.setResponseDelay(1);

            const result = await hardwareTestInterface.startTestSequence('calibration', config);
            
            expect(result.status).toBe('completed');
            expect(result.analysis.overallScore).toBeGreaterThan(0);
            
            // Check that all steps completed successfully
            const failedSteps = result.steps.filter(step => step.status === 'failed');
            expect(failedSteps).toHaveLength(0);
        }, 50000);
    });

    describe('Error Handling', () => {
        test('should handle communication errors', async () => {
            const config = {
                gauges: {
                    speedometer: { pin_a1: 2, pin_a2: 3, pin_b1: 4, pin_b2: 5 }
                }
            };

            mockSerial.setErrorSimulation(true);

            await expect(
                hardwareTestInterface.startTestSequence('basic_functionality', config)
            ).rejects.toThrow();

            expect(hardwareTestInterface.isTestingInProgress).toBe(false);
        }, 10000);

        test('should handle missing configuration', async () => {
            await expect(
                hardwareTestInterface.startTestSequence('basic_functionality', null)
            ).rejects.toThrow();

            await expect(
                hardwareTestInterface.startTestSequence('basic_functionality', {})
            ).rejects.toThrow();
        });

        test('should handle unknown test sequences', async () => {
            const config = {
                gauges: {
                    speedometer: { pin_a1: 2, pin_a2: 3, pin_b1: 4, pin_b2: 5 }
                }
            };

            await expect(
                hardwareTestInterface.startTestSequence('unknown_sequence', config)
            ).rejects.toThrow('Unknown test sequence: unknown_sequence');
        });
    });

    describe('Utility Functions', () => {
        test('should provide delay utility', async () => {
            const startTime = Date.now();
            await hardwareTestInterface.delay(100);
            const elapsed = Date.now() - startTime;
            
            expect(elapsed).toBeGreaterThanOrEqual(95); // Allow some variance
            expect(elapsed).toBeLessThan(200);
        });

        test('should send gauge commands', async () => {
            const result = await hardwareTestInterface.sendGaugeCommand('test_gauge', 'position', 50);
            
            expect(result.success).toBe(true);
            expect(result.gaugeId).toBe('test_gauge');
            expect(result.command).toBe('position');
            expect(result.value).toBe(50);
        });
    });
});

// Performance and Integration Tests
describe('Hardware Testing Integration', () => {
    let hardwareTestInterface;
    let mockSerial;

    beforeEach(() => {
        mockSerial = new MockSerialInterface();
        hardwareTestInterface = new HardwareTestingInterface(mockSerial);
    });

    test('should integrate with mock serial interface', async () => {
        await mockSerial.connect();
        expect(mockSerial.connected).toBe(true);
        
        const command = await mockSerial.sendCommand('TEST_COMMAND');
        expect(command.success).toBe(true);
        expect(command.response).toBe('OK_TEST_COMMAND');
        
        const history = mockSerial.getCommandHistory();
        expect(history).toHaveLength(1);
        expect(history[0].command).toBe('TEST_COMMAND');
    });

    test('should handle full test workflow', async () => {
        const config = {
            gauges: {
                speedometer: {
                    name: 'Speedometer',
                    type: 'speed',
                    pin_a1: 2,
                    pin_a2: 3,
                    pin_b1: 4,
                    pin_b2: 5,
                    min_value: 0,
                    max_value: 160
                }
            }
        };

        // Validate configuration
        const validation = hardwareTestInterface.validateConfiguration(config);
        expect(validation.valid).toBe(true);

        // Run test sequence
        const result = await hardwareTestInterface.startTestSequence('basic_functionality', config);
        expect(result.status).toBe('completed');

        // Check results
        const history = hardwareTestInterface.getTestHistory();
        expect(history).toHaveLength(1);

        // Export results
        const exportData = hardwareTestInterface.exportTestResults('json');
        expect(exportData.data).toBeDefined();

        // Verify session data
        const session = hardwareTestInterface.getCurrentSession();
        expect(session.status).toBe('completed');
    }, 35000);
});

module.exports = {
    MockSerialInterface,
    HardwareTestingInterface
};