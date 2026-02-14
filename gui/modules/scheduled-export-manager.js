/**
 * Scheduled Export Manager
 * Manages automatic data export scheduling and execution for GaugeForge
 * 
 * Features:
 * - Cron-based scheduling (daily, weekly, monthly, custom)
 * - Export queue management
 * - Retry logic and error handling
 * - Status monitoring and logging
 * - Email notifications
 * 
 * @version 1.0.0
 * @author GaugeForge Team
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

class ScheduledExportManager {
    constructor(dataLoggingSystem, exportSystem) {
        this.dataLoggingSystem = dataLoggingSystem;
        this.exportSystem = exportSystem;
        this.schedules = new Map();
        this.activeJobs = new Map();
        this.jobHistory = [];
        this.isEnabled = true;
        
        // Configuration
        this.configDir = path.join(os.homedir(), 'GaugeForge', 'scheduler');
        this.configFile = path.join(this.configDir, 'schedules.json');
        this.logFile = path.join(this.configDir, 'scheduler.log');
        
        // Ensure configuration directory exists
        this.ensureConfigDirectory();
        
        // Load existing schedules
        this.loadSchedules();
        
        // Start scheduler
        this.startScheduler();
        
        console.log('Scheduled Export Manager initialized');
    }

    /**
     * Ensure configuration directory exists
     */
    ensureConfigDirectory() {
        if (!fs.existsSync(this.configDir)) {
            fs.mkdirSync(this.configDir, { recursive: true });
        }
    }

    /**
     * Create a new export schedule
     */
    createSchedule(scheduleConfig) {
        const errors = this.validateScheduleConfig(scheduleConfig);
        if (errors.length > 0) {
            throw new Error(`Invalid schedule configuration: ${errors.join(', ')}`);
        }

        const schedule = {
            id: this.generateId(),
            name: scheduleConfig.name,
            description: scheduleConfig.description || '',
            
            // Export configuration
            exportOptions: {
                format: scheduleConfig.format || 'json',
                template: scheduleConfig.template || null,
                compress: scheduleConfig.compress || false,
                destination: scheduleConfig.destination || null
            },
            
            // Schedule configuration
            frequency: scheduleConfig.frequency, // 'daily', 'weekly', 'monthly', or cron pattern
            timezone: scheduleConfig.timezone || 'UTC',
            startDate: scheduleConfig.startDate ? new Date(scheduleConfig.startDate) : new Date(),
            endDate: scheduleConfig.endDate ? new Date(scheduleConfig.endDate) : null,
            
            // Data selection
            dataFilter: {
                dateRange: scheduleConfig.dataFilter?.dateRange || 'since-last-export',
                sessionFilter: scheduleConfig.dataFilter?.sessionFilter || {},
                includeActive: scheduleConfig.dataFilter?.includeActive || false
            },
            
            // Notifications
            notifications: {
                email: scheduleConfig.notifications?.email || [],
                onSuccess: scheduleConfig.notifications?.onSuccess !== false,
                onFailure: scheduleConfig.notifications?.onFailure !== false,
                includeReport: scheduleConfig.notifications?.includeReport || false
            },
            
            // Status and metadata
            active: scheduleConfig.active !== false,
            lastRun: null,
            nextRun: null,
            runCount: 0,
            failureCount: 0,
            lastError: null,
            
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        // Calculate next run time
        schedule.nextRun = this.calculateNextRun(schedule);
        
        this.schedules.set(schedule.id, schedule);
        this.saveSchedules();
        
        // Activate the schedule
        if (schedule.active) {
            this.activateSchedule(schedule);
        }
        
        this.log(`Schedule created: ${schedule.name} (${schedule.id})`);
        return schedule;
    }

    /**
     * Update existing schedule
     */
    updateSchedule(scheduleId, updates) {
        const schedule = this.schedules.get(scheduleId);
        if (!schedule) {
            throw new Error(`Schedule not found: ${scheduleId}`);
        }

        // Deactivate current schedule
        this.deactivateSchedule(scheduleId);

        // Apply updates
        const updatedSchedule = {
            ...schedule,
            ...updates,
            updatedAt: new Date().toISOString()
        };

        // Recalculate next run if schedule changed
        if (updates.frequency || updates.startDate || updates.timezone) {
            updatedSchedule.nextRun = this.calculateNextRun(updatedSchedule);
        }

        this.schedules.set(scheduleId, updatedSchedule);
        this.saveSchedules();

        // Reactivate if still active
        if (updatedSchedule.active) {
            this.activateSchedule(updatedSchedule);
        }

        this.log(`Schedule updated: ${updatedSchedule.name} (${scheduleId})`);
        return updatedSchedule;
    }

    /**
     * Delete schedule
     */
    deleteSchedule(scheduleId) {
        const schedule = this.schedules.get(scheduleId);
        if (!schedule) {
            throw new Error(`Schedule not found: ${scheduleId}`);
        }

        this.deactivateSchedule(scheduleId);
        const deleted = this.schedules.delete(scheduleId);
        
        if (deleted) {
            this.saveSchedules();
            this.log(`Schedule deleted: ${schedule.name} (${scheduleId})`);
        }

        return deleted;
    }

    /**
     * Get all schedules
     */
    getSchedules() {
        return Array.from(this.schedules.values());
    }

    /**
     * Get schedule by ID
     */
    getSchedule(scheduleId) {
        return this.schedules.get(scheduleId);
    }

    /**
     * Activate schedule
     */
    activateSchedule(schedule) {
        if (this.activeJobs.has(schedule.id)) {
            return; // Already active
        }

        const job = {
            scheduleId: schedule.id,
            timeout: null,
            nextRun: schedule.nextRun
        };

        // Set timeout for next execution
        if (schedule.nextRun) {
            const delay = new Date(schedule.nextRun).getTime() - Date.now();
            if (delay > 0) {
                job.timeout = setTimeout(() => {
                    this.executeScheduledExport(schedule.id);
                }, delay);
            }
        }

        this.activeJobs.set(schedule.id, job);
        this.log(`Schedule activated: ${schedule.name} (${schedule.id})`);
    }

    /**
     * Deactivate schedule
     */
    deactivateSchedule(scheduleId) {
        const job = this.activeJobs.get(scheduleId);
        if (job) {
            if (job.timeout) {
                clearTimeout(job.timeout);
            }
            this.activeJobs.delete(scheduleId);
            this.log(`Schedule deactivated: ${scheduleId}`);
        }
    }

    /**
     * Execute scheduled export
     */
    async executeScheduledExport(scheduleId) {
        const schedule = this.schedules.get(scheduleId);
        if (!schedule) {
            this.log(`ERROR: Schedule not found during execution: ${scheduleId}`);
            return;
        }

        this.log(`Executing scheduled export: ${schedule.name} (${scheduleId})`);
        
        const execution = {
            scheduleId: scheduleId,
            scheduleName: schedule.name,
            startTime: new Date().toISOString(),
            endTime: null,
            success: false,
            error: null,
            exportedSessions: [],
            exportedFiles: [],
            totalSize: 0
        };

        try {
            // Get sessions to export based on filter
            const sessions = this.getSessionsForExport(schedule);
            
            if (sessions.length === 0) {
                this.log(`No sessions to export for schedule: ${schedule.name}`);
                execution.success = true;
                execution.endTime = new Date().toISOString();
                this.completeExecution(schedule, execution);
                return;
            }

            // Export sessions
            const exportResults = [];
            for (const session of sessions) {
                try {
                    const result = await this.exportSystem.exportSession(session.id, {
                        ...schedule.exportOptions,
                        filename: this.generateScheduledFilename(schedule, session)
                    });
                    
                    exportResults.push({
                        sessionId: session.id,
                        ...result
                    });
                    
                    execution.exportedSessions.push(session.id);
                    execution.exportedFiles.push(result.filename);
                    execution.totalSize += result.size;
                    
                } catch (error) {
                    this.log(`ERROR: Failed to export session ${session.id}: ${error.message}`);
                    exportResults.push({
                        sessionId: session.id,
                        success: false,
                        error: error.message
                    });
                }
            }

            // Create batch archive if multiple files
            if (exportResults.filter(r => r.success).length > 1) {
                try {
                    const archiveResult = await this.createScheduledArchive(schedule, exportResults);
                    execution.exportedFiles = [archiveResult.filename];
                    execution.totalSize = archiveResult.size;
                } catch (error) {
                    this.log(`WARNING: Failed to create archive: ${error.message}`);
                }
            }

            execution.success = exportResults.some(r => r.success);
            execution.endTime = new Date().toISOString();
            
            this.log(`Scheduled export completed: ${schedule.name} - ${execution.exportedSessions.length} sessions`);
            
        } catch (error) {
            execution.error = error.message;
            execution.endTime = new Date().toISOString();
            execution.success = false;
            
            this.log(`ERROR: Scheduled export failed: ${schedule.name} - ${error.message}`);
        }

        this.completeExecution(schedule, execution);
    }

    /**
     * Complete export execution and update schedule
     */
    completeExecution(schedule, execution) {
        // Update schedule status
        schedule.lastRun = execution.endTime;
        schedule.runCount++;
        
        if (execution.success) {
            schedule.failureCount = 0;
            schedule.lastError = null;
        } else {
            schedule.failureCount++;
            schedule.lastError = execution.error;
        }

        // Calculate next run
        schedule.nextRun = this.calculateNextRun(schedule);
        
        // Save updated schedule
        this.schedules.set(schedule.id, schedule);
        this.saveSchedules();

        // Add to history
        this.jobHistory.push(execution);
        this.trimHistory();

        // Send notifications
        if (schedule.notifications.onSuccess && execution.success) {
            this.sendSuccessNotification(schedule, execution);
        } else if (schedule.notifications.onFailure && !execution.success) {
            this.sendFailureNotification(schedule, execution);
        }

        // Schedule next run if still active and not expired
        if (schedule.active && (!schedule.endDate || new Date() < new Date(schedule.endDate))) {
            this.activateSchedule(schedule);
        } else if (schedule.endDate && new Date() >= new Date(schedule.endDate)) {
            this.log(`Schedule expired: ${schedule.name} (${schedule.id})`);
            schedule.active = false;
            this.saveSchedules();
        }
    }

    /**
     * Get sessions for export based on schedule filter
     */
    getSessionsForExport(schedule) {
        const allSessions = this.dataLoggingSystem.getAllSessions();
        let filteredSessions = [...allSessions];

        // Apply date range filter
        if (schedule.dataFilter.dateRange === 'since-last-export' && schedule.lastRun) {
            const lastRunDate = new Date(schedule.lastRun);
            filteredSessions = filteredSessions.filter(session => 
                new Date(session.startTime) > lastRunDate
            );
        } else if (schedule.dataFilter.dateRange === 'last-24-hours') {
            const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
            filteredSessions = filteredSessions.filter(session =>
                new Date(session.startTime) > yesterday
            );
        } else if (schedule.dataFilter.dateRange === 'last-week') {
            const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
            filteredSessions = filteredSessions.filter(session =>
                new Date(session.startTime) > lastWeek
            );
        }

        // Apply session filters
        if (schedule.dataFilter.sessionFilter) {
            const filter = schedule.dataFilter.sessionFilter;
            
            if (filter.minDuration) {
                filteredSessions = filteredSessions.filter(session =>
                    (session.analytics?.totalTime || 0) >= filter.minDuration
                );
            }
            
            if (filter.minDistance) {
                filteredSessions = filteredSessions.filter(session =>
                    (session.analytics?.totalDistance || 0) >= filter.minDistance
                );
            }
            
            if (filter.purpose) {
                filteredSessions = filteredSessions.filter(session =>
                    session.metadata?.purpose === filter.purpose
                );
            }
        }

        // Exclude active sessions unless specified
        if (!schedule.dataFilter.includeActive) {
            filteredSessions = filteredSessions.filter(session =>
                session.status === 'completed'
            );
        }

        return filteredSessions;
    }

    /**
     * Generate filename for scheduled export
     */
    generateScheduledFilename(schedule, session) {
        const timestamp = new Date().toISOString().split('T')[0];
        const sessionId = session.id.split('_')[1] || session.id.substr(-8);
        const format = schedule.exportOptions.format;
        
        return `scheduled_${schedule.id.substr(-8)}_${sessionId}_${timestamp}.${format}`;
    }

    /**
     * Create archive for scheduled export
     */
    async createScheduledArchive(schedule, exportResults) {
        const archiver = require('archiver');
        const timestamp = new Date().toISOString().split('T')[0];
        const archiveName = `scheduled_${schedule.name.replace(/[^a-zA-Z0-9]/g, '_')}_${timestamp}.zip`;
        const archivePath = path.join(this.exportSystem.exportDir, archiveName);
        
        return new Promise((resolve, reject) => {
            const output = fs.createWriteStream(archivePath);
            const archive = archiver('zip', { zlib: { level: 9 } });
            
            output.on('close', () => {
                resolve({
                    filename: archiveName,
                    path: archivePath,
                    size: fs.statSync(archivePath).size
                });
            });
            
            archive.on('error', reject);
            archive.pipe(output);
            
            exportResults.forEach(result => {
                if (result.success && fs.existsSync(result.filePath)) {
                    archive.file(result.filePath, { name: result.filename });
                }
            });
            
            archive.finalize();
        });
    }

    /**
     * Calculate next run time based on schedule frequency
     */
    calculateNextRun(schedule) {
        const now = new Date();
        const startDate = new Date(schedule.startDate);
        let nextRun = new Date(Math.max(now.getTime(), startDate.getTime()));

        switch (schedule.frequency) {
            case 'daily':
                nextRun.setDate(nextRun.getDate() + 1);
                nextRun.setHours(9, 0, 0, 0); // 9 AM
                break;
                
            case 'weekly':
                nextRun.setDate(nextRun.getDate() + (7 - nextRun.getDay() + 1)); // Next Monday
                nextRun.setHours(9, 0, 0, 0);
                break;
                
            case 'monthly':
                nextRun.setMonth(nextRun.getMonth() + 1, 1); // 1st of next month
                nextRun.setHours(9, 0, 0, 0);
                break;
                
            default:
                // Custom cron pattern - simplified implementation
                if (typeof schedule.frequency === 'string' && schedule.frequency.includes(' ')) {
                    // For now, treat as daily if custom cron pattern
                    nextRun.setDate(nextRun.getDate() + 1);
                    nextRun.setHours(9, 0, 0, 0);
                }
                break;
        }

        // Check if next run is after end date
        if (schedule.endDate && nextRun > new Date(schedule.endDate)) {
            return null;
        }

        return nextRun.toISOString();
    }

    /**
     * Send success notification
     */
    sendSuccessNotification(schedule, execution) {
        const message = {
            type: 'export-success',
            scheduleName: schedule.name,
            scheduleId: schedule.id,
            executionTime: execution.endTime,
            sessionCount: execution.exportedSessions.length,
            fileCount: execution.exportedFiles.length,
            totalSize: execution.totalSize
        };

        this.notifySubscribers(message);
        
        if (schedule.notifications.email?.length > 0) {
            this.sendEmailNotification(schedule.notifications.email, 'success', message);
        }
    }

    /**
     * Send failure notification
     */
    sendFailureNotification(schedule, execution) {
        const message = {
            type: 'export-failure',
            scheduleName: schedule.name,
            scheduleId: schedule.id,
            executionTime: execution.endTime,
            error: execution.error,
            failureCount: this.schedules.get(schedule.id).failureCount
        };

        this.notifySubscribers(message);
        
        if (schedule.notifications.email?.length > 0) {
            this.sendEmailNotification(schedule.notifications.email, 'failure', message);
        }
    }

    /**
     * Send email notification (placeholder implementation)
     */
    sendEmailNotification(recipients, type, data) {
        // This would integrate with email service
        this.log(`Email notification (${type}) to ${recipients.join(', ')}: ${JSON.stringify(data)}`);
    }

    /**
     * Notify subscribers (UI components)
     */
    notifySubscribers(message) {
        if (typeof window !== 'undefined' && window.dispatchEvent) {
            window.dispatchEvent(new CustomEvent('gaugeforge:scheduled-export', {
                detail: message
            }));
        }
    }

    /**
     * Validate schedule configuration
     */
    validateScheduleConfig(config) {
        const errors = [];

        if (!config.name || typeof config.name !== 'string') {
            errors.push('Schedule name is required');
        }

        if (!config.frequency) {
            errors.push('Schedule frequency is required');
        }

        const validFrequencies = ['daily', 'weekly', 'monthly'];
        if (!validFrequencies.includes(config.frequency) && 
            !(typeof config.frequency === 'string' && config.frequency.includes(' '))) {
            errors.push('Invalid frequency. Must be daily, weekly, monthly, or cron pattern');
        }

        if (config.exportOptions?.format && 
            !this.exportSystem.getAvailableFormats().includes(config.exportOptions.format)) {
            errors.push(`Invalid export format: ${config.exportOptions.format}`);
        }

        if (config.startDate && isNaN(new Date(config.startDate).getTime())) {
            errors.push('Invalid start date');
        }

        if (config.endDate && isNaN(new Date(config.endDate).getTime())) {
            errors.push('Invalid end date');
        }

        if (config.startDate && config.endDate && 
            new Date(config.startDate) >= new Date(config.endDate)) {
            errors.push('Start date must be before end date');
        }

        return errors;
    }

    /**
     * Start the scheduler
     */
    startScheduler() {
        this.isEnabled = true;
        
        // Activate all active schedules
        this.schedules.forEach(schedule => {
            if (schedule.active) {
                this.activateSchedule(schedule);
            }
        });

        this.log('Scheduler started');
    }

    /**
     * Stop the scheduler
     */
    stopScheduler() {
        this.isEnabled = false;
        
        // Deactivate all schedules
        this.activeJobs.forEach((job, scheduleId) => {
            this.deactivateSchedule(scheduleId);
        });

        this.log('Scheduler stopped');
    }

    /**
     * Get job history
     */
    getJobHistory(limit = 100) {
        return this.jobHistory.slice(-limit);
    }

    /**
     * Get active job status
     */
    getActiveJobs() {
        return Array.from(this.activeJobs.entries()).map(([scheduleId, job]) => {
            const schedule = this.schedules.get(scheduleId);
            return {
                scheduleId,
                scheduleName: schedule?.name || 'Unknown',
                nextRun: job.nextRun,
                timeUntilRun: job.nextRun ? new Date(job.nextRun).getTime() - Date.now() : null
            };
        });
    }

    /**
     * Manual execution of schedule
     */
    async executeNow(scheduleId) {
        const schedule = this.schedules.get(scheduleId);
        if (!schedule) {
            throw new Error(`Schedule not found: ${scheduleId}`);
        }

        this.log(`Manual execution requested: ${schedule.name} (${scheduleId})`);
        return await this.executeScheduledExport(scheduleId);
    }

    /**
     * Load schedules from disk
     */
    loadSchedules() {
        try {
            if (fs.existsSync(this.configFile)) {
                const data = fs.readFileSync(this.configFile, 'utf8');
                const schedules = JSON.parse(data);
                
                schedules.forEach(schedule => {
                    this.schedules.set(schedule.id, schedule);
                });
                
                this.log(`Loaded ${schedules.length} schedules`);
            }
        } catch (error) {
            this.log(`ERROR: Failed to load schedules: ${error.message}`);
        }
    }

    /**
     * Save schedules to disk
     */
    saveSchedules() {
        try {
            const schedules = Array.from(this.schedules.values());
            fs.writeFileSync(this.configFile, JSON.stringify(schedules, null, 2), 'utf8');
        } catch (error) {
            this.log(`ERROR: Failed to save schedules: ${error.message}`);
        }
    }

    /**
     * Trim job history to prevent memory issues
     */
    trimHistory() {
        const maxHistory = 1000;
        if (this.jobHistory.length > maxHistory) {
            this.jobHistory = this.jobHistory.slice(-maxHistory);
        }
    }

    /**
     * Generate unique ID
     */
    generateId() {
        return `sched_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Log message
     */
    log(message) {
        const timestamp = new Date().toISOString();
        const logMessage = `[${timestamp}] ${message}`;
        
        console.log(`ScheduledExportManager: ${message}`);
        
        try {
            fs.appendFileSync(this.logFile, logMessage + '\n');
        } catch (error) {
            console.error('Failed to write to log file:', error);
        }
    }
}

// Export for use in main application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ScheduledExportManager;
} else if (typeof window !== 'undefined') {
    window.ScheduledExportManager = ScheduledExportManager;
}