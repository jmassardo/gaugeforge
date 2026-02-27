/**
 * Comprehensive API Contract Integration Test Suite
 * 
 * This test suite provides complete coverage for all GaugeForge API endpoints,
 * WebSocket communication, authentication flows, and error handling scenarios.
 * 
 * Focus Areas:
 * - REST API endpoint validation
 * - WebSocket real-time communication
 * - Authentication and authorization flows
 * - Error handling and edge cases
 * - Performance and security testing
 */

const request = require('supertest');
const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const express = require('express');
const http = require('http');
const EventEmitter = require('events');

// Import test utilities
const { setupTestEnvironment, teardownTestEnvironment } = require('./integration-test-utils');

describe('API Contract Integration Test Suite', () => {
    let app;
    let server;
    let apiServer;
    let testEnvironment;
    
    // Authentication tokens for testing
    let adminToken;
    let userToken;
    let invalidToken;

    beforeAll(async () => {
        // Setup comprehensive test environment
        testEnvironment = await setupTestEnvironment({
            apiServer: true,
            database: true,
            mockServices: true
        });
        
        apiServer = testEnvironment.apiServer;
        app = apiServer.app;
        server = apiServer.server;
        
        // Generate test authentication tokens
        adminToken = jwt.sign(
            { userId: 'admin-user', role: 'admin', permissions: ['read', 'write', 'admin'] },
            process.env.JWT_SECRET || 'test-secret',
            { expiresIn: '1h' }
        );
        
        userToken = jwt.sign(
            { userId: 'regular-user', role: 'user', permissions: ['read'] },
            process.env.JWT_SECRET || 'test-secret',
            { expiresIn: '1h' }
        );
        
        invalidToken = 'invalid.jwt.token';
    });

    afterAll(async () => {
        if (testEnvironment) {
            await teardownTestEnvironment(testEnvironment);
        }
    });

    describe('Authentication API Contract', () => {
        describe('POST /api/auth/login', () => {
            test('should authenticate user with valid credentials', async () => {
                const response = await request(app)
                    .post('/api/auth/login')
                    .send({
                        username: 'testuser',
                        password: 'testpass123'
                    })
                    .expect('Content-Type', /json/)
                    .expect(200);

                expect(response.body).toMatchObject({
                    success: true,
                    token: expect.stringMatching(/^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/),
                    user: {
                        username: 'testuser',
                        role: expect.any(String),
                        permissions: expect.any(Array)
                    },
                    expiresIn: expect.any(Number)
                });
                
                // Verify token is valid JWT
                expect(() => jwt.decode(response.body.token)).not.toThrow();
            });

            test('should reject invalid credentials', async () => {
                const response = await request(app)
                    .post('/api/auth/login')
                    .send({
                        username: 'invaliduser',
                        password: 'wrongpass'
                    })
                    .expect('Content-Type', /json/)
                    .expect(401);

                expect(response.body).toMatchObject({
                    success: false,
                    error: 'Invalid credentials',
                    code: 'AUTH_INVALID_CREDENTIALS'
                });
            });

            test('should validate required fields', async () => {
                const response = await request(app)
                    .post('/api/auth/login')
                    .send({
                        username: 'testuser'
                        // Missing password
                    })
                    .expect('Content-Type', /json/)
                    .expect(400);

                expect(response.body).toMatchObject({
                    success: false,
                    error: 'Missing required fields',
                    code: 'VALIDATION_ERROR',
                    details: expect.objectContaining({
                        missing: expect.arrayContaining(['password'])
                    })
                });
            });

            test('should handle rate limiting', async () => {
                // Make multiple rapid login attempts
                const attempts = Array(10).fill().map(() =>
                    request(app)
                        .post('/api/auth/login')
                        .send({
                            username: 'testuser',
                            password: 'wrongpass'
                        })
                );

                const responses = await Promise.all(attempts);
                const rateLimited = responses.some(res => res.status === 429);
                
                expect(rateLimited).toBe(true);
            });
        });

        describe('POST /api/auth/logout', () => {
            test('should logout authenticated user', async () => {
                const response = await request(app)
                    .post('/api/auth/logout')
                    .set('Authorization', `Bearer ${userToken}`)
                    .expect('Content-Type', /json/)
                    .expect(200);

                expect(response.body).toMatchObject({
                    success: true,
                    message: 'Successfully logged out'
                });
            });

            test('should require authentication', async () => {
                const response = await request(app)
                    .post('/api/auth/logout')
                    .expect('Content-Type', /json/)
                    .expect(401);

                expect(response.body).toMatchObject({
                    success: false,
                    error: 'Authentication required',
                    code: 'AUTH_TOKEN_MISSING'
                });
            });
        });

        describe('GET /api/auth/verify', () => {
            test('should verify valid token', async () => {
                const response = await request(app)
                    .get('/api/auth/verify')
                    .set('Authorization', `Bearer ${adminToken}`)
                    .expect('Content-Type', /json/)
                    .expect(200);

                expect(response.body).toMatchObject({
                    valid: true,
                    user: {
                        userId: 'admin-user',
                        role: 'admin',
                        permissions: expect.arrayContaining(['read', 'write', 'admin'])
                    },
                    expiresAt: expect.any(Number)
                });
            });

            test('should reject invalid token', async () => {
                const response = await request(app)
                    .get('/api/auth/verify')
                    .set('Authorization', `Bearer ${invalidToken}`)
                    .expect('Content-Type', /json/)
                    .expect(401);

                expect(response.body).toMatchObject({
                    valid: false,
                    error: 'Invalid token',
                    code: 'AUTH_TOKEN_INVALID'
                });
            });
        });
    });

    describe('Configuration API Contract', () => {
        describe('GET /api/config', () => {
            test('should retrieve current configuration', async () => {
                const response = await request(app)
                    .get('/api/config')
                    .set('Authorization', `Bearer ${userToken}`)
                    .expect('Content-Type', /json/)
                    .expect(200);

                expect(response.body).toMatchObject({
                    success: true,
                    config: {
                        gauges: expect.any(Array),
                        version: expect.any(String),
                        lastModified: expect.any(String)
                    },
                    metadata: {
                        totalGauges: expect.any(Number),
                        usedPins: expect.any(Array),
                        availablePins: expect.any(Array)
                    }
                });
            });

            test('should handle empty configuration', async () => {
                // Mock empty configuration scenario
                const response = await request(app)
                    .get('/api/config?template=empty')
                    .set('Authorization', `Bearer ${userToken}`)
                    .expect('Content-Type', /json/)
                    .expect(200);

                expect(response.body.config.gauges).toEqual([]);
            });
        });

        describe('POST /api/config', () => {
            test('should save valid configuration', async () => {
                const validConfig = {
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
                        }
                    ],
                    settings: {
                        updateInterval: 100,
                        units: 'metric'
                    }
                };

                const response = await request(app)
                    .post('/api/config')
                    .set('Authorization', `Bearer ${adminToken}`)
                    .send({ config: validConfig })
                    .expect('Content-Type', /json/)
                    .expect(200);

                expect(response.body).toMatchObject({
                    success: true,
                    message: 'Configuration saved successfully',
                    validation: {
                        isValid: true,
                        errors: [],
                        warnings: expect.any(Array)
                    },
                    config: {
                        id: expect.any(String),
                        version: expect.any(String),
                        savedAt: expect.any(String)
                    }
                });
            });

            test('should reject invalid configuration with detailed errors', async () => {
                const invalidConfig = {
                    gauges: [
                        {
                            name: 'Invalid Gauge',
                            // Missing required pin assignments
                            pid: 'INVALID_PID',
                            min: 'not-a-number',
                            max: -100 // Invalid max < min
                        }
                    ]
                };

                const response = await request(app)
                    .post('/api/config')
                    .set('Authorization', `Bearer ${adminToken}`)
                    .send({ config: invalidConfig })
                    .expect('Content-Type', /json/)
                    .expect(400);

                expect(response.body).toMatchObject({
                    success: false,
                    error: 'Configuration validation failed',
                    code: 'CONFIG_VALIDATION_ERROR',
                    validation: {
                        isValid: false,
                        errors: expect.arrayContaining([
                            expect.objectContaining({
                                field: expect.any(String),
                                message: expect.any(String),
                                code: expect.any(String)
                            })
                        ])
                    }
                });
            });

            test('should detect pin conflicts', async () => {
                const configWithConflicts = {
                    gauges: [
                        {
                            name: 'Gauge 1',
                            pin_a1: 4, pin_a2: 5, pin_b1: 6, pin_b2: 7,
                            pid: '010C'
                        },
                        {
                            name: 'Gauge 2',
                            pin_a1: 6, pin_a2: 7, pin_b1: 8, pin_b2: 9, // Pin conflict
                            pid: '010D'
                        }
                    ]
                };

                const response = await request(app)
                    .post('/api/config')
                    .set('Authorization', `Bearer ${adminToken}`)
                    .send({ config: configWithConflicts })
                    .expect('Content-Type', /json/)
                    .expect(400);

                expect(response.body.validation.errors).toContainEqual(
                    expect.objectContaining({
                        code: 'PIN_CONFLICT',
                        message: expect.stringContaining('Pin conflict detected'),
                        details: expect.objectContaining({
                            conflictingPins: expect.arrayContaining([6, 7]),
                            gauges: expect.arrayContaining(['Gauge 1', 'Gauge 2'])
                        })
                    })
                );
            });

            test('should require admin permissions for configuration changes', async () => {
                const response = await request(app)
                    .post('/api/config')
                    .set('Authorization', `Bearer ${userToken}`) // User token, not admin
                    .send({ config: { gauges: [] } })
                    .expect('Content-Type', /json/)
                    .expect(403);

                expect(response.body).toMatchObject({
                    success: false,
                    error: 'Insufficient permissions',
                    code: 'AUTH_INSUFFICIENT_PERMISSIONS',
                    required: ['write', 'admin'],
                    provided: ['read']
                });
            });
        });

        describe('GET /api/config/templates', () => {
            test('should retrieve available configuration templates', async () => {
                const response = await request(app)
                    .get('/api/config/templates')
                    .set('Authorization', `Bearer ${userToken}`)
                    .expect('Content-Type', /json/)
                    .expect(200);

                expect(response.body).toMatchObject({
                    success: true,
                    templates: expect.arrayContaining([
                        expect.objectContaining({
                            id: expect.any(String),
                            name: expect.any(String),
                            description: expect.any(String),
                            type: expect.any(String),
                            gaugeCount: expect.any(Number),
                            metadata: expect.any(Object)
                        })
                    ]),
                    categories: expect.any(Array)
                });
            });

            test('should filter templates by category', async () => {
                const response = await request(app)
                    .get('/api/config/templates?category=basic')
                    .set('Authorization', `Bearer ${userToken}`)
                    .expect('Content-Type', /json/)
                    .expect(200);

                response.body.templates.forEach(template => {
                    expect(template.type).toBe('basic');
                });
            });
        });

        describe('GET /api/config/validate', () => {
            test('should validate configuration without saving', async () => {
                const testConfig = {
                    gauges: [{
                        name: 'Test Gauge',
                        pin_a1: 2, pin_a2: 3, pin_b1: 4, pin_b2: 5,
                        pid: '010C'
                    }]
                };

                const response = await request(app)
                    .post('/api/config/validate')
                    .set('Authorization', `Bearer ${userToken}`)
                    .send({ config: testConfig })
                    .expect('Content-Type', /json/)
                    .expect(200);

                expect(response.body).toMatchObject({
                    success: true,
                    validation: {
                        isValid: true,
                        errors: [],
                        warnings: expect.any(Array),
                        suggestions: expect.any(Array)
                    },
                    analysis: {
                        pinUsage: expect.any(Object),
                        pidCount: expect.any(Number),
                        estimatedMemoryUsage: expect.any(Number)
                    }
                });
            });
        });
    });

    describe('PID Database API Contract', () => {
        describe('GET /api/pids', () => {
            test('should retrieve complete PID database', async () => {
                const response = await request(app)
                    .get('/api/pids')
                    .set('Authorization', `Bearer ${userToken}`)
                    .expect('Content-Type', /json/)
                    .expect(200);

                expect(response.body).toMatchObject({
                    success: true,
                    database: {
                        version: expect.any(String),
                        lastUpdated: expect.any(String),
                        modes: expect.any(Object)
                    },
                    statistics: {
                        totalPids: expect.any(Number),
                        supportedModes: expect.any(Array),
                        manufacturerSpecific: expect.any(Number)
                    }
                });

                // Verify PID structure
                Object.values(response.body.database.modes).forEach(mode => {
                    expect(mode).toMatchObject({
                        name: expect.any(String),
                        description: expect.any(String),
                        pids: expect.any(Object)
                    });
                });
            });

            test('should support pagination for large PID databases', async () => {
                const response = await request(app)
                    .get('/api/pids?page=1&limit=50')
                    .set('Authorization', `Bearer ${userToken}`)
                    .expect('Content-Type', /json/)
                    .expect(200);

                expect(response.body).toMatchObject({
                    success: true,
                    data: expect.any(Array),
                    pagination: {
                        page: 1,
                        limit: 50,
                        total: expect.any(Number),
                        pages: expect.any(Number)
                    }
                });
            });
        });

        describe('GET /api/pids/:mode/:pid', () => {
            test('should retrieve specific PID information', async () => {
                const response = await request(app)
                    .get('/api/pids/01/0C')
                    .set('Authorization', `Bearer ${userToken}`)
                    .expect('Content-Type', /json/)
                    .expect(200);

                expect(response.body).toMatchObject({
                    success: true,
                    pid: {
                        code: '010C',
                        name: expect.any(String),
                        description: expect.any(String),
                        formula: expect.any(String),
                        unit: expect.any(String),
                        min: expect.any(Number),
                        max: expect.any(Number),
                        responseBytes: expect.any(Number)
                    },
                    examples: expect.any(Array),
                    relatedPids: expect.any(Array)
                });
            });

            test('should return 404 for non-existent PID', async () => {
                const response = await request(app)
                    .get('/api/pids/01/ZZ')
                    .set('Authorization', `Bearer ${userToken}`)
                    .expect('Content-Type', /json/)
                    .expect(404);

                expect(response.body).toMatchObject({
                    success: false,
                    error: 'PID not found',
                    code: 'PID_NOT_FOUND',
                    details: {
                        mode: '01',
                        pid: 'ZZ'
                    }
                });
            });
        });

        describe('POST /api/pids/custom', () => {
            test('should create custom PID with admin permissions', async () => {
                const customPid = {
                    code: 'CUST01',
                    name: 'Custom Test PID',
                    description: 'Test custom PID creation',
                    formula: 'A*0.5',
                    unit: 'test_units',
                    min: 0,
                    max: 127,
                    responseBytes: 1
                };

                const response = await request(app)
                    .post('/api/pids/custom')
                    .set('Authorization', `Bearer ${adminToken}`)
                    .send({ pid: customPid })
                    .expect('Content-Type', /json/)
                    .expect(201);

                expect(response.body).toMatchObject({
                    success: true,
                    message: 'Custom PID created successfully',
                    pid: {
                        ...customPid,
                        id: expect.any(String),
                        createdAt: expect.any(String),
                        createdBy: 'admin-user'
                    }
                });
            });

            test('should reject custom PID creation without admin permissions', async () => {
                const response = await request(app)
                    .post('/api/pids/custom')
                    .set('Authorization', `Bearer ${userToken}`)
                    .send({ pid: { code: 'TEST' } })
                    .expect('Content-Type', /json/)
                    .expect(403);

                expect(response.body).toMatchObject({
                    success: false,
                    error: 'Insufficient permissions',
                    code: 'AUTH_INSUFFICIENT_PERMISSIONS'
                });
            });
        });
    });

    describe('Real-time Data API Contract', () => {
        describe('GET /api/realtime/status', () => {
            test('should provide real-time system status', async () => {
                const response = await request(app)
                    .get('/api/realtime/status')
                    .set('Authorization', `Bearer ${userToken}`)
                    .expect('Content-Type', /json/)
                    .expect(200);

                expect(response.body).toMatchObject({
                    success: true,
                    status: {
                        connected: expect.any(Boolean),
                        uptime: expect.any(Number),
                        activeConnections: expect.any(Number),
                        lastDataUpdate: expect.any(String)
                    },
                    obd: {
                        connected: expect.any(Boolean),
                        adapter: expect.any(String),
                        protocol: expect.any(String),
                        supportedPids: expect.any(Array)
                    },
                    gauges: expect.any(Array)
                });
            });
        });

        describe('POST /api/realtime/subscribe', () => {
            test('should create data subscription', async () => {
                const subscription = {
                    pids: ['010C', '010D'],
                    interval: 100,
                    format: 'json'
                };

                const response = await request(app)
                    .post('/api/realtime/subscribe')
                    .set('Authorization', `Bearer ${userToken}`)
                    .send(subscription)
                    .expect('Content-Type', /json/)
                    .expect(201);

                expect(response.body).toMatchObject({
                    success: true,
                    subscriptionId: expect.any(String),
                    pids: subscription.pids,
                    interval: subscription.interval,
                    websocketUrl: expect.stringMatching(/^wss?:\/\//),
                    expiresAt: expect.any(String)
                });
            });
        });
    });

    describe('Error Handling and Edge Cases', () => {
        test('should handle malformed JSON gracefully', async () => {
            const response = await request(app)
                .post('/api/config')
                .set('Authorization', `Bearer ${adminToken}`)
                .set('Content-Type', 'application/json')
                .send('{"invalid": json}')
                .expect('Content-Type', /json/)
                .expect(400);

            expect(response.body).toMatchObject({
                success: false,
                error: 'Invalid JSON',
                code: 'INVALID_JSON',
                details: expect.any(String)
            });
        });

        test('should enforce content-type requirements', async () => {
            const response = await request(app)
                .post('/api/config')
                .set('Authorization', `Bearer ${adminToken}`)
                .set('Content-Type', 'text/plain')
                .send('not json')
                .expect('Content-Type', /json/)
                .expect(415);

            expect(response.body).toMatchObject({
                success: false,
                error: 'Unsupported Media Type',
                code: 'UNSUPPORTED_MEDIA_TYPE',
                expected: 'application/json'
            });
        });

        test('should handle database connectivity issues', async () => {
            // This test would typically involve mocking database failures
            // For now, we'll test the error handling structure
            const response = await request(app)
                .get('/api/config?simulate_db_error=true')
                .set('Authorization', `Bearer ${userToken}`)
                .expect('Content-Type', /json/)
                .expect(500);

            expect(response.body).toMatchObject({
                success: false,
                error: expect.any(String),
                code: 'DATABASE_ERROR',
                retry: true,
                retryAfter: expect.any(Number)
            });
        });

        test('should handle concurrent request limits', async () => {
            const concurrentRequests = Array(50).fill().map((_, index) =>
                request(app)
                    .get(`/api/config?request_id=${index}`)
                    .set('Authorization', `Bearer ${userToken}`)
            );

            const responses = await Promise.allSettled(concurrentRequests);
            const successful = responses.filter(r => 
                r.status === 'fulfilled' && r.value.status === 200
            ).length;
            const rateLimited = responses.filter(r => 
                r.status === 'fulfilled' && r.value.status === 429
            ).length;

            expect(successful + rateLimited).toBe(50);
            expect(rateLimited).toBeGreaterThan(0); // Some should be rate limited
        });
    });

    describe('Security and Performance Testing', () => {
        test('should prevent SQL injection in query parameters', async () => {
            const maliciousQuery = "'; DROP TABLE configs; --";
            const response = await request(app)
                .get(`/api/config/templates?search=${encodeURIComponent(maliciousQuery)}`)
                .set('Authorization', `Bearer ${userToken}`)
                .expect('Content-Type', /json/);

            // Should not return server error, should handle safely
            expect([200, 400]).toContain(response.status);
            if (response.status === 400) {
                expect(response.body).toMatchObject({
                    success: false,
                    error: expect.any(String),
                    code: 'INVALID_QUERY_PARAMETER'
                });
            }
        });

        test('should enforce request size limits', async () => {
            const largePayload = {
                config: {
                    gauges: Array(10000).fill().map((_, i) => ({
                        name: `Gauge_${i}`,
                        pin_a1: i * 4, pin_a2: i * 4 + 1,
                        pin_b1: i * 4 + 2, pin_b2: i * 4 + 3,
                        pid: '010C'
                    }))
                }
            };

            const response = await request(app)
                .post('/api/config')
                .set('Authorization', `Bearer ${adminToken}`)
                .send(largePayload)
                .expect('Content-Type', /json/)
                .expect(413);

            expect(response.body).toMatchObject({
                success: false,
                error: 'Payload too large',
                code: 'PAYLOAD_TOO_LARGE',
                maxSize: expect.any(String)
            });
        });

        test('should include security headers', async () => {
            const response = await request(app)
                .get('/api/config')
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            expect(response.headers).toMatchObject({
                'x-content-type-options': 'nosniff',
                'x-frame-options': 'DENY',
                'x-xss-protection': '1; mode=block',
                'strict-transport-security': expect.any(String)
            });
        });
    });
});

