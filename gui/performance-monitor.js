/**
 * Performance Monitor Manager
 * 
 * Provides real-time performance monitoring for the GaugeForge GUI application.
 * Tracks system metrics, PID query performance, gauge response times, and
 * resource usage to help users optimize their configuration and troubleshoot issues.
 * 
 * Features:
 * - Real-time performance metrics collection
 * - PID query rate and response time tracking
 * - Gauge update frequency monitoring
 * - System resource usage monitoring
 * - Performance visualization dashboard
 * - Historical performance data
 * - Performance alerts and recommendations
 * - Export performance reports
 * 
 * @author GaugeForge Team
 * @version 1.0.0
 */

class PerformanceMonitor {
    constructor() {
        this.isMonitoring = false;
        this.metrics = new Map();
        this.historicalData = [];
        this.performanceCallbacks = new Map();
        this.alertThresholds = new Map();
        this.queryStats = new Map();
        this.gaugeStats = new Map();
        this.systemStats = {
            cpuUsage: 0,
            memoryUsage: 0,
            renderTime: 0,
            updateFrequency: 0
        };

        // Performance collection intervals
        this.intervals = {
            metrics: null,
            system: null,
            cleanup: null
        };

        // Configuration
        this.config = {
            metricsInterval: 1000,        // Collect metrics every 1 second
            systemInterval: 5000,         // Collect system stats every 5 seconds
            historyRetention: 300,        // Keep 5 minutes of history (300 seconds)
            cleanupInterval: 60000,       // Cleanup old data every minute
            alertCooldown: 10000          // 10 second cooldown between similar alerts
        };

        // Initialize metrics
        this.initializeMetrics();
        
        // Set up performance observers if available
        this.setupPerformanceObservers();
        
        console.log('PerformanceMonitor initialized');
    }

    /**
     * Initialize performance metrics
     */
    initializeMetrics() {
        // PID Query Metrics
        this.metrics.set('pid_query_count', { value: 0, unit: 'queries', description: 'Total PID queries executed' });
        this.metrics.set('pid_query_rate', { value: 0, unit: 'queries/sec', description: 'PID queries per second' });
        this.metrics.set('pid_response_time', { value: 0, unit: 'ms', description: 'Average PID response time' });
        this.metrics.set('pid_success_rate', { value: 100, unit: '%', description: 'PID query success rate' });
        this.metrics.set('pid_timeout_rate', { value: 0, unit: '%', description: 'PID query timeout rate' });

        // Gauge Performance Metrics
        this.metrics.set('gauge_update_rate', { value: 0, unit: 'updates/sec', description: 'Gauge updates per second' });
        this.metrics.set('gauge_render_time', { value: 0, unit: 'ms', description: 'Average gauge render time' });
        this.metrics.set('gauge_response_time', { value: 0, unit: 'ms', description: 'Gauge response to data changes' });
        this.metrics.set('active_gauges', { value: 0, unit: 'count', description: 'Number of active gauges' });

        // System Performance Metrics
        this.metrics.set('cpu_usage', { value: 0, unit: '%', description: 'CPU usage percentage' });
        this.metrics.set('memory_usage', { value: 0, unit: 'MB', description: 'Memory usage in megabytes' });
        this.metrics.set('render_fps', { value: 0, unit: 'fps', description: 'UI render frame rate' });
        this.metrics.set('event_queue_size', { value: 0, unit: 'events', description: 'Pending events in queue' });

        // Communication Metrics
        this.metrics.set('serial_tx_rate', { value: 0, unit: 'bytes/sec', description: 'Serial transmission rate' });
        this.metrics.set('serial_rx_rate', { value: 0, unit: 'bytes/sec', description: 'Serial reception rate' });
        this.metrics.set('serial_errors', { value: 0, unit: 'errors', description: 'Serial communication errors' });
        this.metrics.set('obd_connection_uptime', { value: 0, unit: 'seconds', description: 'OBD connection uptime' });

        // Set default alert thresholds
        this.setAlertThreshold('pid_response_time', { warning: 500, critical: 1000 });
        this.setAlertThreshold('pid_success_rate', { warning: 90, critical: 75 });
        this.setAlertThreshold('cpu_usage', { warning: 70, critical: 90 });
        this.setAlertThreshold('memory_usage', { warning: 500, critical: 1000 });
        this.setAlertThreshold('gauge_render_time', { warning: 50, critical: 100 });
    }

