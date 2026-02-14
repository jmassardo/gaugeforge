const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { app } = require('electron');

/**
 * Fleet Database Manager
 * Handles database operations for fleet management functionality
 */
class FleetDatabase {
    constructor() {
        this.db = null;
        this.dbPath = path.join(app.getPath('userData'), 'fleet.db');
        this.isInitialized = false;
    }

    /**
     * Initialize the fleet database and create tables if they don't exist
     */
    async initialize() {
        return new Promise((resolve, reject) => {
            this.db = new sqlite3.Database(this.dbPath, (err) => {
                if (err) {
                    console.error('Error opening fleet database:', err);
                    reject(err);
                    return;
                }

                console.log('Fleet database connected at:', this.dbPath);
                this.createTables()
                    .then(() => {
                        this.isInitialized = true;
                        resolve();
                    })
                    .catch(reject);
            });
        });
    }

    /**
     * Create all fleet management tables
     */
    async createTables() {
        const tables = [
            // Organizations/companies
            `CREATE TABLE IF NOT EXISTS organizations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                description TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,

            // Fleet groups within organizations  
            `CREATE TABLE IF NOT EXISTS fleet_groups (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                description TEXT,
                parent_group_id INTEGER,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (organization_id) REFERENCES organizations (id),
                FOREIGN KEY (parent_group_id) REFERENCES fleet_groups (id)
            )`,

            // Users table (placeholder for authentication system)
            `CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT DEFAULT 'user',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,

            // Vehicles in fleets
            `CREATE TABLE IF NOT EXISTS fleet_vehicles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                fleet_group_id INTEGER NOT NULL,
                vin TEXT UNIQUE NOT NULL,
                make TEXT NOT NULL,
                model TEXT NOT NULL,
                year INTEGER NOT NULL,
                license_plate TEXT,
                name TEXT,
                description TEXT,
                status TEXT DEFAULT 'active',
                last_seen DATETIME,
                location_lat DECIMAL(10, 8),
                location_lon DECIMAL(11, 8),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (fleet_group_id) REFERENCES fleet_groups (id)
            )`,

            // Vehicle configurations
            `CREATE TABLE IF NOT EXISTS vehicle_configurations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                vehicle_id INTEGER NOT NULL,
                configuration_data TEXT NOT NULL,
                version INTEGER DEFAULT 1,
                is_active BOOLEAN DEFAULT 1,
                deployed_at DATETIME,
                created_by INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (vehicle_id) REFERENCES fleet_vehicles (id),
                FOREIGN KEY (created_by) REFERENCES users (id)
            )`,

            // Fleet-wide alerts
            `CREATE TABLE IF NOT EXISTS fleet_alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                vehicle_id INTEGER NOT NULL,
                alert_type TEXT NOT NULL,
                severity TEXT NOT NULL,
                message TEXT NOT NULL,
                details TEXT,
                acknowledged BOOLEAN DEFAULT 0,
                acknowledged_by INTEGER,
                acknowledged_at DATETIME,
                resolved BOOLEAN DEFAULT 0,
                resolved_at DATETIME,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (vehicle_id) REFERENCES fleet_vehicles (id),
                FOREIGN KEY (acknowledged_by) REFERENCES users (id)
            )`,

            // Fleet performance data (for reporting)
            `CREATE TABLE IF NOT EXISTS fleet_performance_data (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                fleet_id INTEGER NOT NULL,
                vehicle_id INTEGER NOT NULL,
                uptime_percentage DECIMAL(5, 2),
                alert_response_time INTEGER,
                data_points_collected INTEGER,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (fleet_id) REFERENCES fleet_groups (id),
                FOREIGN KEY (vehicle_id) REFERENCES fleet_vehicles (id)
            )`
        ];

        for (const sql of tables) {
            await this.run(sql);
        }

        // Create default organization and user if they don't exist
        await this.createDefaultData();
    }

    /**
     * Create default organization and user for initial setup
     */
    async createDefaultData() {
        try {
            // Check if default organization exists
            const orgCount = await this.get('SELECT COUNT(*) as count FROM organizations');
            if (orgCount.count === 0) {
                await this.run(
                    'INSERT INTO organizations (name, description) VALUES (?, ?)',
                    ['Default Organization', 'Default fleet organization']
                );

                // Create default fleet group
                const org = await this.get('SELECT id FROM organizations WHERE name = ?', ['Default Organization']);
                await this.run(
                    'INSERT INTO fleet_groups (organization_id, name, description) VALUES (?, ?, ?)',
                    [org.id, 'Default Fleet', 'Default fleet group']
                );
            }

            // Check if default user exists
            const userCount = await this.get('SELECT COUNT(*) as count FROM users');
            if (userCount.count === 0) {
                const bcrypt = require('bcrypt');
                const defaultPassword = await bcrypt.hash('admin', 10);
                await this.run(
                    'INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)',
                    ['admin', 'admin@example.com', defaultPassword, 'admin']
                );
            }
        } catch (error) {
            console.error('Error creating default data:', error);
        }
    }

    /**
     * Execute a SQL query that returns no results
     */
    async run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function(err) {
                if (err) {
                    console.error('Database run error:', err);
                    reject(err);
                } else {
                    resolve({ lastID: this.lastID, changes: this.changes });
                }
            });
        });
    }

    /**
     * Execute a SQL query that returns a single row
     */
    async get(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, row) => {
                if (err) {
                    console.error('Database get error:', err);
                    reject(err);
                } else {
                    resolve(row);
                }
            });
        });
    }

    /**
     * Execute a SQL query that returns multiple rows
     */
    async all(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) {
                    console.error('Database all error:', err);
                    reject(err);
                } else {
                    resolve(rows || []);
                }
            });
        });
    }

    /**
     * Close the database connection
     */
    async close() {
        return new Promise((resolve, reject) => {
            if (this.db) {
                this.db.close((err) => {
                    if (err) {
                        console.error('Error closing database:', err);
                        reject(err);
                    } else {
                        console.log('Fleet database connection closed');
                        resolve();
                    }
                });
            } else {
                resolve();
            }
        });
    }

    /**
     * Check if database is initialized
     */
    isReady() {
        return this.isInitialized && this.db !== null;
    }
}

module.exports = FleetDatabase;