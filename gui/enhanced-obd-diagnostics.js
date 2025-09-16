/**
 * Enhanced OBD Error Handling & Diagnostics
 * GaugeForge Phase 1.3 - Enhanced OBD Communication Reliability
 * 
 * Comprehensive error handling, diagnostics, and logging system for OBD communication:
 * - Detailed error classification and analysis
 * - Diagnostic data collection and reporting
 * - Recovery strategy recommendations
 * - Performance monitoring and alerts
 */

const fs = require('fs').promises;
const path = require('path');
const EventEmitter = require('events');

class EnhancedOBDDiagnostics extends EventEmitter {
  constructor(options = {}) {
    super();
    
    this.options = {
      logLevel: options.logLevel || 'info',
      logToFile: options.logToFile !== false,
      logDirectory: options.logDirectory || './logs',
      maxLogFiles: options.maxLogFiles || 10,
      diagnosticsEnabled: options.diagnosticsEnabled !== false,
      performanceMonitoring: options.performanceMonitoring !== false,
      ...options
    };
    
    // Error tracking
    this.errorHistory = [];
    this.errorPatterns = new Map();
    this.diagnosticData = {
      connectionAttempts: 0,
      successfulConnections: 0,
      totalCommands: 0,
      failedCommands: 0,
      averageResponseTime: 0,
      protocolChanges: 0,
      recoveryAttempts: 0,
      successfulRecoveries: 0,
      adaptersDetected: [],
      commonErrors: new Map(),
      performanceMetrics: {
        connectionTime: [],
        commandResponseTime: [],
        recoveryTime: []
      }
    };
    
    // Log file management
    this.currentLogFile = null;
    this.logRotationSize = 10 * 1024 * 1024; // 10MB
    
    this.initializeLogging();
  }

  // ========================================================================
  // INITIALIZATION & SETUP
  // ========================================================================

  /**
   * Initialize logging system
   */
  async initializeLogging() {
    if (!this.options.logToFile) return;
    
    try {
      await fs.mkdir(this.options.logDirectory, { recursive: true });
      
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const logFileName = `obd-diagnostics-${timestamp}.log`;
      this.currentLogFile = path.join(this.options.logDirectory, logFileName);
      
      await this.log('info', 'Enhanced OBD Diagnostics initialized', {
        version: '1.0.0',
        logFile: this.currentLogFile,
        options: this.options
      });
      
      // Clean up old log files
      await this.cleanupOldLogs();
      
    } catch (error) {
      console.error('Failed to initialize logging:', error);
    }
  }

  // ========================================================================
  // ERROR HANDLING & CLASSIFICATION
  // ========================================================================

  /**
   * Handle and classify OBD error
   */
  handleError(error, context = {}) {
    const errorInfo = this.classifyError(error, context);
    
    // Record error
    this.recordError(errorInfo);
    
    // Emit error event
    this.emit('error', errorInfo);
    
    // Log error
    this.log('error', `OBD Error: ${errorInfo.type}`, errorInfo);
    
    // Update diagnostics
    this.updateDiagnostics('error', errorInfo);
    
    // Generate recommendations
    const recommendations = this.generateErrorRecommendations(errorInfo);
    
    return {
      error: errorInfo,
      recommendations,
      diagnostics: this.getDiagnosticSummary()
    };
  }

