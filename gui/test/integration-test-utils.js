/**
 * Integration Test Utilities
 * 
 * Provides comprehensive utilities for setting up and tearing down
 * test environments for integration testing.
 */

const fs = require('fs').promises;
const path = require('path');
const EventEmitter = require('events');

// Mock Electron for testing environment
jest.mock('electron', () => ({
    app: {
        whenReady: jest.fn().mockResolvedValue(),
        on: jest.fn(),
        quit: jest.fn(),
        getPath: jest.fn().mockReturnValue('/mock/path')
    },
    BrowserWindow: jest.fn(() => ({
        loadFile: jest.fn(),
        on: jest.fn(),
        webContents: {
            send: jest.fn(),
            on: jest.fn(),
            openDevTools: jest.fn()
        },
        show: jest.fn(),
        close: jest.fn(),
        isDestroyed: jest.fn().mockReturnValue(false),
        setTitle: jest.fn(),
        setMenuBarVisibility: jest.fn()
    })),
    ipcMain: {
        handle: jest.fn(),
        on: jest.fn(),
        removeAllListeners: jest.fn()
    },
    dialog: {
        showOpenDialog: jest.fn().mockResolvedValue({ 
            canceled: false, 
            filePaths: ['/test/config.yaml'] 
        }),
        showSaveDialog: jest.fn().mockResolvedValue({ 
            canceled: false, 
            filePath: '/test/config.yaml' 
        }),
        showErrorBox: jest.fn(),
        showMessageBox: jest.fn().mockResolvedValue({ response: 0 })
    },
    Menu: {
        setApplicationMenu: jest.fn(),
        buildFromTemplate: jest.fn().mockReturnValue({ popup: jest.fn() })
    },
    shell: {
        openExternal: jest.fn().mockResolvedValue()
    }
}));

// Mock Node.js modules
jest.mock('fs');
jest.mock('path');
jest.mock('os');
jest.mock('serialport');

const mockFs = require('fs');
const mockPath = require('path');
const mockOs = require('os');

/**
 * Test Environment Configuration
 */
const DEFAULT_TEST_CONFIG = {
    gauges: [
        {
            name: 'Engine RPM',
            pin_a1: 4, pin_a2: 5, pin_b1: 6, pin_b2: 7,
            pid: '010C',
            min: 0, max: 6000,
            formula: '((A*256)+B)/4'
        },
        {
            name: 'Vehicle Speed',
            pin_a1: 8, pin_a2: 9, pin_b1: 10, pin_b2: 11,
            pid: '010D',
            min: 0, max: 255,
            formula: 'A'
        },
        {
            name: 'Coolant Temperature',
            pin_a1: 12, pin_a2: 13, pin_b1: 14, pin_b2: 15,
            pid: '0105',
            min: -40, max: 215,
            formula: 'A-40'
        }
    ],
    settings: {
        updateInterval: 100,
        units: 'metric',
        theme: 'dark'
    }
};

const DEFAULT_PID_DATABASE = {
    modes: {
        '01': {
            name: 'Show current data',
            description: 'Request current powertrain diagnostic data',
            pids: {
                '0C': {
                    name: 'Engine speed',
                    description: 'Engine RPM',
                    formula: '((A*256)+B)/4',
                    unit: 'RPM',
                    min: 0,
                    max: 16383.75,
                    responseBytes: 2
                },
                '0D': {
                    name: 'Vehicle speed',
                    description: 'Vehicle speed sensor',
                    formula: 'A',
                    unit: 'km/h',
                    min: 0,
                    max: 255,
                    responseBytes: 1
                },
                '05': {
                    name: 'Engine coolant temperature',
                    description: 'Coolant temperature',
                    formula: 'A-40',
                    unit: '°C',
                    min: -40,
                    max: 215,
                    responseBytes: 1
                }
            }
        }
    }
};

/**
 * Mock Service Implementations
 */
class MockAuthenticationService extends EventEmitter {
    constructor() {
        super();
        this.users = new Map([
            ['testuser', { 
                password: 'testpass123', 
                role: 'user', 
                permissions: ['read'] 
            }],
            ['admin', { 
                password: 'adminpass123', 
                role: 'admin', 
                permissions: ['read', 'write', 'admin'] 
            }]
        ]);
        this.sessions = new Map();
    }