// WebSocket Integration Tests
describe('WebSocket Real-time Communication Contract', () => {
    let wsServer;
    let httpServer; 
    let wsClient;
    let testPort;

    beforeAll(async () => {
        testPort = 3005;
        
        const app = express();
        httpServer = http.createServer(app);
        
        wsServer = new WebSocket.Server({
            server: httpServer,
            path: '/api/ws',
            verifyClient: (info) => {
                // Simple auth verification for testing
                const token = info.req.url.includes('token=') ? 
                    info.req.url.split('token=')[1] : null;
                return token === 'valid_test_token';
            }
        });

        wsServer.on('connection', (ws, req) => {
            ws.on('message', (message) => {
                try {
                    const data = JSON.parse(message);
                    handleWebSocketMessage(ws, data);
                } catch (error) {
                    ws.send(JSON.stringify({
                        type: 'error',
                        message: 'Invalid JSON',
                        code: 'INVALID_MESSAGE_FORMAT'
                    }));
                }
            });

            // Send welcome message
            ws.send(JSON.stringify({
                type: 'connected',
                timestamp: Date.now(),
                subscriptions: []
            }));
        });

        await new Promise((resolve) => {
            httpServer.listen(testPort, resolve);
        });
    });

    afterAll(async () => {
        if (wsServer) {
            wsServer.close();
        }
        if (httpServer) {
            await new Promise((resolve) => {
                httpServer.close(resolve);
            });
        }
    });

    beforeEach(async () => {
        wsClient = new WebSocket(`ws://localhost:${testPort}/api/ws?token=valid_test_token`);
        await new Promise((resolve, reject) => {
            wsClient.on('open', resolve);
            wsClient.on('error', reject);
            setTimeout(reject, 5000); // 5 second timeout
        });
    });

    afterEach(() => {
        if (wsClient && wsClient.readyState === WebSocket.OPEN) {
            wsClient.close();
        }
    });

    test('should establish WebSocket connection with authentication', (done) => {
        expect(wsClient.readyState).toBe(WebSocket.OPEN);
        
        wsClient.on('message', (message) => {
            const data = JSON.parse(message);
            if (data.type === 'connected') {
                expect(data).toMatchObject({
                    type: 'connected',
                    timestamp: expect.any(Number),
                    subscriptions: expect.any(Array)
                });
                done();
            }
        });
    });

    test('should handle PID data subscription', (done) => {
        const subscription = {
            type: 'subscribe',
            channel: 'pid-data',
            pids: ['010C', '010D'],
            interval: 100
        };

        wsClient.on('message', (message) => {
            const data = JSON.parse(message);
            if (data.type === 'subscription_confirmed') {
                expect(data).toMatchObject({
                    type: 'subscription_confirmed',
                    channel: 'pid-data',
                    pids: ['010C', '010D'],
                    subscriptionId: expect.any(String)
                });
                done();
            }
        });

        wsClient.send(JSON.stringify(subscription));
    });

    test('should stream real-time PID data', (done) => {
        let dataReceived = 0;
        const expectedData = 3;

        wsClient.on('message', (message) => {
            const data = JSON.parse(message);
            if (data.type === 'pid-data') {
                dataReceived++;
                expect(data).toMatchObject({
                    type: 'pid-data',
                    timestamp: expect.any(Number),
                    values: expect.any(Object)
                });

                if (dataReceived >= expectedData) {
                    done();
                }
            }
        });

        // Subscribe and trigger data streaming
        wsClient.send(JSON.stringify({
            type: 'subscribe',
            channel: 'pid-data',
            pids: ['010C']
        }));

        // Simulate data streaming
        setTimeout(() => {
            wsClient.send(JSON.stringify({
                type: 'start_streaming',
                interval: 50
            }));
        }, 100);
    });

    test('should handle connection errors gracefully', (done) => {
        const invalidClient = new WebSocket(`ws://localhost:${testPort}/api/ws?token=invalid_token`);
        
        invalidClient.on('error', (error) => {
            expect(error).toBeDefined();
            done();
        });

        invalidClient.on('unexpected-response', (req, res) => {
            expect(res.statusCode).toBe(401);
            done();
        });
    });
});

