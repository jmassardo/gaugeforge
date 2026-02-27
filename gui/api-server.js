const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const http = require('http');
const WebSocket = require('ws');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');
const path = require('path');

// Import existing managers
const { AuthenticationService, ROLES } = require('./modules/authentication-service');
const ConfigManager = require('./modules/config-manager');
const DatabaseManager = require('./modules/database-manager');
const AuditLogger = require('./modules/audit-logger');

// Import API routes
const vehicleRoutes = require('./api/routes/vehicle-routes');
const pidRoutes = require('./api/routes/pid-routes');
const templateRoutes = require('./api/routes/template-routes');
const dtcRoutes = require('./api/routes/dtc-routes');
const userRoutes = require('./api/routes/user-routes');
const dataRoutes = require('./api/routes/data-routes');

// Import real-time server
const RealtimeServer = require('./api/realtime-server');

/**
 * GaugeForge REST API Server
 * Provides comprehensive API access for third-party integrations
 */
class GaugeForgeAPIServer {
    constructor(options = {}) {
        this.options = {
            port: options.port || process.env.API_PORT || 3001,
            host: options.host || process.env.API_HOST || 'localhost',
            jwtSecret: options.jwtSecret || process.env.JWT_SECRET || 'gaugeforge-secret-key',
            allowedOrigins: options.allowedOrigins || 
                (process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000', 'http://localhost:8080']),
            ...options
        };
        
        this.app = express();
        this.server = null;
        this.realtimeServer = null;
        
        // Initialize services
        this.authService = new AuthenticationService();
        this.configManager = new ConfigManager();
        this.databaseManager = new DatabaseManager();
        this.auditLogger = new AuditLogger();
        
        this.isRunning = false;
        this.setupComplete = false;
    }
    
    /**
     * Initialize the API server
     */
    async initialize() {
        if (this.setupComplete) return;
        
        console.log('Initializing GaugeForge API Server...');
        
        try {
            // Initialize core services
            await this.authService.initialize();
            await this.databaseManager.initialize();
            await this.auditLogger.initialize();
            
            // Setup Express application
            this.setupMiddleware();
            this.setupRoutes();
            this.setupErrorHandlers();
            this.setupSwaggerDocumentation();
            
            this.setupComplete = true;
            console.log('API Server initialization complete');
            
        } catch (error) {
            console.error('Failed to initialize API server:', error);
            throw error;
        }
    }
    
    /**
     * Setup Express middleware
     */
    setupMiddleware() {
        // Security middleware
        this.app.use(helmet({
            crossOriginEmbedderPolicy: false,
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'self'"],
                    styleSrc: ["'self'", "'unsafe-inline'"],
                    scriptSrc: ["'self'"],
                    imgSrc: ["'self'", "data:", "https:"]
                }
            }
        }));
        
        // CORS configuration
        this.app.use(cors({
            origin: this.options.allowedOrigins,
            credentials: true,
            methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
            allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
        }));
        
        // Rate limiting configurations
        const rateLimitConfig = {
            // General API calls
            general: rateLimit({
                windowMs: 15 * 60 * 1000, // 15 minutes
                max: 100, // requests per window
                message: {
                    success: false,
                    error: {
                        code: 'RATE_LIMIT_EXCEEDED',
                        message: 'Too many requests from this IP, please try again later.'
                    }
                }
            }),
            
            // Authentication endpoints
            auth: rateLimit({
                windowMs: 15 * 60 * 1000, // 15 minutes
                max: 5, // login attempts
                message: {
                    success: false,
                    error: {
                        code: 'AUTH_RATE_LIMIT_EXCEEDED',
                        message: 'Too many authentication attempts, please try again later.'
                    }
                }
            }),
            
            // DTC scanning (resource intensive)
            dtc: rateLimit({
                windowMs: 60 * 1000, // 1 minute
                max: 5, // scans per minute
                message: {
                    success: false,
                    error: {
                        code: 'DTC_RATE_LIMIT_EXCEEDED',
                        message: 'Too many DTC scan requests, please wait before trying again.'
                    }
                }
            }),
            
            // Real-time data endpoints
            streaming: rateLimit({
                windowMs: 60 * 1000, // 1 minute
                max: 60, // 1 request per second
                message: {
                    success: false,
                    error: {
                        code: 'STREAMING_RATE_LIMIT_EXCEEDED',
                        message: 'Too many streaming requests, please reduce frequency.'
                    }
                }
            })
        };
        
