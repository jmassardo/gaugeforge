/**
 * Database Query Optimizer - High-Performance Database Operations
 * 
 * Provides optimized database operations for PID lookups and configuration storage including:
 * - Query caching with LRU eviction
 * - Prepared statements for performance
 * - Database indexing optimization
 * - Connection pooling
 * - Background data loading
 * 
 * @author GaugeForge Team
 * @version 1.0.0
 */

class DatabaseQueryOptimizer {
    constructor(dbPath, options = {}) {
        this.dbPath = dbPath;
        this.db = null;
        
        this.config = {
            cacheSize: options.cacheSize || 1000,
            queryTimeout: options.queryTimeout || 50, // milliseconds
            connectionPoolSize: options.connectionPoolSize || 5,
            backgroundLoadingEnabled: options.backgroundLoadingEnabled !== false,
            indexingEnabled: options.indexingEnabled !== false,
            ...options
        };
        
        // Query cache with LRU eviction
        this.queryCache = new LRUCache(this.config.cacheSize);
        
        // Prepared statements cache
        this.preparedStatements = new Map();
        
        // Connection pool (simplified for single database file)
        this.connectionPool = [];
        this.activeConnections = 0;
        
        // Performance tracking
        this.performance = {
            totalQueries: 0,
            cacheHits: 0,
            cacheMisses: 0,
            avgQueryTime: 0,
            slowQueries: 0,
            queryTimes: []
        };
        
        // Background loading queue
        this.backgroundQueue = [];
        this.backgroundWorker = null;
        
        this.init();
    }
    
    /**
     * Initialize database optimizer
     */
    async init() {
        try {
            await this.connectDatabase();
            await this.initializeIndices();
            await this.prepareCommonQueries();
            
            if (this.config.backgroundLoadingEnabled) {
                this.startBackgroundWorker();
            }
            
            console.log('✅ DatabaseQueryOptimizer initialized');
        } catch (error) {
            console.error('❌ Failed to initialize DatabaseQueryOptimizer:', error);
            throw error;
        }
    }
    
    /**
     * Connect to database
     */
    async connectDatabase() {
        // In a real implementation, this would use sqlite3 or another database library
        // For this example, we'll simulate database operations
        
        if (typeof require !== 'undefined') {
            try {
                const sqlite3 = require('sqlite3').verbose();
                this.db = new sqlite3.Database(this.dbPath);
                console.log(`🔗 Connected to database: ${this.dbPath}`);
            } catch (error) {
                console.warn('⚠️  SQLite3 not available, using mock database');
                this.db = new MockDatabase();
            }
        } else {
            console.log('🔗 Using mock database in browser environment');
            this.db = new MockDatabase();
        }
    }
    
    /**
     * Initialize database indices for performance
     */
    async initializeIndices() {
        if (!this.config.indexingEnabled) return;
        
        const indices = [
            'CREATE INDEX IF NOT EXISTS idx_pids_code ON pids(code)',
            'CREATE INDEX IF NOT EXISTS idx_pids_manufacturer ON pids(manufacturer)',
            'CREATE INDEX IF NOT EXISTS idx_pids_category ON pids(category)',
            'CREATE INDEX IF NOT EXISTS idx_pids_year_range ON pids(min_year, max_year)',
            'CREATE INDEX IF NOT EXISTS idx_pids_name ON pids(name)',
            'CREATE INDEX IF NOT EXISTS idx_pids_description ON pids(description)',
            'CREATE INDEX IF NOT EXISTS idx_vehicles_vin ON vehicles(vin)',
            'CREATE INDEX IF NOT EXISTS idx_readings_timestamp ON readings(timestamp)',
            'CREATE INDEX IF NOT EXISTS idx_readings_pid ON readings(pid_code)',
            'CREATE INDEX IF NOT EXISTS idx_readings_composite ON readings(pid_code, timestamp)',
            'CREATE INDEX IF NOT EXISTS idx_configurations_name ON configurations(name)',
            'CREATE INDEX IF NOT EXISTS idx_configurations_created ON configurations(created_at)'
        ];
        
        for (const sql of indices) {
            try {
                await this.executeQuery(sql);
            } catch (error) {
                console.warn(`⚠️  Failed to create index: ${error.message}`);
            }
        }
        
        console.log(`📊 Created ${indices.length} database indices`);
    }
    