// Helper function for WebSocket message handling
function handleWebSocketMessage(ws, data) {
    switch (data.type) {
        case 'subscribe':
            ws.send(JSON.stringify({
                type: 'subscription_confirmed',
                channel: data.channel,
                pids: data.pids,
                subscriptionId: `sub_${Date.now()}`
            }));
            break;

        case 'unsubscribe':
            ws.send(JSON.stringify({
                type: 'subscription_cancelled',
                subscriptionId: data.subscriptionId
            }));
            break;

        case 'start_streaming':
            // Simulate streaming data
            const streamInterval = setInterval(() => {
                if (ws.readyState === WebSocket.OPEN) {
                    ws.send(JSON.stringify({
                        type: 'pid-data',
                        timestamp: Date.now(),
                        values: {
                            '010C': Math.floor(Math.random() * 6000), // RPM
                            '010D': Math.floor(Math.random() * 200)   // Speed
                        }
                    }));
                } else {
                    clearInterval(streamInterval);
                }
            }, data.interval || 100);

            // Clean up after 2 seconds
            setTimeout(() => {
                clearInterval(streamInterval);
            }, 2000);
            break;

        default:
            ws.send(JSON.stringify({
                type: 'error',
                message: `Unknown message type: ${data.type}`,
                code: 'UNKNOWN_MESSAGE_TYPE'
            }));
    }
}

module.exports = {
    // Export test utilities for reuse
    setupAPITestEnvironment: setupTestEnvironment,
    teardownAPITestEnvironment: teardownTestEnvironment,
    generateTestTokens: () => ({
        adminToken,
        userToken,
        invalidToken
    })
};