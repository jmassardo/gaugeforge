const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

/**
 * PID Management API Routes
 * Handles PID database access and custom PID creation
 */
module.exports = function(services) {
    const { authService, configManager, databaseManager, auditLogger } = services;
    
    // Cache for PID database
    let pidCache = null;
    let pidCacheTimestamp = null;
    const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
    
    /**
     * Load PID database from YAML file
     */
    async function loadPIDDatabase() {
        const now = Date.now();
        
        // Return cached data if still valid
        if (pidCache && pidCacheTimestamp && (now - pidCacheTimestamp) < CACHE_TTL) {
            return pidCache;
        }
        
        try {
            const pidPath = path.join(__dirname, '../../../pids.yaml');
            const pidData = fs.readFileSync(pidPath, 'utf8');
            const pidDatabase = yaml.load(pidData);
            
            pidCache = pidDatabase;
            pidCacheTimestamp = now;
            
            return pidDatabase;
        } catch (error) {
            console.error('Failed to load PID database:', error);
            throw new Error('PID database unavailable');
        }
    }
    
    /**
     * @swagger
     * components:
     *   schemas:
     *     PID:
     *       type: object
     *       properties:
     *         code:
     *           type: string
     *           description: PID code (hex format)
     *         name:
     *           type: string
     *           description: Human-readable PID name
     *         description:
     *           type: string
     *           description: PID description
     *         unit:
     *           type: string
     *           description: Unit of measurement
     *         formula:
     *           type: string
     *           description: Conversion formula
     *         min:
     *           type: number
     *           description: Minimum expected value
     *         max:
     *           type: number
     *           description: Maximum expected value
     *         manufacturer:
     *           type: string
     *           description: Vehicle manufacturer
     *         category:
     *           type: string
     *           description: PID category
     *         supported_vehicles:
     *           type: array
     *           items:
     *             type: string
     *           description: List of supported vehicle models
     */
    
    /**
     * @swagger
     * /pids:
     *   get:
     *     summary: Search and list PIDs
     *     tags: [PIDs]
     *     parameters:
     *       - in: query
     *         name: manufacturer
     *         schema:
     *           type: string
     *         description: Filter by manufacturer
     *       - in: query
     *         name: category
     *         schema:
     *           type: string
     *         description: Filter by category
     *       - in: query
     *         name: search
     *         schema:
     *           type: string
     *         description: Search in name and description
     *       - in: query
     *         name: page
     *         schema:
     *           type: integer
     *           default: 1
     *       - in: query
     *         name: limit
     *         schema:
     *           type: integer
     *           default: 50
     *     responses:
     *       200:
     *         description: List of PIDs matching criteria
     */
    router.get('/', async (req, res, next) => {
        try {
            const {
                manufacturer,
                category,
                search,
                page = 1,
                limit = 50
            } = req.query;
            
            const pageNum = parseInt(page);
            const limitNum = Math.min(parseInt(limit), 100);
            const offset = (pageNum - 1) * limitNum;
            
            const pidDatabase = await loadPIDDatabase();
            let allPIDs = [];
            
            // Flatten PID database structure
            Object.keys(pidDatabase).forEach(manufacturerKey => {
                const manufacturerData = pidDatabase[manufacturerKey];
                if (manufacturerData.pids) {
                    Object.keys(manufacturerData.pids).forEach(categoryKey => {
                        const categoryPIDs = manufacturerData.pids[categoryKey];
                        Object.keys(categoryPIDs).forEach(pidCode => {
                            const pidData = categoryPIDs[pidCode];
                            allPIDs.push({
                                code: pidCode,
                                manufacturer: manufacturerKey,
                                category: categoryKey,
                                ...pidData
                            });
                        });
                    });
                }
            });
            
            // Apply filters
            let filteredPIDs = allPIDs;
            
            if (manufacturer) {
                filteredPIDs = filteredPIDs.filter(pid => 
                    pid.manufacturer.toLowerCase().includes(manufacturer.toLowerCase())
                );
            }
            
            if (category) {
                filteredPIDs = filteredPIDs.filter(pid => 
                    pid.category.toLowerCase().includes(category.toLowerCase())
                );
            }
            
            if (search) {
                const searchLower = search.toLowerCase();
                filteredPIDs = filteredPIDs.filter(pid => 
                    pid.name?.toLowerCase().includes(searchLower) ||
                    pid.description?.toLowerCase().includes(searchLower) ||
                    pid.code.toLowerCase().includes(searchLower)
                );
            }
            
            const total = filteredPIDs.length;
            const paginatedPIDs = filteredPIDs.slice(offset, offset + limitNum);
            
            res.json({
                success: true,
                data: paginatedPIDs,
                meta: {
                    total,
                    page: pageNum,
                    limit: limitNum,
                    pages: Math.ceil(total / limitNum),
                    timestamp: new Date().toISOString()
                }
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    /**
     * @swagger
     * /pids/{code}:
     *   get:
     *     summary: Get specific PID by code
     *     tags: [PIDs]
     *     parameters:
     *       - in: path
     *         name: code
     *         required: true
     *         schema:
     *           type: string
     *         description: PID code in hex format
     *       - in: query
     *         name: manufacturer
     *         schema:
     *           type: string
     *         description: Manufacturer filter (optional)
     *     responses:
     *       200:
     *         description: PID details
     *       404:
     *         description: PID not found
     */
    router.get('/:code', async (req, res, next) => {
        try {
            const pidCode = req.params.code.toUpperCase();
            const manufacturer = req.query.manufacturer;
            
            const pidDatabase = await loadPIDDatabase();
            let foundPID = null;
            
            // Search for PID across manufacturers and categories
            Object.keys(pidDatabase).forEach(manufacturerKey => {
                if (manufacturer && manufacturerKey.toLowerCase() !== manufacturer.toLowerCase()) {
                    return; // Skip if manufacturer filter doesn't match
                }
                
                const manufacturerData = pidDatabase[manufacturerKey];
                if (manufacturerData.pids) {
                    Object.keys(manufacturerData.pids).forEach(categoryKey => {
                        const categoryPIDs = manufacturerData.pids[categoryKey];
                        if (categoryPIDs[pidCode]) {
                            foundPID = {
                                code: pidCode,
                                manufacturer: manufacturerKey,
                                category: categoryKey,
                                ...categoryPIDs[pidCode]
                            };
                        }
                    });
                }
            });
            
            if (!foundPID) {
                return res.status(404).json({
                    success: false,
                    error: {
                        code: 'PID_NOT_FOUND',
                        message: `PID ${pidCode} not found in database`
                    }
                });
            }
            
            res.json({
                success: true,
                data: foundPID
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    /**
     * @swagger
     * /pids/categories:
     *   get:
     *     summary: Get available PID categories
     *     tags: [PIDs]
     *     parameters:
     *       - in: query
     *         name: manufacturer
     *         schema:
     *           type: string
     *         description: Filter by manufacturer
     *     responses:
     *       200:
     *         description: List of available categories
     */
    router.get('/categories', async (req, res, next) => {
        try {
            const manufacturer = req.query.manufacturer;
            const pidDatabase = await loadPIDDatabase();
            const categories = new Set();
            
            Object.keys(pidDatabase).forEach(manufacturerKey => {
                if (manufacturer && manufacturerKey.toLowerCase() !== manufacturer.toLowerCase()) {
                    return;
                }
                
                const manufacturerData = pidDatabase[manufacturerKey];
                if (manufacturerData.pids) {
                    Object.keys(manufacturerData.pids).forEach(categoryKey => {
                        categories.add(categoryKey);
                    });
                }
            });
            
            res.json({
                success: true,
                data: Array.from(categories).sort()
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    /**
     * @swagger
     * /pids/manufacturers:
     *   get:
     *     summary: Get available manufacturers
     *     tags: [PIDs]
     *     responses:
     *       200:
     *         description: List of available manufacturers
     */
    router.get('/manufacturers', async (req, res, next) => {
        try {
            const pidDatabase = await loadPIDDatabase();
            const manufacturers = Object.keys(pidDatabase).sort();
            
            res.json({
                success: true,
                data: manufacturers
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    /**
     * @swagger
     * /pids/custom:
     *   get:
     *     summary: List user's custom PIDs
     *     tags: [PIDs]
     *     parameters:
     *       - in: query
     *         name: page
     *         schema:
     *           type: integer
     *           default: 1
     *       - in: query
     *         name: limit
     *         schema:
     *           type: integer
     *           default: 50
     *     responses:
     *       200:
     *         description: List of custom PIDs
     */
    router.get('/custom', async (req, res, next) => {
        try {
            const userId = req.user.userId;
            const page = parseInt(req.query.page) || 1;
            const limit = Math.min(parseInt(req.query.limit) || 50, 100);
            const offset = (page - 1) * limit;
            
            // Get total count
            const totalResult = await databaseManager.get(
                'SELECT COUNT(*) as total FROM custom_pids WHERE user_id = ?',
                [userId]
            );
            const total = totalResult.total;
            
            // Get paginated results
            const customPIDs = await databaseManager.all(`
                SELECT * FROM custom_pids 
                WHERE user_id = ? 
                ORDER BY created_at DESC 
                LIMIT ? OFFSET ?
            `, [userId, limit, offset]);
            
            // Parse JSON fields
            const processedPIDs = customPIDs.map(pid => ({
                ...pid,
                formula: pid.formula ? JSON.parse(pid.formula) : null,
                supported_vehicles: pid.supported_vehicles ? 
                    JSON.parse(pid.supported_vehicles) : []
            }));
            
            res.json({
                success: true,
                data: processedPIDs,
                meta: {
                    total,
                    page,
                    limit,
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
     * /pids/custom:
     *   post:
     *     summary: Create a custom PID
     *     tags: [PIDs]
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - code
     *               - name
     *               - formula
     *             properties:
     *               code:
     *                 type: string
     *                 description: PID code in hex format
     *               name:
     *                 type: string
     *                 description: PID name
     *               description:
     *                 type: string
     *               unit:
     *                 type: string
     *               formula:
     *                 type: object
     *                 description: Conversion formula
     *               min:
     *                 type: number
     *               max:
     *                 type: number
     *               category:
     *                 type: string
     *               supported_vehicles:
     *                 type: array
     *                 items:
     *                   type: string
     *     responses:
     *       201:
     *         description: Custom PID created successfully
     */
    router.post('/custom', async (req, res, next) => {
        try {
            const userId = req.user.userId;
            const {
                code,
                name,
                description,
                unit,
                formula,
                min,
                max,
                category,
                supported_vehicles
            } = req.body;
            
            // Validate required fields
            if (!code || !name || !formula) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Missing required fields: code, name, formula'
                    }
                });
            }
            
            // Validate PID code format (hex)
            if (!/^[0-9A-Fa-f]+$/.test(code)) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'INVALID_PID_CODE',
                        message: 'PID code must be in hexadecimal format'
                    }
                });
            }
            
            // Check if custom PID already exists for this user
            const existing = await databaseManager.get(
                'SELECT id FROM custom_pids WHERE code = ? AND user_id = ?',
                [code.toUpperCase(), userId]
            );
            
            if (existing) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'DUPLICATE_PID',
                        message: 'A custom PID with this code already exists'
                    }
                });
            }
            
            const pidId = 'cpid_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            const now = new Date().toISOString();
            
            await databaseManager.run(`
                INSERT INTO custom_pids (
                    id, user_id, code, name, description, unit, formula, 
                    min_value, max_value, category, supported_vehicles, 
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                pidId,
                userId,
                code.toUpperCase(),
                name,
                description,
                unit,
                JSON.stringify(formula),
                min,
                max,
                category,
                supported_vehicles ? JSON.stringify(supported_vehicles) : null,
                now,
                now
            ]);
            
            // Retrieve the created PID
            const customPID = await databaseManager.get(
                'SELECT * FROM custom_pids WHERE id = ?',
                [pidId]
            );
            
            const responsePID = {
                ...customPID,
                formula: JSON.parse(customPID.formula),
                supported_vehicles: customPID.supported_vehicles ? 
                    JSON.parse(customPID.supported_vehicles) : []
            };
            
            // Log the action
            await auditLogger.logAction(
                userId,
                'custom_pid_created',
                `Created custom PID: ${name} (${code})`,
                { pidId, code: code.toUpperCase() }
            );
            
            res.status(201).json({
                success: true,
                data: responsePID
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    /**
     * @swagger
     * /pids/custom/{id}:
     *   put:
     *     summary: Update a custom PID
     *     tags: [PIDs]
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Custom PID ID
     *     responses:
     *       200:
     *         description: Custom PID updated successfully
     *       404:
     *         description: Custom PID not found
     */
    router.put('/custom/:id', async (req, res, next) => {
        try {
            const pidId = req.params.id;
            const userId = req.user.userId;
            const {
                name,
                description,
                unit,
                formula,
                min,
                max,
                category,
                supported_vehicles
            } = req.body;
            
            // Check if custom PID exists and user has permission
            const existingPID = await databaseManager.get(
                'SELECT * FROM custom_pids WHERE id = ? AND user_id = ?',
                [pidId, userId]
            );
            
            if (!existingPID) {
                return res.status(404).json({
                    success: false,
                    error: {
                        code: 'CUSTOM_PID_NOT_FOUND',
                        message: 'Custom PID not found or you do not have permission to access it'
                    }
                });
            }
            
            const now = new Date().toISOString();
            
            await databaseManager.run(`
                UPDATE custom_pids 
                SET name = ?, description = ?, unit = ?, formula = ?, 
                    min_value = ?, max_value = ?, category = ?, 
                    supported_vehicles = ?, updated_at = ?
                WHERE id = ? AND user_id = ?
            `, [
                name || existingPID.name,
                description || existingPID.description,
                unit || existingPID.unit,
                formula ? JSON.stringify(formula) : existingPID.formula,
                min !== undefined ? min : existingPID.min_value,
                max !== undefined ? max : existingPID.max_value,
                category || existingPID.category,
                supported_vehicles ? JSON.stringify(supported_vehicles) : existingPID.supported_vehicles,
                now,
                pidId,
                userId
            ]);
            
            // Retrieve the updated PID
            const updatedPID = await databaseManager.get(
                'SELECT * FROM custom_pids WHERE id = ?',
                [pidId]
            );
            
            const responsePID = {
                ...updatedPID,
                formula: JSON.parse(updatedPID.formula),
                supported_vehicles: updatedPID.supported_vehicles ? 
                    JSON.parse(updatedPID.supported_vehicles) : []
            };
            
            // Log the action
            await auditLogger.logAction(
                userId,
                'custom_pid_updated',
                `Updated custom PID: ${responsePID.name} (${responsePID.code})`,
                { pidId }
            );
            
            res.json({
                success: true,
                data: responsePID
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    /**
     * @swagger
     * /pids/custom/{id}:
     *   delete:
     *     summary: Delete a custom PID
     *     tags: [PIDs]
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Custom PID ID
     *     responses:
     *       200:
     *         description: Custom PID deleted successfully
     *       404:
     *         description: Custom PID not found
     */
    router.delete('/custom/:id', async (req, res, next) => {
        try {
            const pidId = req.params.id;
            const userId = req.user.userId;
            
            // Check if custom PID exists and user has permission
            const existingPID = await databaseManager.get(
                'SELECT * FROM custom_pids WHERE id = ? AND user_id = ?',
                [pidId, userId]
            );
            
            if (!existingPID) {
                return res.status(404).json({
                    success: false,
                    error: {
                        code: 'CUSTOM_PID_NOT_FOUND',
                        message: 'Custom PID not found or you do not have permission to access it'
                    }
                });
            }
            
            await databaseManager.run(
                'DELETE FROM custom_pids WHERE id = ? AND user_id = ?',
                [pidId, userId]
            );
            
            // Log the action
            await auditLogger.logAction(
                userId,
                'custom_pid_deleted',
                `Deleted custom PID: ${existingPID.name} (${existingPID.code})`,
                { pidId }
            );
            
            res.json({
                success: true,
                message: 'Custom PID deleted successfully'
            });
            
        } catch (error) {
            next(error);
        }
    });
    
    return router;
};