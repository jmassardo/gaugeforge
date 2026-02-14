const WebSocket = require('ws');
const { EventEmitter } = require('events');

/**
 * Real-time WebSocket Server for GaugeForge
 * Provides live data streaming for vehicle telemetry and alerts
 */
class RealtimeServer extends EventEmitter {
    constructor(server, services = {}) {
        super();
        
        this.services = services;
        this.clients = new Map(); // Map of client ID to client info
        this.subscriptions = new Map(); // Map of subscription type to Set of client IDs
        this.vehicleDataStreams = new Map(); // Map of vehicle ID to data stream
        
        // Initialize WebSocket server
        this.wss = new WebSocket.Server({ 
            server,
            path: '/api/ws',
            verifyClient: this.verifyClient.bind(this)
        });
        
        this.setupWebSocketHandlers();
        this.setupDataStreamHandlers();
        
        console.log('WebSocket server initialized on /api/ws');
    }
    
    /**
     * Verify client connection (authentication)
     */
    async verifyClient(info) {
        try {
            const url = new URL(info.req.url, `http://${info.req.headers.host}`);
            const token = url.searchParams.get('token');
            
            if (!token) {
                console.log('WebSocket connection rejected: No token provided');
                return false;
            }
            
            // Verify JWT token
            if (this.services.authService) {
                const decoded = await this.services.authService.verifyToken(token);
                info.req.user = decoded;
                return true;
            }
            
            return true; // Allow connection if no auth service available
            
        } catch (error) {
            console.log('WebSocket connection rejected: Invalid token', error.message);
            return false;
        }
    }
    
    /**
     * Setup WebSocket event handlers
     */
    setupWebSocketHandlers() {
        this.wss.on('connection', (ws, req) => {
            const clientId = this.generateClientId();
            const user = req.user;
            
            console.log(`WebSocket client connected: ${clientId}`, user ? `(User: ${user.userId})` : '');
            
            // Store client info
            this.clients.set(clientId, {
                id: clientId,
                ws,
                user,
                subscriptions: new Set(),
                connectedAt: new Date(),
                lastActivity: new Date()
            });
            
            // Set up message handlers
            ws.on('message', (message) => {
                this.handleMessage(clientId, message);
            });
            
            ws.on('close', () => {
                this.handleClientDisconnect(clientId);
            });
            
            ws.on('error', (error) => {
                console.error(`WebSocket error for client ${clientId}:`, error);
                this.handleClientDisconnect(clientId);
            });
            
            // Send welcome message
            this.sendToClient(clientId, {
                type: 'connection_established',
                clientId,
                timestamp: Date.now()
            });
            
            // Set up ping/pong for connection health
            const pingInterval = setInterval(() => {
                const client = this.clients.get(clientId);
                if (client && client.ws.readyState === WebSocket.OPEN) {
                    client.ws.ping();
                    client.lastActivity = new Date();
                } else {
                    clearInterval(pingInterval);
                }
            }, 30000); // Ping every 30 seconds
            
            ws.on('pong', () => {
                const client = this.clients.get(clientId);
                if (client) {
                    client.lastActivity = new Date();
                }
            });
        });
        
        // Clean up inactive connections every 5 minutes
        setInterval(() => {
            this.cleanupInactiveConnections();
        }, 5 * 60 * 1000);
    }
    
    /**
     * Handle incoming WebSocket messages
     */
    async handleMessage(clientId, message) {
        try {
            const client = this.clients.get(clientId);
            if (!client) return;
            
            client.lastActivity = new Date();
            
            const data = JSON.parse(message);
            console.log(`WebSocket message from ${clientId}:`, data.type);
            
            switch (data.type) {
                case 'subscribe_vehicle_data':
                    await this.handleVehicleDataSubscription(clientId, data);
                    break;
                    
                case 'subscribe_alerts':
                    await this.handleAlertSubscription(clientId, data);
                    break;
                    
                case 'subscribe_dtc_updates':
                    await this.handleDTCSubscription(clientId, data);
                    break;
                    
                case 'unsubscribe':
                    await this.handleUnsubscription(clientId, data);
                    break;
                    
                case 'get_vehicle_status':
                    await this.handleVehicleStatusRequest(clientId, data);
                    break;
                    
                case 'ping':
                    this.sendToClient(clientId, { type: 'pong', timestamp: Date.now() });
                    break;
                    
                default:
                    this.sendToClient(clientId, {
                        type: 'error',
                        message: `Unknown message type: ${data.type}`
                    });
            }
            
        } catch (error) {
            console.error(`Error handling WebSocket message from ${clientId}:`, error);
            this.sendToClient(clientId, {
                type: 'error',
                message: 'Invalid message format'
            });
        }
    }
    
