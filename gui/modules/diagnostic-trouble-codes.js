/**
 * Mock OBD Interface for testing and development
 * Simulates real OBD-II interface responses for diagnostic system development
 */
class MockOBDInterface {
    constructor() {
        this.connected = true;
        this.responses = new Map();
        this.commandHistory = [];
        
        // Set up default responses for common commands
        this.setupDefaultResponses();
    }

    /**
     * Setup default mock responses
     */
    setupDefaultResponses() {
        // Mock DTC responses (Mode 03)
        this.responses.set('03', '43 01 01 03 00'); // P0101, P0300
        
        // Mock readiness status (Mode 01, PID 01)
        this.responses.set('0101', '41 01 80 07 65 04'); // MIL on, 7 DTCs
        
        // Mock fuel trim values
        this.responses.set('0106', '41 06 80'); // Short term fuel trim 0%
        this.responses.set('0107', '41 07 80'); // Long term fuel trim 0%
        
        // Mock additional readiness data
        this.responses.set('0130', '41 30 05'); // Tests since codes cleared
        this.responses.set('0131', '41 31 00 64'); // Distance since codes cleared: 100km
        
        // Mock clear codes response (Mode 04)
        this.responses.set('04', '44'); // Clear codes success
        
        // Mock freeze frame requests (Mode 02)
        this.responses.set('0201', '42 01 05 80 07 65'); // Mock freeze frame data
    }

    /**
     * Check if interface is connected
     */
    isConnected() {
        return this.connected;
    }

    /**
     * Set custom response for a command
     */
    setResponse(command, response) {
        this.responses.set(command, response);
    }

    /**
     * Send OBD command
     */
    async sendCommand(command) {
        this.commandHistory.push({
            command: command,
            timestamp: Date.now()
        });
        
        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 100));
        
        if (!this.connected) {
            throw new Error('OBD interface not connected');
        }
        
        const response = this.responses.get(command);
        if (!response) {
            // Generate a generic error response
            throw new Error(`No response configured for command: ${command}`);
        }
        
        return response;
    }

    /**
     * Get command history
     */
    getCommandHistory() {
        return [...this.commandHistory];
    }

    /**
     * Clear command history
     */
    clearHistory() {
        this.commandHistory = [];
    }

    /**
     * Simulate connection/disconnection
     */
    disconnect() {
        this.connected = false;
    }

    connect() {
        this.connected = true;
    }

    /**
     * Simulate realistic DTC scenarios
     */
    simulateScenario(scenarioName) {
        switch (scenarioName) {
            case 'healthy_vehicle':
                this.responses.set('03', '43 00 00 00 00'); // No DTCs
                this.responses.set('0101', '41 01 00 00 65 04'); // MIL off, 0 DTCs
                break;
                
            case 'engine_misfire':
                this.responses.set('03', '43 03 00 03 01'); // P0300, P0301
                this.responses.set('0101', '41 01 82 07 65 04'); // MIL on, 2 DTCs
                break;
                
            case 'fuel_system_lean':
                this.responses.set('03', '43 01 71'); // P0171
                this.responses.set('0106', '41 06 A0'); // High fuel trim +25%
                this.responses.set('0107', '41 07 A0'); // High fuel trim +25%
                break;
                
            case 'emissions_system':
                this.responses.set('03', '43 04 20 04 30'); // P0420, P0430
                this.responses.set('0101', '41 01 82 07 65 04'); // MIL on, 2 DTCs
                break;
                
            case 'critical_sensor_failure':
                this.responses.set('03', '43 03 35'); // P0335 (Crankshaft Position Sensor)
                this.responses.set('0101', '41 01 81 07 65 04'); // MIL on, 1 DTC
                break;
                
            default:
                console.warn(`Unknown scenario: ${scenarioName}`);
        }
    }

    /**
     * Get scenario descriptions
     */
    getAvailableScenarios() {
        return {
            'healthy_vehicle': 'Vehicle with no diagnostic trouble codes',
            'engine_misfire': 'Engine misfiring in cylinders 1 and random',
            'fuel_system_lean': 'Fuel system running lean condition',
            'emissions_system': 'Catalyst system efficiency issues',
            'critical_sensor_failure': 'Critical crankshaft position sensor failure'
        };
    }
}