  /**
   * Classify error by type and severity
   */
  classifyError(error, context) {
    const errorMessage = error.message || error.toString();
    const timestamp = new Date().toISOString();
    
    // Connection-related errors
    if (this.isConnectionError(errorMessage)) {
      return {
        id: this.generateErrorId(),
        type: 'CONNECTION_ERROR',
        severity: 'high',
        message: errorMessage,
        category: 'connection',
        subtype: this.getConnectionErrorSubtype(errorMessage),
        timestamp,
        context,
        recoverable: true,
        recoveryStrategy: 'reconnect'
      };
    }
    
    // Protocol-related errors
    if (this.isProtocolError(errorMessage)) {
      return {
        id: this.generateErrorId(),
        type: 'PROTOCOL_ERROR',
        severity: 'medium',
        message: errorMessage,
        category: 'protocol',
        subtype: this.getProtocolErrorSubtype(errorMessage),
        timestamp,
        context,
        recoverable: true,
        recoveryStrategy: 'fallback_protocol'
      };
    }
    
    // Adapter-related errors
    if (this.isAdapterError(errorMessage)) {
      return {
        id: this.generateErrorId(),
        type: 'ADAPTER_ERROR',
        severity: 'high',
        message: errorMessage,
        category: 'adapter',
        subtype: this.getAdapterErrorSubtype(errorMessage),
        timestamp,
        context,
        recoverable: true,
        recoveryStrategy: 'reinitialize'
      };
    }
    
    // Communication timeout errors
    if (this.isTimeoutError(errorMessage)) {
      return {
        id: this.generateErrorId(),
        type: 'TIMEOUT_ERROR',
        severity: 'medium',
        message: errorMessage,
        category: 'communication',
        subtype: 'timeout',
        timestamp,
        context,
        recoverable: true,
        recoveryStrategy: 'retry'
      };
    }
    
    // Data parsing errors
    if (this.isDataError(errorMessage)) {
      return {
        id: this.generateErrorId(),
        type: 'DATA_ERROR',
        severity: 'low',
        message: errorMessage,
        category: 'data',
        subtype: this.getDataErrorSubtype(errorMessage),
        timestamp,
        context,
        recoverable: true,
        recoveryStrategy: 'retry'
      };
    }
    
    // Generic/unknown errors
    return {
      id: this.generateErrorId(),
      type: 'UNKNOWN_ERROR',
      severity: 'medium',
      message: errorMessage,
      category: 'unknown',
      subtype: 'generic',
      timestamp,
      context,
      recoverable: false,
      recoveryStrategy: 'manual_intervention'
    };
  }

  /**
   * Error type detection methods
   */
  isConnectionError(message) {
    const patterns = [
      /ENOENT/i, /cannot open/i, /port not found/i, /access denied/i,
      /connection refused/i, /device not ready/i, /no such device/i
    ];
    return patterns.some(pattern => pattern.test(message));
  }

  isProtocolError(message) {
    const patterns = [
      /protocol/i, /no protocol/i, /unable to connect/i, /bus init/i,
      /can error/i, /lin error/i, /protocol error/i
    ];
    return patterns.some(pattern => pattern.test(message));
  }

  isAdapterError(message) {
    const patterns = [
      /adapter/i, /elm327/i, /stn/i, /not responding/i,
      /initialization failed/i, /adapter timeout/i
    ];
    return patterns.some(pattern => pattern.test(message));
  }

  isTimeoutError(message) {
    const patterns = [/timeout/i, /timed out/i, /no response/i];
    return patterns.some(pattern => pattern.test(message));
  }

  isDataError(message) {
    const patterns = [
      /no data/i, /invalid response/i, /parse error/i,
      /malformed/i, /invalid hex/i, /checksum/i
    ];
    return patterns.some(pattern => pattern.test(message));
  }

  /**
   * Get error subtype for more specific classification
   */
  getConnectionErrorSubtype(message) {
    if (/ENOENT|not found/i.test(message)) return 'device_not_found';
    if (/access denied|permission/i.test(message)) return 'permission_denied';
    if (/busy|in use/i.test(message)) return 'device_busy';
    if (/connection refused/i.test(message)) return 'connection_refused';
    return 'generic_connection';
  }

  getProtocolErrorSubtype(message) {
    if (/can/i.test(message)) return 'can_protocol';
    if (/kwp|iso14230/i.test(message)) return 'kwp_protocol';
    if (/iso9141/i.test(message)) return 'iso9141_protocol';
    if (/j1850/i.test(message)) return 'j1850_protocol';
    return 'generic_protocol';
  }