    /**
     * Set up browser Performance API observers
     */
    setupPerformanceObservers() {
        if (typeof window !== 'undefined' && window.PerformanceObserver) {
            try {
                // Observe paint performance
                const paintObserver = new PerformanceObserver((list) => {
                    const entries = list.getEntries();
                    entries.forEach(entry => {
                        if (entry.name === 'first-paint') {
                            this.recordMetric('first_paint_time', entry.startTime);
                        } else if (entry.name === 'first-contentful-paint') {
                            this.recordMetric('first_contentful_paint_time', entry.startTime);
                        }
                    });
                });
                paintObserver.observe({ entryTypes: ['paint'] });

                // Observe navigation performance
                const navigationObserver = new PerformanceObserver((list) => {
                    const entries = list.getEntries();
                    entries.forEach(entry => {
                        this.recordMetric('page_load_time', entry.loadEventEnd - entry.loadEventStart);
                        this.recordMetric('dom_content_loaded_time', entry.domContentLoadedEventEnd - entry.domContentLoadedEventStart);
                    });
                });
                navigationObserver.observe({ entryTypes: ['navigation'] });

            } catch (error) {
                console.warn('Performance observers not fully supported:', error.message);
            }
        }
    }

    /**
     * Start performance monitoring
     */
    startMonitoring() {
        if (this.isMonitoring) {
            console.warn('Performance monitoring is already running');
            return;
        }

        this.isMonitoring = true;
        
        // Start metrics collection
        this.intervals.metrics = setInterval(() => {
            this.collectMetrics();
        }, this.config.metricsInterval);

        // Start system monitoring
        this.intervals.system = setInterval(() => {
            this.collectSystemStats();
        }, this.config.systemInterval);

        // Start cleanup routine
        this.intervals.cleanup = setInterval(() => {
            this.cleanupHistoricalData();
        }, this.config.cleanupInterval);

        this.recordEvent('monitoring_started', { timestamp: Date.now() });
        console.log('Performance monitoring started');
    }

    /**
     * Stop performance monitoring
     */
    stopMonitoring() {
        if (!this.isMonitoring) {
            return;
        }

        this.isMonitoring = false;

        // Clear all intervals
        Object.values(this.intervals).forEach(interval => {
            if (interval) {
                clearInterval(interval);
            }
        });

        this.recordEvent('monitoring_stopped', { timestamp: Date.now() });
        console.log('Performance monitoring stopped');
    }

    /**
     * Record a performance metric
     */
    recordMetric(key, value, unit = null, timestamp = null) {
        const now = timestamp || Date.now();
        
        // Update current metric value
        if (this.metrics.has(key)) {
            const metric = this.metrics.get(key);
            metric.value = value;
            metric.lastUpdated = now;
        } else {
            this.metrics.set(key, {
                value: value,
                unit: unit || 'count',
                description: `Dynamic metric: ${key}`,
                lastUpdated: now
            });
        }

        // Add to historical data
        this.historicalData.push({
            key: key,
            value: value,
            timestamp: now
        });

        // Check for alerts
        this.checkAlerts(key, value);

        // Trigger callbacks
        if (this.performanceCallbacks.has(key)) {
            this.performanceCallbacks.get(key).forEach(callback => {
                try {
                    callback(key, value, now);
                } catch (error) {
                    console.error('Performance callback error:', error);
                }
            });
        }
    }

