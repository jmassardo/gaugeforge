const fs = require('fs').promises;
const path = require('path');

/**
 * Fleet Reporting Service
 * Generates comprehensive reports for fleet management and analytics
 */
class FleetReportingService {
    constructor(fleetService) {
        this.fleetService = fleetService;
    }

    /**
     * Generate a comprehensive fleet summary report
     */
    async generateFleetSummaryReport(fleetId, dateRange) {
        try {
            const fleet = await this.getFleetInfo(fleetId);
            const summary = await this.getFleetSummary(fleetId, dateRange);
            const alerts = await this.getAlertSummary(fleetId, dateRange);
            const performance = await this.getPerformanceMetrics(fleetId, dateRange);
            const vehicles = await this.getVehicleReports(fleetId, dateRange);

            const report = {
                metadata: {
                    reportType: 'Fleet Summary Report',
                    generatedAt: new Date().toISOString(),
                    reportId: this.generateReportId(),
                    period: dateRange
                },
                fleet,
                summary,
                alerts,
                performance,
                vehicles
            };

            return report;
        } catch (error) {
            console.error('Error generating fleet summary report:', error);
            throw error;
        }
    }

    /**
     * Get fleet information
     */
    async getFleetInfo(fleetId) {
        try {
            const fleetInfo = await this.fleetService.db.get(`
                SELECT 
                    fg.*,
                    o.name as organization_name,
                    COUNT(fv.id) as total_vehicles
                FROM fleet_groups fg
                LEFT JOIN organizations o ON fg.organization_id = o.id
                LEFT JOIN fleet_vehicles fv ON fg.id = fv.fleet_group_id
                WHERE fg.id = ?
                GROUP BY fg.id
            `, [fleetId]);

            return fleetInfo || {};
        } catch (error) {
            console.error('Error getting fleet info:', error);
            throw error;
        }
    }

    /**
     * Get fleet summary statistics
     */
    async getFleetSummary(fleetId, dateRange) {
        try {
            const vehicles = await this.fleetService.db.all(`
                SELECT 
                    status,
                    COUNT(*) as count
                FROM fleet_vehicles 
                WHERE fleet_group_id = ?
                GROUP BY status
            `, [fleetId]);

            const statusSummary = {
                active: 0,
                maintenance: 0,
                retired: 0
            };

            vehicles.forEach(v => {
                statusSummary[v.status] = v.count;
            });

            // Get configuration deployment stats
            const deployments = await this.fleetService.db.all(`
                SELECT 
                    DATE(deployed_at) as date,
                    COUNT(*) as deployments
                FROM vehicle_configurations vc
                JOIN fleet_vehicles fv ON vc.vehicle_id = fv.id
                WHERE fv.fleet_group_id = ? 
                    AND deployed_at BETWEEN ? AND ?
                GROUP BY DATE(deployed_at)
                ORDER BY date DESC
            `, [fleetId, dateRange.start, dateRange.end]);

            return {
                vehicleStatus: statusSummary,
                totalVehicles: Object.values(statusSummary).reduce((sum, count) => sum + count, 0),
                deployments: deployments,
                totalDeployments: deployments.reduce((sum, d) => sum + d.deployments, 0)
            };
        } catch (error) {
            console.error('Error getting fleet summary:', error);
            throw error;
        }
    }