    async validateCredentials(username, password) {
        const user = this.users.get(username);
        return user && user.password === password;
    }

    generateToken(user) {
        const token = `mock_token_${Date.now()}_${Math.random()}`;
        this.sessions.set(token, {
            ...user,
            timestamp: Date.now()
        });
        return token;
    }

    async verifyToken(token) {
        const session = this.sessions.get(token);
        if (!session) return null;
        
        // Check if token is expired (1 hour)
        if (Date.now() - session.timestamp > 3600000) {
            this.sessions.delete(token);
            return null;
        }
        
        return session;
    }

    hasPermission(user, permission) {
        return user && user.permissions && user.permissions.includes(permission);
    }
}

class MockConfigManager extends EventEmitter {
    constructor() {
        super();
        this.currentConfig = { ...DEFAULT_TEST_CONFIG };
        this.templates = [
            {
                id: 'basic-3-gauge',
                name: 'Basic 3-Gauge Setup',
                description: 'Standard RPM, Speed, and Temperature gauges',
                type: 'basic',
                gaugeCount: 3,
                metadata: { difficulty: 'easy', estimatedTime: '30 minutes' }
            },
            {
                id: 'advanced-6-gauge',
                name: 'Advanced 6-Gauge Cluster',
                description: 'Complete gauge cluster with advanced features',
                type: 'advanced',
                gaugeCount: 6,
                metadata: { difficulty: 'hard', estimatedTime: '2 hours' }
            }
        ];
    }

    async loadConfig(filePath) {
        return { ...this.currentConfig };
    }

    async saveConfig(config, filePath) {
        const validation = this.validateConfig(config);
        if (!validation.isValid) {
            throw new Error(`Configuration validation failed: ${validation.errors.join(', ')}`);
        }
        
        this.currentConfig = { ...config };
        this.emit('configSaved', config);
        return true;
    }

    validateConfig(config) {
        const errors = [];
        const warnings = [];

        if (!config || typeof config !== 'object') {
            return { isValid: false, errors: ['Configuration must be an object'] };
        }

        if (!Array.isArray(config.gauges)) {
            errors.push('Gauges must be an array');
        } else {
            const usedPins = new Set();
            
            config.gauges.forEach((gauge, index) => {
                // Validate required fields
                if (!gauge.name) {
                    errors.push(`Gauge ${index}: Missing name`);
                }
                
                if (!gauge.pid) {
                    errors.push(`Gauge ${index}: Missing PID`);
                } else if (!/^[0-9A-F]{2,8}$/i.test(gauge.pid)) {
                    errors.push(`Gauge ${index}: Invalid PID format`);
                }

                // Validate pin assignments
                const pins = ['pin_a1', 'pin_a2', 'pin_b1', 'pin_b2'];
                pins.forEach(pinName => {
                    if (typeof gauge[pinName] !== 'number') {
                        errors.push(`Gauge ${index}: Missing or invalid ${pinName}`);
                    } else {
                        if (usedPins.has(gauge[pinName])) {
                            errors.push(`Gauge ${index}: Pin ${gauge[pinName]} already in use`);
                        }
                        usedPins.add(gauge[pinName]);
                    }
                });

                // Validate range values
                if (typeof gauge.min === 'number' && typeof gauge.max === 'number') {
                    if (gauge.min >= gauge.max) {
                        errors.push(`Gauge ${index}: Min value must be less than max value`);
                    }
                }

                // Add warnings for common issues
                if (!gauge.formula) {
                    warnings.push(`Gauge ${index}: No formula specified, using default`);
                }
            });
        }

        return {
            isValid: errors.length === 0,
            errors,
            warnings
        };
    }

    getAvailableTemplates() {
        return [...this.templates];
    }

    async getTemplate(templateId) {
        const template = this.templates.find(t => t.id === templateId);
        if (!template) {
            throw new Error(`Template not found: ${templateId}`);
        }
        return template;
    }
}

class MockDatabaseManager extends EventEmitter {
    constructor() {
        super();
        this.connected = false;
        this.data = new Map();
        this.transactions = [];
    }

    async connect() {
        this.connected = true;
        this.emit('connected');
        return true;
    }