    /**
     * Prepare common queries for better performance
     */
    async prepareCommonQueries() {
        const queries = {
            getPIDByCode: 'SELECT * FROM pids WHERE code = ?',
            getPIDsByManufacturer: 'SELECT * FROM pids WHERE manufacturer = ? ORDER BY category, name',
            searchPIDs: 'SELECT * FROM pids WHERE name LIKE ? OR description LIKE ? ORDER BY name LIMIT ?',
            getCompatiblePIDs: `
                SELECT * FROM pids 
                WHERE manufacturer = ? 
                AND (min_year <= ? AND max_year >= ?)
                ORDER BY category, name
            `,
            getPIDsByCategory: 'SELECT * FROM pids WHERE category = ? ORDER BY name',
            getRecentReadings: `
                SELECT * FROM readings 
                WHERE pid_code = ? AND timestamp > ? 
                ORDER BY timestamp DESC LIMIT ?
            `,
            insertReading: 'INSERT INTO readings (pid_code, value, timestamp, raw_data) VALUES (?, ?, ?, ?)',
            updatePIDStats: 'UPDATE pids SET last_used = ?, usage_count = usage_count + 1 WHERE code = ?',
            getPopularPIDs: 'SELECT * FROM pids ORDER BY usage_count DESC LIMIT ?',
            searchVehicles: 'SELECT * FROM vehicles WHERE vin LIKE ? OR make LIKE ? OR model LIKE ? LIMIT ?'
        };
        
        for (const [name, sql] of Object.entries(queries)) {
            try {
                this.preparedStatements.set(name, await this.prepareStatement(sql));
            } catch (error) {
                console.warn(`⚠️  Failed to prepare statement ${name}: ${error.message}`);
            }
        }
        
        console.log(`📝 Prepared ${this.preparedStatements.size} common queries`);
    }
    
    /**
     * Prepare SQL statement
     */
    async prepareStatement(sql) {
        if (this.db && typeof this.db.prepare === 'function') {
            return this.db.prepare(sql);
        } else {
            // Mock preparation for non-SQLite environments
            return { sql, prepared: true };
        }
    }
    
    /**
     * Execute query with performance tracking
     */
    async executeQuery(sql, params = []) {
        const startTime = performance.now();
        
        try {
            const result = await this.runQuery(sql, params);
            const duration = performance.now() - startTime;
            
            this.updatePerformanceStats(duration);
            
            if (duration > this.config.queryTimeout) {
                this.performance.slowQueries++;
                console.warn(`🐌 Slow query (${duration.toFixed(2)}ms): ${sql.substring(0, 100)}...`);
            }
            
            return result;
        } catch (error) {
            const duration = performance.now() - startTime;
            this.updatePerformanceStats(duration);
            throw error;
        }
    }
    
    /**
     * Run query against database
     */
    async runQuery(sql, params = []) {
        return new Promise((resolve, reject) => {
            if (this.db && typeof this.db.all === 'function') {
                // Real SQLite database
                this.db.all(sql, params, (err, rows) => {
                    if (err) {
                        reject(err);
                    } else {
                        resolve(rows);
                    }
                });
            } else if (this.db && typeof this.db.query === 'function') {
                // Mock database
                this.db.query(sql, params)
                    .then(resolve)
                    .catch(reject);
            } else {
                reject(new Error('Database not available'));
            }
        });
    }
    
    /**
     * Get PID by code with caching
     */
    async getPIDByCode(code) {
        const cacheKey = `pid_${code}`;
        
        // Check cache first
        if (this.queryCache.has(cacheKey)) {
            this.performance.cacheHits++;
            return this.queryCache.get(cacheKey);
        }
        
        this.performance.cacheMisses++;
        
        try {
            const stmt = this.preparedStatements.get('getPIDByCode');
            const result = await this.executeWithStatement(stmt, [code]);
            const pid = result && result.length > 0 ? result[0] : null;
            
            if (pid) {
                this.queryCache.set(cacheKey, pid);
            }
            
            return pid;
        } catch (error) {
            console.error(`Error getting PID ${code}:`, error);
            return null;
        }
    }
    
