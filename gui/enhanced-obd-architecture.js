/**
 * GaugeForge Enhanced OBD Communication Architecture
 * Phase 1.3 - Enhanced OBD Communication & Reliability
 * 
 * This file defines the architecture for robust, multi-adapter OBD communication
 * with automatic detection, protocol fallbacks, and connection reliability.
 */

// ============================================================================
// ADAPTER TYPES & DETECTION
// ============================================================================

/**
 * Supported OBD adapter types with their characteristics
 */
const ADAPTER_TYPES = {
  ELM327: {
    name: 'ELM327',
    identifyCommand: 'ATI',
    expectedResponse: /ELM327/i,
    initSequence: ['ATZ', 'ATE0', 'ATL0', 'ATS0', 'ATH1'],
    supportedBaudRates: [9600, 38400, 115200],
    defaultBaudRate: 38400,
    timeout: {
      command: 2000,
      connection: 5000,
      pid: 3000
    },
    features: {
      supportsPIDModes: [1, 2, 3, 9],
      supportsProtocolSelection: true,
      supportsVIN: true,
      supportsMultiFrame: false
    }
  },

  STN1110: {
    name: 'STN1110',
    identifyCommand: 'ATI',
    expectedResponse: /STN1110/i,
    initSequence: ['ATZ', 'ATE0', 'ATL0', 'ATS0', 'ATH1', 'STPO'],
    supportedBaudRates: [9600, 38400, 115200, 230400, 460800, 921600],
    defaultBaudRate: 115200,
    timeout: {
      command: 1500,
      connection: 4000,
      pid: 2000
    },
    features: {
      supportsPIDModes: [1, 2, 3, 6, 9, 0x22],
      supportsProtocolSelection: true,
      supportsVIN: true,
      supportsMultiFrame: true,
      supportsEnhancedDiagnostics: true
    }
  },

  STN2120: {
    name: 'STN2120',
    identifyCommand: 'ATI',
    expectedResponse: /STN2120/i,
    initSequence: ['ATZ', 'ATE0', 'ATL0', 'ATS0', 'ATH1', 'STPO'],
    supportedBaudRates: [38400, 115200, 230400, 460800, 921600],
    defaultBaudRate: 115200,
    timeout: {
      command: 1000,
      connection: 3000,
      pid: 1500
    },
    features: {
      supportsPIDModes: [1, 2, 3, 6, 9, 0x22],
      supportsProtocolSelection: true,
      supportsVIN: true,
      supportsMultiFrame: true,
      supportsEnhancedDiagnostics: true,
      supportsDualCAN: true
    }
  },

  GENERIC: {
    name: 'Generic OBD-II',
    identifyCommand: 'ATI',
    expectedResponse: /./,  // Match any response
    initSequence: ['ATZ', 'ATE0', 'ATSP0'],
    supportedBaudRates: [9600, 38400, 115200],
    defaultBaudRate: 38400,
    timeout: {
      command: 3000,
      connection: 6000,
      pid: 4000
    },
    features: {
      supportsPIDModes: [1],
      supportsProtocolSelection: false,
      supportsVIN: false,
      supportsMultiFrame: false
    }
  }
};

// ============================================================================
// VEHICLE PROTOCOLS & AUTO-DETECTION
// ============================================================================

/**
 * OBD-II Protocol definitions with detection and configuration
 */