  getAdapterErrorSubtype(message) {
    if (/elm327/i.test(message)) return 'elm327_specific';
    if (/stn/i.test(message)) return 'stn_specific';
    if (/initialization/i.test(message)) return 'init_failure';
    return 'generic_adapter';
  }

  getDataErrorSubtype(message) {
    if (/no data/i.test(message)) return 'no_data_available';
    if (/invalid response/i.test(message)) return 'invalid_format';
    if (/checksum/i.test(message)) return 'checksum_error';
    return 'generic_data';
  }

  // ========================================================================
  // ERROR TRACKING & ANALYSIS
  // ========================================================================

  /**
   * Record error for tracking and analysis
   */
  recordError(errorInfo) {
    this.errorHistory.push(errorInfo);
    
    // Update error pattern tracking
    const patternKey = `${errorInfo.type}_${errorInfo.subtype}`;
    const currentCount = this.errorPatterns.get(patternKey) || 0;
    this.errorPatterns.set(patternKey, currentCount + 1);
    
    // Update common errors map
    const errorType = errorInfo.type;
    const commonCount = this.diagnosticData.commonErrors.get(errorType) || 0;
    this.diagnosticData.commonErrors.set(errorType, commonCount + 1);
    
    // Limit history size
    if (this.errorHistory.length > 1000) {
      this.errorHistory = this.errorHistory.slice(-500);
    }
    
    this.emit('errorRecorded', errorInfo);
  }

  /**
   * Analyze error patterns and trends
   */
  analyzeErrorPatterns() {
    const recentErrors = this.errorHistory.slice(-50);
    const analysis = {
      totalErrors: this.errorHistory.length,
      recentErrors: recentErrors.length,
      errorFrequency: this.calculateErrorFrequency(recentErrors),
      mostCommonErrors: this.getMostCommonErrors(5),
      errorTrends: this.calculateErrorTrends(recentErrors),
      recommendations: []
    };
    
    // Generate recommendations based on patterns
    if (analysis.errorFrequency > 0.5) {
      analysis.recommendations.push('High error rate detected - check connection stability');
    }
    
    const connectionErrors = recentErrors.filter(e => e.category === 'connection');
    if (connectionErrors.length > recentErrors.length * 0.3) {
      analysis.recommendations.push('Frequent connection errors - verify cable and port');
    }
    
    const protocolErrors = recentErrors.filter(e => e.category === 'protocol');
    if (protocolErrors.length > 5) {
      analysis.recommendations.push('Protocol detection issues - try manual protocol selection');
    }
    
    return analysis;
  }

  /**
   * Calculate error frequency (errors per hour)
   */
  calculateErrorFrequency(errors) {
    if (errors.length < 2) return 0;
    
    const oldest = new Date(errors[0].timestamp);
    const newest = new Date(errors[errors.length - 1].timestamp);
    const timeSpanHours = (newest - oldest) / (1000 * 60 * 60);
    
    return timeSpanHours > 0 ? errors.length / timeSpanHours : 0;
  }

  /**
   * Get most common error types
   */
  getMostCommonErrors(limit = 5) {
    return Array.from(this.diagnosticData.commonErrors.entries())
      .sort(([,a], [,b]) => b - a)
      .slice(0, limit)
      .map(([type, count]) => ({ type, count }));
  }

  /**
   * Calculate error trends
   */
  calculateErrorTrends(errors) {
    const hourlyBuckets = new Map();
    const now = new Date();
    
    // Create hourly buckets for last 24 hours
    for (let i = 23; i >= 0; i--) {
      const hour = new Date(now.getTime() - (i * 60 * 60 * 1000));
      const bucketKey = hour.toISOString().substring(0, 13);
      hourlyBuckets.set(bucketKey, 0);
    }
    
    // Fill buckets with error counts
    errors.forEach(error => {
      const errorHour = error.timestamp.substring(0, 13);
      if (hourlyBuckets.has(errorHour)) {
        hourlyBuckets.set(errorHour, hourlyBuckets.get(errorHour) + 1);
      }
    });
    
    return Array.from(hourlyBuckets.entries()).map(([hour, count]) => ({
      hour,
      count
    }));
  }