    /**
     * Search PIDs with caching and optimization
     */
    async searchPIDs(searchTerm, filters = {}) {
        const cacheKey = `search_${searchTerm}_${JSON.stringify(filters)}`;
        
        // Check cache first
        if (this.queryCache.has(cacheKey)) {
            this.performance.cacheHits++;
            return this.queryCache.get(cacheKey);
        }
        
        this.performance.cacheMisses++;
        
        try {
            let query;
            let params;
            
            if (filters.manufacturer) {
                query = `
                    SELECT * FROM pids 
                    WHERE (name LIKE ? OR description LIKE ?) 
                    AND manufacturer = ? 
                    ORDER BY name LIMIT ?
                `;
                params = [`%${searchTerm}%`, `%${searchTerm}%`, filters.manufacturer, filters.limit || 100];
            } else {
                const stmt = this.preparedStatements.get('searchPIDs');
                params = [`%${searchTerm}%`, `%${searchTerm}%`, filters.limit || 100];
                query = stmt;
            }
            
            const results = await this.executeWithStatement(query, params);
            
            // Cache results for future use
            this.queryCache.set(cacheKey, results);
            
            return results;
        } catch (error) {
            console.error('Error searching PIDs:', error);
            return [];
        }
    }
    
    /**
     * Get compatible PIDs for vehicle
     */
    async getCompatiblePIDs(manufacturer, year) {
        const cacheKey = `compatible_${manufacturer}_${year}`;
        
        if (this.queryCache.has(cacheKey)) {
            this.performance.cacheHits++;
            return this.queryCache.get(cacheKey);
        }
        
        this.performance.cacheMisses++;
        
        try {
            const stmt = this.preparedStatements.get('getCompatiblePIDs');
            const results = await this.executeWithStatement(stmt, [manufacturer, year, year]);
            
            this.queryCache.set(cacheKey, results);
            return results;
        } catch (error) {
            console.error('Error getting compatible PIDs:', error);
            return [];
        }
    }
    
    /**
     * Get PIDs by category
     */
    async getPIDsByCategory(category) {
        const cacheKey = `category_${category}`;
        
        if (this.queryCache.has(cacheKey)) {
            this.performance.cacheHits++;
            return this.queryCache.get(cacheKey);
        }
        
        this.performance.cacheMisses++;
        
        try {
            const stmt = this.preparedStatements.get('getPIDsByCategory');
            const results = await this.executeWithStatement(stmt, [category]);
            
            this.queryCache.set(cacheKey, results);
            return results;
        } catch (error) {
            console.error('Error getting PIDs by category:', error);
            return [];
        }
    }
    
    /**
     * Execute query with prepared statement
     */
    async executeWithStatement(stmt, params = []) {
        if (stmt && stmt.sql) {
            return await this.executeQuery(stmt.sql, params);
        } else if (typeof stmt === 'string') {
            return await this.executeQuery(stmt, params);
        } else {
            throw new Error('Invalid statement');
        }
    }
    
    /**
     * Batch insert readings for better performance
     */
    async batchInsertReadings(readings) {
        if (!readings || readings.length === 0) return;
        
        try {
            // Use transaction for better performance
            await this.executeQuery('BEGIN TRANSACTION');
            
            const stmt = this.preparedStatements.get('insertReading');
            
            for (const reading of readings) {
                await this.executeWithStatement(stmt, [
                    reading.pid_code,
                    reading.value,
                    reading.timestamp,
                    reading.raw_data
                ]);
            }
            
            await this.executeQuery('COMMIT');
            
            console.log(`📊 Batch inserted ${readings.length} readings`);
        } catch (error) {
            await this.executeQuery('ROLLBACK');
            console.error('Error batch inserting readings:', error);
            throw error;
        }
    }
    