    /**
     * Get alert summary and trends
     */
    async getAlertSummary(fleetId, dateRange) {
        try {
            const alerts = await this.fleetService.db.all(`
                SELECT 
                    a.severity,
                    a.alert_type,
                    DATE(a.created_at) as date,
                    COUNT(*) as count
                FROM fleet_alerts a
                JOIN fleet_vehicles fv ON a.vehicle_id = fv.id
                WHERE fv.fleet_group_id = ? 
                    AND a.created_at BETWEEN ? AND ?
                GROUP BY a.severity, a.alert_type, DATE(a.created_at)
                ORDER BY date DESC, severity
            `, [fleetId, dateRange.start, dateRange.end]);

            // Aggregate by severity
            const severitySummary = {
                critical: 0,
                high: 0,
                medium: 0,
                low: 0
            };

            // Aggregate by type
            const typeSummary = {};

            // Daily trend
            const dailyTrend = {};

            alerts.forEach(alert => {
                severitySummary[alert.severity] += alert.count;
                
                if (!typeSummary[alert.alert_type]) {
                    typeSummary[alert.alert_type] = 0;
                }
                typeSummary[alert.alert_type] += alert.count;

                if (!dailyTrend[alert.date]) {
                    dailyTrend[alert.date] = 0;
                }
                dailyTrend[alert.date] += alert.count;
            });

            // Get resolution stats
            const resolutionStats = await this.fleetService.db.get(`
                SELECT 
                    COUNT(*) as total_alerts,
                    COUNT(CASE WHEN resolved = 1 THEN 1 END) as resolved_alerts,
                    COUNT(CASE WHEN acknowledged = 1 THEN 1 END) as acknowledged_alerts,
                    AVG(
                        CASE 
                            WHEN acknowledged_at IS NOT NULL AND resolved_at IS NOT NULL
                            THEN (julianday(resolved_at) - julianday(acknowledged_at)) * 24 * 60 * 60
                        END
                    ) as avg_resolution_time
                FROM fleet_alerts a
                JOIN fleet_vehicles fv ON a.vehicle_id = fv.id
                WHERE fv.fleet_group_id = ? 
                    AND a.created_at BETWEEN ? AND ?
            `, [fleetId, dateRange.start, dateRange.end]);

            return {
                severitySummary,
                typeSummary,
                dailyTrend,
                resolutionStats: {
                    totalAlerts: resolutionStats.total_alerts || 0,
                    resolvedAlerts: resolutionStats.resolved_alerts || 0,
                    acknowledgedAlerts: resolutionStats.acknowledged_alerts || 0,
                    averageResolutionTime: Math.round(resolutionStats.avg_resolution_time || 0),
                    resolutionRate: resolutionStats.total_alerts > 0 
                        ? Math.round((resolutionStats.resolved_alerts / resolutionStats.total_alerts) * 100)
                        : 0
                }
            };
        } catch (error) {
            console.error('Error getting alert summary:', error);
            throw error;
        }
    }

    /**
     * Get performance metrics
     */
    async getPerformanceMetrics(fleetId, dateRange) {
        try {
            // Since we don't have performance data table yet, calculate from available data
            const vehicles = await this.fleetService.getFleetVehicles(fleetId);
            const alerts = await this.fleetService.getFleetAlerts(fleetId);

            const now = new Date();
            const onlineThreshold = 5 * 60 * 1000; // 5 minutes

            // Calculate uptime
            const onlineVehicles = vehicles.filter(vehicle => {
                if (!vehicle.last_seen) return false;
                const lastSeen = new Date(vehicle.last_seen);
                return (now - lastSeen) <= onlineThreshold;
            });

            const uptime = vehicles.length > 0 
                ? Math.round((onlineVehicles.length / vehicles.length) * 100)
                : 0;

            // Calculate alert metrics
            const alertMetrics = {
                totalAlerts: alerts.length,
                averageAlertsPerVehicle: vehicles.length > 0 
                    ? Math.round(alerts.length / vehicles.length * 100) / 100
                    : 0,
                criticalAlertRatio: alerts.length > 0
                    ? Math.round((alerts.filter(a => a.severity === 'critical').length / alerts.length) * 100)
                    : 0
            };

            return {
                fleetUptime: uptime,
                onlineVehicles: onlineVehicles.length,
                totalVehicles: vehicles.length,
                alertMetrics,
                dataQuality: {
                    vehiclesReporting: onlineVehicles.length,
                    lastUpdateTime: now.toISOString(),
                    dataCompleteness: Math.round((onlineVehicles.length / Math.max(vehicles.length, 1)) * 100)
                }
            };
        } catch (error) {
            console.error('Error getting performance metrics:', error);
            throw error;
        }
    }