    /**
     * Handle vehicle data subscription
     */
    async handleVehicleDataSubscription(clientId, data) {
        const client = this.clients.get(clientId);
        if (!client) return;
        
        const { vehicleId, pids, updateRate = 1000 } = data;
        
        // Verify user has access to this vehicle
        if (client.user && this.services.databaseManager) {
            const vehicle = await this.services.databaseManager.get(
                'SELECT id FROM vehicles WHERE id = ? AND user_id = ?',
                [vehicleId, client.user.userId]
            );
            
            if (!vehicle) {
                return this.sendToClient(clientId, {
                    type: 'subscription_error',
                    message: 'Access denied to vehicle data'
                });
            }
        }
        
        const subscriptionKey = `vehicle_data_${vehicleId}`;
        
        // Add client to subscription
        if (!this.subscriptions.has(subscriptionKey)) {
            this.subscriptions.set(subscriptionKey, new Set());
        }
        this.subscriptions.get(subscriptionKey).add(clientId);
        client.subscriptions.add(subscriptionKey);
        
        // Start data stream if not already running
        if (!this.vehicleDataStreams.has(vehicleId)) {
            this.startVehicleDataStream(vehicleId, pids, updateRate);
        }
        
        this.sendToClient(clientId, {
            type: 'subscription_confirmed',
            subscription: subscriptionKey,
            vehicleId,
            updateRate
        });
        
        // Log subscription
        if (this.services.auditLogger && client.user) {
            await this.services.auditLogger.logAction(
                client.user.userId,
                'websocket_subscription',
                `Subscribed to vehicle data: ${vehicleId}`,
                { clientId, vehicleId, pids }
            );
        }
    }
    
    /**
     * Handle alert subscription
     */
    async handleAlertSubscription(clientId, data) {
        const client = this.clients.get(clientId);
        if (!client) return;
        
        const { vehicleId } = data;
        const subscriptionKey = `alerts_${vehicleId || 'all'}`;
        
        // Add client to subscription
        if (!this.subscriptions.has(subscriptionKey)) {
            this.subscriptions.set(subscriptionKey, new Set());
        }
        this.subscriptions.get(subscriptionKey).add(clientId);
        client.subscriptions.add(subscriptionKey);
        
        this.sendToClient(clientId, {
            type: 'subscription_confirmed',
            subscription: subscriptionKey,
            vehicleId
        });
    }
    
    /**
     * Handle DTC update subscription
     */
    async handleDTCSubscription(clientId, data) {
        const client = this.clients.get(clientId);
        if (!client) return;
        
        const { vehicleId } = data;
        const subscriptionKey = `dtc_${vehicleId}`;
        
        // Add client to subscription
        if (!this.subscriptions.has(subscriptionKey)) {
            this.subscriptions.set(subscriptionKey, new Set());
        }
        this.subscriptions.get(subscriptionKey).add(clientId);
        client.subscriptions.add(subscriptionKey);
        
        this.sendToClient(clientId, {
            type: 'subscription_confirmed',
            subscription: subscriptionKey,
            vehicleId
        });
    }
    
    /**
     * Handle unsubscription
     */
    async handleUnsubscription(clientId, data) {
        const client = this.clients.get(clientId);
        if (!client) return;
        
        const { subscription } = data;
        
        if (this.subscriptions.has(subscription)) {
            this.subscriptions.get(subscription).delete(clientId);
            client.subscriptions.delete(subscription);
            
            // Clean up empty subscriptions
            if (this.subscriptions.get(subscription).size === 0) {
                this.subscriptions.delete(subscription);
                
                // Stop vehicle data stream if no more subscribers
                if (subscription.startsWith('vehicle_data_')) {
                    const vehicleId = subscription.replace('vehicle_data_', '');
                    this.stopVehicleDataStream(vehicleId);
                }
            }
        }
        
        this.sendToClient(clientId, {
            type: 'unsubscription_confirmed',
            subscription
        });
    }
    