    /**
     * Update performance statistics
     */
    updatePerformanceStats(duration) {
        this.performance.totalQueries++;
        this.performance.queryTimes.push(duration);
        
        // Keep only recent query times (last 1000)
        if (this.performance.queryTimes.length > 1000) {
            this.performance.queryTimes = this.performance.queryTimes.slice(-1000);
        }
        
        // Calculate average query time
        const sum = this.performance.queryTimes.reduce((a, b) => a + b, 0);
        this.performance.avgQueryTime = sum / this.performance.queryTimes.length;
    }
    
    /**
     * Start background worker for data preloading
     */
    startBackgroundWorker() {
        this.backgroundWorker = setInterval(() => {
            this.processBackgroundQueue();
        }, 5000); // Process every 5 seconds
        
        console.log('🔄 Background worker started');
    }
    
    /**
     * Stop background worker
     */
    stopBackgroundWorker() {
        if (this.backgroundWorker) {
            clearInterval(this.backgroundWorker);
            this.backgroundWorker = null;
            console.log('⏹️  Background worker stopped');
        }
    }
    
    /**
     * Add query to background queue
     */
    addToBackgroundQueue(queryName, params, priority = 'normal') {
        this.backgroundQueue.push({
            queryName,
            params,
            priority,
            timestamp: Date.now()
        });
        
        // Sort by priority (high, normal, low)
        this.backgroundQueue.sort((a, b) => {
            const priorityOrder = { high: 0, normal: 1, low: 2 };
            return priorityOrder[a.priority] - priorityOrder[b.priority];
        });
    }
    
    /**
     * Process background queue
     */
    async processBackgroundQueue() {
        if (this.backgroundQueue.length === 0) return;
        
        const maxProcessing = 5; // Process up to 5 items per cycle
        const itemsToProcess = this.backgroundQueue.splice(0, maxProcessing);
        
        for (const item of itemsToProcess) {
            try {
                switch (item.queryName) {
                    case 'preloadPopularPIDs':
                        await this.preloadPopularPIDs();
                        break;
                    case 'updatePIDStats':
                        await this.updatePIDStats(item.params.code);
                        break;
                    default:
                        console.warn(`Unknown background query: ${item.queryName}`);
                }
            } catch (error) {
                console.error(`Background query error (${item.queryName}):`, error);
            }
        }
        
        if (itemsToProcess.length > 0) {
            console.log(`🔄 Processed ${itemsToProcess.length} background queries`);
        }
    }
    
    /**
     * Preload popular PIDs into cache
     */
    async preloadPopularPIDs() {
        try {
            const stmt = this.preparedStatements.get('getPopularPIDs');
            const popularPIDs = await this.executeWithStatement(stmt, [50]); // Top 50
            
            for (const pid of popularPIDs) {
                const cacheKey = `pid_${pid.code}`;
                if (!this.queryCache.has(cacheKey)) {
                    this.queryCache.set(cacheKey, pid);
                }
            }
            
            console.log(`📦 Preloaded ${popularPIDs.length} popular PIDs`);
        } catch (error) {
            console.error('Error preloading popular PIDs:', error);
        }
    }
    
    /**
     * Update PID usage statistics
     */
    async updatePIDStats(code) {
        try {
            const stmt = this.preparedStatements.get('updatePIDStats');
            await this.executeWithStatement(stmt, [Date.now(), code]);
        } catch (error) {
            console.error(`Error updating PID stats for ${code}:`, error);
        }
    }
    
    /**
     * Get performance statistics
     */
    getPerformanceStats() {
        const cacheTotal = this.performance.cacheHits + this.performance.cacheMisses;
        
        return {
            totalQueries: this.performance.totalQueries,
            avgQueryTime: Math.round(this.performance.avgQueryTime * 100) / 100,
            slowQueries: this.performance.slowQueries,
            cacheHitRate: cacheTotal > 0 ? (this.performance.cacheHits / cacheTotal) * 100 : 0,
            cacheSize: this.queryCache.size,
            maxCacheSize: this.config.cacheSize,
            backgroundQueueSize: this.backgroundQueue.length,
            fastestQuery: Math.min(...this.performance.queryTimes) || 0,
            slowestQuery: Math.max(...this.performance.queryTimes) || 0
        };
    }
    
