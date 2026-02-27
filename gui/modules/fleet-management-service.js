const FleetDatabase = require('./fleet-database');
const { EventEmitter } = require('events');

/**
 * Fleet Management Service
 * Core service for fleet operations, vehicle management, and configuration deployment
 */
class FleetManagementService extends EventEmitter {
    constructor() {
        super();
        this.db = new FleetDatabase();
        this.isInitialized = false;
    }

    /**
     * Initialize the fleet management service
     */
    async initialize() {
        try {
            await this.db.initialize();
            this.isInitialized = true;
            this.emit('initialized');
            console.log('Fleet Management Service initialized');
        } catch (error) {
            console.error('Failed to initialize Fleet Management Service:', error);
            throw error;
        }
    }

    /**
     * Create a new fleet group
     */
    async createFleet(organizationId, name, description, parentGroupId = null) {
        if (!this.isInitialized) {
            throw new Error('Fleet Management Service not initialized');
        }

        try {
            const result = await this.db.run(`
                INSERT INTO fleet_groups (organization_id, name, description, parent_group_id)
                VALUES (?, ?, ?, ?)
            `, [organizationId, name, description, parentGroupId]);

            const fleet = {
                id: result.lastID,
                organization_id: organizationId,
                name,
                description,
                parent_group_id: parentGroupId,
                created_at: new Date().toISOString()
            };

            this.emit('fleet-created', fleet);
            return fleet;
        } catch (error) {
            console.error('Error creating fleet:', error);
            throw error;
        }
    }

