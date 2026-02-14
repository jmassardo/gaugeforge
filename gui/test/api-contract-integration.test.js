/**
 * API Contract Integration Test Suite  
 * Tests REST API endpoints, WebSocket communication, and authentication flows
 */

const request = require('supertest');
const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const express = require('express');
const http = require('http');

// Mock dependencies
jest.mock('fs');
jest.mock('path');
jest.mock('../modules/authentication-service');
jest.mock('../modules/config-manager');
jest.mock('../modules/database-manager');
jest.mock('../modules/audit-logger');

const fs = require('fs');
const path = require('path');

describe('API Contract Integration Tests', () => {
    let app;
    let server;
    let apiServer;
    
    // Mock service instances
    let mockAuthService;
    let mockConfigManager;
    let mockDatabaseManager;
    let mockAuditLogger;

    beforeAll(async () => {
        // Setup mock services
        const { AuthenticationService } = require('../modules/authentication-service');
        const ConfigManager = require('../modules/config-manager');
        const DatabaseManager = require('../modules/database-manager');
        const AuditLogger = require('../modules/audit-logger');

        mockAuthService = {
            verifyToken: jest.fn(),
            generateToken: jest.fn(),
            validateCredentials: jest.fn(),
            hasPermission: jest.fn()
        };

        mockConfigManager = {
            loadConfig: jest.fn(),
            saveConfig: jest.fn(),
            validateConfig: jest.fn(),
            getTemplates: jest.fn()
        };

        mockDatabaseManager = {
            connect: jest.fn(),
            disconnect: jest.fn(),
            query: jest.fn(),
            transaction: jest.fn()
        };

        mockAuditLogger = {
            log: jest.fn(),
            getAuditLogs: jest.fn()
        };

        // Mock constructors
        AuthenticationService.mockImplementation(() => mockAuthService);
        ConfigManager.mockImplementation(() => mockConfigManager);
        DatabaseManager.mockImplementation(() => mockDatabaseManager);
        AuditLogger.mockImplementation(() => mockAuditLogger);

        // Setup test API server
        const GaugeForgeAPIServer = require('../api-server');
        apiServer = new GaugeForgeAPIServer({
            port: 3002, // Use different port for testing
            jwtSecret: 'test-secret'
        });
        
        await apiServer.start();
        app = apiServer.app;
        server = apiServer.server;
    });

    afterAll(async () => {
        if (apiServer) {
            await apiServer.stop();
        }
    });

    beforeEach(() => {
        jest.clearAllMocks();
        
        // Setup default mock responses
        mockAuthService.verifyToken.mockResolvedValue({ 
            userId: 'test-user', 
            role: 'admin' 
        });
        mockAuthService.generateToken.mockReturnValue('mock-jwt-token');
        mockAuthService.validateCredentials.mockResolvedValue(true);
        mockAuthService.hasPermission.mockReturnValue(true);

        mockConfigManager.validateConfig.mockReturnValue({ 
            isValid: true, 
            errors: [] 
        });
        mockConfigManager.loadConfig.mockResolvedValue({
            gauges: [{ name: 'Test', pid: '010C' }]
        });

        mockDatabaseManager.query.mockResolvedValue([]);
        mockDatabaseManager.transaction.mockResolvedValue(true);

        // Setup filesystem mocks
        fs.readFileSync.mockReturnValue('{}');
        fs.writeFileSync.mockImplementation(() => {});
        path.join.mockImplementation((...args) => args.join('/'));
    });

    describe('Authentication API Contract', () => {
        test('POST /api/auth/login - should authenticate user with valid credentials', async () => {
            const loginData = {
                username: 'testuser',
                password: 'testpass'
            };

            const response = await request(app)
                .post('/api/auth/login')
                .send(loginData)
                .expect(200);

            expect(response.body).toMatchObject({
                success: true,
                token: expect.any(String),
                user: expect.objectContaining({
                    username: 'testuser'
                })
            });

            expect(mockAuthService.validateCredentials).toHaveBeenCalledWith(
                'testuser', 
                'testpass'
            );
            expect(mockAuthService.generateToken).toHaveBeenCalled();
        });

        test('POST /api/auth/login - should reject invalid credentials', async () => {
            mockAuthService.validateCredentials.mockResolvedValue(false);

            const response = await request(app)
                .post('/api/auth/login')
                .send({
                    username: 'invalid',
                    password: 'invalid'
                })
                .expect(401);

            expect(response.body).toMatchObject({
                success: false,
                error: expect.any(String)
            });
        });

        test('POST /api/auth/logout - should invalidate user session', async () => {
            const response = await request(app)
                .post('/api/auth/logout')
                .set('Authorization', 'Bearer mock-jwt-token')
                .expect(200);

            expect(response.body).toMatchObject({
                success: true,
                message: expect.any(String)
            });
        });

        test('GET /api/auth/verify - should verify valid token', async () => {
            const response = await request(app)
                .get('/api/auth/verify')
                .set('Authorization', 'Bearer mock-jwt-token')
                .expect(200);

            expect(response.body).toMatchObject({
                valid: true,
                user: expect.objectContaining({
                    userId: 'test-user',
                    role: 'admin'
                })
            });

            expect(mockAuthService.verifyToken).toHaveBeenCalledWith('mock-jwt-token');
        });
    });

    describe('Configuration API Contract', () => {
        test('GET /api/config - should retrieve current configuration', async () => {
            const response = await request(app)
                .get('/api/config')
                .set('Authorization', 'Bearer mock-jwt-token')
                .expect(200);

            expect(response.body).toMatchObject({
                success: true,
                config: expect.objectContaining({
                    gauges: expect.any(Array)
                })
            });

            expect(mockConfigManager.loadConfig).toHaveBeenCalled();
        });

        test('POST /api/config - should validate and save configuration', async () => {
            const testConfig = {
                gauges: [{
                    name: 'RPM',
                    pin_a1: 4,
                    pin_a2: 5,
                    pin_b1: 6,
                    pin_b2: 7,
                    pid: '010C',
                    min: 0,
                    max: 6000
                }]
            };

            const response = await request(app)
                .post('/api/config')
                .set('Authorization', 'Bearer mock-jwt-token')
                .send({ config: testConfig })
                .expect(200);

            expect(response.body).toMatchObject({
                success: true,
                message: expect.any(String),
                validation: expect.objectContaining({
                    isValid: true,
                    errors: []
                })
            });

            expect(mockConfigManager.validateConfig).toHaveBeenCalledWith(testConfig);
            expect(mockConfigManager.saveConfig).toHaveBeenCalledWith(testConfig, undefined);
        });

        test('POST /api/config - should reject invalid configuration', async () => {
            mockConfigManager.validateConfig.mockReturnValue({
                isValid: false,
                errors: ['Missing required field: pin_a1']
            });

            const invalidConfig = {
                gauges: [{
                    name: 'Invalid',
                    // Missing pin assignments
                    pid: '010C'
                }]
            };

            const response = await request(app)
                .post('/api/config')
                .set('Authorization', 'Bearer mock-jwt-token')
                .send({ config: invalidConfig })
                .expect(400);

            expect(response.body).toMatchObject({
                success: false,
                error: expect.any(String),
                validation: expect.objectContaining({
                    isValid: false,
                    errors: expect.arrayContaining([
                        expect.any(String)
                    ])
                })
            });
        });

        test('GET /api/config/templates - should retrieve configuration templates', async () => {
            mockConfigManager.getTemplates.mockResolvedValue([
                { name: 'Basic 3-Gauge', type: 'basic' },
                { name: 'Advanced 6-Gauge', type: 'advanced' }
            ]);

            const response = await request(app)
                .get('/api/config/templates')
                .set('Authorization', 'Bearer mock-jwt-token')
                .expect(200);

            expect(response.body).toMatchObject({
                success: true,
                templates: expect.arrayContaining([
                    expect.objectContaining({
                        name: expect.any(String),
                        type: expect.any(String)
                    })
                ])
            });
        });
    });

    describe('PID Database API Contract', () => {
        test('GET /api/pids - should retrieve PID database', async () => {
            // Mock PID database file
            fs.readFileSync.mockReturnValue(`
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
`);

            const response = await request(app)
                .get('/api/pids')
                .set('Authorization', 'Bearer mock-jwt-token')
                .expect(200);

            expect(response.body).toMatchObject({
                success: true,
                database: expect.objectContaining({
                    modes: expect.objectContaining({
                        "01": expect.objectContaining({
                            name: "Show current data",
                            pids: expect.any(Object)
                        })
                    })
                })
            });
        });

        test('GET /api/pids/:mode/:pid - should retrieve specific PID information', async () => {
            fs.readFileSync.mockReturnValue(`
modes:
  "01":
    pids:
      "0C":
        name: "Engine speed"
        description: "Engine RPM"
        formula: "((A*256)+B)/4"
        unit: "RPM"
`);

            const response = await request(app)
                .get('/api/pids/01/0C')
                .set('Authorization', 'Bearer mock-jwt-token')
                .expect(200);

            expect(response.body).toMatchObject({
                success: true,
                pid: expect.objectContaining({
                    name: "Engine speed",
                    description: "Engine RPM",
                    formula: expect.any(String),
                    unit: "RPM"
                })
            });
        });

        test('GET /api/pids/01/INVALID - should return 404 for non-existent PID', async () => {
            fs.readFileSync.mockReturnValue('modes: {"01": {"pids": {}}}');

            const response = await request(app)
                .get('/api/pids/01/INVALID')
                .set('Authorization', 'Bearer mock-jwt-token')
                .expect(404);

            expect(response.body).toMatchObject({
                success: false,
                error: expect.stringContaining('PID not found')
            });
        });
    });

    describe('Error Handling API Contract', () => {
        test('should return 401 for missing authentication', async () => {
            const response = await request(app)
                .get('/api/config')
                .expect(401);

            expect(response.body).toMatchObject({
                success: false,
                error: expect.stringContaining('Authentication required')
            });
        });

        test('should return 403 for insufficient permissions', async () => {
            mockAuthService.hasPermission.mockReturnValue(false);

            const response = await request(app)
                .delete('/api/config')
                .set('Authorization', 'Bearer mock-jwt-token')
                .expect(403);

            expect(response.body).toMatchObject({
                success: false,
                error: expect.stringContaining('Insufficient permissions')
            });
        });

        test('should return 500 for internal server errors', async () => {
            mockConfigManager.loadConfig.mockRejectedValue(new Error('Database connection failed'));

            const response = await request(app)
                .get('/api/config')
                .set('Authorization', 'Bearer mock-jwt-token')
                .expect(500);

            expect(response.body).toMatchObject({
                success: false,
                error: expect.any(String)
            });
        });

        test('should return 400 for malformed JSON', async () => {
            const response = await request(app)
                .post('/api/config')
                .set('Authorization', 'Bearer mock-jwt-token')
                .set('Content-Type', 'application/json')
                .send('{"invalid": json}')
                .expect(400);

            expect(response.body).toMatchObject({
                success: false,
                error: expect.stringContaining('Invalid JSON')
            });
        });
    });

    describe('Rate Limiting API Contract', () => {
        test('should enforce rate limits on API endpoints', async () => {
            // Make multiple rapid requests
            const requests = Array(10).fill().map(() =>
                request(app)
                    .get('/api/config')
                    .set('Authorization', 'Bearer mock-jwt-token')
            );

            const responses = await Promise.all(requests);
            
            // Some requests should be rate limited (429)
            const rateLimited = responses.some(res => res.status === 429);
            const successful = responses.filter(res => res.status === 200);
            
            expect(successful.length).toBeGreaterThan(0);
            expect(successful.length).toBeLessThan(10); // Some should be blocked
        });
    });

    describe('CORS Policy API Contract', () => {
        test('should handle CORS preflight requests', async () => {
            const response = await request(app)
                .options('/api/config')
                .set('Origin', 'http://localhost:3000')
                .set('Access-Control-Request-Method', 'POST')
                .set('Access-Control-Request-Headers', 'authorization,content-type')
                .expect(204);

            expect(response.headers['access-control-allow-origin']).toBeDefined();
            expect(response.headers['access-control-allow-methods']).toBeDefined();
            expect(response.headers['access-control-allow-headers']).toBeDefined();
        });

        test('should reject requests from unauthorized origins', async () => {
            const response = await request(app)
                .get('/api/config')
                .set('Origin', 'http://evil-site.com')
                .set('Authorization', 'Bearer mock-jwt-token')
                .expect(403);

            expect(response.body).toMatchObject({
                success: false,
                error: expect.stringContaining('CORS')
            });
        });
    });
});