/**
 * Diagnostic Trouble Code (DTC) Integration System
 * Comprehensive OBD-II diagnostic capabilities for GaugeForge
 * 
 * Features:
 * - DTC scanning and retrieval
 * - Comprehensive DTC code library with descriptions
 * - Freeze frame data analysis
 * - Manufacturer-specific diagnostic codes
 * - Real-time diagnostic monitoring
 * - DTC history and trend analysis
 * - Emissions readiness status
 * - Component testing capabilities
 * - Diagnostic report generation
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

class DiagnosticTroubleCodeSystem {
    constructor(obdInterface) {
        this.obdInterface = obdInterface;
        this.dtcDatabase = new Map();
        this.activeDTCs = new Map();
        this.historicalDTCs = new Map();
        this.freezeFrameData = new Map();
        this.diagnosticSessions = new Map();
        this.emissionsReadiness = {};
        this.diagnosticMonitors = new Map();
        
        // Scanning configuration
        this.scanInterval = 30000; // 30 seconds for background scanning
        this.activeScanTimer = null;
        this.isScanning = false;
        
        // Diagnostic PIDs
        this.diagnosticPIDs = {
            SUPPORTED_PIDS_01_20: '0100',
            DTC_STATUS: '0101',
            FREEZE_FRAME_DTC: '0102',
            FUEL_SYSTEM_STATUS: '0103',
            ENGINE_LOAD: '0104',
            COOLANT_TEMP: '0105',
            FUEL_TRIM_BANK1_SHORT: '0106',
            FUEL_TRIM_BANK1_LONG: '0107',
            FUEL_TRIM_BANK2_SHORT: '0108',
            FUEL_TRIM_BANK2_LONG: '0109',
            FUEL_PRESSURE: '010A',
            INTAKE_PRESSURE: '010B',
            ENGINE_RPM: '010C',
            VEHICLE_SPEED: '010D',
            TIMING_ADVANCE: '010E',
            INTAKE_AIR_TEMP: '010F',
            MAF_RATE: '0110',
            THROTTLE_POSITION: '0111',
            OXYGEN_SENSOR_1: '0114',
            OXYGEN_SENSOR_2: '0115',
            OBD_STANDARDS: '011C',
            OXYGEN_SENSORS_PRESENT: '011D',
            AUXILIARY_INPUT: '011E',
            RUN_TIME: '011F',
            DISTANCE_WITH_MIL: '0121',
            FUEL_RAIL_PRESSURE: '0122',
            FUEL_RAIL_GAUGE_PRESSURE: '0123',
            COMMANDED_EGR: '012C',
            EGR_ERROR: '012D',
            EVAP_PURGE: '012E',
            FUEL_TANK_LEVEL: '012F',
            WARM_UPS_SINCE_CODES_CLEARED: '0130',
            DISTANCE_SINCE_CODES_CLEARED: '0131'
        };
        
        this.init();
    }

    /**
     * Initialize the diagnostic system
     */
    async init() {
        this.loadDTCDatabase();
        this.setupDiagnosticMonitors();
        this.initializeEmissionsReadiness();
        
        console.log('Diagnostic Trouble Code System initialized');
        
        // Perform initial system scan
        try {
            await this.performInitialScan();
        } catch (error) {
            console.warn('Initial diagnostic scan failed:', error.message);
        }
    }

    /**
     * Load comprehensive DTC database
     */
    loadDTCDatabase() {
        // Generic OBD-II DTCs
        const genericDTCs = {
            // Powertrain DTCs (P0xxx)
            'P0000': { description: 'No DTCs detected', severity: 'info', system: 'general' },
            'P0001': { description: 'Fuel Volume Regulator Control Circuit/Open', severity: 'medium', system: 'fuel' },
            'P0002': { description: 'Fuel Volume Regulator Control Circuit Range/Performance', severity: 'medium', system: 'fuel' },
            'P0003': { description: 'Fuel Volume Regulator Control Circuit Low', severity: 'medium', system: 'fuel' },
            'P0004': { description: 'Fuel Volume Regulator Control Circuit High', severity: 'medium', system: 'fuel' },
            'P0005': { description: 'Fuel Shutoff Valve "A" Control Circuit/Open', severity: 'medium', system: 'fuel' },
            'P0010': { description: 'Intake Camshaft Position Actuator Circuit Bank 1', severity: 'medium', system: 'engine' },
            'P0011': { description: 'Intake Camshaft Position Timing - Over-Advanced Bank 1', severity: 'medium', system: 'engine' },
            'P0012': { description: 'Intake Camshaft Position Timing - Over-Retarded Bank 1', severity: 'medium', system: 'engine' },
            'P0013': { description: 'Exhaust Camshaft Position Actuator Circuit Bank 1', severity: 'medium', system: 'engine' },
            'P0014': { description: 'Exhaust Camshaft Position Timing - Over-Advanced Bank 1', severity: 'medium', system: 'engine' },
            'P0015': { description: 'Exhaust Camshaft Position Timing - Over-Retarded Bank 1', severity: 'medium', system: 'engine' },
            'P0020': { description: 'Intake Camshaft Position Actuator Circuit Bank 2', severity: 'medium', system: 'engine' },
            'P0021': { description: 'Intake Camshaft Position Timing - Over-Advanced Bank 2', severity: 'medium', system: 'engine' },
            'P0030': { description: 'HO2S Heater Control Circuit Bank 1 Sensor 1', severity: 'medium', system: 'emissions' },
            'P0031': { description: 'HO2S Heater Control Circuit Low Bank 1 Sensor 1', severity: 'medium', system: 'emissions' },
            'P0032': { description: 'HO2S Heater Control Circuit High Bank 1 Sensor 1', severity: 'medium', system: 'emissions' },
            'P0036': { description: 'HO2S Heater Control Circuit Bank 1 Sensor 2', severity: 'medium', system: 'emissions' },
            'P0037': { description: 'HO2S Heater Control Circuit Low Bank 1 Sensor 2', severity: 'medium', system: 'emissions' },
            'P0038': { description: 'HO2S Heater Control Circuit High Bank 1 Sensor 2', severity: 'medium', system: 'emissions' },
            'P0100': { description: 'Mass or Volume Air Flow Circuit Malfunction', severity: 'medium', system: 'intake' },
            'P0101': { description: 'Mass or Volume Air Flow Circuit Range/Performance Problem', severity: 'medium', system: 'intake' },
            'P0102': { description: 'Mass or Volume Air Flow Circuit Low Input', severity: 'medium', system: 'intake' },
            'P0103': { description: 'Mass or Volume Air Flow Circuit High Input', severity: 'medium', system: 'intake' },
            'P0104': { description: 'Mass or Volume Air Flow Circuit Intermittent', severity: 'medium', system: 'intake' },
            'P0105': { description: 'Manifold Absolute Pressure/Barometric Pressure Circuit Malfunction', severity: 'medium', system: 'intake' },
            'P0106': { description: 'Manifold Absolute Pressure/Barometric Pressure Circuit Range/Performance Problem', severity: 'medium', system: 'intake' },
            'P0107': { description: 'Manifold Absolute Pressure/Barometric Pressure Circuit Low Input', severity: 'medium', system: 'intake' },
            'P0108': { description: 'Manifold Absolute Pressure/Barometric Pressure Circuit High Input', severity: 'medium', system: 'intake' },
            'P0110': { description: 'Intake Air Temperature Circuit Malfunction', severity: 'low', system: 'intake' },
            'P0111': { description: 'Intake Air Temperature Circuit Range/Performance Problem', severity: 'low', system: 'intake' },
            'P0112': { description: 'Intake Air Temperature Circuit Low Input', severity: 'low', system: 'intake' },
            'P0113': { description: 'Intake Air Temperature Circuit High Input', severity: 'low', system: 'intake' },
            'P0114': { description: 'Intake Air Temperature Circuit Intermittent', severity: 'low', system: 'intake' },
            'P0115': { description: 'Engine Coolant Temperature Circuit Malfunction', severity: 'high', system: 'cooling' },
            'P0116': { description: 'Engine Coolant Temperature Circuit Range/Performance Problem', severity: 'high', system: 'cooling' },
            'P0117': { description: 'Engine Coolant Temperature Circuit Low Input', severity: 'high', system: 'cooling' },
            'P0118': { description: 'Engine Coolant Temperature Circuit High Input', severity: 'high', system: 'cooling' },
            'P0120': { description: 'Throttle/Pedal Position Sensor/Switch "A" Circuit Malfunction', severity: 'high', system: 'throttle' },
            'P0121': { description: 'Throttle/Pedal Position Sensor/Switch "A" Circuit Range/Performance Problem', severity: 'high', system: 'throttle' },
            'P0122': { description: 'Throttle/Pedal Position Sensor/Switch "A" Circuit Low Input', severity: 'high', system: 'throttle' },
            'P0123': { description: 'Throttle/Pedal Position Sensor/Switch "A" Circuit High Input', severity: 'high', system: 'throttle' },
            'P0130': { description: 'O2 Sensor Circuit Malfunction Bank 1 Sensor 1', severity: 'medium', system: 'emissions' },
            'P0131': { description: 'O2 Sensor Circuit Low Voltage Bank 1 Sensor 1', severity: 'medium', system: 'emissions' },
            'P0132': { description: 'O2 Sensor Circuit High Voltage Bank 1 Sensor 1', severity: 'medium', system: 'emissions' },
            'P0133': { description: 'O2 Sensor Circuit Slow Response Bank 1 Sensor 1', severity: 'medium', system: 'emissions' },
            'P0134': { description: 'O2 Sensor Circuit No Activity Detected Bank 1 Sensor 1', severity: 'medium', system: 'emissions' },
            'P0135': { description: 'O2 Sensor Heater Circuit Malfunction Bank 1 Sensor 1', severity: 'medium', system: 'emissions' },
            'P0136': { description: 'O2 Sensor Circuit Malfunction Bank 1 Sensor 2', severity: 'medium', system: 'emissions' },
            'P0137': { description: 'O2 Sensor Circuit Low Voltage Bank 1 Sensor 2', severity: 'medium', system: 'emissions' },
            'P0138': { description: 'O2 Sensor Circuit High Voltage Bank 1 Sensor 2', severity: 'medium', system: 'emissions' },
            'P0171': { description: 'System Too Lean Bank 1', severity: 'medium', system: 'fuel' },
            'P0172': { description: 'System Too Rich Bank 1', severity: 'medium', system: 'fuel' },
            'P0174': { description: 'System Too Lean Bank 2', severity: 'medium', system: 'fuel' },
            'P0175': { description: 'System Too Rich Bank 2', severity: 'medium', system: 'fuel' },
            'P0200': { description: 'Injector Circuit Malfunction', severity: 'high', system: 'fuel' },
            'P0201': { description: 'Injector Circuit Malfunction - Cylinder 1', severity: 'high', system: 'fuel' },
            'P0202': { description: 'Injector Circuit Malfunction - Cylinder 2', severity: 'high', system: 'fuel' },
            'P0203': { description: 'Injector Circuit Malfunction - Cylinder 3', severity: 'high', system: 'fuel' },
            'P0204': { description: 'Injector Circuit Malfunction - Cylinder 4', severity: 'high', system: 'fuel' },
            'P0300': { description: 'Random/Multiple Cylinder Misfire Detected', severity: 'high', system: 'ignition' },
            'P0301': { description: 'Cylinder 1 Misfire Detected', severity: 'high', system: 'ignition' },
            'P0302': { description: 'Cylinder 2 Misfire Detected', severity: 'high', system: 'ignition' },
            'P0303': { description: 'Cylinder 3 Misfire Detected', severity: 'high', system: 'ignition' },
            'P0304': { description: 'Cylinder 4 Misfire Detected', severity: 'high', system: 'ignition' },
            'P0325': { description: 'Knock Sensor 1 Circuit Malfunction', severity: 'medium', system: 'ignition' },
            'P0326': { description: 'Knock Sensor 1 Circuit Range/Performance', severity: 'medium', system: 'ignition' },
            'P0327': { description: 'Knock Sensor 1 Circuit Low Input', severity: 'medium', system: 'ignition' },
            'P0328': { description: 'Knock Sensor 1 Circuit High Input', severity: 'medium', system: 'ignition' },
            'P0335': { description: 'Crankshaft Position Sensor "A" Circuit Malfunction', severity: 'critical', system: 'ignition' },
            'P0336': { description: 'Crankshaft Position Sensor "A" Circuit Range/Performance', severity: 'critical', system: 'ignition' },
            'P0337': { description: 'Crankshaft Position Sensor "A" Circuit Low Input', severity: 'critical', system: 'ignition' },
            'P0338': { description: 'Crankshaft Position Sensor "A" Circuit High Input', severity: 'critical', system: 'ignition' },
            'P0340': { description: 'Camshaft Position Sensor Circuit Malfunction', severity: 'high', system: 'ignition' },
            'P0341': { description: 'Camshaft Position Sensor Circuit Range/Performance', severity: 'high', system: 'ignition' },
            'P0401': { description: 'Exhaust Gas Recirculation Flow Insufficient Detected', severity: 'medium', system: 'emissions' },
            'P0402': { description: 'Exhaust Gas Recirculation Flow Excessive Detected', severity: 'medium', system: 'emissions' },
            'P0403': { description: 'Exhaust Gas Recirculation Circuit Malfunction', severity: 'medium', system: 'emissions' },
            'P0420': { description: 'Catalyst System Efficiency Below Threshold Bank 1', severity: 'medium', system: 'emissions' },
            'P0430': { description: 'Catalyst System Efficiency Below Threshold Bank 2', severity: 'medium', system: 'emissions' },
            'P0441': { description: 'Evaporative Emission Control System Incorrect Purge Flow', severity: 'medium', system: 'emissions' },
            'P0442': { description: 'Evaporative Emission Control System Leak Detected (small leak)', severity: 'low', system: 'emissions' },
            'P0443': { description: 'Evaporative Emission Control System Purge Control Valve Circuit Malfunction', severity: 'medium', system: 'emissions' },
            'P0446': { description: 'Evaporative Emission Control System Vent Control Circuit Malfunction', severity: 'medium', system: 'emissions' },
            'P0455': { description: 'Evaporative Emission Control System Leak Detected (large leak)', severity: 'medium', system: 'emissions' },
            'P0500': { description: 'Vehicle Speed Sensor Malfunction', severity: 'medium', system: 'transmission' },
            'P0501': { description: 'Vehicle Speed Sensor Range/Performance', severity: 'medium', system: 'transmission' },
            'P0502': { description: 'Vehicle Speed Sensor Circuit Low Input', severity: 'medium', system: 'transmission' },
            'P0503': { description: 'Vehicle Speed Sensor Intermittent/Erratic/High', severity: 'medium', system: 'transmission' },
            'P0506': { description: 'Idle Control System RPM Lower Than Expected', severity: 'low', system: 'idle' },
            'P0507': { description: 'Idle Control System RPM Higher Than Expected', severity: 'low', system: 'idle' },
            'P0510': { description: 'Closed Throttle Position Switch Malfunction', severity: 'medium', system: 'throttle' },
            'P0600': { description: 'Serial Communication Link Malfunction', severity: 'high', system: 'communication' },
            'P0601': { description: 'Internal Control Module Memory Checksum Error', severity: 'critical', system: 'ecm' },
            'P0602': { description: 'Control Module Programming Error', severity: 'critical', system: 'ecm' },
            'P0603': { description: 'Internal Control Module Keep Alive Memory (KAM) Error', severity: 'high', system: 'ecm' },
            'P0604': { description: 'Internal Control Module Random Access Memory (RAM) Error', severity: 'critical', system: 'ecm' },
            'P0605': { description: 'Internal Control Module Read Only Memory (ROM) Error', severity: 'critical', system: 'ecm' },
            'P0700': { description: 'Transmission Control System Malfunction', severity: 'high', system: 'transmission' },
            'P0705': { description: 'Transmission Range Sensor Circuit Malfunction', severity: 'medium', system: 'transmission' },
            'P0710': { description: 'Transmission Fluid Temperature Sensor Circuit Malfunction', severity: 'medium', system: 'transmission' },
            'P0720': { description: 'Output Speed Sensor Circuit Malfunction', severity: 'medium', system: 'transmission' },
            'P0725': { description: 'Engine Speed Input Circuit Malfunction', severity: 'medium', system: 'transmission' }
        };

        // GM-specific DTCs for Cobalt/Goblin
        const gmSpecificDTCs = {
            'P1101': { description: 'Mass Air Flow Sensor Out Of Self-Test Range', severity: 'medium', system: 'intake', manufacturer: 'GM' },
            'P1125': { description: 'Accelerator Pedal Position System', severity: 'high', system: 'throttle', manufacturer: 'GM' },
            'P1133': { description: 'HO2S Insufficient Switching Bank 1 Sensor 1', severity: 'medium', system: 'emissions', manufacturer: 'GM' },
            'P1153': { description: 'HO2S Insufficient Switching Bank 2 Sensor 1', severity: 'medium', system: 'emissions', manufacturer: 'GM' },
            'P1171': { description: 'Fuel System Lean During Acceleration', severity: 'medium', system: 'fuel', manufacturer: 'GM' },
            'P1404': { description: 'EGR Valve Closed Pintle Position Error', severity: 'medium', system: 'emissions', manufacturer: 'GM' },
            'P1441': { description: 'EVAP System Flow During Non-Purge', severity: 'medium', system: 'emissions', manufacturer: 'GM' },
            'P1514': { description: 'Air Bypass Valve Not Seated', severity: 'medium', system: 'idle', manufacturer: 'GM' },
            'P1516': { description: 'Throttle Actuator Control Module Throttle Actuator Position Performance', severity: 'high', system: 'throttle', manufacturer: 'GM' },
            'P1518': { description: 'Throttle Actuator Control Module Serial Data Circuit', severity: 'high', system: 'throttle', manufacturer: 'GM' },
            'P1621': { description: 'Control Module Long Term Memory Performance', severity: 'medium', system: 'ecm', manufacturer: 'GM' },
            'P1626': { description: 'Theft Deterrent Fuel Enable Circuit', severity: 'high', system: 'security', manufacturer: 'GM' },
            'P1629': { description: 'Theft Deterrent Start Enable Circuit', severity: 'high', system: 'security', manufacturer: 'GM' },
            'P2101': { description: 'Throttle Actuator Control Motor Circuit Range/Performance', severity: 'high', system: 'throttle', manufacturer: 'GM' },
            'P2119': { description: 'Throttle Actuator Control Throttle Body Range/Performance', severity: 'high', system: 'throttle', manufacturer: 'GM' },
            'P2135': { description: 'Throttle/Pedal Position Sensor/Switch "A"/"B" Voltage Correlation', severity: 'high', system: 'throttle', manufacturer: 'GM' }
        };

        // Load all DTCs into database
        for (const [code, info] of Object.entries(genericDTCs)) {
            this.dtcDatabase.set(code, { ...info, isGeneric: true });
        }

        for (const [code, info] of Object.entries(gmSpecificDTCs)) {
            this.dtcDatabase.set(code, { ...info, isGeneric: false });
        }

        console.log(`Loaded ${this.dtcDatabase.size} DTC codes into database`);
    }

    /**
     * Setup diagnostic monitors
     */
    setupDiagnosticMonitors() {
        this.diagnosticMonitors.set('misfire', {
            name: 'Misfire Detection',
            enabled: true,
            status: 'ready',
            lastCheck: null,
            threshold: 5 // misfire events
        });

        this.diagnosticMonitors.set('fuel_system', {
            name: 'Fuel System',
            enabled: true,
            status: 'ready',
            lastCheck: null,
            threshold: 0.1 // fuel trim percentage
        });

        this.diagnosticMonitors.set('comprehensive_component', {
            name: 'Comprehensive Component',
            enabled: true,
            status: 'ready',
            lastCheck: null
        });

        this.diagnosticMonitors.set('catalyst', {
            name: 'Catalyst',
            enabled: true,
            status: 'ready',
            lastCheck: null
        });

        this.diagnosticMonitors.set('heated_catalyst', {
            name: 'Heated Catalyst',
            enabled: true,
            status: 'ready',
            lastCheck: null
        });

        this.diagnosticMonitors.set('evaporative_system', {
            name: 'Evaporative System',
            enabled: true,
            status: 'ready',
            lastCheck: null
        });

        this.diagnosticMonitors.set('secondary_air_system', {
            name: 'Secondary Air System',
            enabled: false,
            status: 'not_applicable',
            lastCheck: null
        });

        this.diagnosticMonitors.set('ac_refrigerant', {
            name: 'A/C Refrigerant',
            enabled: false,
            status: 'not_applicable',
            lastCheck: null
        });

        this.diagnosticMonitors.set('oxygen_sensor', {
            name: 'Oxygen Sensor',
            enabled: true,
            status: 'ready',
            lastCheck: null
        });

        this.diagnosticMonitors.set('oxygen_sensor_heater', {
            name: 'Oxygen Sensor Heater',
            enabled: true,
            status: 'ready',
            lastCheck: null
        });

        this.diagnosticMonitors.set('egr_system', {
            name: 'EGR System',
            enabled: true,
            status: 'ready',
            lastCheck: null
        });
    }

    /**
     * Initialize emissions readiness status
     */
    initializeEmissionsReadiness() {
        this.emissionsReadiness = {
            milStatus: false,
            dtcCount: 0,
            monitorsReady: 0,
            monitorsSupported: 0,
            testsSinceCodesCleared: 0,
            distanceSinceCodesCleared: 0,
            warmUpsSinceCodesCleared: 0,
            timeSinceCodesCleared: 0
        };
    }

    /**
     * Perform initial diagnostic scan
     */
    async performInitialScan() {
        console.log('Starting initial diagnostic scan...');
        
        try {
            // Check if OBD interface is available
            if (!this.obdInterface || !this.obdInterface.isConnected()) {
                throw new Error('OBD interface not available');
            }

            // Scan for active DTCs
            await this.scanActiveDTCs();
            
            // Get emissions readiness status
            await this.updateEmissionsReadiness();
            
            // Check diagnostic monitors
            await this.checkDiagnosticMonitors();
            
            console.log('Initial diagnostic scan completed');
            this.notifyDiagnosticEvent('scan_completed', {
                activeDTCs: this.activeDTCs.size,
                readiness: this.emissionsReadiness
            });

        } catch (error) {
            console.error('Initial diagnostic scan failed:', error);
            throw error;
        }
    }

    /**
     * Scan for active DTCs
     */
    async scanActiveDTCs() {
        try {
            // Request stored DTCs (Mode 03)
            const response = await this.obdInterface.sendCommand('03');
            const dtcCodes = this.parseDTCResponse(response);
            
            // Clear previous active DTCs
            this.activeDTCs.clear();
            
            // Process each DTC
            for (const code of dtcCodes) {
                const dtcInfo = this.getDTCInfo(code);
                const dtcData = {
                    code: code,
                    description: dtcInfo.description,
                    severity: dtcInfo.severity,
                    system: dtcInfo.system,
                    manufacturer: dtcInfo.manufacturer || 'Generic',
                    detectedAt: new Date().toISOString(),
                    status: 'active',
                    freezeFrame: null
                };
                
                this.activeDTCs.set(code, dtcData);
                
                // Get freeze frame data for this DTC
                try {
                    const freezeFrame = await this.getFreezeFrameData(code);
                    if (freezeFrame) {
                        dtcData.freezeFrame = freezeFrame;
                        this.freezeFrameData.set(code, freezeFrame);
                    }
                } catch (error) {
                    console.warn(`Failed to get freeze frame for ${code}:`, error.message);
                }
            }
            
            console.log(`Found ${dtcCodes.length} active DTCs`);
            return dtcCodes;
            
        } catch (error) {
            console.error('Failed to scan active DTCs:', error);
            throw error;
        }
    }

    /**
     * Parse DTC response from OBD command
     */
    parseDTCResponse(response) {
        if (!response || response.length < 4) {
            return [];
        }

        const dtcCodes = [];
        
        // Remove response header and parse hex data
        const hexData = response.replace(/\s+/g, '').substring(2); // Remove "43" header
        
        // Each DTC is 4 hex characters (2 bytes)
        for (let i = 0; i < hexData.length; i += 4) {
            const dtcHex = hexData.substring(i, i + 4);
            if (dtcHex.length === 4 && dtcHex !== '0000') {
                const dtcCode = this.convertHexToDTC(dtcHex);
                if (dtcCode) {
                    dtcCodes.push(dtcCode);
                }
            }
        }
        
        return dtcCodes;
    }

    /**
     * Convert hex representation to DTC code
     */
    convertHexToDTC(hex) {
        const value = parseInt(hex, 16);
        if (value === 0) return null;
        
        const firstDigit = (value >> 14) & 0x03;
        const secondDigit = (value >> 12) & 0x03;
        const thirdDigit = (value >> 8) & 0x0F;
        const fourthDigit = (value >> 4) & 0x0F;
        const fifthDigit = value & 0x0F;
        
        // Determine DTC prefix
        let prefix;
        switch (firstDigit) {
            case 0: prefix = 'P0'; break; // Powertrain - Generic
            case 1: prefix = 'P1'; break; // Powertrain - Manufacturer
            case 2: prefix = 'B0'; break; // Body - Generic
            case 3: prefix = 'B1'; break; // Body - Manufacturer
            default: prefix = 'P0'; break;
        }
        
        // Handle second digit for P1 codes
        if (prefix === 'P1') {
            prefix = 'P' + secondDigit.toString();
        } else if (prefix === 'B1') {
            prefix = 'B' + secondDigit.toString();
        }
        
        return prefix + thirdDigit.toString() + fourthDigit.toString() + fifthDigit.toString();
    }

    /**
     * Get DTC information from database
     */
    getDTCInfo(code) {
        const info = this.dtcDatabase.get(code);
        if (info) {
            return info;
        }
        
        // Return generic info for unknown codes
        return {
            description: `Unknown DTC: ${code}`,
            severity: 'unknown',
            system: 'unknown',
            isGeneric: code.startsWith('P0')
        };
    }

    /**
     * Get freeze frame data for a specific DTC
     */
    async getFreezeFrameData(dtcCode) {
        try {
            // Request freeze frame data (Mode 02)
            // This is a simplified implementation - real freeze frame requires specific formatting
            const response = await this.obdInterface.sendCommand('02' + dtcCode.substring(1));
            
            if (!response || response.length < 6) {
                return null;
            }
            
            // Parse freeze frame data (simplified)
            const freezeFrame = {
                dtc: dtcCode,
                timestamp: new Date().toISOString(),
                data: {
                    engineRPM: null,
                    vehicleSpeed: null,
                    coolantTemp: null,
                    intakeTemp: null,
                    throttlePosition: null,
                    fuelTrim: null,
                    manifoldPressure: null
                }
            };
            
            // This would parse actual freeze frame data from the response
            // For now, return mock data structure
            return freezeFrame;
            
        } catch (error) {
            console.warn(`Failed to get freeze frame for ${dtcCode}:`, error.message);
            return null;
        }
    }

    /**
     * Update emissions readiness status
     */
    async updateEmissionsReadiness() {
        try {
            // Get readiness status (Mode 01 PID 01)
            const response = await this.obdInterface.sendCommand('0101');
            
            if (response && response.length >= 8) {
                const data = parseInt(response.substring(4, 6), 16);
                
                // Parse MIL status and DTC count
                this.emissionsReadiness.milStatus = (data & 0x80) !== 0;
                this.emissionsReadiness.dtcCount = data & 0x7F;
                
                // Parse monitor status
                const monitorData = parseInt(response.substring(6, 10), 16);
                this.parseMonitorStatus(monitorData);
                
                console.log('Emissions readiness updated:', this.emissionsReadiness);
            }
            
            // Get additional readiness data
            await this.getAdditionalReadinessData();
            
        } catch (error) {
            console.error('Failed to update emissions readiness:', error);
        }
    }

    /**
     * Parse monitor status from readiness response
     */
    parseMonitorStatus(data) {
        let supportedCount = 0;
        let readyCount = 0;
        
        const monitors = [
            'misfire', 'fuel_system', 'comprehensive_component',
            'catalyst', 'heated_catalyst', 'evaporative_system',
            'secondary_air_system', 'ac_refrigerant', 'oxygen_sensor',
            'oxygen_sensor_heater', 'egr_system'
        ];
        
        for (let i = 0; i < monitors.length && i < 16; i++) {
            const supported = (data & (1 << (15 - i))) !== 0;
            const ready = (data & (1 << (15 - i - 8))) !== 0;
            
            if (this.diagnosticMonitors.has(monitors[i])) {
                const monitor = this.diagnosticMonitors.get(monitors[i]);
                monitor.enabled = supported;
                monitor.status = ready ? 'ready' : 'not_ready';
                monitor.lastCheck = new Date().toISOString();
                
                if (supported) {
                    supportedCount++;
                    if (ready) readyCount++;
                }
            }
        }
        
        this.emissionsReadiness.monitorsSupported = supportedCount;
        this.emissionsReadiness.monitorsReady = readyCount;
    }

    /**
     * Get additional readiness data
     */
    async getAdditionalReadinessData() {
        try {
            // Tests since codes cleared (PID 30)
            const testsResponse = await this.obdInterface.sendCommand('0130');
            if (testsResponse && testsResponse.length >= 6) {
                this.emissionsReadiness.testsSinceCodesCleared = parseInt(testsResponse.substring(4, 6), 16);
            }
            
            // Distance since codes cleared (PID 31)
            const distanceResponse = await this.obdInterface.sendCommand('0131');
            if (distanceResponse && distanceResponse.length >= 8) {
                const distance = parseInt(distanceResponse.substring(4, 8), 16);
                this.emissionsReadiness.distanceSinceCodesCleared = distance; // km
            }
            
            // Warm-ups since codes cleared (PID 30 high byte)
            // This would be parsed from a different response in real implementation
            this.emissionsReadiness.warmUpsSinceCodesCleared = 0; // Placeholder
            
        } catch (error) {
            console.warn('Failed to get additional readiness data:', error);
        }
    }

    /**
     * Check diagnostic monitors status
     */
    async checkDiagnosticMonitors() {
        for (const [name, monitor] of this.diagnosticMonitors) {
            if (!monitor.enabled) continue;
            
            try {
                // Perform monitor-specific checks
                await this.checkSpecificMonitor(name, monitor);
            } catch (error) {
                console.warn(`Failed to check monitor ${name}:`, error.message);
                monitor.status = 'error';
            }
        }
    }

    /**
     * Check specific diagnostic monitor
     */
    async checkSpecificMonitor(monitorName, monitor) {
        switch (monitorName) {
            case 'misfire':
                await this.checkMisfireMonitor(monitor);
                break;
            case 'fuel_system':
                await this.checkFuelSystemMonitor(monitor);
                break;
            case 'catalyst':
                await this.checkCatalystMonitor(monitor);
                break;
            // Add more monitor-specific checks as needed
            default:
                monitor.status = 'ready';
                break;
        }
        
        monitor.lastCheck = new Date().toISOString();
    }

    /**
     * Check misfire monitor
     */
    async checkMisfireMonitor(monitor) {
        // This would check for misfire-related data
        // For now, just mark as ready
        monitor.status = 'ready';
    }

    /**
     * Check fuel system monitor
     */
    async checkFuelSystemMonitor(monitor) {
        try {
            // Check fuel trim values (PID 06 and 07)
            const shortTrimResponse = await this.obdInterface.sendCommand('0106');
            const longTrimResponse = await this.obdInterface.sendCommand('0107');
            
            if (shortTrimResponse && longTrimResponse) {
                const shortTrim = this.parseFuelTrim(shortTrimResponse);
                const longTrim = this.parseFuelTrim(longTrimResponse);
                
                // Check if fuel trim is within acceptable range
                if (Math.abs(shortTrim) < 25 && Math.abs(longTrim) < 25) {
                    monitor.status = 'ready';
                } else {
                    monitor.status = 'not_ready';
                }
            }
        } catch (error) {
            monitor.status = 'error';
        }
    }

    /**
     * Parse fuel trim value from response
     */
    parseFuelTrim(response) {
        if (!response || response.length < 6) return 0;
        
        const value = parseInt(response.substring(4, 6), 16);
        return ((value - 128) * 100) / 128; // Convert to percentage
    }

    /**
     * Check catalyst monitor
     */
    async checkCatalystMonitor(monitor) {
        // This would check catalyst efficiency
        // For now, just mark as ready
        monitor.status = 'ready';
    }

    /**
     * Clear diagnostic trouble codes
     */
    async clearDTCs() {
        try {
            // Send clear codes command (Mode 04)
            await this.obdInterface.sendCommand('04');
            
            // Clear local DTC storage
            this.activeDTCs.clear();
            this.freezeFrameData.clear();
            
            // Reset emissions readiness
            this.initializeEmissionsReadiness();
            await this.updateEmissionsReadiness();
            
            console.log('DTCs cleared successfully');
            this.notifyDiagnosticEvent('dtcs_cleared', {});
            
            return true;
        } catch (error) {
            console.error('Failed to clear DTCs:', error);
            throw error;
        }
    }

    /**
     * Start continuous DTC monitoring
     */
    startContinuousMonitoring() {
        if (this.activeScanTimer) {
            this.stopContinuousMonitoring();
        }
        
        this.activeScanTimer = setInterval(() => {
            this.performBackgroundScan();
        }, this.scanInterval);
        
        console.log('Continuous DTC monitoring started');
    }

    /**
     * Stop continuous DTC monitoring
     */
    stopContinuousMonitoring() {
        if (this.activeScanTimer) {
            clearInterval(this.activeScanTimer);
            this.activeScanTimer = null;
        }
        
        console.log('Continuous DTC monitoring stopped');
    }

    /**
     * Perform background diagnostic scan
     */
    async performBackgroundScan() {
        if (this.isScanning) return;
        
        this.isScanning = true;
        
        try {
            // Quick scan for new DTCs
            const previousCount = this.activeDTCs.size;
            await this.scanActiveDTCs();
            const currentCount = this.activeDTCs.size;
            
            // Notify if new DTCs found
            if (currentCount > previousCount) {
                this.notifyDiagnosticEvent('new_dtcs_detected', {
                    previousCount,
                    currentCount,
                    newDTCs: Array.from(this.activeDTCs.values()).slice(-1 * (currentCount - previousCount))
                });
            }
            
            // Update readiness periodically (every 5th scan)
            if (Math.random() < 0.2) { // 20% chance each scan
                await this.updateEmissionsReadiness();
            }
            
        } catch (error) {
            console.warn('Background diagnostic scan failed:', error.message);
        } finally {
            this.isScanning = false;
        }
    }

    /**
     * Get diagnostic summary
     */
    getDiagnosticSummary() {
        const activeDTCsList = Array.from(this.activeDTCs.values());
        const criticalDTCs = activeDTCsList.filter(dtc => dtc.severity === 'critical');
        const highDTCs = activeDTCsList.filter(dtc => dtc.severity === 'high');
        const mediumDTCs = activeDTCsList.filter(dtc => dtc.severity === 'medium');
        
        return {
            totalDTCs: activeDTCsList.length,
            criticalDTCs: criticalDTCs.length,
            highDTCs: highDTCs.length,
            mediumDTCs: mediumDTCs.length,
            milStatus: this.emissionsReadiness.milStatus,
            monitorsReady: `${this.emissionsReadiness.monitorsReady}/${this.emissionsReadiness.monitorsSupported}`,
            emissionsReadiness: this.calculateEmissionsReadinessPercentage(),
            lastScan: this.getLastScanTime(),
            systemStatus: this.getOverallSystemStatus()
        };
    }

    /**
     * Calculate emissions readiness percentage
     */
    calculateEmissionsReadinessPercentage() {
        if (this.emissionsReadiness.monitorsSupported === 0) return 100;
        return Math.round((this.emissionsReadiness.monitorsReady / this.emissionsReadiness.monitorsSupported) * 100);
    }

    /**
     * Get last scan time
     */
    getLastScanTime() {
        let latestTime = null;
        
        for (const monitor of this.diagnosticMonitors.values()) {
            if (monitor.lastCheck && (!latestTime || new Date(monitor.lastCheck) > new Date(latestTime))) {
                latestTime = monitor.lastCheck;
            }
        }
        
        return latestTime;
    }

    /**
     * Get overall system status
     */
    getOverallSystemStatus() {
        if (this.activeDTCs.size === 0 && this.emissionsReadiness.monitorsReady === this.emissionsReadiness.monitorsSupported) {
            return 'healthy';
        } else if (Array.from(this.activeDTCs.values()).some(dtc => dtc.severity === 'critical')) {
            return 'critical';
        } else if (Array.from(this.activeDTCs.values()).some(dtc => dtc.severity === 'high')) {
            return 'warning';
        } else {
            return 'attention';
        }
    }

    /**
     * Generate diagnostic report
     */
    generateDiagnosticReport() {
        const summary = this.getDiagnosticSummary();
        const activeDTCs = Array.from(this.activeDTCs.values());
        const monitors = Array.from(this.diagnosticMonitors.entries());
        
        const report = {
            generatedAt: new Date().toISOString(),
            vehicleInfo: {
                // This would be populated from vehicle identification
                make: 'Chevrolet',
                model: 'Cobalt',
                year: '2008',
                vin: 'Unknown'
            },
            summary: summary,
            activeDTCs: activeDTCs,
            monitorStatus: monitors.map(([name, monitor]) => ({
                name: monitor.name,
                status: monitor.status,
                enabled: monitor.enabled,
                lastCheck: monitor.lastCheck
            })),
            emissionsReadiness: this.emissionsReadiness,
            recommendations: this.generateRecommendations(activeDTCs, summary),
            freezeFrameData: Array.from(this.freezeFrameData.values())
        };
        
        return report;
    }

    /**
     * Generate recommendations based on diagnostic results
     */
    generateRecommendations(activeDTCs, summary) {
        const recommendations = [];
        
        // Critical DTC recommendations
        const criticalDTCs = activeDTCs.filter(dtc => dtc.severity === 'critical');
        if (criticalDTCs.length > 0) {
            recommendations.push({
                priority: 'critical',
                action: 'Immediate Service Required',
                description: 'Critical DTCs detected. Vehicle should not be driven until repaired.',
                dtcs: criticalDTCs.map(dtc => dtc.code)
            });
        }
        
        // MIL status recommendations
        if (summary.milStatus) {
            recommendations.push({
                priority: 'high',
                action: 'Check Engine Light Active',
                description: 'Malfunction Indicator Lamp is on. Service recommended soon.',
                dtcs: activeDTCs.map(dtc => dtc.code)
            });
        }
        
        // Emissions readiness recommendations
        if (summary.emissionsReadiness < 80) {
            recommendations.push({
                priority: 'medium',
                action: 'Complete Drive Cycle',
                description: 'Some emission monitors not ready. Drive vehicle through complete drive cycle.',
                dtcs: []
            });
        }
        
        // System-specific recommendations
        const fuelSystemDTCs = activeDTCs.filter(dtc => dtc.system === 'fuel');
        if (fuelSystemDTCs.length > 0) {
            recommendations.push({
                priority: 'medium',
                action: 'Fuel System Service',
                description: 'Fuel system issues detected. Check fuel quality, filters, and injectors.',
                dtcs: fuelSystemDTCs.map(dtc => dtc.code)
            });
        }
        
        const emissionsDTCs = activeDTCs.filter(dtc => dtc.system === 'emissions');
        if (emissionsDTCs.length > 0) {
            recommendations.push({
                priority: 'medium',
                action: 'Emissions System Service',
                description: 'Emissions system issues detected. May affect inspection/testing.',
                dtcs: emissionsDTCs.map(dtc => dtc.code)
            });
        }
        
        return recommendations;
    }

    /**
     * Export diagnostic data
     */
    exportDiagnosticData(format = 'json') {
        const report = this.generateDiagnosticReport();
        
        switch (format.toLowerCase()) {
            case 'json':
                return {
                    filename: `diagnostic_report_${Date.now()}.json`,
                    data: JSON.stringify(report, null, 2),
                    mimeType: 'application/json'
                };
                
            case 'csv':
                return this.exportDiagnosticCSV(report);
                
            case 'txt':
                return this.exportDiagnosticText(report);
                
            default:
                throw new Error(`Unsupported export format: ${format}`);
        }
    }

    /**
     * Export diagnostic data as CSV
     */
    exportDiagnosticCSV(report) {
        const headers = ['DTC Code', 'Description', 'Severity', 'System', 'Status', 'Detected At'];
        const rows = report.activeDTCs.map(dtc => [
            dtc.code,
            dtc.description,
            dtc.severity,
            dtc.system,
            dtc.status,
            dtc.detectedAt
        ]);
        
        const csvContent = [headers, ...rows]
            .map(row => row.map(field => `"${field}"`).join(','))
            .join('\n');
        
        return {
            filename: `diagnostic_dtcs_${Date.now()}.csv`,
            data: csvContent,
            mimeType: 'text/csv'
        };
    }

    /**
     * Export diagnostic data as text report
     */
    exportDiagnosticText(report) {
        const textReport = `
DIAGNOSTIC TROUBLE CODE REPORT
==============================

Generated: ${report.generatedAt}
Vehicle: ${report.vehicleInfo.year} ${report.vehicleInfo.make} ${report.vehicleInfo.model}

SUMMARY
-------
Total DTCs: ${report.summary.totalDTCs}
Critical DTCs: ${report.summary.criticalDTCs}
High Priority DTCs: ${report.summary.highDTCs}
Medium Priority DTCs: ${report.summary.mediumDTCs}
MIL Status: ${report.summary.milStatus ? 'ON' : 'OFF'}
Monitors Ready: ${report.summary.monitorsReady}
Emissions Readiness: ${report.summary.emissionsReadiness}%
System Status: ${report.summary.systemStatus.toUpperCase()}

ACTIVE DIAGNOSTIC TROUBLE CODES
-------------------------------
${report.activeDTCs.length === 0 ? 'No active DTCs detected.' :
  report.activeDTCs.map(dtc => 
    `${dtc.code}: ${dtc.description}\n  Severity: ${dtc.severity}\n  System: ${dtc.system}\n  Detected: ${dtc.detectedAt}\n`
  ).join('\n')
}

MONITOR STATUS
--------------
${report.monitorStatus.map(monitor => 
  `${monitor.name}: ${monitor.status} (${monitor.enabled ? 'Enabled' : 'Disabled'})`
).join('\n')}

RECOMMENDATIONS
---------------
${report.recommendations.length === 0 ? 'No specific recommendations at this time.' :
  report.recommendations.map((rec, index) => 
    `${index + 1}. ${rec.action} (${rec.priority.toUpperCase()})\n   ${rec.description}\n   DTCs: ${rec.dtcs.join(', ') || 'None'}\n`
  ).join('\n')
}

Report generated by GaugeForge Diagnostic System v2.6.0
`;
        
        return {
            filename: `diagnostic_report_${Date.now()}.txt`,
            data: textReport,
            mimeType: 'text/plain'
        };
    }

    /**
     * Notify diagnostic event
     */
    notifyDiagnosticEvent(eventType, data) {
        if (typeof window !== 'undefined' && window.dispatchEvent) {
            window.dispatchEvent(new CustomEvent('gaugeforge:diagnostic', {
                detail: { eventType, data, timestamp: new Date().toISOString() }
            }));
        }
    }

    /**
     * Get current status
     */
    getStatus() {
        return {
            isScanning: this.isScanning,
            continuousMonitoring: this.activeScanTimer !== null,
            activeDTCs: this.activeDTCs.size,
            summary: this.getDiagnosticSummary()
        };
    }

    /**
     * Update configuration
     */
    updateConfiguration(config) {
        if (config.scanInterval) this.scanInterval = config.scanInterval;
        
        // Restart monitoring if interval changed
        if (this.activeScanTimer) {
            this.stopContinuousMonitoring();
            this.startContinuousMonitoring();
        }
    }
}

// Export for use in main application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { DiagnosticTroubleCodeSystem, MockOBDInterface };
} else if (typeof window !== 'undefined') {
    window.DiagnosticTroubleCodeSystem = DiagnosticTroubleCodeSystem;
    window.MockOBDInterface = MockOBDInterface;
}