    /**
     * Add a vehicle to a fleet
     */
    async addVehicleToFleet(fleetId, vehicleData) {
        if (!this.isInitialized) {
            throw new Error('Fleet Management Service not initialized');
        }

        try {
            // Validate VIN format (basic validation)
            if (!this.isValidVIN(vehicleData.vin)) {
                throw new Error('Invalid VIN format');
            }

            // Decode VIN information (placeholder implementation)
            const vinInfo = await this.decodeVIN(vehicleData.vin);

            const result = await this.db.run(`
                INSERT INTO fleet_vehicles (
                    fleet_group_id, vin, make, model, year, 
                    license_plate, name, description, status
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                fleetId,
                vehicleData.vin,
                vinInfo.make || vehicleData.make,
                vinInfo.model || vehicleData.model,
                vinInfo.year || vehicleData.year,
                vehicleData.licensePlate,
                vehicleData.name,
                vehicleData.description,
                vehicleData.status || 'active'
            ]);

            const vehicle = {
                id: result.lastID,
                fleet_group_id: fleetId,
                vin: vehicleData.vin,
                make: vinInfo.make || vehicleData.make,
                model: vinInfo.model || vehicleData.model,
                year: vinInfo.year || vehicleData.year,
                license_plate: vehicleData.licensePlate,
                name: vehicleData.name,
                description: vehicleData.description,
                status: vehicleData.status || 'active',
                created_at: new Date().toISOString()
            };

            this.emit('vehicle-added', vehicle);
            return vehicle;
        } catch (error) {
            console.error('Error adding vehicle to fleet:', error);
            throw error;
        }
    }

    /**
     * Get fleet overview with vehicle summary
     */
    async getFleetOverview(fleetId) {
        if (!this.isInitialized) {
            throw new Error('Fleet Management Service not initialized');
        }

        try {
            const vehicles = await this.db.all(`
                SELECT 
                    v.*,
                    COUNT(a.id) as active_alerts,
                    MAX(a.created_at) as last_alert
                FROM fleet_vehicles v
                LEFT JOIN fleet_alerts a ON v.id = a.vehicle_id 
                    AND a.resolved = 0
                WHERE v.fleet_group_id = ?
                GROUP BY v.id
                ORDER BY v.last_seen DESC
            `, [fleetId]);

            const summary = {
                totalVehicles: vehicles.length,
                activeVehicles: vehicles.filter(v => v.status === 'active').length,
                maintenanceVehicles: vehicles.filter(v => v.status === 'maintenance').length,
                retiredVehicles: vehicles.filter(v => v.status === 'retired').length,
                vehiclesWithAlerts: vehicles.filter(v => v.active_alerts > 0).length,
                lastUpdate: new Date().toISOString()
            };

            return { vehicles, summary };
        } catch (error) {
            console.error('Error getting fleet overview:', error);
            throw error;
        }
    }

    /**
     * Get all fleets for an organization
     */
    async getFleets(organizationId) {
        if (!this.isInitialized) {
            throw new Error('Fleet Management Service not initialized');
        }

        try {
            const fleets = await this.db.all(`
                SELECT 
                    fg.*,
                    COUNT(fv.id) as vehicle_count,
                    o.name as organization_name
                FROM fleet_groups fg
                LEFT JOIN fleet_vehicles fv ON fg.id = fv.fleet_group_id
                LEFT JOIN organizations o ON fg.organization_id = o.id
                WHERE fg.organization_id = ?
                GROUP BY fg.id
                ORDER BY fg.name
            `, [organizationId]);

            return fleets;
        } catch (error) {
            console.error('Error getting fleets:', error);
            throw error;
        }
    }

    /**
     * Deploy configuration to entire fleet
     */
    async deployConfigurationToFleet(fleetId, configuration, deployedBy) {
        if (!this.isInitialized) {
            throw new Error('Fleet Management Service not initialized');
        }

        try {
            const vehicles = await this.getFleetVehicles(fleetId);
            const deploymentResults = {
                successful: [],
                failed: [],
                total: vehicles.length,
                startedAt: new Date().toISOString()
            };

            for (const vehicle of vehicles) {
                try {
                    await this.deployConfigurationToVehicle(
                        vehicle.id, 
                        configuration, 
                        deployedBy
                    );
                    deploymentResults.successful.push({
                        vehicleId: vehicle.id,
                        vin: vehicle.vin,
                        name: vehicle.name,
                        status: 'success'
                    });
                } catch (error) {
                    deploymentResults.failed.push({
                        vehicleId: vehicle.id,
                        vin: vehicle.vin,
                        name: vehicle.name,
                        status: 'failed',
                        error: error.message
                    });
                }
            }

            deploymentResults.completedAt = new Date().toISOString();
            this.emit('fleet-deployment-completed', deploymentResults);
            return deploymentResults;
        } catch (error) {
            console.error('Error deploying configuration to fleet:', error);
            throw error;
        }
    }

    /**
     * Deploy configuration to a single vehicle
     */
    async deployConfigurationToVehicle(vehicleId, configuration, deployedBy) {
        try {
            // Deactivate previous configurations
            await this.db.run(`
                UPDATE vehicle_configurations 
                SET is_active = 0 
                WHERE vehicle_id = ? AND is_active = 1
            `, [vehicleId]);

            // Get next version number
            const versionResult = await this.db.get(`
                SELECT MAX(version) as max_version 
                FROM vehicle_configurations 
                WHERE vehicle_id = ?
            `, [vehicleId]);
            
            const nextVersion = (versionResult?.max_version || 0) + 1;

            // Insert new configuration
            const result = await this.db.run(`
                INSERT INTO vehicle_configurations (
                    vehicle_id, configuration_data, version, 
                    is_active, deployed_at, created_by
                )
                VALUES (?, ?, ?, 1, ?, ?)
            `, [
                vehicleId,
                JSON.stringify(configuration),
                nextVersion,
                new Date().toISOString(),
                deployedBy
            ]);

            this.emit('vehicle-configuration-deployed', {
                vehicleId,
                configurationId: result.lastID,
                version: nextVersion
            });

            return { id: result.lastID, version: nextVersion };
        } catch (error) {
            console.error('Error deploying configuration to vehicle:', error);
            throw error;
        }
    }

    /**
     * Get all vehicles in a fleet
     */
    async getFleetVehicles(fleetId) {
        try {
            const vehicles = await this.db.all(`
                SELECT * FROM fleet_vehicles 
                WHERE fleet_group_id = ?
                ORDER BY name, vin
            `, [fleetId]);

            return vehicles;
        } catch (error) {
            console.error('Error getting fleet vehicles:', error);
            throw error;
        }
    }

    /**
     * Update vehicle status and last seen timestamp
     */
    async updateVehicleStatus(vehicleId, status, location = null) {
        try {
            const updateParams = [status, new Date().toISOString()];
            let sql = `
                UPDATE fleet_vehicles 
                SET status = ?, last_seen = ?, updated_at = CURRENT_TIMESTAMP
            `;

            if (location && location.lat && location.lon) {
                sql += ', location_lat = ?, location_lon = ?';
                updateParams.push(location.lat, location.lon);
            }

            sql += ' WHERE id = ?';
            updateParams.push(vehicleId);

            await this.db.run(sql, updateParams);
            
            this.emit('vehicle-status-updated', { vehicleId, status, location });
        } catch (error) {
            console.error('Error updating vehicle status:', error);
            throw error;
        }
    }

    /**
     * Create a fleet alert
     */
    async createFleetAlert(vehicleId, alertType, severity, message, details = null) {
        try {
            const result = await this.db.run(`
                INSERT INTO fleet_alerts (
                    vehicle_id, alert_type, severity, message, details
                )
                VALUES (?, ?, ?, ?, ?)
            `, [vehicleId, alertType, severity, message, JSON.stringify(details)]);

            const alert = {
                id: result.lastID,
                vehicle_id: vehicleId,
                alert_type: alertType,
                severity,
                message,
                details,
                created_at: new Date().toISOString()
            };

            this.emit('fleet-alert-created', alert);
            return alert;
        } catch (error) {
            console.error('Error creating fleet alert:', error);
            throw error;
        }
    }

    /**
     * Get fleet alerts with optional filters
     */
    async getFleetAlerts(fleetId, options = {}) {
        try {
            let sql = `
                SELECT a.*, v.vin, v.name as vehicle_name, v.make, v.model
                FROM fleet_alerts a
                JOIN fleet_vehicles v ON a.vehicle_id = v.id
                WHERE v.fleet_group_id = ?
            `;
            const params = [fleetId];

            if (options.severity) {
                sql += ' AND a.severity = ?';
                params.push(options.severity);
            }

            if (options.unresolved) {
                sql += ' AND a.resolved = 0';
            }

            if (options.unacknowledged) {
                sql += ' AND a.acknowledged = 0';
            }

            sql += ' ORDER BY a.created_at DESC';

            if (options.limit) {
                sql += ' LIMIT ?';
                params.push(options.limit);
            }

            const alerts = await this.db.all(sql, params);
            return alerts;
        } catch (error) {
            console.error('Error getting fleet alerts:', error);
            throw error;
        }
    }

    /**
     * Basic VIN validation
     */
    isValidVIN(vin) {
        if (!vin || typeof vin !== 'string') {
            return false;
        }
        
        // Basic VIN validation - 17 characters, no I, O, or Q
        return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin.toUpperCase());
    }

    /**
     * Decode VIN information (placeholder implementation)
     */
    async decodeVIN(vin) {
        // This is a placeholder implementation
        // In a real system, you would use a VIN decoding service
        
        const vinUpper = vin.toUpperCase();
        
        // Simple manufacturer detection based on WMI (World Manufacturer Identifier)
        const wmi = vinUpper.substring(0, 3);
        let make = 'Unknown';
        
        // Basic manufacturer mapping (expand as needed)
        const manufacturerMap = {
            '1G1': 'Chevrolet',
            '1G6': 'Cadillac', 
            '1GM': 'Pontiac',
            '1GT': 'GMC',
            '2G1': 'Chevrolet',
            '3G1': 'Chevrolet'
        };

        make = manufacturerMap[wmi] || 'GM';
        
        // Model year from position 10
        const yearChar = vinUpper.charAt(9);
        const yearMap = {
            '1': 2001, '2': 2002, '3': 2003, '4': 2004, '5': 2005,
            '6': 2006, '7': 2007, '8': 2008, '9': 2009, 'A': 2010,
            'B': 2011, 'C': 2012, 'D': 2013, 'E': 2014, 'F': 2015,
            'G': 2016, 'H': 2017, 'J': 2018, 'K': 2019, 'L': 2020,
            'M': 2021, 'N': 2022, 'P': 2023, 'R': 2024
        };
        
        const year = yearMap[yearChar] || new Date().getFullYear();

        return {
            make,
            model: 'Unknown', // Would need more detailed VIN decoding
            year,
            valid: true
        };
    }

    /**
     * Get service status
     */
    getStatus() {
        return {
            initialized: this.isInitialized,
            dbReady: this.db ? this.db.isReady() : false
        };
    }

    /**
     * Cleanup and close connections
     */
    async cleanup() {
        if (this.db) {
            await this.db.close();
        }
        this.isInitialized = false;
    }
}

module.exports = FleetManagementService;