    /**
     * Get individual vehicle reports
     */
    async getVehicleReports(fleetId, dateRange) {
        try {
            const vehicles = await this.fleetService.db.all(`
                SELECT 
                    v.*,
                    COUNT(a.id) as total_alerts,
                    COUNT(CASE WHEN a.severity = 'critical' THEN 1 END) as critical_alerts,
                    COUNT(CASE WHEN a.severity = 'high' THEN 1 END) as high_alerts,
                    COUNT(CASE WHEN a.resolved = 1 THEN 1 END) as resolved_alerts,
                    MAX(vc.deployed_at) as last_config_deployment,
                    MAX(vc.version) as current_config_version
                FROM fleet_vehicles v
                LEFT JOIN fleet_alerts a ON v.id = a.vehicle_id 
                    AND a.created_at BETWEEN ? AND ?
                LEFT JOIN vehicle_configurations vc ON v.id = vc.vehicle_id
                WHERE v.fleet_group_id = ?
                GROUP BY v.id
                ORDER BY v.name, v.vin
            `, [dateRange.start, dateRange.end, fleetId]);

            const vehicleReports = vehicles.map(vehicle => {
                const now = new Date();
                const lastSeen = vehicle.last_seen ? new Date(vehicle.last_seen) : null;
                const onlineThreshold = 5 * 60 * 1000; // 5 minutes
                
                const isOnline = lastSeen && (now - lastSeen) <= onlineThreshold;
                const minutesOffline = lastSeen 
                    ? Math.round((now - lastSeen) / 1000 / 60)
                    : null;

                return {
                    id: vehicle.id,
                    vin: vehicle.vin,
                    name: vehicle.name || `${vehicle.make} ${vehicle.model}`,
                    make: vehicle.make,
                    model: vehicle.model,
                    year: vehicle.year,
                    status: vehicle.status,
                    isOnline,
                    lastSeen: vehicle.last_seen,
                    minutesOffline,
                    alerts: {
                        total: vehicle.total_alerts || 0,
                        critical: vehicle.critical_alerts || 0,
                        high: vehicle.high_alerts || 0,
                        resolved: vehicle.resolved_alerts || 0,
                        resolutionRate: vehicle.total_alerts > 0 
                            ? Math.round((vehicle.resolved_alerts / vehicle.total_alerts) * 100)
                            : 0
                    },
                    configuration: {
                        lastDeployment: vehicle.last_config_deployment,
                        currentVersion: vehicle.current_config_version || 1
                    }
                };
            });

            return vehicleReports;
        } catch (error) {
            console.error('Error getting vehicle reports:', error);
            throw error;
        }
    }

    /**
     * Export report in different formats
     */
    async exportReport(reportData, format = 'json', outputPath = null) {
        try {
            let exportedData;
            let filename;
            let extension;

            switch (format.toLowerCase()) {
                case 'json':
                    exportedData = JSON.stringify(reportData, null, 2);
                    extension = 'json';
                    break;

                case 'csv':
                    exportedData = await this.generateCSVReport(reportData);
                    extension = 'csv';
                    break;

                case 'html':
                    exportedData = await this.generateHTMLReport(reportData);
                    extension = 'html';
                    break;

                default:
                    throw new Error(`Unsupported export format: ${format}`);
            }

            // Generate filename if not provided
            if (!outputPath) {
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                filename = `fleet_report_${reportData.metadata.reportId}_${timestamp}.${extension}`;
                outputPath = path.join(process.cwd(), filename);
            }

            await fs.writeFile(outputPath, exportedData, 'utf8');

            return {
                success: true,
                path: outputPath,
                size: exportedData.length,
                format: format
            };
        } catch (error) {
            console.error('Error exporting report:', error);
            throw error;
        }
    }

