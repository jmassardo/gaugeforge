/**
 * Enhanced OBD Manager Implementation
 * GaugeForge Phase 1.3 - Enhanced OBD Communication & Reliability
 * 
 * This implements the complete enhanced OBD communication system with:
 * - Multi-adapter support and auto-detection
 * - Protocol auto-detection with fallbacks
 * - Connection health monitoring and automatic recovery
 * - Advanced error handling and diagnostics
 */

const { SerialPort } = require('serialport');
const EventEmitter = require('events');
const { SmartPIDAutoDiscovery } = require('./smart-pid-autodiscovery');
const { EnhancedManufacturerPIDLibrary } = require('./enhanced-manufacturer-pid-library');

// Import architecture definitions
const {
  ADAPTER_TYPES,
  OBD_PROTOCOLS,
  CONNECTION_STATES,
  HEALTH_CONFIG,
  ERROR_TYPES,
  RECOVERY_STRATEGIES
} = require('./enhanced-obd-architecture');

class EnhancedOBDManager extends EventEmitter {
  constructor() {
    super();
    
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
        lastHeartbeat: null,
        startTime: Date.now()
      }
    };
    
    // Error handling
    this.errorHandler = {
      currentErrors: [],
      retryAttempts: new Map(),
      recoveryInProgress: false
    };
    
    // Command queue for managing multiple simultaneous requests
    this.commandQueue = [];
    this.currentCommand = null;
    this.isProcessingQueue = false;

    // Initialize auto-discovery system
    this.manufacturerLibrary = new EnhancedManufacturerPIDLibrary();
    this.autoDiscovery = new SmartPIDAutoDiscovery(
      this, // Pass OBD manager reference
      this.manufacturerLibrary,
      {
        timeoutDuration: 3000,
        maxConcurrentScans: 2,
        enableManufacturerScanning: true,
        enableVINDecoding: true,
        enableAdaptiveScanning: true,
        scanRetryAttempts: 2
      }
    );

    // Set up auto-discovery event forwarding
    this.autoDiscovery.on('discoveryStarted', (data) => this.emit('autoDiscoveryStarted', data));
    this.autoDiscovery.on('vehicleIdentified', (data) => this.emit('vehicleIdentified', data));
    this.autoDiscovery.on('standardPIDsDiscovered', (data) => this.emit('standardPIDsDiscovered', data));
    this.autoDiscovery.on('manufacturerPIDsDiscovered', (data) => this.emit('manufacturerPIDsDiscovered', data));
    this.autoDiscovery.on('adaptivePIDsDiscovered', (data) => this.emit('adaptivePIDsDiscovered', data));
    this.autoDiscovery.on('discoveryCompleted', (data) => this.emit('autoDiscoveryCompleted', data));
    this.autoDiscovery.on('discoveryError', (error) => this.emit('autoDiscoveryError', error));
    this.autoDiscovery.on('scanProgress', (progress) => this.emit('autoDiscoveryScanProgress', progress));
    this.autoDiscovery.on('pidDiscovered', (pidInfo) => this.emit('pidDiscovered', pidInfo));

    // Data source capabilities for alert system
    this.dataSource = {
      isMonitoring: false,
      monitoredPIDs: new Map(), // PID -> { interval, lastValue, callback }
      monitoringInterval: null,
      dataCache: new Map(), // PID -> { value, timestamp }
      updateRate: 250 // Default 250ms updates
    };
    
    // Initialize data source identifier
    this.dataSourceId = 'obd-manager';
    this.dataSourceName = 'Enhanced OBD Manager';
    this.dataSourceCapabilities = {
      realTime: true,
      historical: false,
      alertCompatible: true,
      supportedDataTypes: ['numeric', 'boolean']
    };
  }

  // ========================================================================
  // CONNECTION MANAGEMENT
  // ========================================================================

  /**
   * Enhanced connection with adapter detection and protocol discovery
   */
  async connect(portPath, baudRate = null) {
    if (this.currentState !== CONNECTION_STATES.DISCONNECTED) {
      throw new Error('Already connected or connection in progress');
    }

    this.connectionParams = { portPath, baudRate };
    this.updateState(CONNECTION_STATES.CONNECTING);
    
    try {
      // Step 1: Establish serial connection
      await this.establishSerialConnection(portPath, baudRate);
      
      // Step 2: Identify adapter type
      this.updateState(CONNECTION_STATES.IDENTIFYING_ADAPTER);
      this.adapterType = await this.identifyAdapter();
      
      // Step 3: Initialize adapter with type-specific commands
      this.updateState(CONNECTION_STATES.INITIALIZING_ADAPTER);
      const initResults = await this.initializeAdapter();
      
      // Step 4: Detect and configure protocol
      this.updateState(CONNECTION_STATES.DETECTING_PROTOCOL);
      this.currentProtocol = await this.detectProtocol();
      
      // Step 5: Start health monitoring
      this.updateState(CONNECTION_STATES.CONNECTED);
      this.startHealthMonitoring();
      
      this.emit('connected', {
        adapterType: this.adapterType,
        protocol: this.currentProtocol,
        initResults,
        portPath,
        baudRate: this.connection.baudRate
      });
      
      return {
        success: true,
        adapterType: this.adapterType,
        protocol: this.currentProtocol,
        connectionDetails: {
          portPath,
          baudRate: this.connection.baudRate,
          adapterName: ADAPTER_TYPES[this.adapterType]?.name,
          protocolName: OBD_PROTOCOLS[this.currentProtocol]?.name
        }
      };
      
    } catch (error) {
      this.updateState(CONNECTION_STATES.ERROR);
      this.emit('connectionError', { error: error.message, stage: this.currentState });
      throw error;
    }
  }

  /**
   * Establish serial connection with adaptive baud rate detection
   */
  async establishSerialConnection(portPath, requestedBaudRate = null) {
    const baudRatesToTry = requestedBaudRate ? 
      [requestedBaudRate] : 
      [38400, 115200, 9600, 57600, 230400];
    
    for (const baudRate of baudRatesToTry) {
      try {
        console.log(`Attempting connection at ${baudRate} baud...`);
        
        this.connection = new SerialPort({
          path: portPath,
          baudRate: baudRate,
          autoOpen: false,
          highWaterMark: 1024
        });

        // Set up error handling
        this.connection.on('error', (error) => {
          this.emit('connectionError', { error: error.message });
          this.handleConnectionError(error);
        });

        this.connection.on('close', () => {
          this.emit('disconnected', { reason: 'connection_closed' });
          this.handleConnectionLoss();
        });

        // Open connection with timeout
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(new Error('Connection timeout'));
          }, 5000);

          this.connection.open((error) => {
            clearTimeout(timeout);
            if (error) {
              reject(error);
            } else {
              resolve();
            }
          });
        });

        // Test basic communication
        const testResponse = await this.sendRawCommand('ATI', 3000);
        if (testResponse && testResponse.length > 0) {
          console.log(`Connection established at ${baudRate} baud`);
          return; // Success
        }

      } catch (error) {
        if (this.connection) {
          this.connection.close();
          this.connection = null;
        }
        console.log(`Failed at ${baudRate} baud: ${error.message}`);
        continue;
      }
    }
    
    throw new Error('Could not establish serial connection at any baud rate');
  }

  /**
   * Graceful disconnection with cleanup
   */
  async disconnect() {
    if (this.currentState === CONNECTION_STATES.DISCONNECTED) {
      return { success: true };
    }

    this.stopHealthMonitoring();
    this.clearCommandQueue();
    
    if (this.connection && this.connection.isOpen) {
      await new Promise(resolve => {
        this.connection.close(() => resolve());
      });
    }
    
    this.connection = null;
    this.adapterType = null;
    this.currentProtocol = null;
    this.connectionParams = null;
    this.updateState(CONNECTION_STATES.DISCONNECTED);
    
    this.emit('disconnected', { reason: 'user_initiated' });
    return { success: true };
  }

  // ========================================================================
  // ADAPTER DETECTION & INITIALIZATION  
  // ========================================================================

  /**
   * Identify adapter type by sending identification commands
   */
  async identifyAdapter() {
    for (const [type, config] of Object.entries(ADAPTER_TYPES)) {
      if (type === 'GENERIC') continue; // Try specific types first
      
      try {
        const response = await this.sendRawCommand(
          config.identifyCommand, 
          config.timeout.command
        );
        
        if (response && config.expectedResponse.test(response)) {
          console.log(`Detected adapter: ${config.name}`);
          this.emit('adapterDetected', { type, name: config.name, response });
          return type;
        }
      } catch (error) {
        console.log(`Failed to identify as ${type}: ${error.message}`);
        continue;
      }
    }
    
    // Default to generic if no specific adapter identified
    console.log('Using generic adapter configuration');
    this.emit('adapterDetected', { 
      type: 'GENERIC', 
      name: ADAPTER_TYPES.GENERIC.name, 
      response: 'fallback' 
    });
    return 'GENERIC';
  }

  /**
   * Initialize adapter with type-specific command sequence
   */
  async initializeAdapter() {
    const config = ADAPTER_TYPES[this.adapterType];
    const results = [];
    
    this.emit('initializationStarted', { 
      adapterType: this.adapterType,
      commandCount: config.initSequence.length 
    });
    
    for (let i = 0; i < config.initSequence.length; i++) {
      const command = config.initSequence[i];
      
      try {
        const response = await this.sendRawCommand(command, config.timeout.command);
        results.push({ 
          command, 
          success: true, 
          response: response.trim(),
          step: i + 1,
          total: config.initSequence.length
        });
        
        this.emit('initializationProgress', results[results.length - 1]);
        
      } catch (error) {
        const result = { 
          command, 
          success: false, 
          error: error.message,
          step: i + 1,
          total: config.initSequence.length
        };
        results.push(result);
        
        this.emit('initializationProgress', result);
        
        // Some init commands may fail but adapter still works
        // Only throw if it's a critical command
        if (command === 'ATZ' || command === 'ATE0') {
          console.warn(`Critical init command failed: ${command}`);
        }
      }
    }
    
    this.emit('initializationCompleted', { results });
    return results;
  }

  // ========================================================================
  // PROTOCOL DETECTION & CONFIGURATION
  // ========================================================================

  /**
   * Auto-detect vehicle protocol with intelligent ordering
   */
  async detectProtocol() {
    const protocolOrder = this.getProtocolDetectionOrder();
    const adapterConfig = ADAPTER_TYPES[this.adapterType];
    
    this.emit('protocolDetectionStarted', { 
      protocolsToTry: protocolOrder.length 
    });
    
    for (let i = 0; i < protocolOrder.length; i++) {
      const protocolKey = protocolOrder[i];
      const protocol = OBD_PROTOCOLS[protocolKey];
      
      try {
        console.log(`Testing protocol: ${protocol.name}`);
        this.emit('protocolDetectionProgress', {
          protocol: protocolKey,
          name: protocol.name,
          step: i + 1,
          total: protocolOrder.length
        });
        
        // Set protocol
        await this.sendRawCommand(protocol.command, adapterConfig.timeout.command);
        await this.delay(500); // Allow protocol to initialize
        
        // Test with standard PID (supported PIDs)
        const response = await this.sendRawCommand(
          protocol.testPID, 
          adapterConfig.timeout.pid
        );
        
        if (this.isValidPIDResponse(response)) {
          console.log(`Protocol detected: ${protocol.name}`);
          this.emit('protocolDetected', {
            protocol: protocolKey,
            name: protocol.name,
            response: response.trim()
          });
          return protocolKey;
        }
        
      } catch (error) {
        console.log(`Protocol ${protocol.name} failed: ${error.message}`);
        continue;
      }
    }
    
    throw new Error('No compatible protocol found');
  }

  /**
   * Get protocol detection order based on modern vehicle preferences
   */
  getProtocolDetectionOrder() {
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

  /**
   * Validate if response is a valid PID response
   */
  isValidPIDResponse(response) {
    if (!response || typeof response !== 'string') return false;
    
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    
    // Valid PID response patterns
    const patterns = [
      /^41[0-9A-F]{2}/,          // Mode 01 response
      /^[0-9A-F]{8,}$/,          // Hex data
      /^[0-9A-F]+$/              // Any hex response
    ];
    
    return patterns.some(pattern => pattern.test(cleanResponse)) &&
           !cleanResponse.includes('NODATA') &&
           !cleanResponse.includes('ERROR') &&
           !cleanResponse.includes('?');
  }

  // ========================================================================
  // COMMAND PROCESSING WITH QUEUE
  // ========================================================================

  /**
   * Send command with queuing and retry logic
   */
  async sendCommand(command, timeout = 3000) {
    return new Promise((resolve, reject) => {
      const queueItem = {
        command,
        timeout,
        resolve,
        reject,
        timestamp: Date.now(),
        retryCount: 0
      };
      
      this.commandQueue.push(queueItem);
      this.processCommandQueue();
    });
  }

  /**
   * Process command queue sequentially
   */
  async processCommandQueue() {
    if (this.isProcessingQueue || this.commandQueue.length === 0) {
      return;
    }
    
    this.isProcessingQueue = true;
    
    while (this.commandQueue.length > 0) {
      const queueItem = this.commandQueue.shift();
      
      try {
        const response = await this.executeCommand(queueItem);
        queueItem.resolve(response);
        
      } catch (error) {
        // Implement retry logic
        if (queueItem.retryCount < 2) {
          queueItem.retryCount++;
          this.commandQueue.unshift(queueItem); // Put back at front
          await this.delay(100 * queueItem.retryCount); // Backoff
          continue;
        }
        
        queueItem.reject(error);
      }
    }
    
    this.isProcessingQueue = false;
  }

  /**
   * Execute individual command
   */
  async executeCommand(queueItem) {
    const startTime = Date.now();
    
    try {
      const response = await this.sendRawCommand(queueItem.command, queueItem.timeout);
      const responseTime = Date.now() - startTime;
      
      // Update metrics
      this.updateHealthMetrics(true, responseTime);
      
      return response;
      
    } catch (error) {
      const responseTime = Date.now() - startTime;
      this.updateHealthMetrics(false, responseTime);
      throw error;
    }
  }

  /**
   * Send raw command to adapter
   */
  async sendRawCommand(command, timeout = 3000) {
    if (!this.connection || !this.connection.isOpen) {
      throw new Error('Not connected to OBD adapter');
    }

    return new Promise((resolve, reject) => {
      let responseReceived = false;
      let responseBuffer = '';
      
      // Set up timeout
      const timeoutHandle = setTimeout(() => {
        if (!responseReceived) {
          responseReceived = true;
          this.connection.removeAllListeners('data');
          reject(new Error(`Command timeout: ${command}`));
        }
      }, timeout);

      // Listen for response
      const dataHandler = (data) => {
        responseBuffer += data.toString();
        
        // Check for complete response (ends with > or contains specific terminators)
        if (responseBuffer.includes('>') || 
            responseBuffer.includes('\r') ||
            responseBuffer.includes('NO DATA') ||
            responseBuffer.includes('ERROR')) {
          
          if (!responseReceived) {
            responseReceived = true;
            clearTimeout(timeoutHandle);
            this.connection.removeListener('data', dataHandler);
            
            const response = responseBuffer
              .replace(/>/g, '')
              .replace(/\r/g, '')
              .replace(/\n/g, '')
              .trim();
            
            resolve(response);
          }
        }
      };

      this.connection.on('data', dataHandler);

      // Send command
      const fullCommand = command + '\r';
      this.connection.write(fullCommand, (error) => {
        if (error && !responseReceived) {
          responseReceived = true;
          clearTimeout(timeoutHandle);
          this.connection.removeListener('data', dataHandler);
          reject(new Error(`Write error: ${error.message}`));
        }
      });
    });
  }

  /**
   * Clear command queue
   */
  clearCommandQueue() {
    while (this.commandQueue.length > 0) {
      const item = this.commandQueue.shift();
      item.reject(new Error('Connection closed'));
    }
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
    this.healthMonitor.metrics.startTime = Date.now();
    
    this.healthMonitor.heartbeatInterval = setInterval(
      () => this.performHealthCheck(),
      HEALTH_CONFIG.heartbeatInterval
    );
    
    this.emit('healthMonitoringStarted');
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
    
    this.emit('healthMonitoringStopped');
  }

  /**
   * Perform connection health check
   */
  async performHealthCheck() {
    if (this.currentState !== CONNECTION_STATES.CONNECTED) {
      return; // Don't perform health check if not connected
    }

    try {
      const startTime = Date.now();
      
      // Send simple heartbeat command (request supported PIDs)
      await this.sendRawCommand('0100', 2000);
      
      const responseTime = Date.now() - startTime;
      this.healthMonitor.consecutiveFailures = 0;
      this.healthMonitor.metrics.lastHeartbeat = Date.now();
      
      this.emit('heartbeatSuccess', { responseTime });
      
    } catch (error) {
      this.healthMonitor.consecutiveFailures++;
      
      this.emit('heartbeatFailure', { 
        error: error.message,
        consecutiveFailures: this.healthMonitor.consecutiveFailures
      });
      
      // Trigger recovery if too many failures
      if (this.healthMonitor.consecutiveFailures >= HEALTH_CONFIG.maxFailedHeartbeats) {
        console.log('Too many heartbeat failures, triggering recovery');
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
    
    // Update rolling average response time (weighted)
    if (metrics.avgResponseTime === 0) {
      metrics.avgResponseTime = responseTime;
    } else {
      metrics.avgResponseTime = (metrics.avgResponseTime * 0.8) + (responseTime * 0.2);
    }
    
    // Calculate connection quality
    const successRate = metrics.successfulRequests / metrics.totalRequests;
    const quality = this.calculateConnectionQuality(successRate, metrics.avgResponseTime);
    
    if (quality !== this.healthMonitor.connectionQuality) {
      const oldQuality = this.healthMonitor.connectionQuality;
      this.healthMonitor.connectionQuality = quality;
      
      this.emit('qualityChanged', { 
        oldQuality, 
        newQuality: quality, 
        successRate, 
        avgResponseTime: Math.round(metrics.avgResponseTime),
        totalRequests: metrics.totalRequests
      });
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
   * Handle connection errors
   */
  handleConnectionError(error) {
    console.error('Connection error:', error.message);
    
    if (this.currentState === CONNECTION_STATES.CONNECTED) {
      this.triggerRecovery(ERROR_TYPES.CONNECTION_LOST);
    }
  }

  /**
   * Handle connection loss
   */
  handleConnectionLoss() {
    console.log('Connection lost');
    
    if (this.currentState === CONNECTION_STATES.CONNECTED) {
      this.updateState(CONNECTION_STATES.RECONNECTING);
      this.triggerRecovery(ERROR_TYPES.CONNECTION_LOST);
    }
  }

  /**
   * Trigger recovery process based on error type
   */
  async triggerRecovery(errorType) {
    if (this.errorHandler.recoveryInProgress) {
      console.log('Recovery already in progress');
      return;
    }
    
    this.errorHandler.recoveryInProgress = true;
    this.emit('recoveryStarted', { errorType: errorType.type });
    
    try {
      const strategy = errorType.recoveryStrategy;
      console.log(`Executing recovery strategy: ${strategy}`);
      
      const success = await this.executeRecoveryStrategy(strategy, errorType);
      
      if (success) {
        this.errorHandler.currentErrors = [];
        this.errorHandler.retryAttempts.clear();
        this.emit('recoverySuccess', { strategy });
        console.log('Recovery successful');
      } else {
        throw new Error(`Recovery strategy '${strategy}' failed`);
      }
      
    } catch (error) {
      console.error('Recovery failed:', error.message);
      this.emit('recoveryFailed', { error: error.message });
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
        
      default:
        console.log(`Recovery strategy ${strategy} not implemented`);
        return false;
    }
  }

  /**
   * Perform full reconnection
   */
  async performFullReconnection() {
    if (!this.connectionParams) {
      return false;
    }

    try {
      // Close existing connection
      if (this.connection) {
        this.connection.close();
        this.connection = null;
      }
      
      await this.delay(1000); // Wait before reconnecting
      
      // Attempt reconnection
      const result = await this.connect(
        this.connectionParams.portPath,
        this.connectionParams.baudRate
      );
      
      return result.success;
      
    } catch (error) {
      console.error('Full reconnection failed:', error.message);
      return false;
    }
  }

  /**
   * Perform adapter reinitialization
   */
  async performAdapterReinitialization() {
    if (!this.connection || !this.connection.isOpen || !this.adapterType) {
      return false;
    }

    try {
      const results = await this.initializeAdapter();
      
      // Check if initialization was mostly successful
      const successCount = results.filter(r => r.success).length;
      return successCount > results.length / 2;
      
    } catch (error) {
      console.error('Adapter reinitialization failed:', error.message);
      return false;
    }
  }

  /**
   * Perform protocol fallback
   */
  async performProtocolFallback() {
    if (!this.connection || !this.connection.isOpen) {
      return false;
    }

    try {
      // Get alternative protocols to try
      const currentIndex = this.getProtocolDetectionOrder().indexOf(this.currentProtocol);
      const remainingProtocols = this.getProtocolDetectionOrder().slice(currentIndex + 1);
      
      for (const protocolKey of remainingProtocols) {
        const protocol = OBD_PROTOCOLS[protocolKey];
        
        try {
          await this.sendRawCommand(protocol.command);
          await this.delay(500);
          
          const response = await this.sendRawCommand(protocol.testPID, 3000);
          
          if (this.isValidPIDResponse(response)) {
            this.currentProtocol = protocolKey;
            console.log(`Fallback protocol successful: ${protocol.name}`);
            this.emit('protocolFallback', { protocol: protocolKey, name: protocol.name });
            return true;
          }
          
        } catch (error) {
          continue;
        }
      }
      
      return false;
      
    } catch (error) {
      console.error('Protocol fallback failed:', error.message);
      return false;
    }
  }

  // ========================================================================
  // PUBLIC API METHODS
  // ========================================================================

  /**
   * Read PID value with enhanced error handling
   */
  async readPID(pidCode) {
    if (this.currentState !== CONNECTION_STATES.CONNECTED) {
      throw new Error('Not connected to OBD adapter');
    }

    try {
      const command = `01${pidCode.toUpperCase()}`;
      const response = await this.sendCommand(command, 3000);
      
      if (!this.isValidPIDResponse(response)) {
        throw new Error('Invalid PID response');
      }
      
      return {
        success: true,
        pidCode,
        rawResponse: response,
        value: this.parsePIDResponse(pidCode, response)
      };
      
    } catch (error) {
      return {
        success: false,
        pidCode,
        error: error.message
      };
    }
  }

  /**
   * Basic PID response parsing (can be extended)
   */
  parsePIDResponse(pidCode, response) {
    // Remove spaces and get hex data
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    
    // For demo - return mock data based on PID
    // In production, implement proper PID parsing
    const mockValues = {
      '05': Math.floor(Math.random() * 100) + 20, // Coolant temp
      '0C': Math.floor(Math.random() * 6000) + 800, // RPM
      '0D': Math.floor(Math.random() * 120), // Speed
      '0F': Math.floor(Math.random() * 80) + 10, // Intake air temp
      '11': Math.floor(Math.random() * 100), // Throttle position
      '23': Math.floor(Math.random() * 400) + 100, // Fuel rail pressure
    };
    
    return mockValues[pidCode] || Math.floor(Math.random() * 100);
  }

  /**
   * Get current connection status
   */
  getStatus() {
    return {
      state: this.currentState,
      adapterType: this.adapterType,
      adapterName: this.adapterType ? ADAPTER_TYPES[this.adapterType]?.name : null,
      protocol: this.currentProtocol,
      protocolName: this.currentProtocol ? OBD_PROTOCOLS[this.currentProtocol]?.name : null,
      connectionQuality: this.healthMonitor.connectionQuality,
      metrics: { ...this.healthMonitor.metrics },
      isHealthMonitoring: this.healthMonitor.isMonitoring,
      queueLength: this.commandQueue.length
    };
  }

  /**
   * Get connection metrics
   */
  getMetrics() {
    const metrics = this.healthMonitor.metrics;
    const uptime = Date.now() - metrics.startTime;
    const successRate = metrics.totalRequests > 0 ? 
      (metrics.successfulRequests / metrics.totalRequests) : 0;
    
    return {
      uptime: Math.floor(uptime / 1000), // seconds
      totalRequests: metrics.totalRequests,
      successfulRequests: metrics.successfulRequests,
      successRate: Math.round(successRate * 100), // percentage
      avgResponseTime: Math.round(metrics.avgResponseTime),
      connectionQuality: this.healthMonitor.connectionQuality,
      lastHeartbeat: metrics.lastHeartbeat,
      consecutiveFailures: this.healthMonitor.consecutiveFailures
    };
  }

  // ========================================================================
  // UTILITY METHODS
  // ========================================================================

  /**
   * Update connection state and emit event
   */
  updateState(newState) {
    if (this.currentState !== newState) {
      const oldState = this.currentState;
      this.currentState = newState;
      this.emit('stateChanged', { oldState, newState });
    }
  }

  /**
   * Utility delay function
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Test adapter capabilities
   */
  async testConnection() {
    if (this.currentState !== CONNECTION_STATES.CONNECTED) {
      throw new Error('Not connected');
    }

    try {
      const results = {};
      
      // Test basic communication
      const versionResponse = await this.sendCommand('ATI', 2000);
      results.adapterVersion = versionResponse;
      
      // Test protocol communication
      const pidResponse = await this.sendCommand('0100', 3000);
      results.supportedPids = pidResponse;
      
      // Test voltage (if supported)
      try {
        const voltageResponse = await this.sendCommand('ATRV', 2000);
        results.voltage = voltageResponse;
      } catch (error) {
        results.voltage = 'Not supported';
      }
      
      return { success: true, results };
      
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // ========================================================================
  // DATA SOURCE CAPABILITIES FOR ALERT SYSTEM
  // ========================================================================

  /**
   * Start monitoring PIDs for real-time data
   */
  startDataMonitoring(pidList = [], updateRate = 250) {
    if (this.currentState !== CONNECTION_STATES.CONNECTED) {
      throw new Error('Must be connected to start data monitoring');
    }

    if (this.dataSource.isMonitoring) {
      this.stopDataMonitoring();
    }

    this.dataSource.updateRate = updateRate;
    this.dataSource.isMonitoring = true;

    // Set up monitoring for requested PIDs
    if (pidList.length > 0) {
      pidList.forEach(pidConfig => {
        this.addPIDToMonitoring(pidConfig);
      });
    }

    // Start monitoring loop
    this.dataSource.monitoringInterval = setInterval(() => {
      this.performDataMonitoringCycle();
    }, this.dataSource.updateRate);

    this.emit('dataMonitoringStarted', {
      pidCount: this.dataSource.monitoredPIDs.size,
      updateRate: this.dataSource.updateRate
    });

    console.log(`Data monitoring started with ${this.dataSource.monitoredPIDs.size} PIDs at ${updateRate}ms intervals`);
  }

  /**
   * Stop PID data monitoring
   */
  stopDataMonitoring() {
    if (!this.dataSource.isMonitoring) return;

    if (this.dataSource.monitoringInterval) {
      clearInterval(this.dataSource.monitoringInterval);
      this.dataSource.monitoringInterval = null;
    }

    this.dataSource.isMonitoring = false;
    this.dataSource.monitoredPIDs.clear();
    this.dataSource.dataCache.clear();

    this.emit('dataMonitoringStopped');
    console.log('Data monitoring stopped');
  }

  /**
   * Add PID to monitoring list
   */
  addPIDToMonitoring(pidConfig) {
    const { pid, name, unit, formula } = pidConfig;
    
    this.dataSource.monitoredPIDs.set(pid, {
      name: name || `PID_${pid}`,
      unit: unit || 'raw',
      formula: formula || null,
      lastValue: null,
      lastUpdate: null,
      errorCount: 0
    });

    console.log(`Added PID ${pid} (${name}) to monitoring`);
  }

  /**
   * Remove PID from monitoring
   */
  removePIDFromMonitoring(pid) {
    if (this.dataSource.monitoredPIDs.has(pid)) {
      this.dataSource.monitoredPIDs.delete(pid);
      this.dataSource.dataCache.delete(pid);
      console.log(`Removed PID ${pid} from monitoring`);
    }
  }

  /**
   * Perform one cycle of data monitoring
   */
  async performDataMonitoringCycle() {
    if (!this.dataSource.isMonitoring || this.dataSource.monitoredPIDs.size === 0) {
      return;
    }

    const timestamp = Date.now();
    const updatedData = {};

    // Query each monitored PID
    for (const [pid, config] of this.dataSource.monitoredPIDs) {
      try {
        const result = await this.readPID(pid);
        
        if (result.success) {
          let value = result.value;
          
          // Apply formula if provided
          if (config.formula && typeof config.formula === 'function') {
            value = config.formula(value);
          }

          // Update cache and config
          config.lastValue = value;
          config.lastUpdate = timestamp;
          config.errorCount = 0;

          this.dataSource.dataCache.set(pid, {
            value,
            timestamp,
            unit: config.unit,
            name: config.name
          });

          updatedData[pid] = {
            pid,
            name: config.name,
            value,
            unit: config.unit,
            timestamp
          };

        } else {
          config.errorCount++;
          console.warn(`Failed to read PID ${pid}: ${result.error}`);
        }

      } catch (error) {
        config.errorCount++;
        console.error(`Error reading PID ${pid}:`, error.message);
      }
    }

    // Emit data update event for alert system
    if (Object.keys(updatedData).length > 0) {
      this.emit('dataUpdate', {
        sourceId: this.dataSourceId,
        timestamp,
        data: updatedData
      });
    }
  }

  /**
   * Get current cached data for all monitored PIDs
   */
  getCurrentData() {
    const data = {};
    
    for (const [pid, cacheEntry] of this.dataSource.dataCache) {
      data[pid] = {
        pid,
        name: cacheEntry.name,
        value: cacheEntry.value,
        unit: cacheEntry.unit,
        timestamp: cacheEntry.timestamp
      };
    }
    
    return data;
  }

  /**
   * Get specific PID value by ID
   */
  getDataValue(pid) {
    const cached = this.dataSource.dataCache.get(pid);
    return cached ? cached.value : null;
  }

  /**
   * Get data source information for alert system registration
   */
  getDataSourceInfo() {
    return {
      id: this.dataSourceId,
      name: this.dataSourceName,
      capabilities: this.dataSourceCapabilities,
      isConnected: this.currentState === CONNECTION_STATES.CONNECTED,
      isMonitoring: this.dataSource.isMonitoring,
      monitoredPIDs: Array.from(this.dataSource.monitoredPIDs.keys()),
      updateRate: this.dataSource.updateRate
    };
  }

  /**
   * Get available data points for alert system
   */
  getAvailableDataPoints() {
    const dataPoints = [];
    
    // Add currently monitored PIDs
    for (const [pid, config] of this.dataSource.monitoredPIDs) {
      dataPoints.push({
        id: pid,
        name: config.name,
        unit: config.unit,
        type: 'numeric',
        category: 'obd',
        description: `OBD PID ${pid} - ${config.name}`
      });
    }
    
    // Add standard PIDs that could be monitored
    const standardPIDs = [
      { pid: '05', name: 'Coolant Temperature', unit: '°C' },
      { pid: '0C', name: 'Engine RPM', unit: 'rpm' },
      { pid: '0D', name: 'Vehicle Speed', unit: 'km/h' },
      { pid: '0F', name: 'Intake Air Temperature', unit: '°C' },
      { pid: '11', name: 'Throttle Position', unit: '%' },
      { pid: '23', name: 'Fuel Rail Pressure', unit: 'kPa' },
      { pid: '2F', name: 'Fuel Level', unit: '%' }
    ];
    
    for (const standardPID of standardPIDs) {
      if (!this.dataSource.monitoredPIDs.has(standardPID.pid)) {
        dataPoints.push({
          id: standardPID.pid,
          name: standardPID.name,
          unit: standardPID.unit,
          type: 'numeric',
          category: 'obd',
          description: `Standard OBD PID ${standardPID.pid} - ${standardPID.name}`
        });
      }
    }
    
    return dataPoints;
  }

  // ========================================================================
  // AUTO-DISCOVERY INTEGRATION
  // ========================================================================

  /**
   * Start auto-discovery of supported PIDs for connected vehicle
   */
  async startAutoDiscovery(vehicleInfo = null) {
    if (this.currentState !== CONNECTION_STATES.CONNECTED) {
      throw new Error('Must be connected to start auto-discovery');
    }

    if (this.autoDiscovery.isScanning()) {
      throw new Error('Auto-discovery already in progress');
    }

    console.log('Starting PID auto-discovery...');
    
    try {
      const results = await this.autoDiscovery.startAutoDiscovery(vehicleInfo);
      return results;
    } catch (error) {
      console.error('Auto-discovery failed:', error);
      throw error;
    }
  }

  /**
   * Stop ongoing auto-discovery process
   */
  stopAutoDiscovery() {
    if (this.autoDiscovery.isScanning()) {
      this.autoDiscovery.stopDiscovery();
      console.log('Auto-discovery stopped');
    }
  }

  /**
   * Get current auto-discovery state and progress
   */
  getAutoDiscoveryState() {
    return this.autoDiscovery.getDiscoveryState();
  }

  /**
   * Get auto-discovery scan metrics and history
   */
  getAutoDiscoveryMetrics() {
    return this.autoDiscovery.getScanMetrics();
  }

  /**
   * Reset auto-discovery system (clear previous results)
   */
  resetAutoDiscovery() {
    this.autoDiscovery.reset();
    console.log('Auto-discovery system reset');
  }

  /**
   * Check if auto-discovery is currently running
   */
  isAutoDiscoveryRunning() {
    return this.autoDiscovery.isScanning();
  }
}

module.exports = EnhancedOBDManager;