  // ========================================================================
  // DIAGNOSTICS & MONITORING
  // ========================================================================

  /**
   * Update diagnostic data
   */
  updateDiagnostics(event, data) {
    switch (event) {
      case 'connectionAttempt':
        this.diagnosticData.connectionAttempts++;
        break;
        
      case 'connectionSuccess':
        this.diagnosticData.successfulConnections++;
        if (data.connectionTime) {
          this.diagnosticData.performanceMetrics.connectionTime.push(data.connectionTime);
        }
        break;
        
      case 'command':
        this.diagnosticData.totalCommands++;
        if (data.responseTime) {
          this.diagnosticData.performanceMetrics.commandResponseTime.push(data.responseTime);
        }
        break;
        
      case 'commandFailure':
        this.diagnosticData.failedCommands++;
        break;
        
      case 'protocolChange':
        this.diagnosticData.protocolChanges++;
        break;
        
      case 'recovery':
        this.diagnosticData.recoveryAttempts++;
        break;
        
      case 'recoverySuccess':
        this.diagnosticData.successfulRecoveries++;
        if (data.recoveryTime) {
          this.diagnosticData.performanceMetrics.recoveryTime.push(data.recoveryTime);
        }
        break;
        
      case 'adapterDetected':
        if (data.type && !this.diagnosticData.adaptersDetected.includes(data.type)) {
          this.diagnosticData.adaptersDetected.push(data.type);
        }
        break;
        
      case 'error':
        // Already handled in recordError
        break;
    }
    
    // Emit diagnostics update event
    this.emit('diagnosticsUpdated', {
      event,
      data,
      summary: this.getDiagnosticSummary()
    });
  }

  /**
   * Get comprehensive diagnostic summary
   */
  getDiagnosticSummary() {
    const connectionSuccessRate = this.diagnosticData.connectionAttempts > 0 ?
      (this.diagnosticData.successfulConnections / this.diagnosticData.connectionAttempts) * 100 : 0;
    
    const commandSuccessRate = this.diagnosticData.totalCommands > 0 ?
      ((this.diagnosticData.totalCommands - this.diagnosticData.failedCommands) / this.diagnosticData.totalCommands) * 100 : 0;
    
    const recoverySuccessRate = this.diagnosticData.recoveryAttempts > 0 ?
      (this.diagnosticData.successfulRecoveries / this.diagnosticData.recoveryAttempts) * 100 : 0;
    
    return {
      overview: {
        connectionSuccessRate: Math.round(connectionSuccessRate),
        commandSuccessRate: Math.round(commandSuccessRate),
        recoverySuccessRate: Math.round(recoverySuccessRate),
        totalErrors: this.errorHistory.length,
        adaptersDetected: this.diagnosticData.adaptersDetected.length
      },
      performance: {
        avgConnectionTime: this.calculateAverage(this.diagnosticData.performanceMetrics.connectionTime),
        avgCommandResponseTime: this.calculateAverage(this.diagnosticData.performanceMetrics.commandResponseTime),
        avgRecoveryTime: this.calculateAverage(this.diagnosticData.performanceMetrics.recoveryTime)
      },
      reliability: {
        connectionAttempts: this.diagnosticData.connectionAttempts,
        successfulConnections: this.diagnosticData.successfulConnections,
        commandFailures: this.diagnosticData.failedCommands,
        protocolChanges: this.diagnosticData.protocolChanges,
        recoveryAttempts: this.diagnosticData.recoveryAttempts
      },
      errorAnalysis: this.analyzeErrorPatterns()
    };
  }

  // ========================================================================
  // RECOMMENDATIONS & SUGGESTIONS
  // ========================================================================