const OBD_PROTOCOLS = {
  // SAE J1850 PWM (Ford)
  SAE_J1850_PWM: {
    id: '1',
    name: 'SAE J1850 PWM (41.6 Kbaud)',
    command: 'ATSP1',
    testPID: '0100',
    characteristics: {
      frameFormat: 'J1850',
      baudRate: 41600,
      commonManufacturers: ['Ford'],
      yearRange: [1996, 2003]
    }
  },

  // SAE J1850 VPW (GM)
  SAE_J1850_VPW: {
    id: '2',
    name: 'SAE J1850 VPW (10.4 Kbaud)',
    command: 'ATSP2',
    testPID: '0100',
    characteristics: {
      frameFormat: 'J1850',
      baudRate: 10400,
      commonManufacturers: ['GM', 'Chevrolet', 'Buick', 'Cadillac'],
      yearRange: [1996, 2006]
    }
  },

  // ISO9141-2
  ISO9141_2: {
    id: '3',
    name: 'ISO9141-2 (5 baud init, 10.4 Kbaud)',
    command: 'ATSP3',
    testPID: '0100',
    characteristics: {
      frameFormat: 'ISO9141',
      baudRate: 10400,
      commonManufacturers: ['Chrysler', 'European brands'],
      yearRange: [1996, 2005]
    }
  },

  // ISO14230-4 KWP (5 baud init)
  ISO14230_KWP_5BAUD: {
    id: '4',
    name: 'ISO14230-4 KWP (5 baud init, 10.4 Kbaud)',
    command: 'ATSP4',
    testPID: '0100',
    characteristics: {
      frameFormat: 'KWP2000',
      baudRate: 10400,
      commonManufacturers: ['European brands'],
      yearRange: [2000, 2008]
    }
  },

  // ISO14230-4 KWP (Fast init)
  ISO14230_KWP_FAST: {
    id: '5',
    name: 'ISO14230-4 KWP (Fast init, 10.4 Kbaud)',
    command: 'ATSP5',
    testPID: '0100',
    characteristics: {
      frameFormat: 'KWP2000',
      baudRate: 10400,
      commonManufacturers: ['European brands'],
      yearRange: [2000, 2008]
    }
  },

  // ISO15765-4 CAN (11 bit ID, 500 Kbaud) - Most common modern
  ISO15765_CAN_11BIT_500K: {
    id: '6',
    name: 'ISO15765-4 CAN (11 bit ID, 500 Kbaud)',
    command: 'ATSP6',
    testPID: '0100',
    characteristics: {
      frameFormat: 'CAN',
      baudRate: 500000,
      commonManufacturers: ['Most 2008+ vehicles'],
      yearRange: [2008, 2025],
      preferred: true  // Try this first for modern vehicles
    }
  },

  // ISO15765-4 CAN (29 bit ID, 500 Kbaud)
  ISO15765_CAN_29BIT_500K: {
    id: '7',
    name: 'ISO15765-4 CAN (29 bit ID, 500 Kbaud)',
    command: 'ATSP7',
    testPID: '0100',
    characteristics: {
      frameFormat: 'CAN',
      baudRate: 500000,
      commonManufacturers: ['Some European brands'],
      yearRange: [2008, 2025]
    }
  },

  // ISO15765-4 CAN (11 bit ID, 250 Kbaud)
  ISO15765_CAN_11BIT_250K: {
    id: '8',
    name: 'ISO15765-4 CAN (11 bit ID, 250 Kbaud)',
    command: 'ATSP8',
    testPID: '0100',
    characteristics: {
      frameFormat: 'CAN',
      baudRate: 250000,
      commonManufacturers: ['Some Asian brands'],
      yearRange: [2008, 2025]
    }
  },

  // ISO15765-4 CAN (29 bit ID, 250 Kbaud)
  ISO15765_CAN_29BIT_250K: {
    id: '9',
    name: 'ISO15765-4 CAN (29 bit ID, 250 Kbaud)',
    command: 'ATSP9',
    testPID: '0100',
    characteristics: {
      frameFormat: 'CAN',
      baudRate: 250000,
      commonManufacturers: ['Some Asian brands'],
      yearRange: [2008, 2025]
    }
  }
};

// ============================================================================
// CONNECTION STATE MANAGEMENT
// ============================================================================

/**
 * Connection states for state machine management
 */
const CONNECTION_STATES = {
  DISCONNECTED: 'disconnected',
  CONNECTING: 'connecting',
  IDENTIFYING_ADAPTER: 'identifying_adapter',
  INITIALIZING_ADAPTER: 'initializing_adapter',
  DETECTING_PROTOCOL: 'detecting_protocol',
  CONNECTED: 'connected',
  RECONNECTING: 'reconnecting',
  ERROR: 'error',
  TIMEOUT: 'timeout'
};

/**
 * Health monitoring configuration
 */
const HEALTH_CONFIG = {
  // Heartbeat interval (milliseconds)
  heartbeatInterval: 10000,
  
  // Maximum consecutive failed heartbeats before reconnection
  maxFailedHeartbeats: 3,
  
  // PID response time thresholds
  responseTimeWarning: 2000,
  responseTimeError: 5000,
  
  // Connection quality metrics
  qualityThresholds: {
    excellent: { successRate: 0.95, avgResponseTime: 500 },
    good: { successRate: 0.85, avgResponseTime: 1000 },
    fair: { successRate: 0.70, avgResponseTime: 2000 },
    poor: { successRate: 0.50, avgResponseTime: 3000 }
  }
};

// ============================================================================
// ERROR HANDLING & RECOVERY
// ============================================================================

/**
 * Error types and recovery strategies
 */