    /**
     * Generate CSV format report
     */
    async generateCSVReport(reportData) {
        const lines = [];
        
        // Header
        lines.push('Fleet Summary Report');
        lines.push(`Generated: ${reportData.metadata.generatedAt}`);
        lines.push(`Fleet: ${reportData.fleet.name}`);
        lines.push('');

        // Fleet Summary
        lines.push('Fleet Summary');
        lines.push('Metric,Value');
        lines.push(`Total Vehicles,${reportData.summary.totalVehicles}`);
        lines.push(`Active Vehicles,${reportData.summary.vehicleStatus.active}`);
        lines.push(`Maintenance Vehicles,${reportData.summary.vehicleStatus.maintenance}`);
        lines.push(`Retired Vehicles,${reportData.summary.vehicleStatus.retired}`);
        lines.push(`Fleet Uptime,${reportData.performance.fleetUptime}%`);
        lines.push('');

        // Vehicle Details
        lines.push('Vehicle Details');
        lines.push('VIN,Name,Make,Model,Year,Status,Online,Total Alerts,Critical Alerts,Resolution Rate');
        
        reportData.vehicles.forEach(vehicle => {
            lines.push([
                vehicle.vin,
                vehicle.name,
                vehicle.make,
                vehicle.model,
                vehicle.year,
                vehicle.status,
                vehicle.isOnline ? 'Yes' : 'No',
                vehicle.alerts.total,
                vehicle.alerts.critical,
                `${vehicle.alerts.resolutionRate}%`
            ].join(','));
        });

        return lines.join('\n');
    }

    /**
     * Generate HTML format report
     */
    async generateHTMLReport(reportData) {
        return `<!DOCTYPE html>
<html>
<head>
    <title>Fleet Summary Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { border-bottom: 2px solid #333; padding-bottom: 10px; }
        .section { margin: 20px 0; }
        .metric { background: #f5f5f5; padding: 10px; margin: 5px 0; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f2f2f2; }
        .status-active { color: green; }
        .status-maintenance { color: orange; }
        .status-retired { color: red; }
    </style>
</head>
<body>
    <div class="header">
        <h1>Fleet Summary Report</h1>
        <p>Fleet: ${reportData.fleet.name}</p>
        <p>Generated: ${new Date(reportData.metadata.generatedAt).toLocaleString()}</p>
        <p>Period: ${reportData.metadata.period.start} to ${reportData.metadata.period.end}</p>
    </div>

    <div class="section">
        <h2>Fleet Overview</h2>
        <div class="metric">Total Vehicles: ${reportData.summary.totalVehicles}</div>
        <div class="metric">Active Vehicles: ${reportData.summary.vehicleStatus.active}</div>
        <div class="metric">Maintenance Vehicles: ${reportData.summary.vehicleStatus.maintenance}</div>
        <div class="metric">Fleet Uptime: ${reportData.performance.fleetUptime}%</div>
    </div>

    <div class="section">
        <h2>Alert Summary</h2>
        <div class="metric">Total Alerts: ${reportData.alerts.resolutionStats.totalAlerts}</div>
        <div class="metric">Critical Alerts: ${reportData.alerts.severitySummary.critical}</div>
        <div class="metric">Resolution Rate: ${reportData.alerts.resolutionStats.resolutionRate}%</div>
    </div>

    <div class="section">
        <h2>Vehicle Details</h2>
        <table>
            <tr>
                <th>VIN</th>
                <th>Name</th>
                <th>Make/Model</th>
                <th>Status</th>
                <th>Online</th>
                <th>Total Alerts</th>
                <th>Critical Alerts</th>
            </tr>
            ${reportData.vehicles.map(vehicle => `
                <tr>
                    <td>${vehicle.vin}</td>
                    <td>${vehicle.name}</td>
                    <td>${vehicle.make} ${vehicle.model} (${vehicle.year})</td>
                    <td class="status-${vehicle.status}">${vehicle.status}</td>
                    <td>${vehicle.isOnline ? 'Yes' : 'No'}</td>
                    <td>${vehicle.alerts.total}</td>
                    <td>${vehicle.alerts.critical}</td>
                </tr>
            `).join('')}
        </table>
    </div>
</body>
</html>`;
    }

    /**
     * Generate unique report ID
     */
    generateReportId() {
        return `FR${Date.now().toString(36)}${Math.random().toString(36).substring(2, 8)}`.toUpperCase();
    }
}

module.exports = FleetReportingService;