    /**
     * Record a PID query performance
     */
    recordPidQuery(pid, responseTime, success = true, timeout = false) {
        const now = Date.now();
        
        if (!this.queryStats.has(pid)) {
            this.queryStats.set(pid, {
                count: 0,
                totalTime: 0,
                successCount: 0,
                timeoutCount: 0,
                lastQuery: 0,
                averageTime: 0
            });
        }

        const stats = this.queryStats.get(pid);
        stats.count++;
        stats.totalTime += responseTime;
        stats.lastQuery = now;
        stats.averageTime = stats.totalTime / stats.count;

        if (success) {
            stats.successCount++;
        }
        if (timeout) {
            stats.timeoutCount++;
        }

        // Update global metrics
        const totalQueries = Array.from(this.queryStats.values()).reduce((sum, s) => sum + s.count, 0);
        const totalTime = Array.from(this.queryStats.values()).reduce((sum, s) => sum + s.totalTime, 0);
        const totalSuccess = Array.from(this.queryStats.values()).reduce((sum, s) => sum + s.successCount, 0);
        const totalTimeouts = Array.from(this.queryStats.values()).reduce((sum, s) => sum + s.timeoutCount, 0);

        this.recordMetric('pid_query_count', totalQueries);
        this.recordMetric('pid_response_time', totalQueries > 0 ? totalTime / totalQueries : 0, 'ms');
        this.recordMetric('pid_success_rate', totalQueries > 0 ? (totalSuccess / totalQueries) * 100 : 100, '%');
        this.recordMetric('pid_timeout_rate', totalQueries > 0 ? (totalTimeouts / totalQueries) * 100 : 0, '%');
    }

    /**
     * Record gauge update performance
     */
    recordGaugeUpdate(gaugeId, renderTime, dataProcessingTime = 0) {
        const now = Date.now();
        
        if (!this.gaugeStats.has(gaugeId)) {
            this.gaugeStats.set(gaugeId, {
                updateCount: 0,
                totalRenderTime: 0,
                totalProcessingTime: 0,
                lastUpdate: 0,
                averageRenderTime: 0,
                averageProcessingTime: 0
            });
        }

        const stats = this.gaugeStats.get(gaugeId);
        stats.updateCount++;
        stats.totalRenderTime += renderTime;
        stats.totalProcessingTime += dataProcessingTime;
        stats.lastUpdate = now;
        stats.averageRenderTime = stats.totalRenderTime / stats.updateCount;
        stats.averageProcessingTime = stats.totalProcessingTime / stats.updateCount;

        // Update global gauge metrics
        const allStats = Array.from(this.gaugeStats.values());
        const totalRenderTime = allStats.reduce((sum, s) => sum + s.totalRenderTime, 0);
        const totalUpdates = allStats.reduce((sum, s) => sum + s.updateCount, 0);

        this.recordMetric('gauge_render_time', totalUpdates > 0 ? totalRenderTime / totalUpdates : 0, 'ms');
        this.recordMetric('active_gauges', this.gaugeStats.size);
        this.recordMetric('gauge_response_time', renderTime + dataProcessingTime, 'ms');
    }

    /**
     * Collect current performance metrics
     */
    collectMetrics() {
        const now = Date.now();

        // Calculate PID query rate (queries per second)
        const recentQueries = this.historicalData.filter(d => 
            d.key === 'pid_query_count' && 
            d.timestamp > (now - this.config.metricsInterval)
        );
        
        if (recentQueries.length > 1) {
            const rate = (recentQueries[recentQueries.length - 1].value - recentQueries[0].value) * 
                        (1000 / this.config.metricsInterval);
            this.recordMetric('pid_query_rate', Math.max(0, rate), 'queries/sec');
        }

        // Calculate gauge update rate
        const recentGaugeUpdates = Array.from(this.gaugeStats.values())
            .filter(stats => stats.lastUpdate > (now - this.config.metricsInterval * 2));
        
        const gaugeUpdateRate = recentGaugeUpdates.length * (1000 / this.config.metricsInterval);
        this.recordMetric('gauge_update_rate', gaugeUpdateRate, 'updates/sec');

        // Estimate render FPS based on gauge updates and metric collection
        const estimatedFps = Math.min(60, gaugeUpdateRate + (1000 / this.config.metricsInterval));
        this.recordMetric('render_fps', estimatedFps, 'fps');
    }

    /**
     * Collect system performance statistics
     */
    collectSystemStats() {
        try {
            // Memory usage (if available)
            if (typeof window !== 'undefined' && window.performance && window.performance.memory) {
                const memory = window.performance.memory;
                const memoryUsedMB = memory.usedJSHeapSize / (1024 * 1024);
                this.recordMetric('memory_usage', Math.round(memoryUsedMB * 100) / 100, 'MB');
            }

            // Event queue size estimation
            const eventQueueSize = this.historicalData.filter(d => 
                d.timestamp > (Date.now() - 1000)
            ).length;
            this.recordMetric('event_queue_size', eventQueueSize, 'events');

            // Update system stats
            this.systemStats.memoryUsage = this.getMetricValue('memory_usage');
            this.systemStats.renderTime = this.getMetricValue('gauge_render_time');
            this.systemStats.updateFrequency = this.getMetricValue('gauge_update_rate');

        } catch (error) {
            console.warn('Error collecting system stats:', error.message);
        }
    }