        // Apply rate limiting
        this.app.use('/api/', rateLimitConfig.general);
        this.app.use('/api/v1/auth', rateLimitConfig.auth);
        this.app.use('/api/v1/vehicles/*/dtc', rateLimitConfig.dtc);
        this.app.use('/api/v1/vehicles/*/data/stream', rateLimitConfig.streaming);
        
        // Body parsing
        this.app.use(express.json({ 
            limit: '10mb',
            type: ['application/json', 'text/plain']
        }));
        this.app.use(express.urlencoded({ 
            extended: true,
            limit: '10mb'
        }));
        
        // Request logging middleware
        this.app.use((req, res, next) => {
            const start = Date.now();
            res.on('finish', () => {
                const duration = Date.now() - start;
                console.log(`${req.method} ${req.path} ${res.statusCode} - ${duration}ms`);
            });
            next();
        });
        
        // Authentication middleware for protected routes
        this.app.use('/api/v1', this.authenticateToken.bind(this));
    }
    
    /**
     * JWT authentication middleware
     */
    async authenticateToken(req, res, next) {
        // Skip auth for public endpoints
        const publicPaths = [
            '/api/v1/health',
            '/api/v1/docs',
            '/api/v1/auth/login',
            '/api/v1/auth/register'
        ];
        
        if (publicPaths.some(path => req.path.startsWith(path))) {
            return next();
        }
        
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
        
        if (!token) {
            return res.status(401).json({
                success: false,
                error: {
                    code: 'MISSING_TOKEN',
                    message: 'Access token required'
                },
                meta: {
                    timestamp: new Date().toISOString(),
                    requestId: req.headers['x-request-id'] || generateRequestId()
                }
            });
        }
        
        try {
            const decoded = await this.authService.verifyToken(token);
            req.user = decoded;
            
            // Log API access
            await this.auditLogger.logAction(
                decoded.userId,
                'api_access',
                `${req.method} ${req.path}`,
                { ip: req.ip, userAgent: req.headers['user-agent'] }
            );
            
            next();
        } catch (error) {
            return res.status(403).json({
                success: false,
                error: {
                    code: 'INVALID_TOKEN',
                    message: 'Invalid or expired token'
                },
                meta: {
                    timestamp: new Date().toISOString(),
                    requestId: req.headers['x-request-id'] || generateRequestId()
                }
            });
        }
    }
    
    /**
     * Setup API routes
     */
    setupRoutes() {
        // Health check endpoint
        this.app.get('/api/v1/health', (req, res) => {
            res.json({
                success: true,
                data: {
                    status: 'healthy',
                    version: require('./package.json').version,
                    uptime: process.uptime(),
                    timestamp: new Date().toISOString()
                }
            });
        });
        
        // API version info
        this.app.get('/api/v1', (req, res) => {
            res.json({
                success: true,
                data: {
                    name: 'GaugeForge API',
                    version: '1.0.0',
                    description: 'Automotive gauge cluster configuration and monitoring API',
                    documentation: '/api/v1/docs',
                    endpoints: [
                        '/api/v1/vehicles',
                        '/api/v1/pids',
                        '/api/v1/templates',
                        '/api/v1/dtc',
                        '/api/v1/users',
                        '/api/v1/data'
                    ]
                }
            });
        });
        
        // Initialize route handlers with services
        const routeServices = {
            authService: this.authService,
            configManager: this.configManager,
            databaseManager: this.databaseManager,
            auditLogger: this.auditLogger
        };
        
        // Mount API routes
        this.app.use('/api/v1/vehicles', vehicleRoutes(routeServices));
        this.app.use('/api/v1/pids', pidRoutes(routeServices));
        this.app.use('/api/v1/templates', templateRoutes(routeServices));
        this.app.use('/api/v1/dtc', dtcRoutes(routeServices));
        this.app.use('/api/v1/users', userRoutes(routeServices));
        this.app.use('/api/v1/data', dataRoutes(routeServices));
        
        // Catch all for undefined routes
        this.app.use('/api/*', (req, res) => {
            res.status(404).json({
                success: false,
                error: {
                    code: 'ENDPOINT_NOT_FOUND',
                    message: `API endpoint ${req.path} not found`
                },
                meta: {
                    timestamp: new Date().toISOString(),
                    availableEndpoints: [
                        '/api/v1/vehicles',
                        '/api/v1/pids',
                        '/api/v1/templates',
                        '/api/v1/dtc',
                        '/api/v1/users',
                        '/api/v1/data'
                    ]
                }
            });
        });
    }
    
    /**
     * Setup error handlers
     */
    setupErrorHandlers() {
        // Global error handler
        this.app.use((error, req, res, next) => {
            console.error('API Error:', error);
            
            // Log error
            this.auditLogger.logAction(
                req.user?.userId || 'anonymous',
                'api_error',
                error.message,
                { 
                    path: req.path,
                    method: req.method,
                    stack: error.stack,
                    ip: req.ip
                }
            ).catch(logError => console.error('Failed to log error:', logError));
            
            const errorResponse = {
                success: false,
                error: {
                    code: error.code || 'INTERNAL_SERVER_ERROR',
                    message: process.env.NODE_ENV === 'production' ? 
                        'An internal server error occurred' : 
                        error.message
                },
                meta: {
                    timestamp: new Date().toISOString(),
                    requestId: req.headers['x-request-id'] || generateRequestId()
                }
            };
            
            const statusCode = error.statusCode || error.status || 500;
            res.status(statusCode).json(errorResponse);
        });
    }
    
    /**
     * Setup Swagger documentation
     */
    setupSwaggerDocumentation() {
        const swaggerOptions = {
            definition: {
                openapi: '3.0.0',
                info: {
                    title: 'GaugeForge API',
                    version: '1.0.0',
                    description: 'Automotive gauge cluster configuration and monitoring API',
                    contact: {
                        name: 'GaugeForge Support',
                        url: 'https://github.com/jmassardo/goblin-gauge',
                        email: 'support@gaugeforge.com'
                    },
                    license: {
                        name: 'MIT',
                        url: 'https://opensource.org/licenses/MIT'
                    }
                },
                servers: [
                    {
                        url: `http://${this.options.host}:${this.options.port}/api/v1`,
                        description: 'Development server'
                    }
                ],
                components: {
                    securitySchemes: {
                        BearerAuth: {
                            type: 'http',
                            scheme: 'bearer',
                            bearerFormat: 'JWT'
                        }
                    }
                },
                security: [
                    {
                        BearerAuth: []
                    }
                ]
            },
            apis: ['./api/routes/*.js', './api/schemas/*.js']
        };
        
        const specs = swaggerJsdoc(swaggerOptions);
        
        this.app.use('/api/v1/docs', swaggerUi.serve);
        this.app.get('/api/v1/docs', swaggerUi.setup(specs, {
            explorer: true,
            customCss: '.swagger-ui .topbar { display: none }'
        }));
        
        // JSON endpoint for API specification
        this.app.get('/api/v1/openapi.json', (req, res) => {
            res.json(specs);
        });
    }
    
    /**
     * Start the API server
     */
    async start() {
        if (this.isRunning) {
            console.log('API Server is already running');
            return;
        }
        
        if (!this.setupComplete) {
            await this.initialize();
        }
        
        return new Promise((resolve, reject) => {
            try {
                this.server = http.createServer(this.app);
                
                // Setup WebSocket server
                this.realtimeServer = new RealtimeServer(this.server, {
                    authService: this.authService,
                    configManager: this.configManager,
                    auditLogger: this.auditLogger
                });
                
                this.server.listen(this.options.port, this.options.host, (error) => {
                    if (error) {
                        console.error('Failed to start API server:', error);
                        reject(error);
                        return;
                    }
                    
                    this.isRunning = true;
                    console.log(`GaugeForge API Server running on http://${this.options.host}:${this.options.port}`);
                    console.log(`API Documentation available at http://${this.options.host}:${this.options.port}/api/v1/docs`);
                    console.log(`WebSocket endpoint: ws://${this.options.host}:${this.options.port}/api/ws`);
                    
                    resolve();
                });
                
            } catch (error) {
                console.error('Error starting API server:', error);
                reject(error);
            }
        });
    }
    
    /**
     * Stop the API server
     */
    async stop() {
        if (!this.isRunning) {
            console.log('API Server is not running');
            return;
        }
        
        return new Promise((resolve) => {
            if (this.realtimeServer) {
                this.realtimeServer.close();
                this.realtimeServer = null;
            }
            
            if (this.server) {
                this.server.close(() => {
                    this.isRunning = false;
                    console.log('GaugeForge API Server stopped');
                    resolve();
                });
            } else {
                resolve();
            }
        });
    }
    
    /**
     * Get server status
     */
    getStatus() {
        return {
            isRunning: this.isRunning,
            setupComplete: this.setupComplete,
            host: this.options.host,
            port: this.options.port,
            uptime: this.isRunning ? process.uptime() : 0
        };
    }
}

/**
 * Generate a unique request ID
 */
function generateRequestId() {
    return 'req_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

module.exports = GaugeForgeAPIServer;