const ERROR_TYPES = {
  CONNECTION_LOST: {
    type: 'CONNECTION_LOST',
    severity: 'critical',
    recoveryStrategy: 'RECONNECT',
    maxRetries: 3,
    backoffMultiplier: 1.5
  },
  
  ADAPTER_NOT_RESPONDING: {
    type: 'ADAPTER_NOT_RESPONDING',
    severity: 'high',
    recoveryStrategy: 'REINITIALIZE',
    maxRetries: 2,
    backoffMultiplier: 1.2
  },
  
  PROTOCOL_ERROR: {
    type: 'PROTOCOL_ERROR',
    severity: 'medium',
    recoveryStrategy: 'FALLBACK_PROTOCOL',
    maxRetries: 5,
    backoffMultiplier: 1.0
  },
  
  PID_TIMEOUT: {
    type: 'PID_TIMEOUT',
    severity: 'low',
    recoveryStrategy: 'RETRY_PID',
    maxRetries: 2,
    backoffMultiplier: 1.1
  },
  
  INVALID_RESPONSE: {
    type: 'INVALID_RESPONSE',
    severity: 'medium',
    recoveryStrategy: 'RETRY_COMMAND',
    maxRetries: 1,
    backoffMultiplier: 1.0
  }
};

/**
 * Recovery strategies
 */
const RECOVERY_STRATEGIES = {
  RECONNECT: 'full_reconnection',
  REINITIALIZE: 'adapter_reinitialization',
  FALLBACK_PROTOCOL: 'protocol_fallback',
  RETRY_PID: 'pid_retry',
  RETRY_COMMAND: 'command_retry'
};

// ============================================================================
// ENHANCED OBD MANAGER CLASS ARCHITECTURE
// ============================================================================

/**
 * Enhanced OBD Manager - Handles all OBD communication with reliability features
 * 
 * Key Features:
 * - Multi-adapter support with auto-detection
 * - Protocol auto-detection and fallbacks
 * - Connection health monitoring
 * - Automatic reconnection
 * - Advanced error handling
 * - Performance metrics
 */
class EnhancedOBDManager {
  constructor() {
    // Connection management
    this.connection = null;
    this.currentState = CONNECTION_STATES.DISCONNECTED;
    this.adapterType = null;
    this.currentProtocol = null;
    this.connectionParams = null;
    
    // Health monitoring
    this.healthMonitor = {
      isMonitoring: false,
      heartbeatInterval: null,
      consecutiveFailures: 0,
      connectionQuality: 'unknown',
      metrics: {
        totalRequests: 0,
        successfulRequests: 0,
        avgResponseTime: 0,
        lastHeartbeat: null
      }
    };
    
    // Error handling
    this.errorHandler = {
      currentErrors: [],
      retryAttempts: new Map(),
      recoveryInProgress: false
    };
    
    // Event emitters for UI updates
    this.eventCallbacks = {
      stateChange: [],
      qualityChange: [],
      error: [],
      recovery: []
    };
  }

  // ========================================================================
  // CONNECTION MANAGEMENT
  // ========================================================================

  /**
   * Enhanced connection with adapter detection and protocol discovery
   */
  async connect(portPath, baudRate = null) {
    this.updateState(CONNECTION_STATES.CONNECTING);
    
    try {
      // Step 1: Establish serial connection
      await this.establishSerialConnection(portPath, baudRate);
      
      // Step 2: Identify adapter type
      this.updateState(CONNECTION_STATES.IDENTIFYING_ADAPTER);
      this.adapterType = await this.identifyAdapter();
      
      // Step 3: Initialize adapter with type-specific commands
      this.updateState(CONNECTION_STATES.INITIALIZING_ADAPTER);
      await this.initializeAdapter();
      
      // Step 4: Detect and configure protocol
      this.updateState(CONNECTION_STATES.DETECTING_PROTOCOL);
      this.currentProtocol = await this.detectProtocol();
      
      // Step 5: Start health monitoring
      this.updateState(CONNECTION_STATES.CONNECTED);
      this.startHealthMonitoring();
      
      return { success: true, adapterType: this.adapterType, protocol: this.currentProtocol };
      
    } catch (error) {
      this.updateState(CONNECTION_STATES.ERROR);
      throw error;
    }
  }

  /**
   * Graceful disconnection with cleanup
   */
  async disconnect() {
    this.stopHealthMonitoring();
    
    if (this.connection && this.connection.isOpen) {
      await new Promise(resolve => {
        this.connection.close(() => resolve());
      });
    }
    
    this.connection = null;
    this.adapterType = null;
    this.currentProtocol = null;
    this.updateState(CONNECTION_STATES.DISCONNECTED);
  }