    /**
     * Handle vehicle status request
     */
    async handleVehicleStatusRequest(clientId, data) {
        const client = this.clients.get(clientId);
        if (!client) return;
        
        const { vehicleId } = data;
        
        // Get current vehicle status (mock data for now)
        const status = {
            vehicleId,
            connected: Math.random() > 0.3, // 70% chance of being connected
            lastUpdate: new Date().toISOString(),
            battery: Math.round(Math.random() * 100),
            signals: {
                strong: Math.round(Math.random() * 20),
                weak: Math.round(Math.random() * 5),
                failed: Math.round(Math.random() * 2)
            }
        };
        
        this.sendToClient(clientId, {
            type: 'vehicle_status',
            vehicleId,
            status
        });
    }
    
    /**
     * Start vehicle data stream simulation
     */
    startVehicleDataStream(vehicleId, pids = [], updateRate = 1000) {
        if (this.vehicleDataStreams.has(vehicleId)) return;
        
        console.log(`Starting data stream for vehicle ${vehicleId}`);
        
        const interval = setInterval(() => {
            const data = this.generateMockVehicleData(vehicleId, pids);
            this.broadcastVehicleData(vehicleId, data);
        }, updateRate);
        
        this.vehicleDataStreams.set(vehicleId, interval);
    }
    
    /**
     * Stop vehicle data stream
     */
    stopVehicleDataStream(vehicleId) {
        if (this.vehicleDataStreams.has(vehicleId)) {
            clearInterval(this.vehicleDataStreams.get(vehicleId));
            this.vehicleDataStreams.delete(vehicleId);
            console.log(`Stopped data stream for vehicle ${vehicleId}`);
        }
    }
    
    /**
     * Generate mock vehicle data (replace with real OBD-II data)
     */
    generateMockVehicleData(vehicleId, pids) {
        const data = {
            vehicleId,
            timestamp: Date.now(),
            pids: {}
        };
        
        // Generate mock PID data
        const mockPIDs = pids.length > 0 ? pids : ['010D', '010C', '0111', '010F', '0105'];
        
        mockPIDs.forEach(pid => {
            switch (pid) {
                case '010D': // Vehicle speed
                    data.pids[pid] = {
                        value: Math.round(Math.random() * 120),
                        unit: 'km/h',
                        name: 'Vehicle Speed'
                    };
                    break;
                case '010C': // Engine RPM
                    data.pids[pid] = {
                        value: Math.round(800 + Math.random() * 3000),
                        unit: 'rpm',
                        name: 'Engine RPM'
                    };
                    break;
                case '0111': // Throttle position
                    data.pids[pid] = {
                        value: Math.round(Math.random() * 100),
                        unit: '%',
                        name: 'Throttle Position'
                    };
                    break;
                case '010F': // Intake air temperature
                    data.pids[pid] = {
                        value: Math.round(20 + Math.random() * 60),
                        unit: '°C',
                        name: 'Intake Air Temperature'
                    };
                    break;
                case '0105': // Engine coolant temperature
                    data.pids[pid] = {
                        value: Math.round(80 + Math.random() * 20),
                        unit: '°C',
                        name: 'Engine Coolant Temperature'
                    };
                    break;
                default:
                    data.pids[pid] = {
                        value: Math.round(Math.random() * 255),
                        unit: 'raw',
                        name: `PID ${pid}`
                    };
            }
        });
        
        return data;
    }
    
    /**
     * Broadcast vehicle data to subscribers
     */
    broadcastVehicleData(vehicleId, data) {
        const subscriptionKey = `vehicle_data_${vehicleId}`;
        const subscribers = this.subscriptions.get(subscriptionKey);
        
        if (subscribers) {
            const message = {
                type: 'vehicle_data',
                vehicleId,
                data,
                timestamp: Date.now()
            };
            
            subscribers.forEach(clientId => {
                this.sendToClient(clientId, message);
            });
        }
    }
    
    /**
     * Broadcast alert to subscribers
     */
    broadcastAlert(vehicleId, alert) {
        const subscriptionKeys = [`alerts_${vehicleId}`, 'alerts_all'];
        
        subscriptionKeys.forEach(subscriptionKey => {
            const subscribers = this.subscriptions.get(subscriptionKey);
            if (subscribers) {
                const message = {
                    type: 'alert',
                    vehicleId,
                    alert,
                    timestamp: Date.now()
                };
                
                subscribers.forEach(clientId => {
                    this.sendToClient(clientId, message);
                });
            }
        });
    }
    