  /**
   * Generate error-specific recommendations
   */
  generateErrorRecommendations(errorInfo) {
    const recommendations = [];
    
    switch (errorInfo.type) {
      case 'CONNECTION_ERROR':
        recommendations.push(
          'Verify OBD-II cable connection to vehicle',
          'Check serial port permissions and driver installation',
          'Try different USB port or cable',
          'Ensure vehicle ignition is ON'
        );
        break;
        
      case 'PROTOCOL_ERROR':
        recommendations.push(
          'Try automatic protocol detection',
          'Manually select vehicle-specific protocol',
          'Check if vehicle supports OBD-II (1996+ in US)',
          'Verify adapter compatibility'
        );
        break;
        
      case 'ADAPTER_ERROR':
        recommendations.push(
          'Power cycle the OBD adapter',
          'Update adapter firmware if available',
          'Try different baud rates',
          'Replace adapter if consistently failing'
        );
        break;
        
      case 'TIMEOUT_ERROR':
        recommendations.push(
          'Increase command timeout values',
          'Check for interference or poor connection',
          'Reduce command frequency',
          'Verify vehicle ECU is responsive'
        );
        break;
        
      case 'DATA_ERROR':
        recommendations.push(
          'Retry the command',
          'Check if PID is supported by vehicle',
          'Verify protocol configuration',
          'Update PID definitions'
        );
        break;
        
      default:
        recommendations.push(
          'Check system logs for more details',
          'Restart the application',
          'Contact support with error details'
        );
    }
    
    return recommendations;
  }

  /**
   * Generate system health recommendations
   */
  generateHealthRecommendations() {
    const summary = this.getDiagnosticSummary();
    const recommendations = [];
    
    // Connection reliability
    if (summary.overview.connectionSuccessRate < 80) {
      recommendations.push({
        category: 'connection',
        priority: 'high',
        message: 'Low connection success rate - check hardware connections',
        details: `Success rate: ${summary.overview.connectionSuccessRate}%`
      });
    }
    
    // Command reliability
    if (summary.overview.commandSuccessRate < 85) {
      recommendations.push({
        category: 'commands',
        priority: 'medium',
        message: 'High command failure rate - consider protocol optimization',
        details: `Command success rate: ${summary.overview.commandSuccessRate}%`
      });
    }
    
    // Performance
    if (summary.performance.avgCommandResponseTime > 1000) {
      recommendations.push({
        category: 'performance',
        priority: 'medium',
        message: 'Slow command response times detected',
        details: `Average: ${summary.performance.avgCommandResponseTime}ms`
      });
    }
    
    // Error frequency
    const errorAnalysis = summary.errorAnalysis;
    if (errorAnalysis.errorFrequency > 5) {
      recommendations.push({
        category: 'stability',
        priority: 'high',
        message: 'High error frequency - system may be unstable',
        details: `${errorAnalysis.errorFrequency.toFixed(1)} errors per hour`
      });
    }
    
    return recommendations;
  }

  // ========================================================================
  // LOGGING & REPORTING
  // ========================================================================

