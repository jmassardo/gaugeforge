const express = require('express');
const router = express.Router();

/**
 * Vehicle Configuration API Routes
 * Handles CRUD operations for vehicle configurations
 */
module.exports = function(services) {
    const { authService, configManager, databaseManager, auditLogger } = services;
    
    /**
     * @swagger
     * components:
     *   schemas:
     *     Vehicle:
     *       type: object
     *       required:
     *         - name
     *         - manufacturer
     *         - year
     *         - model
     *       properties:
     *         id:
     *           type: string
     *           description: Unique vehicle identifier
     *         name:
     *           type: string
     *           description: Custom vehicle name
     *         manufacturer:
     *           type: string
     *           description: Vehicle manufacturer
     *         year:
     *           type: integer
     *           description: Vehicle year
     *         model:
     *           type: string
     *           description: Vehicle model
     *         vin:
     *           type: string
     *           description: Vehicle identification number
     *         configuration:
     *           type: object
     *           description: Vehicle gauge configuration
     *         createdAt:
     *           type: string
     *           format: date-time
     *         updatedAt:
     *           type: string
     *           format: date-time
     */
    
    /**
     * @swagger
     * /vehicles:
     *   get:
     *     summary: List all vehicles for the authenticated user
     *     tags: [Vehicles]
     *     parameters:
     *       - in: query
     *         name: page
     *         schema:
     *           type: integer
     *           default: 1
     *         description: Page number for pagination
     *       - in: query
     *         name: limit
     *         schema:
     *           type: integer
     *           default: 50
     *         description: Number of vehicles per page
     *       - in: query
     *         name: manufacturer
     *         schema:
     *           type: string
     *         description: Filter by manufacturer
     *     responses:
     *       200:
     *         description: List of vehicles
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 success:
     *                   type: boolean
     *                 data:
     *                   type: array
     *                   items:
     *                     $ref: '#/components/schemas/Vehicle'
     *                 meta:
     *                   type: object
     *                   properties:
     *                     count:
     *                       type: integer
     *                     page:
     *                       type: integer
     *                     limit:
     *                       type: integer
     *                     total:
     *                       type: integer
     *                     timestamp:
     *                       type: string
     *                       format: date-time
     */
    router.get('/', async (req, res, next) => {
        try {
            const userId = req.user.userId;
            const page = parseInt(req.query.page) || 1;
            const limit = Math.min(parseInt(req.query.limit) || 50, 100);
            const manufacturer = req.query.manufacturer;
            
            const offset = (page - 1) * limit;
            
            let query = `
                SELECT v.*, vc.configuration_data
                FROM vehicles v
                LEFT JOIN vehicle_configurations vc ON v.id = vc.vehicle_id
                WHERE v.user_id = ?
            `;
            let params = [userId];
            
            if (manufacturer) {
                query += ' AND LOWER(v.manufacturer) = LOWER(?)';
                params.push(manufacturer);
            }
            
            // Get total count
            const countQuery = query.replace('SELECT v.*, vc.configuration_data', 'SELECT COUNT(*) as total');
            const totalResult = await databaseManager.get(countQuery, params);
            const total = totalResult.total;
            
            // Get paginated results
            query += ' ORDER BY v.updated_at DESC LIMIT ? OFFSET ?';
            params.push(limit, offset);
            
            const vehicles = await databaseManager.all(query, params);
            
            // Parse configuration data
            const processedVehicles = vehicles.map(vehicle => ({
                ...vehicle,
                configuration: vehicle.configuration_data ? 
                    JSON.parse(vehicle.configuration_data) : null
            }));
            
            res.json({
                success: true,
                data: processedVehicles,
                meta: {
                    count: processedVehicles.length,
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit),
                    timestamp: new Date().toISOString()
                }
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    /**
     * @swagger
     * /vehicles:
     *   post:
     *     summary: Create a new vehicle
     *     tags: [Vehicles]
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - name
     *               - manufacturer
     *               - year
     *               - model
     *             properties:
     *               name:
     *                 type: string
     *               manufacturer:
     *                 type: string
     *               year:
     *                 type: integer
     *               model:
     *                 type: string
     *               vin:
     *                 type: string
     *               configuration:
     *                 type: object
     *     responses:
     *       201:
     *         description: Vehicle created successfully
     *       400:
     *         description: Invalid vehicle data
     */
    router.post('/', async (req, res, next) => {
        try {
            const userId = req.user.userId;
            const { name, manufacturer, year, model, vin, configuration } = req.body;
            
            // Validate required fields
            if (!name || !manufacturer || !year || !model) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Missing required fields: name, manufacturer, year, model'
                    }
                });
            }
            
            // Validate year
            if (year < 1900 || year > new Date().getFullYear() + 1) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Invalid year value'
                    }
                });
            }
            
            // Check if VIN already exists (if provided)
            if (vin) {
                const existingVin = await databaseManager.get(
                    'SELECT id FROM vehicles WHERE vin = ? AND user_id = ?',
                    [vin, userId]
                );
                if (existingVin) {
                    return res.status(400).json({
                        success: false,
                        error: {
                            code: 'DUPLICATE_VIN',
                            message: 'A vehicle with this VIN already exists'
                        }
                    });
                }
            }
            
            const vehicleId = 'veh_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            const now = new Date().toISOString();
            
            // Insert vehicle
            await databaseManager.run(`
                INSERT INTO vehicles (id, user_id, name, manufacturer, year, model, vin, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [vehicleId, userId, name, manufacturer, year, model, vin, now, now]);
            
            // Insert configuration if provided
            if (configuration) {
                await databaseManager.run(`
                    INSERT INTO vehicle_configurations (vehicle_id, configuration_data, created_at, updated_at)
                    VALUES (?, ?, ?, ?)
                `, [vehicleId, JSON.stringify(configuration), now, now]);
            }
            
            // Retrieve the created vehicle
            const vehicle = await databaseManager.get(`
                SELECT v.*, vc.configuration_data
                FROM vehicles v
                LEFT JOIN vehicle_configurations vc ON v.id = vc.vehicle_id
                WHERE v.id = ?
            `, [vehicleId]);
            
            const responseVehicle = {
                ...vehicle,
                configuration: vehicle.configuration_data ? 
                    JSON.parse(vehicle.configuration_data) : null
            };
            
            // Log the action
            await auditLogger.logAction(
                userId,
                'vehicle_created',
                `Created vehicle: ${name}`,
                { vehicleId, manufacturer, year, model }
            );
            
            res.status(201).json({
                success: true,
                data: responseVehicle
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    /**
     * @swagger
     * /vehicles/{id}:
     *   get:
     *     summary: Get a specific vehicle by ID
     *     tags: [Vehicles]
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Vehicle ID
     *     responses:
     *       200:
     *         description: Vehicle details
     *       404:
     *         description: Vehicle not found
     */
    router.get('/:id', async (req, res, next) => {
        try {
            const vehicleId = req.params.id;
            const userId = req.user.userId;
            
            const vehicle = await databaseManager.get(`
                SELECT v.*, vc.configuration_data
                FROM vehicles v
                LEFT JOIN vehicle_configurations vc ON v.id = vc.vehicle_id
                WHERE v.id = ? AND v.user_id = ?
            `, [vehicleId, userId]);
            
            if (!vehicle) {
                return res.status(404).json({
                    success: false,
                    error: {
                        code: 'VEHICLE_NOT_FOUND',
                        message: 'Vehicle not found or you do not have permission to access it'
                    }
                });
            }
            
            const responseVehicle = {
                ...vehicle,
                configuration: vehicle.configuration_data ? 
                    JSON.parse(vehicle.configuration_data) : null
            };
            
            res.json({
                success: true,
                data: responseVehicle
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    /**
     * @swagger
     * /vehicles/{id}:
     *   put:
     *     summary: Update a vehicle
     *     tags: [Vehicles]
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Vehicle ID
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/Vehicle'
     *     responses:
     *       200:
     *         description: Vehicle updated successfully
     *       404:
     *         description: Vehicle not found
     */
    router.put('/:id', async (req, res, next) => {
        try {
            const vehicleId = req.params.id;
            const userId = req.user.userId;
            const { name, manufacturer, year, model, vin, configuration } = req.body;
            
            // Check if vehicle exists and user has permission
            const existingVehicle = await databaseManager.get(
                'SELECT * FROM vehicles WHERE id = ? AND user_id = ?',
                [vehicleId, userId]
            );
            
            if (!existingVehicle) {
                return res.status(404).json({
                    success: false,
                    error: {
                        code: 'VEHICLE_NOT_FOUND',
                        message: 'Vehicle not found or you do not have permission to access it'
                    }
                });
            }
            
            // Check if VIN already exists for another vehicle (if provided and changed)
            if (vin && vin !== existingVehicle.vin) {
                const existingVin = await databaseManager.get(
                    'SELECT id FROM vehicles WHERE vin = ? AND user_id = ? AND id != ?',
                    [vin, userId, vehicleId]
                );
                if (existingVin) {
                    return res.status(400).json({
                        success: false,
                        error: {
                            code: 'DUPLICATE_VIN',
                            message: 'A vehicle with this VIN already exists'
                        }
                    });
                }
            }
            
            const now = new Date().toISOString();
            
            // Update vehicle
            await databaseManager.run(`
                UPDATE vehicles 
                SET name = ?, manufacturer = ?, year = ?, model = ?, vin = ?, updated_at = ?
                WHERE id = ? AND user_id = ?
            `, [
                name || existingVehicle.name,
                manufacturer || existingVehicle.manufacturer,
                year || existingVehicle.year,
                model || existingVehicle.model,
                vin || existingVehicle.vin,
                now,
                vehicleId,
                userId
            ]);
            
            // Update or insert configuration
            if (configuration !== undefined) {
                const existingConfig = await databaseManager.get(
                    'SELECT id FROM vehicle_configurations WHERE vehicle_id = ?',
                    [vehicleId]
                );
                
                if (existingConfig) {
                    await databaseManager.run(`
                        UPDATE vehicle_configurations 
                        SET configuration_data = ?, updated_at = ?
                        WHERE vehicle_id = ?
                    `, [JSON.stringify(configuration), now, vehicleId]);
                } else {
                    await databaseManager.run(`
                        INSERT INTO vehicle_configurations (vehicle_id, configuration_data, created_at, updated_at)
                        VALUES (?, ?, ?, ?)
                    `, [vehicleId, JSON.stringify(configuration), now, now]);
                }
            }
            
            // Retrieve the updated vehicle
            const updatedVehicle = await databaseManager.get(`
                SELECT v.*, vc.configuration_data
                FROM vehicles v
                LEFT JOIN vehicle_configurations vc ON v.id = vc.vehicle_id
                WHERE v.id = ?
            `, [vehicleId]);
            
            const responseVehicle = {
                ...updatedVehicle,
                configuration: updatedVehicle.configuration_data ? 
                    JSON.parse(updatedVehicle.configuration_data) : null
            };
            
            // Log the action
            await auditLogger.logAction(
                userId,
                'vehicle_updated',
                `Updated vehicle: ${responseVehicle.name}`,
                { vehicleId }
            );
            
            res.json({
                success: true,
                data: responseVehicle
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    /**
     * @swagger
     * /vehicles/{id}:
     *   delete:
     *     summary: Delete a vehicle
     *     tags: [Vehicles]
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Vehicle ID
     *     responses:
     *       200:
     *         description: Vehicle deleted successfully
     *       404:
     *         description: Vehicle not found
     */
    router.delete('/:id', async (req, res, next) => {
        try {
            const vehicleId = req.params.id;
            const userId = req.user.userId;
            
            // Check if vehicle exists and user has permission
            const existingVehicle = await databaseManager.get(
                'SELECT * FROM vehicles WHERE id = ? AND user_id = ?',
                [vehicleId, userId]
            );
            
            if (!existingVehicle) {
                return res.status(404).json({
                    success: false,
                    error: {
                        code: 'VEHICLE_NOT_FOUND',
                        message: 'Vehicle not found or you do not have permission to access it'
                    }
                });
            }
            
            // Delete vehicle configuration first (foreign key constraint)
            await databaseManager.run(
                'DELETE FROM vehicle_configurations WHERE vehicle_id = ?',
                [vehicleId]
            );
            
            // Delete vehicle
            await databaseManager.run(
                'DELETE FROM vehicles WHERE id = ? AND user_id = ?',
                [vehicleId, userId]
            );
            
            // Log the action
            await auditLogger.logAction(
                userId,
                'vehicle_deleted',
                `Deleted vehicle: ${existingVehicle.name}`,
                { vehicleId }
            );
            
            res.json({
                success: true,
                message: 'Vehicle deleted successfully'
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    /**
     * @swagger
     * /vehicles/{id}/configuration:
     *   get:
     *     summary: Get vehicle configuration
     *     tags: [Vehicles]
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Vehicle ID
     *     responses:
     *       200:
     *         description: Vehicle configuration
     *       404:
     *         description: Vehicle or configuration not found
     */
    router.get('/:id/configuration', async (req, res, next) => {
        try {
            const vehicleId = req.params.id;
            const userId = req.user.userId;
            
            // Check if vehicle exists and user has permission
            const vehicle = await databaseManager.get(
                'SELECT * FROM vehicles WHERE id = ? AND user_id = ?',
                [vehicleId, userId]
            );
            
            if (!vehicle) {
                return res.status(404).json({
                    success: false,
                    error: {
                        code: 'VEHICLE_NOT_FOUND',
                        message: 'Vehicle not found or you do not have permission to access it'
                    }
                });
            }
            
            const configuration = await databaseManager.get(
                'SELECT configuration_data, updated_at FROM vehicle_configurations WHERE vehicle_id = ?',
                [vehicleId]
            );
            
            if (!configuration) {
                return res.status(404).json({
                    success: false,
                    error: {
                        code: 'CONFIGURATION_NOT_FOUND',
                        message: 'No configuration found for this vehicle'
                    }
                });
            }
            
            res.json({
                success: true,
                data: {
                    vehicleId,
                    configuration: JSON.parse(configuration.configuration_data),
                    lastUpdated: configuration.updated_at
                }
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    return router;
};