  // ========================================================================
  // ADAPTER DETECTION & INITIALIZATION  
  // ========================================================================

  /**
   * Identify adapter type by sending identification commands
   */
  async identifyAdapter() {
    for (const [type, config] of Object.entries(ADAPTER_TYPES)) {
      try {
        const response = await this.sendCommand(config.identifyCommand, config.timeout.command);
        
        if (config.expectedResponse.test(response)) {
          console.log(`Detected adapter: ${config.name}`);
          return type;
        }
      } catch (error) {
        // Try next adapter type
        continue;
      }
    }
    
    // Default to generic if no specific adapter identified
    console.log('Using generic adapter configuration');
    return 'GENERIC';
  }

  /**
   * Initialize adapter with type-specific command sequence
   */
  async initializeAdapter() {
    const config = ADAPTER_TYPES[this.adapterType];
    const results = [];
    
    for (const command of config.initSequence) {
      try {
        const response = await this.sendCommand(command, config.timeout.command);
        results.push({ command, success: true, response });
      } catch (error) {
        results.push({ command, success: false, error: error.message });
        // Some init commands may fail but adapter still works
      }
    }
    
    return results;
  }

  // ========================================================================
  // PROTOCOL DETECTION & CONFIGURATION
  // ========================================================================

  /**
   * Auto-detect vehicle protocol with intelligent ordering
   */
  async detectProtocol() {
    // Try protocols in order of likelihood for modern vehicles
    const protocolOrder = this.getProtocolDetectionOrder();
    
    for (const protocolId of protocolOrder) {
      const protocol = OBD_PROTOCOLS[protocolId];
      
      try {
        console.log(`Testing protocol: ${protocol.name}`);
        
        // Set protocol
        await this.sendCommand(protocol.command);
        await this.delay(500); // Allow protocol to initialize
        
        // Test with standard PID
        const response = await this.sendCommand(protocol.testPID, 3000);
        
        if (this.isValidPIDResponse(response)) {
          console.log(`Protocol detected: ${protocol.name}`);
          return protocolId;
        }
        
      } catch (error) {
        // Protocol failed, try next
        continue;
      }
    }
    
    throw new Error('No compatible protocol found');
  }

  /**
   * Get protocol detection order based on vehicle year and preferences
   */
  getProtocolDetectionOrder() {
    // Most modern vehicles use CAN protocols, try these first
    return [
      'ISO15765_CAN_11BIT_500K',  // Most common modern protocol
      'ISO15765_CAN_29BIT_500K',
      'ISO15765_CAN_11BIT_250K',
      'ISO15765_CAN_29BIT_250K',
      'SAE_J1850_VPW',           // GM vehicles
      'SAE_J1850_PWM',           // Ford vehicles
      'ISO14230_KWP_FAST',       // European vehicles
      'ISO14230_KWP_5BAUD',
      'ISO9141_2'                // Older vehicles
    ];
  }

  // ========================================================================
  // HEALTH MONITORING & RECOVERY
  // ========================================================================

  /**
   * Start connection health monitoring
   */
  startHealthMonitoring() {
    if (this.healthMonitor.isMonitoring) return;
    
    this.healthMonitor.isMonitoring = true;
    this.healthMonitor.heartbeatInterval = setInterval(
      () => this.performHealthCheck(),
      HEALTH_CONFIG.heartbeatInterval
    );
  }

  /**
   * Stop health monitoring
   */
  stopHealthMonitoring() {
    this.healthMonitor.isMonitoring = false;
    
    if (this.healthMonitor.heartbeatInterval) {
      clearInterval(this.healthMonitor.heartbeatInterval);
      this.healthMonitor.heartbeatInterval = null;
    }
  }

  /**
   * Perform connection health check
   */
  async performHealthCheck() {
    try {
      const startTime = Date.now();
      
      // Send simple heartbeat command
      await this.sendCommand('0100', 2000); // Request supported PIDs
      
      const responseTime = Date.now() - startTime;
      this.updateHealthMetrics(true, responseTime);
      this.healthMonitor.consecutiveFailures = 0;
      
    } catch (error) {
      this.updateHealthMetrics(false, HEALTH_CONFIG.responseTimeError);
      this.healthMonitor.consecutiveFailures++;
      
      // Trigger recovery if too many failures
      if (this.healthMonitor.consecutiveFailures >= HEALTH_CONFIG.maxFailedHeartbeats) {
        this.triggerRecovery(ERROR_TYPES.ADAPTER_NOT_RESPONDING);
      }
    }
  }

