/**
 * Global Setup for E2E Tests
 * Prepares test environment and resources
 */

const fs = require('fs').promises;
const path = require('path');
const os = require('os');

async function globalSetup() {
    console.log('🚀 Starting E2E Test Environment Setup...');
    
    try {
        // Create test directories
        await createTestDirectories();
        
        // Setup test data
        await setupTestData();
        
        // Configure test environment
        await configureTestEnvironment();
        
        // Verify Electron availability
        await verifyElectronAvailability();
        
        // Setup performance monitoring
        await setupPerformanceMonitoring();
        
        console.log('✅ E2E Test Environment Setup Complete');
        
    } catch (error) {
        console.error('❌ E2E Test Environment Setup Failed:', error);
        throw error;
    }
}

async function createTestDirectories() {
    const testDirs = [
        'test-results',
        'test-results/screenshots',
        'test-results/videos',
        'test-results/traces',
        'test-results/performance',
        'test-results/accessibility',
        'test-results/coverage'
    ];
    
    for (const dir of testDirs) {
        const fullPath = path.join(__dirname, dir);
        try {
            await fs.mkdir(fullPath, { recursive: true });
            console.log(`📁 Created test directory: ${dir}`);
        } catch (error) {
            if (error.code !== 'EEXIST') {
                throw error;
            }
        }
    }
}

async function setupTestData() {
    const testDataDir = path.join(__dirname, 'test-results', 'test-data');
    await fs.mkdir(testDataDir, { recursive: true });
    
    // Create test configuration files
    const testConfigs = {
        'test-config-simple.yaml': `
general:
  projectName: "Simple Test Configuration"
  arduinoBoard: "nano"
  baudRate: 9600

gauges:
  - type: "tachometer"
    pid: "ENGINE_RPM"
    pins: [2, 3, 4, 5]
    range:
      min: 0
      max: 6000
      
  - type: "speedometer"
    pid: "VEHICLE_SPEED"
    pins: [6, 7, 8, 9]
    range:
      min: 0
      max: 120

obd:
  connectionType: "serial"
  serialPort: "auto"
  baudRate: 38400
  protocol: "ISO9141"
`,
        
        'test-config-complex.yaml': `
general:
  projectName: "Complex Test Configuration"
  arduinoBoard: "mega"
  baudRate: 115200

gauges:
  - type: "tachometer"
    pid: "ENGINE_RPM"
    pins: [2, 3, 4, 5]
    range:
      min: 0
      max: 8000
      
  - type: "speedometer"  
    pid: "VEHICLE_SPEED"
    pins: [6, 7, 8, 9]
    range:
      min: 0
      max: 200
      
  - type: "temperature"
    pid: "ENGINE_COOLANT_TEMP"
    pins: [10, 11, 12, 13]
    range:
      min: 60
      max: 120
      
  - type: "pressure"
    pid: "INTAKE_PRESSURE"  
    pins: [14, 15, 16, 17]
    range:
      min: 0
      max: 30

calculatedPids:
  - name: "Power_Estimate"
    formula: "(ENGINE_RPM * THROTTLE_POS) / 100"
    unit: "HP"
    
  - name: "Efficiency"
    formula: "VEHICLE_SPEED / (ENGINE_RPM / 1000)"
    unit: "ratio"

alerts:
  - name: "High_Temperature"
    condition: "ENGINE_COOLANT_TEMP > 110"
    severity: "critical"
    
  - name: "Over_Rev"
    condition: "ENGINE_RPM > 7500"
    severity: "warning"

obd:
  connectionType: "bluetooth"
  baudRate: 38400
  protocol: "CAN"
  timeout: 5000
`,
        
        'test-config-invalid.yaml': `
general:
  projectName: "Invalid Test Configuration"
  # Missing required fields
  
gauges:
  - type: "tachometer"
    # Missing required fields
    pins: ["invalid", "pins"]
    
  - type: "unknown_type"
    pid: "INVALID_PID"
    pins: [999, 999, 999, 999]  # Invalid pin numbers
`
    };
    
    for (const [filename, content] of Object.entries(testConfigs)) {
        const filePath = path.join(testDataDir, filename);
        await fs.writeFile(filePath, content.trim());
        console.log(`📝 Created test config: ${filename}`);
    }
}

async function configureTestEnvironment() {
    // Set environment variables for testing
    process.env.NODE_ENV = 'test';
    process.env.ELECTRON_IS_DEV = '0';
    process.env.PLAYWRIGHT_TEST = '1';
    process.env.E2E_TEST_TIMEOUT = '30000';
    
    // Platform-specific configuration
    const platform = os.platform();
    process.env.TEST_PLATFORM = platform;
    
    if (platform === 'win32') {
        process.env.TEST_SERIAL_PORTS = 'COM1,COM3,COM8';
    } else if (platform === 'darwin') {
        process.env.TEST_SERIAL_PORTS = '/dev/tty.usbserial,/dev/tty.Bluetooth';
    } else {
        process.env.TEST_SERIAL_PORTS = '/dev/ttyUSB0,/dev/ttyACM0';
    }
    
    console.log(`⚙️  Configured test environment for ${platform}`);
}

async function verifyElectronAvailability() {
    try {
        const electronPath = require('electron');
        const stats = await fs.stat(electronPath);
        
        if (stats.isFile()) {
            console.log('⚡ Electron binary verified');
        } else {
            throw new Error('Electron binary not found');
        }
    } catch (error) {
        console.error('❌ Electron verification failed:', error.message);
        throw new Error('Electron is required for E2E tests');
    }
}

async function setupPerformanceMonitoring() {
    // Create performance monitoring configuration
    const performanceConfig = {
        metrics: {
            memory: {
                enabled: true,
                threshold: 200 * 1024 * 1024, // 200MB
                interval: 5000 // 5 seconds
            },
            cpu: {
                enabled: true,
                threshold: 80, // 80% CPU usage
                interval: 2000 // 2 seconds
            },
            network: {
                enabled: false // Not applicable for desktop app
            }
        },
        
        reporting: {
            enabled: true,
            outputDir: 'test-results/performance',
            format: 'json',
            includeTimeline: true
        },
        
        alerts: {
            memoryLeak: {
                enabled: true,
                threshold: 50, // 50MB growth
                timeWindow: 60000 // 1 minute
            },
            slowOperation: {
                enabled: true,
                threshold: 5000, // 5 seconds
                operations: ['config_load', 'data_update', 'ui_navigation']
            }
        }
    };
    
    const configPath = path.join(__dirname, 'test-results', 'performance-config.json');
    await fs.writeFile(configPath, JSON.stringify(performanceConfig, null, 2));
    
    console.log('📊 Performance monitoring configured');
}

// Export for use by Playwright
module.exports = globalSetup;