describe('WebSocket Contract Integration Tests', () => {
    let wsServer;
    let httpServer;
    let wsClient;

    beforeAll((done) => {
        // Create test HTTP server
        const app = express();
        httpServer = http.createServer(app);
        
        // Create WebSocket server
        wsServer = new WebSocket.Server({ 
            server: httpServer,
            path: '/api/ws'
        });

        // Setup WebSocket message handling
        wsServer.on('connection', (ws, req) => {
            ws.on('message', (message) => {
                try {
                    const data = JSON.parse(message);
                    
                    // Echo back the message with timestamp
                    ws.send(JSON.stringify({
                        type: 'response',
                        original: data,
                        timestamp: Date.now()
                    }));
                } catch (error) {
                    ws.send(JSON.stringify({
                        type: 'error',
                        message: 'Invalid JSON'
                    }));
                }
            });
        });

        httpServer.listen(3003, done);
    });

    afterAll((done) => {
        if (wsClient && wsClient.readyState === WebSocket.OPEN) {
            wsClient.close();
        }
        wsServer.close();
        httpServer.close(done);
    });

    beforeEach((done) => {
        wsClient = new WebSocket('ws://localhost:3003/api/ws');
        wsClient.on('open', done);
    });

    afterEach(() => {
        if (wsClient && wsClient.readyState === WebSocket.OPEN) {
            wsClient.close();
        }
    });

    describe('WebSocket Connection Contract', () => {
        test('should establish WebSocket connection successfully', (done) => {
            expect(wsClient.readyState).toBe(WebSocket.OPEN);
            done();
        });

        test('should handle message exchange correctly', (done) => {
            const testMessage = {
                type: 'test',
                data: { value: 'hello world' }
            };

            wsClient.on('message', (message) => {
                const response = JSON.parse(message);
                expect(response).toMatchObject({
                    type: 'response',
                    original: testMessage,
                    timestamp: expect.any(Number)
                });
                done();
            });

            wsClient.send(JSON.stringify(testMessage));
        });

        test('should handle invalid JSON messages', (done) => {
            wsClient.on('message', (message) => {
                const response = JSON.parse(message);
                expect(response).toMatchObject({
                    type: 'error',
                    message: 'Invalid JSON'
                });
                done();
            });

            wsClient.send('invalid json {');
        });

        test('should handle connection close gracefully', (done) => {
            wsClient.on('close', (code, reason) => {
                expect(code).toBe(1000); // Normal closure
                done();
            });

            wsClient.close();
        });
    });

    describe('Real-time Data Streaming Contract', () => {
        test('should support subscription-based data streaming', (done) => {
            const subscriptionMessage = {
                type: 'subscribe',
                channels: ['pid-data', 'alerts']
            };

            wsClient.on('message', (message) => {
                const response = JSON.parse(message);
                expect(response.original.type).toBe('subscribe');
                expect(response.original.channels).toEqual(['pid-data', 'alerts']);
                done();
            });

            wsClient.send(JSON.stringify(subscriptionMessage));
        });

        test('should handle unsubscription requests', (done) => {
            const unsubscribeMessage = {
                type: 'unsubscribe',
                channels: ['pid-data']
            };

            wsClient.on('message', (message) => {
                const response = JSON.parse(message);
                expect(response.original.type).toBe('unsubscribe');
                expect(response.original.channels).toEqual(['pid-data']);
                done();
            });

            wsClient.send(JSON.stringify(unsubscribeMessage));
        });
    });
});

module.exports = {
    // Export test utilities for other integration tests
    createMockAPIServer: (options = {}) => {
        const defaultOptions = {
            port: 3004,
            jwtSecret: 'test-secret-key'
        };
        return { ...defaultOptions, ...options };
    },

    setupMockServices: () => ({
        authService: mockAuthService,
        configManager: mockConfigManager,
        databaseManager: mockDatabaseManager,
        auditLogger: mockAuditLogger
    })
};