    /**
     * Check performance metrics against alert thresholds
     */
    checkAlerts(key, value) {
        if (!this.alertThresholds.has(key)) {
            return;
        }

        const thresholds = this.alertThresholds.get(key);
        const metric = this.metrics.get(key);
        
        if (value >= thresholds.critical) {
            this.triggerAlert('critical', key, value, `Critical performance issue: ${metric.description} is ${value}${metric.unit}`);
        } else if (value >= thresholds.warning) {
            this.triggerAlert('warning', key, value, `Performance warning: ${metric.description} is ${value}${metric.unit}`);
        }
    }

    /**
     * Trigger a performance alert
     */
    triggerAlert(level, key, value, message) {
        const now = Date.now();
        const alertKey = `${level}_${key}`;
        
        // Check cooldown
        if (this.lastAlerts && this.lastAlerts[alertKey] && 
            (now - this.lastAlerts[alertKey]) < this.config.alertCooldown) {
            return;
        }

        if (!this.lastAlerts) {
            this.lastAlerts = {};
        }
        this.lastAlerts[alertKey] = now;

        // Record alert event
        this.recordEvent('performance_alert', {
            level: level,
            key: key,
            value: value,
            message: message,
            timestamp: now
        });

        // Trigger alert callbacks
        if (this.performanceCallbacks.has('alert')) {
            this.performanceCallbacks.get('alert').forEach(callback => {
                try {
                    callback(level, key, value, message);
                } catch (error) {
                    console.error('Alert callback error:', error);
                }
            });
        }

        console.warn(`Performance Alert [${level.toUpperCase()}]:`, message);
    }

    /**
     * Record a performance event
     */
    recordEvent(eventType, data) {
        this.historicalData.push({
            key: `event_${eventType}`,
            value: data,
            timestamp: data.timestamp || Date.now(),
            type: 'event'
        });
    }

    /**
     * Set alert threshold for a metric
     */
    setAlertThreshold(key, thresholds) {
        this.alertThresholds.set(key, {
            warning: thresholds.warning || null,
            critical: thresholds.critical || null
        });
    }

    /**
     * Subscribe to performance metric changes
     */
    onMetricChange(key, callback) {
        if (!this.performanceCallbacks.has(key)) {
            this.performanceCallbacks.set(key, []);
        }
        this.performanceCallbacks.get(key).push(callback);
    }

    /**
     * Subscribe to performance alerts
     */
    onAlert(callback) {
        if (!this.performanceCallbacks.has('alert')) {
            this.performanceCallbacks.set('alert', []);
        }
        this.performanceCallbacks.get('alert').push(callback);
    }

    /**
     * Get current value of a metric
     */
    getMetricValue(key) {
        const metric = this.metrics.get(key);
        return metric ? metric.value : 0;
    }

    /**
     * Get all current metrics
     */
    getAllMetrics() {
        const result = {};
        this.metrics.forEach((value, key) => {
            result[key] = { ...value };
        });
        return result;
    }

    /**
     * Get historical data for a metric
     */
    getHistoricalData(key, duration = 60000) {
        const cutoff = Date.now() - duration;
        return this.historicalData
            .filter(d => d.key === key && d.timestamp >= cutoff)
            .sort((a, b) => a.timestamp - b.timestamp);
    }

    /**
     * Get performance statistics for a specific PID
     */
    getPidStats(pid) {
        return this.queryStats.has(pid) ? { ...this.queryStats.get(pid) } : null;
    }

    /**
     * Get performance statistics for all PIDs
     */
    getAllPidStats() {
        const result = {};
        this.queryStats.forEach((value, key) => {
            result[key] = { ...value };
        });
        return result;
    }

    /**
     * Get performance statistics for a specific gauge
     */
    getGaugeStats(gaugeId) {
        return this.gaugeStats.has(gaugeId) ? { ...this.gaugeStats.get(gaugeId) } : null;
    }

