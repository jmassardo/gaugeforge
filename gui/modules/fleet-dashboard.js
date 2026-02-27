const { EventEmitter } = require('events');

/**
 * Fleet Dashboard Manager
 * Handles the fleet dashboard interface and real-time updates
 */
class FleetDashboard extends EventEmitter {
    constructor(fleetService, windowManager) {
        super();
        this.fleetService = fleetService;
        this.windowManager = windowManager;
        this.updateInterval = null;
        this.isActive = false;
        this.currentFleetId = null;
    }

    /**
     * Start the fleet dashboard with real-time updates
     */
    async startDashboard(fleetId) {
        try {
            this.currentFleetId = fleetId;
            this.isActive = true;

            // Get initial fleet data
            const fleetData = await this.fleetService.getFleetOverview(fleetId);
            this.emit('fleet-data-updated', fleetData);

            // Start periodic updates
            this.updateInterval = setInterval(async () => {
                if (this.isActive && this.currentFleetId) {
                    await this.updateFleetData();
                }
            }, 30000); // Update every 30 seconds

            console.log(`Fleet dashboard started for fleet ${fleetId}`);
        } catch (error) {
            console.error('Error starting fleet dashboard:', error);
            throw error;
        }
    }

    /**
     * Stop the fleet dashboard
     */
    stopDashboard() {
        this.isActive = false;
        this.currentFleetId = null;

        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }

        console.log('Fleet dashboard stopped');
    }

    /**
     * Update fleet data and emit to renderer
     */
    async updateFleetData() {
        try {
            if (!this.currentFleetId) {
                return;
            }

            const fleetData = await this.fleetService.getFleetOverview(this.currentFleetId);
            const alerts = await this.fleetService.getFleetAlerts(this.currentFleetId, { 
                unresolved: true, 
                limit: 50 
            });

            this.emit('fleet-data-updated', {
                ...fleetData,
                alerts
            });
        } catch (error) {
            console.error('Error updating fleet data:', error);
            this.emit('fleet-error', error);
        }
    }

    /**
     * Handle vehicle configuration deployment
     */
    async deployFleetConfiguration(fleetId, configuration, userId) {
        try {
            this.emit('deployment-started', { fleetId, configuration });

            const results = await this.fleetService.deployConfigurationToFleet(
                fleetId, 
                configuration, 
                userId
            );

            this.emit('deployment-completed', results);
            
            // Trigger a fleet data update
            await this.updateFleetData();

            return results;
        } catch (error) {
            console.error('Error deploying fleet configuration:', error);
            this.emit('deployment-failed', { error: error.message });
            throw error;
        }
    }

    /**
     * Get fleet performance metrics
     */
    async getFleetMetrics(fleetId, timeRange = '24h') {
        try {
            const endTime = new Date();
            let startTime = new Date();

            switch (timeRange) {
                case '1h':
                    startTime.setHours(startTime.getHours() - 1);
                    break;
                case '24h':
                    startTime.setHours(startTime.getHours() - 24);
                    break;
                case '7d':
                    startTime.setDate(startTime.getDate() - 7);
                    break;
                case '30d':
                    startTime.setDate(startTime.getDate() - 30);
                    break;
                default:
                    startTime.setHours(startTime.getHours() - 24);
            }

            // Get basic metrics
            const fleetData = await this.fleetService.getFleetOverview(fleetId);
            const alerts = await this.fleetService.getFleetAlerts(fleetId, {
                limit: 100
            });

            // Calculate metrics
            const metrics = {
                timeRange,
                totalVehicles: fleetData.summary.totalVehicles,
                activeVehicles: fleetData.summary.activeVehicles,
                maintenanceVehicles: fleetData.summary.maintenanceVehicles,
                vehiclesWithAlerts: fleetData.summary.vehiclesWithAlerts,
                totalAlerts: alerts.length,
                criticalAlerts: alerts.filter(a => a.severity === 'critical').length,
                highAlerts: alerts.filter(a => a.severity === 'high').length,
                mediumAlerts: alerts.filter(a => a.severity === 'medium').length,
                lowAlerts: alerts.filter(a => a.severity === 'low').length,
                averageResponseTime: this.calculateAverageResponseTime(alerts),
                uptime: this.calculateFleetUptime(fleetData.vehicles),
                lastUpdate: new Date().toISOString()
            };

            return metrics;
        } catch (error) {
            console.error('Error getting fleet metrics:', error);
            throw error;
        }
    }

    /**
     * Calculate average alert response time
     */
    calculateAverageResponseTime(alerts) {
        const acknowledgedAlerts = alerts.filter(a => a.acknowledged_at);
        
        if (acknowledgedAlerts.length === 0) {
            return null;
        }

        const totalResponseTime = acknowledgedAlerts.reduce((total, alert) => {
            const created = new Date(alert.created_at);
            const acknowledged = new Date(alert.acknowledged_at);
            return total + (acknowledged - created);
        }, 0);

        return Math.round(totalResponseTime / acknowledgedAlerts.length / 1000); // Return in seconds
    }

    /**
     * Calculate fleet uptime percentage
     */
    calculateFleetUptime(vehicles) {
        if (!vehicles || vehicles.length === 0) {
            return 0;
        }

        const now = new Date();
        const onlineThreshold = 5 * 60 * 1000; // 5 minutes in milliseconds
        
        const onlineVehicles = vehicles.filter(vehicle => {
            if (!vehicle.last_seen) {
                return false;
            }
            
            const lastSeen = new Date(vehicle.last_seen);
            return (now - lastSeen) <= onlineThreshold;
        });

        return Math.round((onlineVehicles.length / vehicles.length) * 100);
    }

    /**
     * Get fleet comparison data
     */
    async getFleetComparison(organizationId) {
        try {
            const fleets = await this.fleetService.getFleets(organizationId);
            const comparison = [];

            for (const fleet of fleets) {
                const metrics = await this.getFleetMetrics(fleet.id, '24h');
                comparison.push({
                    id: fleet.id,
                    name: fleet.name,
                    vehicleCount: fleet.vehicle_count,
                    metrics
                });
            }

            return comparison;
        } catch (error) {
            console.error('Error getting fleet comparison:', error);
            throw error;
        }
    }

    /**
     * Acknowledge fleet alert
     */
    async acknowledgeAlert(alertId, userId) {
        try {
            await this.fleetService.db.run(`
                UPDATE fleet_alerts 
                SET acknowledged = 1, acknowledged_by = ?, acknowledged_at = ?
                WHERE id = ?
            `, [userId, new Date().toISOString(), alertId]);

            this.emit('alert-acknowledged', { alertId, userId });
            
            // Trigger fleet data update
            if (this.currentFleetId) {
                await this.updateFleetData();
            }
        } catch (error) {
            console.error('Error acknowledging alert:', error);
            throw error;
        }
    }

    /**
     * Resolve fleet alert
     */
    async resolveAlert(alertId, userId) {
        try {
            await this.fleetService.db.run(`
                UPDATE fleet_alerts 
                SET resolved = 1, resolved_at = ?
                WHERE id = ?
            `, [new Date().toISOString(), alertId]);

            this.emit('alert-resolved', { alertId, userId });
            
            // Trigger fleet data update
            if (this.currentFleetId) {
                await this.updateFleetData();
            }
        } catch (error) {
            console.error('Error resolving alert:', error);
            throw error;
        }
    }

    /**
     * Get dashboard status
     */
    getStatus() {
        return {
            isActive: this.isActive,
            currentFleetId: this.currentFleetId,
            hasUpdateInterval: this.updateInterval !== null
        };
    }

    /**
     * Cleanup dashboard resources
     */
    cleanup() {
        this.stopDashboard();
        this.removeAllListeners();
    }
}

module.exports = FleetDashboard;