  /**
   * Log message with appropriate level
   */
  async log(level, message, data = null) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level: level.toUpperCase(),
      message,
      data
    };
    
    // Console output
    if (this.shouldLogToConsole(level)) {
      const logOutput = `${logEntry.timestamp} [${logEntry.level}] ${message}`;
      
      switch (level) {
        case 'error':
          console.error(logOutput, data || '');
          break;
        case 'warn':
          console.warn(logOutput, data || '');
          break;
        case 'info':
          console.info(logOutput, data || '');
          break;
        case 'debug':
          console.debug(logOutput, data || '');
          break;
        default:
          console.log(logOutput, data || '');
      }
    }
    
    // File output
    if (this.options.logToFile && this.currentLogFile) {
      try {
        const logLine = JSON.stringify(logEntry) + '\n';
        await fs.appendFile(this.currentLogFile, logLine);
        
        // Check for log rotation
        await this.checkLogRotation();
        
      } catch (error) {
        console.error('Failed to write to log file:', error);
      }
    }
  }

  /**
   * Check if message should be logged to console based on log level
   */
  shouldLogToConsole(level) {
    const levels = { debug: 0, info: 1, warn: 2, error: 3 };
    const currentLevel = levels[this.options.logLevel] || 1;
    const messageLevel = levels[level] || 1;
    
    return messageLevel >= currentLevel;
  }

  /**
   * Check if log file needs rotation
   */
  async checkLogRotation() {
    try {
      const stats = await fs.stat(this.currentLogFile);
      
      if (stats.size > this.logRotationSize) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const newLogFile = `obd-diagnostics-${timestamp}.log`;
        this.currentLogFile = path.join(this.options.logDirectory, newLogFile);
        
        await this.log('info', 'Log file rotated', { newFile: this.currentLogFile });
        await this.cleanupOldLogs();
      }
      
    } catch (error) {
      // File doesn't exist or other error - ignore
    }
  }

  /**
   * Clean up old log files
   */
  async cleanupOldLogs() {
    try {
      const files = await fs.readdir(this.options.logDirectory);
      const logFiles = files
        .filter(file => file.startsWith('obd-diagnostics-') && file.endsWith('.log'))
        .map(file => ({
          name: file,
          path: path.join(this.options.logDirectory, file)
        }));
      
      if (logFiles.length > this.options.maxLogFiles) {
        // Sort by creation time and remove oldest
        const filesToDelete = logFiles
          .sort((a, b) => a.name.localeCompare(b.name))
          .slice(0, logFiles.length - this.options.maxLogFiles);
        
        for (const file of filesToDelete) {
          await fs.unlink(file.path);
        }
        
        await this.log('info', 'Old log files cleaned up', {
          deletedFiles: filesToDelete.length
        });
      }
      
    } catch (error) {
      console.error('Failed to cleanup old logs:', error);
    }
  }

  /**
   * Generate diagnostic report
   */
  generateDiagnosticReport() {
    const summary = this.getDiagnosticSummary();
    const recommendations = this.generateHealthRecommendations();
    
    return {
      metadata: {
        generatedAt: new Date().toISOString(),
        reportVersion: '1.0.0',
        diagnosticsVersion: '1.0.0'
      },
      summary,
      recommendations,
      errorHistory: this.errorHistory.slice(-20), // Last 20 errors
      errorPatterns: Object.fromEntries(this.errorPatterns),
      systemInfo: {
        platform: process.platform,
        nodeVersion: process.version,
        uptime: process.uptime()
      }
    };
  }

  // ========================================================================
  // UTILITY METHODS
  // ========================================================================

  /**
   * Calculate average of numeric array
   */
  calculateAverage(values) {
    if (!Array.isArray(values) || values.length === 0) return 0;
    const sum = values.reduce((a, b) => a + b, 0);
    return Math.round(sum / values.length);
  }

  /**
   * Generate unique error ID
   */
  generateErrorId() {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `err_${timestamp}_${random}`;
  }

  /**
   * Export diagnostic data
   */
  async exportDiagnosticData(filePath) {
    const report = this.generateDiagnosticReport();
    
    try {
      await fs.writeFile(filePath, JSON.stringify(report, null, 2));
      await this.log('info', 'Diagnostic data exported', { filePath });
      return { success: true, filePath };
      
    } catch (error) {
      await this.log('error', 'Failed to export diagnostic data', { error: error.message });
      return { success: false, error: error.message };
    }
  }

  /**
   * Clear diagnostic history
   */
  clearHistory() {
    this.errorHistory = [];
    this.errorPatterns.clear();
    this.diagnosticData.commonErrors.clear();
    
    // Reset counters but keep cumulative stats
    this.diagnosticData.performanceMetrics = {
      connectionTime: [],
      commandResponseTime: [],
      recoveryTime: []
    };
    
    this.emit('historyCleared');
    this.log('info', 'Diagnostic history cleared');
  }
}

module.exports = EnhancedOBDDiagnostics;