    /**
     * Get performance statistics for all gauges
     */
    getAllGaugeStats() {
        const result = {};
        this.gaugeStats.forEach((value, key) => {
            result[key] = { ...value };
        });
        return result;
    }

    /**
     * Generate performance report
     */
    generateReport(duration = 300000) { // 5 minutes default
        const cutoff = Date.now() - duration;
        const relevantData = this.historicalData.filter(d => d.timestamp >= cutoff);
        
        const report = {
            generatedAt: new Date().toISOString(),
            duration: duration,
            dataPoints: relevantData.length,
            summary: {
                metrics: this.getAllMetrics(),
                pidStats: this.getAllPidStats(),
                gaugeStats: this.getAllGaugeStats(),
                systemStats: { ...this.systemStats }
            },
            alerts: relevantData.filter(d => d.key.startsWith('event_performance_alert')),
            recommendations: this.generateRecommendations()
        };

        return report;
    }

    /**
     * Generate performance recommendations
     */
    generateRecommendations() {
        const recommendations = [];
        
        // Check PID response time
        const pidResponseTime = this.getMetricValue('pid_response_time');
        if (pidResponseTime > 300) {
            recommendations.push({
                type: 'performance',
                severity: 'warning',
                message: 'PID response time is high. Consider reducing query frequency or checking OBD-II connection.',
                metric: 'pid_response_time',
                value: pidResponseTime
            });
        }

        // Check success rate
        const successRate = this.getMetricValue('pid_success_rate');
        if (successRate < 95) {
            recommendations.push({
                type: 'reliability',
                severity: 'warning',
                message: 'PID success rate is low. Check OBD-II connection and vehicle compatibility.',
                metric: 'pid_success_rate',
                value: successRate
            });
        }

        // Check memory usage
        const memoryUsage = this.getMetricValue('memory_usage');
        if (memoryUsage > 300) {
            recommendations.push({
                type: 'resource',
                severity: 'info',
                message: 'Memory usage is elevated. Consider restarting the application periodically.',
                metric: 'memory_usage',
                value: memoryUsage
            });
        }

        // Check gauge count vs performance
        const gaugeCount = this.getMetricValue('active_gauges');
        const renderTime = this.getMetricValue('gauge_render_time');
        if (gaugeCount > 6 && renderTime > 30) {
            recommendations.push({
                type: 'optimization',
                severity: 'info',
                message: 'High gauge count with slow render times. Consider reducing the number of active gauges.',
                metric: 'gauge_render_time',
                value: renderTime
            });
        }

        return recommendations;
    }

    /**
     * Clean up old historical data
     */
    cleanupHistoricalData() {
        const cutoff = Date.now() - (this.config.historyRetention * 1000);
        const initialLength = this.historicalData.length;
        
        this.historicalData = this.historicalData.filter(d => d.timestamp >= cutoff);
        
        const cleaned = initialLength - this.historicalData.length;
        if (cleaned > 0) {
            console.log(`Cleaned up ${cleaned} old performance data points`);
        }
    }

    /**
     * Export performance data
     */
    exportData(format = 'json', duration = 300000) {
        const report = this.generateReport(duration);
        
        if (format === 'json') {
            return JSON.stringify(report, null, 2);
        } else if (format === 'csv') {
            return this.convertToCSV(report);
        }
        
        return report;
    }

    /**
     * Convert performance data to CSV format
     */
    convertToCSV(report) {
        const lines = ['Timestamp,Metric,Value,Unit'];
        
        // Add historical data
        this.historicalData.forEach(point => {
            if (point.type !== 'event') {
                const metric = this.metrics.get(point.key);
                const unit = metric ? metric.unit : '';
                lines.push(`${new Date(point.timestamp).toISOString()},${point.key},${point.value},${unit}`);
            }
        });
        
        return lines.join('\n');
    }

    /**
     * Reset all performance data
     */
    reset() {
        this.metrics.forEach((metric, key) => {
            if (!key.startsWith('event_')) {
                metric.value = 0;
            }
        });
        this.historicalData = [];
        this.queryStats.clear();
        this.gaugeStats.clear();
        
        console.log('Performance data reset');
    }
}

// Export for Node.js environment (testing)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PerformanceMonitor;
}