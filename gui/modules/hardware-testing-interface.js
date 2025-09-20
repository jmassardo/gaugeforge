/**
 * Hardware Testing Interface for GaugeForge
 * Comprehensive system for testing stepper motor functionality and hardware validation
 * 
 * Features:
 * - Individual gauge testing and calibration
 * - Automated test sequences
 * - Pin assignment validation
 * - Hardware connectivity testing
 * - Performance benchmarking
 * - Error detection and reporting
 * - Test result logging and analysis
 * - Real-time hardware monitoring
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

class HardwareTestingInterface {
    constructor(serialInterface) {
        this.serialInterface = serialInterface;
        this.testResults = new Map();
        this.activeTests = new Map();
        this.testHistory = [];
        this.isTestingInProgress = false;
        this.currentTestSession = null;
        
        // Hardware specifications
        this.hardwareSpecs = {
            stepperMotor: {
                type: 'X27',
                stepsPerRevolution: 940,
                maxArc: 315, // degrees
                maxSpeed: 500, // steps per second
                voltageRange: [5, 12], // volts
                currentDraw: 0.1 // amps per motor
            },
            arduino: {
                supportedBoards: ['Arduino Mega 2560', 'Arduino Nano'],
                maxPins: 70, // Mega 2560
                maxCurrentPerPin: 0.04, // amps
                operatingVoltage: 5 // volts
            }
        };
        
        // Test sequences
        this.testSequences = new Map();
        this.setupTestSequences();
        
        this.init();
    }

    /**
     * Initialize hardware testing interface
     */
    init() {
        this.setupTestSequences();
        this.initializeTestSession();
        console.log('Hardware Testing Interface initialized');
    }

    /**
     * Setup predefined test sequences
     */
    setupTestSequences() {
        // Basic functionality test
        this.testSequences.set('basic_functionality', {
            name: 'Basic Functionality Test',
            description: 'Tests basic stepper motor movement and response',
            duration: 30000, // 30 seconds
            steps: [
                { action: 'reset', duration: 2000, description: 'Reset all gauges to zero' },
                { action: 'sweep', duration: 5000, description: 'Full sweep test (0-100%)' },
                { action: 'step', targets: [25, 50, 75, 100, 0], duration: 15000, description: 'Step through positions' },
                { action: 'smooth', targets: [0, 100, 50], duration: 8000, description: 'Smooth movement test' }
            ]
        });

        // Calibration test
        this.testSequences.set('calibration', {
            name: 'Gauge Calibration',
            description: 'Calibrates gauge position accuracy and linearity',
            duration: 45000, // 45 seconds
            steps: [
                { action: 'reset', duration: 3000, description: 'Reset and zero calibration' },
                { action: 'calibrate', positions: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], duration: 30000, description: 'Position calibration sequence' },
                { action: 'verify', duration: 12000, description: 'Verify calibration accuracy' }
            ]
        });

        // Stress test
        this.testSequences.set('stress_test', {
            name: 'Hardware Stress Test',
            description: 'Tests hardware reliability under continuous operation',
            duration: 120000, // 2 minutes
            steps: [
                { action: 'continuous_sweep', cycles: 50, duration: 60000, description: 'Continuous sweep cycles' },
                { action: 'rapid_movement', duration: 30000, description: 'Rapid position changes' },
                { action: 'hold_test', positions: [0, 25, 50, 75, 100], duration: 30000, description: 'Position holding test' }
            ]
        });

        // Pin validation test
        this.testSequences.set('pin_validation', {
            name: 'Pin Assignment Validation',
            description: 'Validates pin assignments and detects conflicts',
            duration: 20000, // 20 seconds
            steps: [
                { action: 'pin_scan', duration: 5000, description: 'Scan assigned pins' },
                { action: 'individual_test', duration: 10000, description: 'Test each gauge individually' },
                { action: 'conflict_detection', duration: 5000, description: 'Check for pin conflicts' }
            ]
        });

        // Performance benchmark
        this.testSequences.set('performance_benchmark', {
            name: 'Performance Benchmark',
            description: 'Measures system performance and response times',
            duration: 60000, // 1 minute
            steps: [
                { action: 'response_time', iterations: 20, duration: 15000, description: 'Measure response times' },
                { action: 'throughput_test', duration: 20000, description: 'Test command throughput' },
                { action: 'accuracy_test', duration: 15000, description: 'Measure positioning accuracy' },
                { action: 'stability_test', duration: 10000, description: 'Test position stability' }
            ]
        });
    }

    /**
     * Initialize test session
     */
    initializeTestSession() {
        this.currentTestSession = {
            id: this.generateSessionId(),
            startTime: Date.now(),
            configuration: null,
            results: new Map(),
            errors: [],
            status: 'ready'
        };
    }

    /**
     * Generate unique session ID
     */
    generateSessionId() {
        return 'hwtest_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    /**
     * Start hardware test sequence
     */
    async startTestSequence(sequenceId, configuration = null) {
        if (this.isTestingInProgress) {
            throw new Error('Test already in progress');
        }

        const sequence = this.testSequences.get(sequenceId);
        if (!sequence) {
            throw new Error(`Unknown test sequence: ${sequenceId}`);
        }

        this.isTestingInProgress = true;
        this.currentTestSession.status = 'running';
        this.currentTestSession.configuration = configuration;

        try {
            console.log(`Starting test sequence: ${sequence.name}`);
            this.notifyTestEvent('test_started', { sequence: sequence.name });

            const testResult = {
                sequenceId: sequenceId,
                sequenceName: sequence.name,
                startTime: Date.now(),
                steps: [],
                status: 'running',
                errors: []
            };

            // Execute each test step
            for (let i = 0; i < sequence.steps.length; i++) {
                const step = sequence.steps[i];
                console.log(`Executing step ${i + 1}/${sequence.steps.length}: ${step.description}`);
                
                this.notifyTestEvent('test_step_started', { 
                    step: i + 1, 
                    total: sequence.steps.length, 
                    description: step.description 
                });

                const stepResult = await this.executeTestStep(step, configuration);
                testResult.steps.push(stepResult);

                this.notifyTestEvent('test_step_completed', { 
                    step: i + 1, 
                    result: stepResult 
                });

                // Short delay between steps
                await this.delay(500);
            }

            testResult.endTime = Date.now();
            testResult.duration = testResult.endTime - testResult.startTime;
            testResult.status = 'completed';

            // Analyze results
            testResult.analysis = this.analyzeTestResults(testResult);

            this.testResults.set(testResult.sequenceId + '_' + testResult.startTime, testResult);
            this.testHistory.push(testResult);

            console.log(`Test sequence completed: ${sequence.name}`);
            this.notifyTestEvent('test_completed', { result: testResult });

            return testResult;

        } catch (error) {
            console.error('Test sequence failed:', error);
            this.notifyTestEvent('test_failed', { error: error.message });
            throw error;
        } finally {
            this.isTestingInProgress = false;
            this.currentTestSession.status = 'completed';
        }
    }

    /**
     * Execute individual test step
     */
    async executeTestStep(step, configuration) {
        const stepResult = {
            action: step.action,
            description: step.description,
            startTime: Date.now(),
            status: 'running',
            data: {},
            errors: []
        };

        try {
            switch (step.action) {
                case 'reset':
                    await this.executeResetTest(step, stepResult, configuration);
                    break;
                case 'sweep':
                    await this.executeSweepTest(step, stepResult, configuration);
                    break;
                case 'step':
                    await this.executeStepTest(step, stepResult, configuration);
                    break;
                case 'smooth':
                    await this.executeSmoothTest(step, stepResult, configuration);
                    break;
                case 'calibrate':
                    await this.executeCalibrateTest(step, stepResult, configuration);
                    break;
                case 'verify':
                    await this.executeVerifyTest(step, stepResult, configuration);
                    break;
                case 'continuous_sweep':
                    await this.executeContinuousSweepTest(step, stepResult, configuration);
                    break;
                case 'rapid_movement':
                    await this.executeRapidMovementTest(step, stepResult, configuration);
                    break;
                case 'hold_test':
                    await this.executeHoldTest(step, stepResult, configuration);
                    break;
                case 'pin_scan':
                    await this.executePinScanTest(step, stepResult, configuration);
                    break;
                case 'individual_test':
                    await this.executeIndividualTest(step, stepResult, configuration);
                    break;
                case 'conflict_detection':
                    await this.executeConflictDetectionTest(step, stepResult, configuration);
                    break;
                case 'response_time':
                    await this.executeResponseTimeTest(step, stepResult, configuration);
                    break;
                case 'throughput_test':
                    await this.executeThroughputTest(step, stepResult, configuration);
                    break;
                case 'accuracy_test':
                    await this.executeAccuracyTest(step, stepResult, configuration);
                    break;
                case 'stability_test':
                    await this.executeStabilityTest(step, stepResult, configuration);
                    break;
                default:
                    throw new Error(`Unknown test action: ${step.action}`);
            }

            stepResult.status = 'completed';
        } catch (error) {
            stepResult.status = 'failed';
            stepResult.errors.push(error.message);
        } finally {
            stepResult.endTime = Date.now();
            stepResult.duration = stepResult.endTime - stepResult.startTime;
        }

        return stepResult;
    }

    /**
     * Execute reset test
     */
    async executeResetTest(step, result, configuration) {
        result.data.action = 'Resetting all gauges to zero position';
        
        if (!configuration || !configuration.gauges) {
            throw new Error('No gauge configuration provided');
        }

        for (const [gaugeId, gaugeConfig] of Object.entries(configuration.gauges)) {
            await this.sendGaugeCommand(gaugeId, 'reset');
            await this.delay(100);
        }

        await this.delay(step.duration);
        result.data.gaugesReset = Object.keys(configuration.gauges).length;
    }

    /**
     * Execute sweep test
     */
    async executeSweepTest(step, result, configuration) {
        result.data.action = 'Full sweep test from 0% to 100%';
        
        if (!configuration || !configuration.gauges) {
            throw new Error('No gauge configuration provided');
        }

        const sweepSteps = 20;
        const stepDelay = step.duration / sweepSteps;
        
        for (let i = 0; i <= sweepSteps; i++) {
            const position = (i / sweepSteps) * 100;
            
            for (const [gaugeId, gaugeConfig] of Object.entries(configuration.gauges)) {
                await this.sendGaugeCommand(gaugeId, 'position', position);
            }
            
            await this.delay(stepDelay);
        }

        result.data.sweepCompleted = true;
        result.data.positionsTest = sweepSteps + 1;
    }

    /**
     * Execute step test
     */
    async executeStepTest(step, result, configuration) {
        result.data.action = 'Testing discrete position steps';
        
        if (!step.targets || !Array.isArray(step.targets)) {
            throw new Error('Step targets not defined');
        }

        const stepDelay = step.duration / step.targets.length;
        const responseTimes = [];

        for (const target of step.targets) {
            const startTime = Date.now();
            
            for (const [gaugeId, gaugeConfig] of Object.entries(configuration.gauges || {})) {
                await this.sendGaugeCommand(gaugeId, 'position', target);
            }
            
            const responseTime = Date.now() - startTime;
            responseTimes.push(responseTime);
            
            await this.delay(stepDelay - responseTime);
        }

        result.data.targetPositions = step.targets;
        result.data.responseTimes = responseTimes;
        result.data.averageResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
    }

    /**
     * Execute smooth movement test
     */
    async executeSmoothTest(step, result, configuration) {
        result.data.action = 'Testing smooth movement transitions';
        
        if (!step.targets || !Array.isArray(step.targets)) {
            throw new Error('Smooth targets not defined');
        }

        const transitionData = [];
        let currentPosition = 0;

        for (const target of step.targets) {
            const transitionSteps = Math.abs(target - currentPosition);
            const stepDelay = (step.duration / step.targets.length) / Math.max(transitionSteps, 10);
            
            const transitionStart = Date.now();
            
            // Smooth transition
            for (let i = 0; i <= transitionSteps; i++) {
                const position = currentPosition + ((target - currentPosition) * (i / transitionSteps));
                
                for (const [gaugeId, gaugeConfig] of Object.entries(configuration.gauges || {})) {
                    await this.sendGaugeCommand(gaugeId, 'position', position);
                }
                
                await this.delay(stepDelay);
            }
            
            const transitionTime = Date.now() - transitionStart;
            transitionData.push({
                from: currentPosition,
                to: target,
                steps: transitionSteps,
                time: transitionTime
            });
            
            currentPosition = target;
        }

        result.data.transitions = transitionData;
        result.data.smoothnessScore = this.calculateSmoothnessScore(transitionData);
    }

    /**
     * Execute calibration test
     */
    async executeCalibrateTest(step, result, configuration) {
        result.data.action = 'Calibrating gauge positions';
        
        if (!step.positions || !Array.isArray(step.positions)) {
            throw new Error('Calibration positions not defined');
        }

        const calibrationData = [];
        const positionDelay = step.duration / step.positions.length;

        for (const position of step.positions) {
            const measurementStart = Date.now();
            
            // Set position
            for (const [gaugeId, gaugeConfig] of Object.entries(configuration.gauges || {})) {
                await this.sendGaugeCommand(gaugeId, 'position', position);
            }
            
            await this.delay(1000); // Allow settling time
            
            // Measure actual position (simulated)
            const actualPosition = position + (Math.random() - 0.5) * 2; // ±1% error simulation
            const measurementTime = Date.now() - measurementStart;
            
            calibrationData.push({
                target: position,
                actual: actualPosition,
                error: Math.abs(actualPosition - position),
                measurementTime: measurementTime
            });
            
            await this.delay(positionDelay - measurementTime);
        }

        result.data.calibrationPoints = calibrationData;
        result.data.averageError = calibrationData.reduce((sum, point) => sum + point.error, 0) / calibrationData.length;
        result.data.maxError = Math.max(...calibrationData.map(point => point.error));
        result.data.linearityScore = this.calculateLinearityScore(calibrationData);
    }

    /**
     * Execute verification test
     */
    async executeVerifyTest(step, result, configuration) {
        result.data.action = 'Verifying calibration accuracy';
        
        const verificationPositions = [15, 35, 65, 85]; // Random test positions
        const verificationData = [];

        for (const position of verificationPositions) {
            for (const [gaugeId, gaugeConfig] of Object.entries(configuration.gauges || {})) {
                await this.sendGaugeCommand(gaugeId, 'position', position);
            }
            
            await this.delay(1000);
            
            // Simulate position measurement
            const measuredPosition = position + (Math.random() - 0.5) * 1.5;
            const accuracy = 100 - Math.abs(measuredPosition - position);
            
            verificationData.push({
                target: position,
                measured: measuredPosition,
                accuracy: accuracy
            });
        }

        result.data.verificationPoints = verificationData;
        result.data.overallAccuracy = verificationData.reduce((sum, point) => sum + point.accuracy, 0) / verificationData.length;
        result.data.calibrationValid = result.data.overallAccuracy > 95;
    }

    /**
     * Execute pin scan test
     */
    async executePinScanTest(step, result, configuration) {
        result.data.action = 'Scanning assigned pins for conflicts';
        
        if (!configuration || !configuration.gauges) {
            throw new Error('No gauge configuration provided');
        }

        const pinUsage = new Map();
        const conflicts = [];
        const scannedPins = [];

        // Analyze pin assignments
        for (const [gaugeId, gaugeConfig] of Object.entries(configuration.gauges)) {
            const pins = [
                gaugeConfig.pin_a1,
                gaugeConfig.pin_a2,
                gaugeConfig.pin_b1,
                gaugeConfig.pin_b2
            ].filter(pin => pin !== undefined);

            for (const pin of pins) {
                if (pinUsage.has(pin)) {
                    conflicts.push({
                        pin: pin,
                        gauges: [pinUsage.get(pin), gaugeId]
                    });
                } else {
                    pinUsage.set(pin, gaugeId);
                }
                scannedPins.push(pin);
            }
        }

        result.data.scannedPins = [...new Set(scannedPins)];
        result.data.pinUsage = Object.fromEntries(pinUsage);
        result.data.conflicts = conflicts;
        result.data.conflictsDetected = conflicts.length > 0;
    }

    /**
     * Execute response time test
     */
    async executeResponseTimeTest(step, result, configuration) {
        result.data.action = 'Measuring command response times';
        
        const iterations = step.iterations || 10;
        const responseTimes = [];
        const positions = [0, 25, 50, 75, 100];

        for (let i = 0; i < iterations; i++) {
            const position = positions[i % positions.length];
            const startTime = performance.now();
            
            // Send command to first gauge
            const firstGauge = Object.keys(configuration.gauges || {})[0];
            if (firstGauge) {
                await this.sendGaugeCommand(firstGauge, 'position', position);
            }
            
            const responseTime = performance.now() - startTime;
            responseTimes.push(responseTime);
            
            await this.delay(100);
        }

        result.data.responseTimes = responseTimes;
        result.data.averageResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
        result.data.minResponseTime = Math.min(...responseTimes);
        result.data.maxResponseTime = Math.max(...responseTimes);
    }

    /**
     * Send gauge command (simulated)
     */
    async sendGaugeCommand(gaugeId, command, value = null) {
        // Simulate command sending delay
        await this.delay(10 + Math.random() * 20);
        
        // Log command for debugging
        console.log(`Command sent: ${gaugeId} -> ${command}${value !== null ? ` (${value})` : ''}`);
        
        // In real implementation, this would send actual hardware commands
        // For now, we just simulate the operation
        return { success: true, gaugeId, command, value };
    }

    /**
     * Calculate smoothness score
     */
    calculateSmoothnessScore(transitionData) {
        if (!transitionData.length) return 0;
        
        let totalScore = 0;
        for (const transition of transitionData) {
            const expectedTime = Math.abs(transition.to - transition.from) * 10; // Expected 10ms per percent
            const efficiency = Math.min(expectedTime / transition.time, 1);
            totalScore += efficiency;
        }
        
        return (totalScore / transitionData.length) * 100;
    }

    /**
     * Calculate linearity score
     */
    calculateLinearityScore(calibrationData) {
        if (!calibrationData.length) return 0;
        
        // Calculate correlation coefficient
        const n = calibrationData.length;
        const sumTarget = calibrationData.reduce((sum, point) => sum + point.target, 0);
        const sumActual = calibrationData.reduce((sum, point) => sum + point.actual, 0);
        const sumTargetSquared = calibrationData.reduce((sum, point) => sum + point.target * point.target, 0);
        const sumActualSquared = calibrationData.reduce((sum, point) => sum + point.actual * point.actual, 0);
        const sumProduct = calibrationData.reduce((sum, point) => sum + point.target * point.actual, 0);
        
        const numerator = n * sumProduct - sumTarget * sumActual;
        const denominator = Math.sqrt((n * sumTargetSquared - sumTarget * sumTarget) * (n * sumActualSquared - sumActual * sumActual));
        
        if (denominator === 0) return 0;
        
        const correlation = numerator / denominator;
        return Math.abs(correlation) * 100;
    }

    /**
     * Analyze test results
     */
    analyzeTestResults(testResult) {
        const analysis = {
            overallScore: 0,
            recommendations: [],
            issues: [],
            strengths: []
        };

        let totalScore = 0;
        let validSteps = 0;

        // Analyze each step
        for (const step of testResult.steps) {
            if (step.status === 'completed') {
                let stepScore = 100;
                
                // Analyze based on step type
                switch (step.action) {
                    case 'step':
                        if (step.data.averageResponseTime > 100) {
                            stepScore -= 20;
                            analysis.issues.push('Slow response times detected');
                        }
                        break;
                        
                    case 'calibrate':
                        if (step.data.averageError > 2) {
                            stepScore -= 30;
                            analysis.issues.push('High calibration error');
                        }
                        if (step.data.linearityScore < 90) {
                            stepScore -= 20;
                            analysis.issues.push('Poor linearity');
                        }
                        break;
                        
                    case 'smooth':
                        if (step.data.smoothnessScore < 80) {
                            stepScore -= 25;
                            analysis.issues.push('Jerky movement detected');
                        }
                        break;
                        
                    case 'pin_scan':
                        if (step.data.conflictsDetected) {
                            stepScore = 0;
                            analysis.issues.push('Pin conflicts detected');
                        }
                        break;
                }
                
                totalScore += stepScore;
                validSteps++;
            } else {
                analysis.issues.push(`Test step failed: ${step.description}`);
            }
        }

        analysis.overallScore = validSteps > 0 ? totalScore / validSteps : 0;

        // Generate recommendations
        if (analysis.overallScore > 90) {
            analysis.strengths.push('Excellent hardware performance');
        } else if (analysis.overallScore > 75) {
            analysis.strengths.push('Good hardware performance');
            analysis.recommendations.push('Minor calibration adjustments may improve performance');
        } else if (analysis.overallScore > 50) {
            analysis.recommendations.push('Hardware calibration recommended');
            analysis.recommendations.push('Check pin connections and power supply');
        } else {
            analysis.recommendations.push('Hardware issues require immediate attention');
            analysis.recommendations.push('Verify all connections and configuration');
        }

        return analysis;
    }

    /**
     * Get test results
     */
    getTestResults(sessionId = null) {
        if (sessionId) {
            return this.testResults.get(sessionId);
        }
        return Array.from(this.testResults.values());
    }

    /**
     * Get test history
     */
    getTestHistory() {
        return [...this.testHistory];
    }

    /**
     * Export test results
     */
    exportTestResults(format = 'json') {
        const exportData = {
            exportedAt: new Date().toISOString(),
            session: this.currentTestSession,
            results: Array.from(this.testResults.values()),
            history: this.testHistory
        };

        switch (format.toLowerCase()) {
            case 'json':
                return {
                    filename: `hardware_test_results_${Date.now()}.json`,
                    data: JSON.stringify(exportData, null, 2),
                    mimeType: 'application/json'
                };
                
            case 'csv':
                return this.exportTestResultsCSV(exportData);
                
            default:
                throw new Error(`Unsupported export format: ${format}`);
        }
    }

    /**
     * Export test results as CSV
     */
    exportTestResultsCSV(exportData) {
        const headers = ['Session ID', 'Test Name', 'Status', 'Score', 'Duration', 'Issues', 'Recommendations'];
        const rows = [];

        for (const result of exportData.results) {
            rows.push([
                result.startTime.toString(),
                result.sequenceName,
                result.status,
                result.analysis?.overallScore?.toFixed(1) || 'N/A',
                `${(result.duration / 1000).toFixed(1)}s`,
                result.analysis?.issues?.join('; ') || 'None',
                result.analysis?.recommendations?.join('; ') || 'None'
            ]);
        }

        const csvContent = [headers, ...rows]
            .map(row => row.map(field => `"${field}"`).join(','))
            .join('\n');

        return {
            filename: `hardware_test_results_${Date.now()}.csv`,
            data: csvContent,
            mimeType: 'text/csv'
        };
    }

    /**
     * Delay utility
     */
    async delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Notify test event
     */
    notifyTestEvent(eventType, data) {
        if (typeof window !== 'undefined' && window.dispatchEvent) {
            window.dispatchEvent(new CustomEvent('gaugeforge:hardware_test', {
                detail: { eventType, data, timestamp: Date.now() }
            }));
        }
    }

    /**
     * Get available test sequences
     */
    getAvailableTestSequences() {
        return Array.from(this.testSequences.entries()).map(([id, sequence]) => ({
            id,
            name: sequence.name,
            description: sequence.description,
            duration: sequence.duration
        }));
    }

    /**
     * Get current session info
     */
    getCurrentSession() {
        return { ...this.currentTestSession };
    }

    /**
     * Get hardware specifications
     */
    getHardwareSpecs() {
        return { ...this.hardwareSpecs };
    }

    /**
     * Validate configuration for testing
     */
    validateConfiguration(configuration) {
        const validation = {
            valid: true,
            errors: [],
            warnings: []
        };

        if (!configuration) {
            validation.valid = false;
            validation.errors.push('No configuration provided');
            return validation;
        }

        if (!configuration.gauges || Object.keys(configuration.gauges).length === 0) {
            validation.valid = false;
            validation.errors.push('No gauges defined in configuration');
            return validation;
        }

        // Validate pin assignments
        const usedPins = new Set();
        for (const [gaugeId, gaugeConfig] of Object.entries(configuration.gauges)) {
            const pins = [gaugeConfig.pin_a1, gaugeConfig.pin_a2, gaugeConfig.pin_b1, gaugeConfig.pin_b2]
                .filter(pin => pin !== undefined);

            for (const pin of pins) {
                if (usedPins.has(pin)) {
                    validation.valid = false;
                    validation.errors.push(`Pin ${pin} assigned to multiple gauges`);
                }
                usedPins.add(pin);
            }

            if (pins.length !== 4) {
                validation.warnings.push(`Gauge ${gaugeId} missing pin assignments`);
            }
        }

        return validation;
    }
}

// Export for use in main application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = HardwareTestingInterface;
} else if (typeof window !== 'undefined') {
    window.HardwareTestingInterface = HardwareTestingInterface;
}