    /**
     * Clear query cache
     */
    clearCache() {
        this.queryCache.clear();
        console.log('🗑️  Query cache cleared');
    }
    
    /**
     * Optimize database (vacuum, analyze)
     */
    async optimizeDatabase() {
        try {
            console.log('🔧 Optimizing database...');
            
            // Analyze database statistics
            await this.executeQuery('ANALYZE');
            
            // Vacuum database to reclaim space
            await this.executeQuery('VACUUM');
            
            console.log('✅ Database optimization completed');
        } catch (error) {
            console.error('Error optimizing database:', error);
        }
    }
    
    /**
     * Close database connections
     */
    async close() {
        this.stopBackgroundWorker();
        
        if (this.db && typeof this.db.close === 'function') {
            return new Promise((resolve) => {
                this.db.close((err) => {
                    if (err) {
                        console.error('Error closing database:', err);
                    } else {
                        console.log('📴 Database connection closed');
                    }
                    resolve();
                });
            });
        }
    }
    
    /**
     * Destroy optimizer and cleanup
     */
    async destroy() {
        await this.close();
        this.queryCache.clear();
        this.preparedStatements.clear();
        this.backgroundQueue = [];
        console.log('🗑️  DatabaseQueryOptimizer destroyed');
    }
}

/**
 * LRU Cache implementation
 */
class LRUCache {
    constructor(maxSize) {
        this.maxSize = maxSize;
        this.cache = new Map();
    }
    
    get(key) {
        if (this.cache.has(key)) {
            // Move to end (most recently used)
            const value = this.cache.get(key);
            this.cache.delete(key);
            this.cache.set(key, value);
            return value;
        }
        return undefined;
    }
    
    set(key, value) {
        if (this.cache.has(key)) {
            // Update existing key
            this.cache.delete(key);
        } else if (this.cache.size >= this.maxSize) {
            // Remove least recently used (first item)
            const firstKey = this.cache.keys().next().value;
            this.cache.delete(firstKey);
        }
        
        this.cache.set(key, value);
    }
    
    has(key) {
        return this.cache.has(key);
    }
    
    clear() {
        this.cache.clear();
    }
    
    get size() {
        return this.cache.size;
    }
}

/**
 * Mock Database for environments without SQLite
 */
class MockDatabase {
    constructor() {
        this.data = {
            pids: new Map(),
            vehicles: new Map(),
            readings: new Map(),
            configurations: new Map()
        };
        this.initMockData();
    }
    
    initMockData() {
        // Add some mock PID data
        const mockPIDs = [
            { code: '05', name: 'Coolant Temperature', manufacturer: 'GM', category: 'engine', min_year: 2000, max_year: 2025 },
            { code: '0C', name: 'Engine RPM', manufacturer: 'GM', category: 'engine', min_year: 2000, max_year: 2025 },
            { code: '0D', name: 'Vehicle Speed', manufacturer: 'GM', category: 'drivetrain', min_year: 2000, max_year: 2025 }
        ];
        
        mockPIDs.forEach(pid => {
            this.data.pids.set(pid.code, pid);
        });
    }
    
    async query(sql, params = []) {
        // Simple mock query processor
        const lowerSql = sql.toLowerCase();
        
        if (lowerSql.includes('select * from pids where code = ?')) {
            const code = params[0];
            const pid = this.data.pids.get(code);
            return pid ? [pid] : [];
        }
        
        if (lowerSql.includes('select * from pids') && lowerSql.includes('like')) {
            const searchTerm = params[0]?.replace(/%/g, '') || '';
            const results = [];
            
            this.data.pids.forEach(pid => {
                if (pid.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    pid.description?.toLowerCase().includes(searchTerm.toLowerCase())) {
                    results.push(pid);
                }
            });
            
            return results;
        }
        
        // Default response for other queries
        return [];
    }
}

// Export for both Node.js and browser environments
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { DatabaseQueryOptimizer, LRUCache };
}
if (typeof window !== 'undefined') {
    window.DatabaseQueryOptimizer = DatabaseQueryOptimizer;
    window.LRUCache = LRUCache;
}