    async disconnect() {
        this.connected = false;
        this.emit('disconnected');
        return true;
    }

    async query(sql, params = []) {
        if (!this.connected) {
            throw new Error('Database not connected');
        }

        // Mock query implementation
        if (sql.includes('SELECT')) {
            return [];
        } else if (sql.includes('INSERT')) {
            return { insertId: Math.floor(Math.random() * 1000) };
        } else if (sql.includes('UPDATE')) {
            return { affectedRows: 1 };
        } else if (sql.includes('DELETE')) {
            return { affectedRows: 1 };
        }

        return {};
    }

    async transaction(callback) {
        const transactionId = `tx_${Date.now()}`;
        this.transactions.push(transactionId);
        
        try {
            const result = await callback(this);
            this.transactions = this.transactions.filter(id => id !== transactionId);
            return result;
        } catch (error) {
            this.transactions = this.transactions.filter(id => id !== transactionId);
            throw error;
        }
    }
}

class MockOBDManager extends EventEmitter {
    constructor() {
        super();
        this.connected = false;
        this.adapter = null;
        this.protocol = 'ISO 15765-4 CAN (11 bit ID, 500 kbaud)';
        this.supportedPids = ['010C', '010D', '0105'];
        this.simulatedData = new Map([
            ['010C', () => Math.floor(Math.random() * 6000)], // RPM
            ['010D', () => Math.floor(Math.random() * 200)],  // Speed
            ['0105', () => Math.floor(Math.random() * 120) + 20] // Coolant temp
        ]);
    }

    async connect(port) {
        this.connected = true;
        this.adapter = `Mock ELM327 on ${port}`;
        this.emit('connected', { adapter: this.adapter, protocol: this.protocol });
        return true;
    }

    async disconnect() {
        this.connected = false;
        this.adapter = null;
        this.emit('disconnected');
        return true;
    }

    async queryPID(pid) {
        if (!this.connected) {
            throw new Error('OBD adapter not connected');
        }

        const generator = this.simulatedData.get(pid);
        if (!generator) {
            throw new Error(`Unsupported PID: ${pid}`);
        }

        const value = generator();
        const response = {
            pid,
            value,
            raw: `41 ${pid.slice(2)} ${value.toString(16).padStart(2, '0')}`,
            timestamp: Date.now()
        };

        this.emit('data', response);
        return response;
    }

    async getSupportedPids() {
        return [...this.supportedPids];
    }

    async getConnectionStatus() {
        return {
            connected: this.connected,
            adapter: this.adapter,
            protocol: this.protocol,
            quality: this.connected ? 'good' : 'disconnected'
        };
    }
}

/**
 * Test Environment Setup and Teardown
 */
async function setupTestEnvironment(options = {}) {
    const config = {
        apiServer: false,
        database: false,
        mockServices: true,
        obdManager: false,
        realTimeServer: false,
        ...options
    };

    const environment = {
        config,
        mocks: {},
        services: {},
        cleanup: []
    };

    // Setup filesystem mocks
    setupFileSystemMocks();

    // Setup mock services
    if (config.mockServices) {
        environment.services.authService = new MockAuthenticationService();
        environment.services.configManager = new MockConfigManager();
        environment.services.databaseManager = new MockDatabaseManager();
        environment.services.obdManager = new MockOBDManager();
    }

    // Setup API server if requested
    if (config.apiServer) {
        const GaugeForgeAPIServer = require('../api-server');
        environment.apiServer = new GaugeForgeAPIServer({
            port: 3001,
            jwtSecret: 'test-secret-key'
        });
        
        await environment.apiServer.start();
        environment.cleanup.push(() => environment.apiServer.stop());
    }

    // Setup database connection if requested
    if (config.database && environment.services.databaseManager) {
        await environment.services.databaseManager.connect();
        environment.cleanup.push(() => environment.services.databaseManager.disconnect());
    }

    // Setup OBD manager if requested
    if (config.obdManager && environment.services.obdManager) {
        await environment.services.obdManager.connect('/dev/mock-obd');
        environment.cleanup.push(() => environment.services.obdManager.disconnect());
    }

    return environment;
}

