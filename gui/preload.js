/**
 * Preload Script for GaugeForge GUI
 * Provides secure IPC communication between main and renderer processes
 *
 * This script runs in the renderer process with access to Node.js APIs
 * and exposes only necessary functionality to the renderer through contextBridge
 */

const { contextBridge, ipcRenderer } = require('electron');

// Define the secure API that will be available in the renderer
const secureAPI = {
  // Configuration operations
  config: {
    open: () => ipcRenderer.invoke('open-configuration'),
    save: config => ipcRenderer.invoke('save-config', config),
    saveAs: config => ipcRenderer.invoke('save-as-config', config),
    loadDefaults: () => ipcRenderer.invoke('load-defaults'),
    validate: config => ipcRenderer.invoke('validate-config', config),
    getExamples: () => ipcRenderer.invoke('get-examples'),
    loadPIDs: () => ipcRenderer.invoke('load-pids'),
    reloadCurrent: () => ipcRenderer.invoke('reload-current-config'),
    loadExample: examplePath => ipcRenderer.invoke('load-example', examplePath),
    exportGaugeConfig: (filePath, configData) =>
      ipcRenderer.invoke('export-gauge-config', filePath, configData)
  },

  // Serial port operations
  serial: {
    list: () => ipcRenderer.invoke('list-serial-ports'),
    test: port => ipcRenderer.invoke('test-serial-connection', port)
  },

  // Arduino operations
  arduino: {
    upload: config => ipcRenderer.invoke('upload-to-arduino', config),
    test: () => ipcRenderer.invoke('test-arduino-connection')
  },

  // File operations
  file: {
    save: options => ipcRenderer.invoke('save-file', options),
    write: (path, data, encoding) => ipcRenderer.invoke('write-file', path, data, encoding)
  },

  // OBD Manager operations
  obd: {
    connect: config => ipcRenderer.invoke('obd-connect', config),
    disconnect: () => ipcRenderer.invoke('obd-disconnect'),
    getStatus: () => ipcRenderer.invoke('obd-get-status'),
    readPID: pid => ipcRenderer.invoke('obd-read-pid', pid),
    startMonitoring: pids => ipcRenderer.invoke('obd-start-monitoring', pids),
    stopMonitoring: () => ipcRenderer.invoke('obd-stop-monitoring')
  },

  // Calculated PID operations
  calculatedPIDs: {
    get: () => ipcRenderer.invoke('get-calculated-pids'),
    add: pid => ipcRenderer.invoke('add-calculated-pid', pid),
    update: (id, pid) => ipcRenderer.invoke('update-calculated-pid', id, pid),
    delete: id => ipcRenderer.invoke('delete-calculated-pid', id),
    test: (formula, inputs) => ipcRenderer.invoke('test-calculated-pid', formula, inputs)
  },

  // Application operations
  app: {
    getVersion: () => ipcRenderer.invoke('get-app-version'),
    showAbout: () => ipcRenderer.invoke('show-about-dialog'),
    quit: () => ipcRenderer.invoke('quit-app'),
    minimize: () => ipcRenderer.invoke('minimize-window'),
    maximize: () => ipcRenderer.invoke('maximize-window'),
    close: () => ipcRenderer.invoke('close-window')
  },

  // Event listeners (one-way communication from main to renderer)
  on: {
    configLoaded: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('load-configuration', listener);
      return () => ipcRenderer.removeListener('load-configuration', listener);
    },
    configSaved: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('config-saved', listener);
      return () => ipcRenderer.removeListener('config-saved', listener);
    },
    // Auto-discovery event listeners
    autoDiscoveryStarted: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('auto-discovery-started', listener);
      return () => ipcRenderer.removeListener('auto-discovery-started', listener);
    },
    autoDiscoveryProgress: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('auto-discovery-progress', listener);
      return () => ipcRenderer.removeListener('auto-discovery-progress', listener);
    },
    autoDiscoveryError: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('auto-discovery-error', listener);
      return () => ipcRenderer.removeListener('auto-discovery-error', listener);
    },
    autoDiscoveryCompleted: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('auto-discovery-completed', listener);
      return () => ipcRenderer.removeListener('auto-discovery-completed', listener);
    },
    pidDiscovered: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('pid-discovered', listener);
      return () => ipcRenderer.removeListener('pid-discovered', listener);
    }
    },
    obdData: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('obd-data', listener);
      return () => ipcRenderer.removeListener('obd-data', listener);
    },
    obdStatus: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('obd-status-changed', listener);
      return () => ipcRenderer.removeListener('obd-status-changed', listener);
    },
    uploadProgress: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('upload-progress', listener);
      return () => ipcRenderer.removeListener('upload-progress', listener);
    },
    error: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('error', listener);
      return () => ipcRenderer.removeListener('error', listener);
    },

    // Alert system events
    alertTriggered: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('alert-triggered', listener);
      return () => ipcRenderer.removeListener('alert-triggered', listener);
    },
    alertAcknowledged: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('alert-acknowledged', listener);
      return () => ipcRenderer.removeListener('alert-acknowledged', listener);
    },
    alertResolved: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('alert-resolved', listener);
      return () => ipcRenderer.removeListener('alert-resolved', listener);
    },
    alertMonitoringStatus: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('alert-monitoring-status', listener);
      return () => ipcRenderer.removeListener('alert-monitoring-status', listener);
    },
    showAlertDashboard: callback => {
      const listener = (event, ...args) => callback(...args);
      ipcRenderer.on('show-alert-dashboard', listener);
      return () => ipcRenderer.removeListener('show-alert-dashboard', listener);
    }
  },

  // Smart PID Features
  smartPID: {
    // Auto discovery
    startAutoDiscovery: (vehicleInfo, options) =>
      ipcRenderer.invoke('start-auto-discovery', { vehicleInfo, options }),
    stopAutoDiscovery: () => ipcRenderer.invoke('stop-auto-discovery'),
    getAutoDiscoveryStatus: () => ipcRenderer.invoke('get-auto-discovery-status'),

    // Performance profiling
    startPerformanceProfiling: pidCodes =>
      ipcRenderer.invoke('start-performance-profiling', pidCodes),
    getPerformanceMetrics: pidCode => ipcRenderer.invoke('get-performance-metrics', pidCode),

    // Conditional activation
    setConditionalActivation: (pidCode, conditions) =>
      ipcRenderer.invoke('set-conditional-activation', { pidCode, conditions }),
    getConditionalStatus: pidCode => ipcRenderer.invoke('get-conditional-status', pidCode),

    // PID batching
    createPIDBatch: (batchConfig, pidCodes) =>
      ipcRenderer.invoke('create-pid-batch', { batchConfig, pidCodes }),
    optimizePIDBatches: options => ipcRenderer.invoke('optimize-pid-batches', options)
  },

  // I2C Expansion
  i2cExpansion: {
    // Initialize I2C expansion manager
    init: config => ipcRenderer.invoke('init-i2c-expansion', config),

    // Expander management
    addExpander: (address, config) => ipcRenderer.invoke('add-i2c-expander', { address, config }),
    removeExpander: address => ipcRenderer.invoke('remove-i2c-expander', address),

    // Pin management
    assignPins: params => ipcRenderer.invoke('i2c-assign-pins', params),
    assignPinsLegacy: (gaugeId, pinCount) =>
      ipcRenderer.invoke('assign-i2c-pins', { gaugeId, pinCount }),
    releasePins: gaugeId => ipcRenderer.invoke('release-i2c-pins', gaugeId),

    // Status and scanning
    getStatus: () => ipcRenderer.invoke('get-i2c-expansion-status'),
    scanExpanders: () => ipcRenderer.invoke('scan-i2c-expanders'),

    // Code generation
    generateArduinoCode: () => ipcRenderer.invoke('generate-i2c-arduino-code')
  },

  // Advanced Alert System
  alerts: {
    // Condition management
    createCondition: conditionConfig =>
      ipcRenderer.invoke('create-alert-condition', conditionConfig),
    updateCondition: (conditionId, updates) =>
      ipcRenderer.invoke('update-alert-condition', { conditionId, updates }),
    removeCondition: conditionId => ipcRenderer.invoke('remove-alert-condition', conditionId),
    toggleCondition: (conditionId, enabled) =>
      ipcRenderer.invoke('toggle-alert-condition', { conditionId, enabled }),
    getConditions: () => ipcRenderer.invoke('get-alert-conditions'),

    // Alert management
    getActiveAlerts: () => ipcRenderer.invoke('get-active-alerts'),
    getAlertHistory: options => ipcRenderer.invoke('get-alert-history', options),
    acknowledgeAlert: (alertId, user) => ipcRenderer.invoke('acknowledge-alert', { alertId, user }),
    resolveAlert: alertId => ipcRenderer.invoke('resolve-alert', alertId),

    // Monitoring control
    startMonitoring: () => ipcRenderer.invoke('start-alert-monitoring'),
    stopMonitoring: () => ipcRenderer.invoke('stop-alert-monitoring'),
    getStatistics: () => ipcRenderer.invoke('get-alert-statistics'),

    // Configuration
    exportConfiguration: () => ipcRenderer.invoke('export-alert-configuration'),
    importConfiguration: configuration =>
      ipcRenderer.invoke('import-alert-configuration', configuration),

    // Dashboard
    showDashboard: () => ipcRenderer.invoke('show-alert-dashboard')
  },

  // Platform management
  platformManager: {
    getPlatforms: () => ipcRenderer.invoke('get-platforms'),
    setPlatform: platformName => ipcRenderer.invoke('set-platform', platformName),
    getCurrentPlatform: () => ipcRenderer.invoke('get-current-platform'),
    validateConfiguration: config => ipcRenderer.invoke('validate-platform-configuration', config),
    getRecommendedPins: gaugeCount => ipcRenderer.invoke('get-recommended-pins', gaugeCount),
    generatePlatformCode: config => ipcRenderer.invoke('generate-platform-code', config)
  },

  // Error handling and logging
  errorHandler: {
    getLogs: options => ipcRenderer.invoke('get-error-logs', options),
    clearLogs: () => ipcRenderer.invoke('clear-error-logs'),
    setLogLevel: level => ipcRenderer.invoke('set-log-level', level),
    reportError: errorData => ipcRenderer.invoke('report-error', errorData),
    testErrorHandling: errorType => ipcRenderer.invoke('test-error-handling', errorType)
  },

  // Error handling
  errorHandler: {
    reportError: error => ipcRenderer.invoke('report-error', error),
    getErrorHistory: () => ipcRenderer.invoke('get-error-history'),
    clearErrorHistory: () => ipcRenderer.invoke('clear-error-history')
  },

  // Utility functions
  utils: {
    formatFileSize: bytes => {
      const units = ['B', 'KB', 'MB', 'GB'];
      let size = bytes;
      let unitIndex = 0;
      while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex++;
      }
      return `${size.toFixed(1)} ${units[unitIndex]}`;
    },

    validateYAML: yamlString => {
      try {
        // Basic YAML validation - actual validation happens in main process
        return { isValid: true, error: null };
      } catch (error) {
        return { isValid: false, error: error.message };
      }
    },

    debounce: (func, wait) => {
      let timeout;
      return function executedFunction(...args) {
        const later = () => {
          clearTimeout(timeout);
          func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
      };
    }
  },

  // System and debugging
  system: {
    ready: () => ipcRenderer.invoke('renderer-ready')
  },

  // Live Data Monitoring with secure IPC events
  liveData: {
    startMonitoring: config => ipcRenderer.invoke('start-live-monitoring', config),
    stopMonitoring: () => ipcRenderer.invoke('stop-live-monitoring'),
    
    // Event listeners for live data updates
    onUpdate: callback => {
      const listener = (event, data) => callback(data);
      ipcRenderer.on('live-data-update', listener);
      return () => ipcRenderer.removeListener('live-data-update', listener);
    },
    onError: callback => {
      const listener = (event, error) => callback(error);
      ipcRenderer.on('live-data-error', listener);
      return () => ipcRenderer.removeListener('live-data-error', listener);
    },
    onCalculatedResults: callback => {
      const listener = (event, results) => callback(results);
      ipcRenderer.on('calculated-pid-results', listener);
      return () => ipcRenderer.removeListener('calculated-pid-results', listener);
    },
    onCalculatedPidAdded: callback => {
      const listener = (event, details) => callback(details);
      ipcRenderer.on('calculated-pid-added', listener);
      return () => ipcRenderer.removeListener('calculated-pid-added', listener);
    },
    onCalculatedPidRemoved: callback => {
      const listener = (event, details) => callback(details);
      ipcRenderer.on('calculated-pid-removed', listener);
      return () => ipcRenderer.removeListener('calculated-pid-removed', listener);
    }
  },

  // Auto Discovery with secure IPC events
  autoDiscovery: {
    start: config => ipcRenderer.invoke('start-auto-discovery', config),
    stop: () => ipcRenderer.invoke('stop-auto-discovery'),
    getResults: () => ipcRenderer.invoke('get-discovery-results'),
    
    // Event listeners for auto discovery updates
    onProgressUpdate: callback => {
      const listener = (event, data) => callback(data);
      ipcRenderer.on('auto-discovery-progress', listener);
      return () => ipcRenderer.removeListener('auto-discovery-progress', listener);
    },
    onPIDDiscovered: callback => {
      const listener = (event, pidData) => callback(pidData);
      ipcRenderer.on('pid-discovered', listener);
      return () => ipcRenderer.removeListener('pid-discovered', listener);
    },
    onDiscoveryComplete: callback => {
      const listener = (event, results) => callback(results);
      ipcRenderer.on('auto-discovery-complete', listener);
      return () => ipcRenderer.removeListener('auto-discovery-complete', listener);
    }
  },

  // Error Handler with secure reporting
  errorHandler: {
    reportError: error => ipcRenderer.invoke('report-error', error),
    testErrorHandling: errorType => ipcRenderer.invoke('test-error-handling', errorType),
    getErrorStats: () => ipcRenderer.invoke('get-error-stats')
  }
};

// Expose the secure API to the renderer process
contextBridge.exposeInMainWorld('gaugeForgeAPI', secureAPI);
console.log('🔒 Preload script loaded - Secure IPC bridge established');
console.log('🔍 Debug: Exposing gaugeForgeAPI with keys:', Object.keys(secureAPI));

// Expose a minimal set of Node.js-like utilities
contextBridge.exposeInMainWorld('nodeUtils', {
  platform: process.platform,
  arch: process.arch,
  versions: {
    node: process.versions.node,
    electron: process.versions.electron,
    chrome: process.versions.chrome
  }
});

// Development helpers (only in dev mode)
if (process.env.NODE_ENV === 'development') {
  contextBridge.exposeInMainWorld('devTools', {
    openDevTools: () => ipcRenderer.invoke('open-dev-tools'),
    reload: () => ipcRenderer.invoke('reload-window'),
    toggleDevTools: () => ipcRenderer.invoke('toggle-dev-tools')
  });
}

console.log('🔒 Preload script loaded - Secure IPC bridge established');