  /**
   * Update connection health metrics and quality rating
   */
  updateHealthMetrics(success, responseTime) {
    const metrics = this.healthMonitor.metrics;
    
    metrics.totalRequests++;
    if (success) metrics.successfulRequests++;
    
    // Update rolling average response time
    metrics.avgResponseTime = (metrics.avgResponseTime + responseTime) / 2;
    metrics.lastHeartbeat = Date.now();
    
    // Calculate connection quality
    const successRate = metrics.successfulRequests / metrics.totalRequests;
    const quality = this.calculateConnectionQuality(successRate, metrics.avgResponseTime);
    
    if (quality !== this.healthMonitor.connectionQuality) {
      this.healthMonitor.connectionQuality = quality;
      this.emitEvent('qualityChange', { quality, metrics });
    }
  }

  /**
   * Calculate connection quality based on success rate and response time
   */
  calculateConnectionQuality(successRate, avgResponseTime) {
    const thresholds = HEALTH_CONFIG.qualityThresholds;
    
    if (successRate >= thresholds.excellent.successRate && 
        avgResponseTime <= thresholds.excellent.avgResponseTime) {
      return 'excellent';
    }
    
    if (successRate >= thresholds.good.successRate && 
        avgResponseTime <= thresholds.good.avgResponseTime) {
      return 'good';
    }
    
    if (successRate >= thresholds.fair.successRate && 
        avgResponseTime <= thresholds.fair.avgResponseTime) {
      return 'fair';
    }
    
    return 'poor';
  }

  // ========================================================================
  // ERROR HANDLING & RECOVERY
  // ========================================================================

  /**
   * Trigger recovery process based on error type
   */
  async triggerRecovery(errorType) {
    if (this.errorHandler.recoveryInProgress) return;
    
    this.errorHandler.recoveryInProgress = true;
    this.emitEvent('recovery', { type: 'started', errorType });
    
    try {
      const strategy = errorType.recoveryStrategy;
      const success = await this.executeRecoveryStrategy(strategy, errorType);
      
      if (success) {
        this.errorHandler.currentErrors = [];
        this.errorHandler.retryAttempts.clear();
        this.emitEvent('recovery', { type: 'success', strategy });
      } else {
        throw new Error(`Recovery strategy '${strategy}' failed`);
      }
      
    } catch (error) {
      this.emitEvent('recovery', { type: 'failed', error: error.message });
      this.updateState(CONNECTION_STATES.ERROR);
    } finally {
      this.errorHandler.recoveryInProgress = false;
    }
  }

  /**
   * Execute specific recovery strategy
   */
  async executeRecoveryStrategy(strategy, errorType) {
    switch (strategy) {
      case RECOVERY_STRATEGIES.RECONNECT:
        return await this.performFullReconnection();
        
      case RECOVERY_STRATEGIES.REINITIALIZE:
        return await this.performAdapterReinitialization();
        
      case RECOVERY_STRATEGIES.FALLBACK_PROTOCOL:
        return await this.performProtocolFallback();
        
      case RECOVERY_STRATEGIES.RETRY_PID:
        return true; // Handled at PID level
        
      case RECOVERY_STRATEGIES.RETRY_COMMAND:
        return true; // Handled at command level
        
      default:
        return false;
    }
  }

  // ========================================================================
  // UTILITY METHODS
  // ========================================================================

  /**
   * Update connection state and notify listeners
   */
  updateState(newState) {
    if (this.currentState !== newState) {
      const oldState = this.currentState;
      this.currentState = newState;
      this.emitEvent('stateChange', { oldState, newState });
    }
  }

  /**
   * Emit event to registered callbacks
   */
  emitEvent(eventType, data) {
    const callbacks = this.eventCallbacks[eventType] || [];
    callbacks.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error(`Error in event callback for ${eventType}:`, error);
      }
    });
  }

  /**
   * Register event callback
   */
  on(eventType, callback) {
    if (!this.eventCallbacks[eventType]) {
      this.eventCallbacks[eventType] = [];
    }
    this.eventCallbacks[eventType].push(callback);
  }

  /**
   * Utility delay function
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================================================
// EXPORT FOR IMPLEMENTATION
// ============================================================================

module.exports = {
  EnhancedOBDManager,
  ADAPTER_TYPES,
  OBD_PROTOCOLS,
  CONNECTION_STATES,
  HEALTH_CONFIG,
  ERROR_TYPES,
  RECOVERY_STRATEGIES
};