    /**
     * Broadcast DTC update to subscribers
     */
    broadcastDTCUpdate(vehicleId, dtcData) {
        const subscriptionKey = `dtc_${vehicleId}`;
        const subscribers = this.subscriptions.get(subscriptionKey);
        
        if (subscribers) {
            const message = {
                type: 'dtc_update',
                vehicleId,
                dtcData,
                timestamp: Date.now()
            };
            
            subscribers.forEach(clientId => {
                this.sendToClient(clientId, message);
            });
        }
    }
    
    /**
     * Send message to specific client
     */
    sendToClient(clientId, message) {
        const client = this.clients.get(clientId);
        if (client && client.ws.readyState === WebSocket.OPEN) {
            try {
                client.ws.send(JSON.stringify(message));
            } catch (error) {
                console.error(`Error sending message to client ${clientId}:`, error);
                this.handleClientDisconnect(clientId);
            }
        }
    }
    
    /**
     * Handle client disconnect
     */
    handleClientDisconnect(clientId) {
        console.log(`WebSocket client disconnected: ${clientId}`);
        
        const client = this.clients.get(clientId);
        if (client) {
            // Remove from all subscriptions
            client.subscriptions.forEach(subscriptionKey => {
                if (this.subscriptions.has(subscriptionKey)) {
                    this.subscriptions.get(subscriptionKey).delete(clientId);
                    
                    // Clean up empty subscriptions
                    if (this.subscriptions.get(subscriptionKey).size === 0) {
                        this.subscriptions.delete(subscriptionKey);
                        
                        // Stop vehicle data stream if no more subscribers
                        if (subscriptionKey.startsWith('vehicle_data_')) {
                            const vehicleId = subscriptionKey.replace('vehicle_data_', '');
                            this.stopVehicleDataStream(vehicleId);
                        }
                    }
                }
            });
            
            // Remove client
            this.clients.delete(clientId);
        }
    }
    
    /**
     * Clean up inactive connections
     */
    cleanupInactiveConnections() {
        const now = new Date();
        const timeout = 10 * 60 * 1000; // 10 minutes
        
        for (const [clientId, client] of this.clients) {
            if (now - client.lastActivity > timeout) {
                console.log(`Cleaning up inactive client: ${clientId}`);
                if (client.ws.readyState === WebSocket.OPEN) {
                    client.ws.close();
                }
                this.handleClientDisconnect(clientId);
            }
        }
    }
    
    /**
     * Generate unique client ID
     */
    generateClientId() {
        return 'client_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
    
    /**
     * Get server statistics
     */
    getStats() {
        return {
            totalClients: this.clients.size,
            activeSubscriptions: this.subscriptions.size,
            activeStreams: this.vehicleDataStreams.size,
            clients: Array.from(this.clients.values()).map(client => ({
                id: client.id,
                userId: client.user?.userId,
                connectedAt: client.connectedAt,
                lastActivity: client.lastActivity,
                subscriptions: Array.from(client.subscriptions)
            }))
        };
    }
    
    /**
     * Close the WebSocket server
     */
    close() {
        console.log('Closing WebSocket server...');
        
        // Stop all data streams
        for (const [vehicleId, interval] of this.vehicleDataStreams) {
            clearInterval(interval);
        }
        this.vehicleDataStreams.clear();
        
        // Close all client connections
        for (const [clientId, client] of this.clients) {
            if (client.ws.readyState === WebSocket.OPEN) {
                client.ws.close();
            }
        }
        
        // Close WebSocket server
        this.wss.close();
        
        console.log('WebSocket server closed');
    }
    
    /**
     * Setup data stream handlers for external events
     */
    setupDataStreamHandlers() {
        // Handle external events that should be broadcasted
        this.on('alert', (vehicleId, alert) => {
            this.broadcastAlert(vehicleId, alert);
        });
        
        this.on('dtc_update', (vehicleId, dtcData) => {
            this.broadcastDTCUpdate(vehicleId, dtcData);
        });
        
        // Start periodic test alerts (remove in production)
        if (process.env.NODE_ENV === 'development') {
            setInterval(() => {
                if (this.subscriptions.has('alerts_all') && this.subscriptions.get('alerts_all').size > 0) {
                    this.emit('alert', 'test_vehicle', {
                        type: 'warning',
                        code: 'TEST_ALERT',
                        message: 'This is a test alert',
                        severity: 'medium',
                        timestamp: Date.now()
                    });
                }
            }, 60000); // Test alert every minute
        }
    }
}

module.exports = RealtimeServer;