async function teardownTestEnvironment(environment) {
    if (!environment) return;

    // Execute cleanup functions in reverse order
    for (const cleanup of environment.cleanup.reverse()) {
        try {
            await cleanup();
        } catch (error) {
            console.warn('Cleanup error:', error.message);
        }
    }

    // Clear all mocks
    jest.clearAllMocks();
}

function setupFileSystemMocks() {
    // Setup common mock implementations
    mockOs.homedir.mockReturnValue('/mock/home');
    mockOs.platform.mockReturnValue('linux');
    mockOs.arch.mockReturnValue('x64');

    mockPath.join.mockImplementation((...args) => args.join('/'));
    mockPath.dirname.mockImplementation(p => p.split('/').slice(0, -1).join('/'));
    mockPath.basename.mockImplementation(p => p.split('/').pop());
    mockPath.extname.mockImplementation(p => {
        const parts = p.split('.');
        return parts.length > 1 ? '.' + parts.pop() : '';
    });
    mockPath.resolve.mockImplementation((...args) => '/' + args.join('/').replace(/\/+/g, '/'));

    mockFs.existsSync.mockReturnValue(true);
    mockFs.readFileSync.mockImplementation((filePath) => {
        if (filePath.includes('config.yaml') || filePath.includes('config.yml')) {
            return `
gauges:
  - name: Engine RPM
    pin_a1: 4
    pin_a2: 5
    pin_b1: 6
    pin_b2: 7
    pid: "010C"
    min: 0
    max: 6000
  - name: Vehicle Speed
    pin_a1: 8
    pin_a2: 9
    pin_b1: 10
    pin_b2: 11
    pid: "010D"
    min: 0
    max: 255
settings:
  updateInterval: 100
  units: metric
`;
        } else if (filePath.includes('pids.yaml') || filePath.includes('pids.yml')) {
            return `
modes:
  "01":
    name: "Show current data"
    description: "Request current powertrain diagnostic data"
    pids:
      "0C":
        name: "Engine speed"
        description: "Engine RPM"
        formula: "((A*256)+B)/4"
        unit: "RPM"
        min: 0
        max: 16383.75
        responseBytes: 2
      "0D":
        name: "Vehicle speed"
        description: "Vehicle speed sensor"
        formula: "A"
        unit: "km/h"
        min: 0
        max: 255
        responseBytes: 1
`;
        } else if (filePath.includes('settings.json')) {
            return JSON.stringify({
                theme: 'dark',
                language: 'en',
                lastConfigPath: '/test/config.yaml',
                windowBounds: { width: 1024, height: 768 },
                recentConfigs: ['/test/config.yaml']
            });
        }
        
        return '{}';
    });

    mockFs.writeFileSync.mockImplementation(() => {});
    mockFs.mkdirSync.mockImplementation(() => {});
    mockFs.unlinkSync.mockImplementation(() => {});
    mockFs.statSync.mockReturnValue({
        isFile: () => true,
        isDirectory: () => false,
        size: 1024,
        mtime: new Date()
    });
}

/**
 * Test Data Generators
 */
function generateTestConfiguration(options = {}) {
    const {
        gaugeCount = 3,
        includeInvalidGauges = false,
        includePinConflicts = false
    } = options;

    const gauges = [];
    let pinOffset = 4;

    for (let i = 0; i < gaugeCount; i++) {
        const gauge = {
            name: `Test Gauge ${i + 1}`,
            pin_a1: pinOffset,
            pin_a2: pinOffset + 1,
            pin_b1: pinOffset + 2,
            pin_b2: pinOffset + 3,
            pid: `01${(0x0C + i).toString(16).padStart(2, '0').toUpperCase()}`,
            min: 0,
            max: 1000 * (i + 1),
            formula: 'A'
        };

        if (includeInvalidGauges && i === gaugeCount - 1) {
            // Make last gauge invalid
            delete gauge.pin_a1;
            gauge.pid = 'INVALID';
        }

        if (includePinConflicts && i > 0) {
            // Create pin conflict with previous gauge
            gauge.pin_a1 = pinOffset - 2;
        }

        gauges.push(gauge);
        pinOffset += 4;
    }

    return {
        gauges,
        settings: {
            updateInterval: 100,
            units: 'metric',
            theme: 'dark'
        }
    };
}

function generateTestPIDDatabase(options = {}) {
    const { includeModes = ['01'], includeCustomPids = false } = options;
    
    const database = { modes: {} };

    if (includeModes.includes('01')) {
        database.modes['01'] = { ...DEFAULT_PID_DATABASE.modes['01'] };
    }

    if (includeCustomPids) {
        database.modes['CUSTOM'] = {
            name: 'Custom PIDs',
            description: 'User-defined custom PIDs',
            pids: {
                'CUST01': {
                    name: 'Custom Test PID',
                    description: 'Test custom PID',
                    formula: 'A*0.5',
                    unit: 'test_units',
                    min: 0,
                    max: 127,
                    responseBytes: 1
                }
            }
        };
    }

    return database;
}

/**
 * Assertion Helpers
 */
function expectValidAPIResponse(response, expectedStatus = 200) {
    expect(response.status).toBe(expectedStatus);
    expect(response.headers['content-type']).toMatch(/json/);
    expect(response.body).toHaveProperty('success');
    
    if (expectedStatus >= 400) {
        expect(response.body.success).toBe(false);
        expect(response.body).toHaveProperty('error');
        expect(response.body).toHaveProperty('code');
    } else {
        expect(response.body.success).toBe(true);
    }
}

function expectValidConfiguration(config) {
    expect(config).toMatchObject({
        gauges: expect.any(Array),
        settings: expect.any(Object)
    });

    config.gauges.forEach((gauge, index) => {
        expect(gauge, `Gauge ${index}`).toMatchObject({
            name: expect.any(String),
            pin_a1: expect.any(Number),
            pin_a2: expect.any(Number),
            pin_b1: expect.any(Number),
            pin_b2: expect.any(Number),
            pid: expect.stringMatching(/^[0-9A-F]{2,8}$/i)
        });
    });
}

function expectValidPIDDatabase(database) {
    expect(database).toHaveProperty('modes');
    expect(typeof database.modes).toBe('object');

    Object.entries(database.modes).forEach(([modeId, mode]) => {
        expect(mode).toMatchObject({
            name: expect.any(String),
            pids: expect.any(Object)
        });

        Object.entries(mode.pids).forEach(([pidId, pid]) => {
            expect(pid).toMatchObject({
                name: expect.any(String),
                formula: expect.any(String),
                unit: expect.any(String)
            });
        });
    });
}

/**
 * Performance Testing Utilities
 */
function createPerformanceTimer() {
    const start = process.hrtime.bigint();
    return {
        elapsed: () => Number(process.hrtime.bigint() - start) / 1000000, // ms
        elapsedSeconds: () => Number(process.hrtime.bigint() - start) / 1000000000 // seconds
    };
}

async function measureAsyncPerformance(fn, iterations = 1) {
    const times = [];
    
    for (let i = 0; i < iterations; i++) {
        const timer = createPerformanceTimer();
        await fn();
        times.push(timer.elapsed());
    }

    return {
        min: Math.min(...times),
        max: Math.max(...times),
        avg: times.reduce((sum, time) => sum + time, 0) / times.length,
        total: times.reduce((sum, time) => sum + time, 0),
        times
    };
}

module.exports = {
    // Environment setup
    setupTestEnvironment,
    teardownTestEnvironment,
    setupFileSystemMocks,

    // Mock services
    MockAuthenticationService,
    MockConfigManager,
    MockDatabaseManager,
    MockOBDManager,

    // Test data generators
    generateTestConfiguration,
    generateTestPIDDatabase,
    DEFAULT_TEST_CONFIG,
    DEFAULT_PID_DATABASE,

    // Assertion helpers
    expectValidAPIResponse,
    expectValidConfiguration,
    expectValidPIDDatabase,

    // Performance utilities
    createPerformanceTimer,
    measureAsyncPerformance,

    // Common test constants
    TEST_CONSTANTS: {
        ADMIN_TOKEN: 'admin_test_token',
        USER_TOKEN: 'user_test_token',
        INVALID_TOKEN: 'invalid_token',
        TEST_CONFIG_PATH: '/test/config.yaml',
        TEST_PID_DATABASE_PATH: '/test/pids.yaml'
    }
};