/**
 * Advanced Undo/Redo Management System
 * 
 * Implements a comprehensive command pattern for configuration changes
 * with state management, persistence, and integration with keyboard shortcuts.
 * 
 * Features:
 * - Command pattern for all configuration operations
 * - Unlimited undo/redo with configurable history size
 * - State persistence and restoration
 * - Memory management with automatic cleanup
 * - Integration with keyboard shortcuts (Ctrl+Z, Ctrl+Y)
 * - Batch operations for multiple changes
 * - Change tracking and dirty state management
 * 
 * @version 2.4.0
 * @author GaugeForge Team
 */

class UndoRedoManager {
    constructor(options = {}) {
        this.maxHistorySize = options.maxHistorySize || 100;
        this.undoStack = [];
        this.redoStack = [];
        this.isExecuting = false;
        this.isDirty = false;
        this.savedState = null;
        this.batchMode = false;
        this.batchCommands = [];
        this.changeListeners = new Set();
        
        // Performance monitoring
        this.metrics = {
            totalCommands: 0,
            memoryUsage: 0,
            avgExecutionTime: 0,
            undoCount: 0,
            redoCount: 0
        };

        this.init();
    }

    init() {
        this.bindEventListeners();
        this.loadFromStorage();
        console.log('UndoRedoManager initialized with max history size:', this.maxHistorySize);
    }

    /**
     * Execute a command and add it to the undo stack
     * @param {Command} command - Command to execute
     * @returns {Promise<boolean>} Success status
     */
    async executeCommand(command) {
        if (this.isExecuting) {
            console.warn('Command execution already in progress');
            return false;
        }

        try {
            this.isExecuting = true;
            const startTime = performance.now();

            // Execute the command
            const result = await command.execute();
            
            if (result) {
                // Add to undo stack (batch mode or immediately)
                if (this.batchMode) {
                    this.batchCommands.push(command);
                } else {
                    this.addToUndoStack(command);
                }

                // Clear redo stack when new command is executed
                this.redoStack = [];
                
                // Update metrics
                const executionTime = performance.now() - startTime;
                this.updateMetrics(executionTime);
                
                // Mark as dirty and notify listeners
                this.setDirty(true);
                this.notifyListeners('execute', command);

                console.log(`Command executed: ${command.type}`, { 
                    time: executionTime.toFixed(2) + 'ms',
                    undoStackSize: this.undoStack.length 
                });
            }

            return result;
        } catch (error) {
            console.error('Error executing command:', error);
            this.notifyListeners('error', { command, error });
            return false;
        } finally {
            this.isExecuting = false;
        }
    }

    /**
     * Undo the last command
     * @returns {Promise<boolean>} Success status
     */
    async undo() {
        if (this.undoStack.length === 0) {
            console.log('Nothing to undo');
            return false;
        }

        if (this.isExecuting) {
            console.warn('Cannot undo while executing command');
            return false;
        }

        try {
            this.isExecuting = true;
            const command = this.undoStack.pop();
            const startTime = performance.now();

            const result = await command.undo();
            
            if (result) {
                this.redoStack.push(command);
                this.trimRedoStack();
                
                this.metrics.undoCount++;
                const executionTime = performance.now() - startTime;
                
                this.updateDirtyState();
                this.notifyListeners('undo', command);

                console.log(`Command undone: ${command.type}`, { 
                    time: executionTime.toFixed(2) + 'ms',
                    undoStackSize: this.undoStack.length,
                    redoStackSize: this.redoStack.length
                });

                // Save state after undo
                this.saveToStorage();
            }

            return result;
        } catch (error) {
            console.error('Error undoing command:', error);
            this.notifyListeners('error', { command: this.undoStack[this.undoStack.length - 1], error });
            return false;
        } finally {
            this.isExecuting = false;
        }
    }

    /**
     * Redo the last undone command
     * @returns {Promise<boolean>} Success status
     */
    async redo() {
        if (this.redoStack.length === 0) {
            console.log('Nothing to redo');
            return false;
        }

        if (this.isExecuting) {
            console.warn('Cannot redo while executing command');
            return false;
        }

        try {
            this.isExecuting = true;
            const command = this.redoStack.pop();
            const startTime = performance.now();

            const result = await command.execute();
            
            if (result) {
                this.undoStack.push(command);
                this.trimUndoStack();
                
                this.metrics.redoCount++;
                const executionTime = performance.now() - startTime;
                
                this.setDirty(true);
                this.notifyListeners('redo', command);

                console.log(`Command redone: ${command.type}`, { 
                    time: executionTime.toFixed(2) + 'ms',
                    undoStackSize: this.undoStack.length,
                    redoStackSize: this.redoStack.length
                });

                // Save state after redo
                this.saveToStorage();
            }

            return result;
        } catch (error) {
            console.error('Error redoing command:', error);
            this.notifyListeners('error', { command: this.redoStack[this.redoStack.length - 1], error });
            return false;
        } finally {
            this.isExecuting = false;
        }
    }

    /**
     * Start batch mode for grouping multiple commands
     * @param {string} batchName - Name for the batch operation
     */
    startBatch(batchName = 'Batch Operation') {
        if (this.batchMode) {
            console.warn('Batch mode already active');
            return;
        }

        this.batchMode = true;
        this.batchCommands = [];
        console.log(`Started batch operation: ${batchName}`);
    }

    /**
     * End batch mode and create a composite command
     * @param {string} batchName - Name for the batch operation
     */
    endBatch(batchName = 'Batch Operation') {
        if (!this.batchMode) {
            console.warn('Batch mode not active');
            return;
        }

        this.batchMode = false;

        if (this.batchCommands.length === 0) {
            console.log('No commands in batch');
            return;
        }

        // Create composite command
        const batchCommand = new BatchCommand(batchName, this.batchCommands);
        this.addToUndoStack(batchCommand);
        
        this.batchCommands = [];
        console.log(`Ended batch operation: ${batchName} (${batchCommand.commands.length} commands)`);
    }

    /**
     * Add command to undo stack with memory management
     * @param {Command} command - Command to add
     */
    addToUndoStack(command) {
        this.undoStack.push(command);
        this.trimUndoStack();
        this.updateMemoryUsage();
    }

    /**
     * Trim undo stack to maximum size
     */
    trimUndoStack() {
        while (this.undoStack.length > this.maxHistorySize) {
            const removedCommand = this.undoStack.shift();
            if (removedCommand && typeof removedCommand.cleanup === 'function') {
                removedCommand.cleanup();
            }
        }
    }

    /**
     * Trim redo stack to maximum size
     */
    trimRedoStack() {
        while (this.redoStack.length > this.maxHistorySize) {
            const removedCommand = this.redoStack.shift();
            if (removedCommand && typeof removedCommand.cleanup === 'function') {
                removedCommand.cleanup();
            }
        }
    }

    /**
     * Clear all history
     */
    clear() {
        // Cleanup commands
        [...this.undoStack, ...this.redoStack].forEach(command => {
            if (command && typeof command.cleanup === 'function') {
                command.cleanup();
            }
        });

        this.undoStack = [];
        this.redoStack = [];
        this.setDirty(false);
        this.savedState = null;
        
        this.notifyListeners('clear');
        console.log('Command history cleared');
    }

    /**
     * Mark current state as saved (clean)
     */
    markSaved() {
        this.setDirty(false);
        this.savedState = this.undoStack.length;
        console.log('State marked as saved');
    }

    /**
     * Update dirty state based on current position
     */
    updateDirtyState() {
        const currentState = this.undoStack.length;
        const wasDirty = this.isDirty;
        
        this.setDirty(this.savedState !== currentState);
        
        if (wasDirty !== this.isDirty) {
            console.log(`Dirty state changed: ${this.isDirty}`);
        }
    }

    /**
     * Set dirty state and notify listeners
     * @param {boolean} dirty - New dirty state
     */
    setDirty(dirty) {
        const changed = this.isDirty !== dirty;
        this.isDirty = dirty;
        
        if (changed) {
            this.notifyListeners('dirtyStateChanged', dirty);
            
            // Update window title or UI indicators
            if (typeof window !== 'undefined' && window.document) {
                const title = window.document.title;
                if (dirty && !title.includes('*')) {
                    window.document.title = title + ' *';
                } else if (!dirty && title.includes('*')) {
                    window.document.title = title.replace(' *', '');
                }
            }
        }
    }

    /**
     * Get current state information
     * @returns {object} Current state details
     */
    getState() {
        return {
            canUndo: this.undoStack.length > 0,
            canRedo: this.redoStack.length > 0,
            isDirty: this.isDirty,
            isExecuting: this.isExecuting,
            undoCount: this.undoStack.length,
            redoCount: this.redoStack.length,
            nextUndoCommand: this.undoStack.length > 0 ? this.undoStack[this.undoStack.length - 1].type : null,
            nextRedoCommand: this.redoStack.length > 0 ? this.redoStack[this.redoStack.length - 1].type : null,
            metrics: { ...this.metrics }
        };
    }

    /**
     * Update performance metrics
     * @param {number} executionTime - Time taken for last operation
     */
    updateMetrics(executionTime) {
        this.metrics.totalCommands++;
        this.metrics.avgExecutionTime = 
            (this.metrics.avgExecutionTime * (this.metrics.totalCommands - 1) + executionTime) / 
            this.metrics.totalCommands;
    }

    /**
     * Update memory usage estimation
     */
    updateMemoryUsage() {
        // Rough estimation of memory usage
        this.metrics.memoryUsage = (this.undoStack.length + this.redoStack.length) * 
                                  (typeof process !== 'undefined' ? 1024 : 512); // Assume 1KB per command in Node, 512B in browser
    }

    /**
     * Add change listener
     * @param {Function} listener - Listener function
     */
    addChangeListener(listener) {
        this.changeListeners.add(listener);
    }

    /**
     * Remove change listener
     * @param {Function} listener - Listener function to remove
     */
    removeChangeListener(listener) {
        this.changeListeners.delete(listener);
    }

    /**
     * Notify all change listeners
     * @param {string} event - Event type
     * @param {*} data - Event data
     */
    notifyListeners(event, data) {
        this.changeListeners.forEach(listener => {
            try {
                listener({ event, data, state: this.getState() });
            } catch (error) {
                console.error('Error in change listener:', error);
            }
        });
    }

    /**
     * Bind keyboard event listeners
     */
    bindEventListeners() {
        if (typeof document !== 'undefined') {
            // These will be handled by KeyboardShortcutManager
            // but we provide fallback handling here
            document.addEventListener('keydown', (event) => {
                if (event.ctrlKey || event.metaKey) {
                    if (event.key === 'z' && !event.shiftKey) {
                        // Check if event is not already handled
                        if (!event.defaultPrevented) {
                            event.preventDefault();
                            this.undo();
                        }
                    } else if ((event.key === 'y') || (event.key === 'z' && event.shiftKey)) {
                        if (!event.defaultPrevented) {
                            event.preventDefault();
                            this.redo();
                        }
                    }
                }
            });
        }
    }

    /**
     * Save state to localStorage
     */
    saveToStorage() {
        if (typeof localStorage !== 'undefined') {
            try {
                const state = {
                    savedState: this.savedState,
                    isDirty: this.isDirty,
                    metrics: this.metrics
                };
                localStorage.setItem('gaugeforge_undo_state', JSON.stringify(state));
            } catch (error) {
                console.warn('Failed to save undo state to localStorage:', error);
            }
        }
    }

    /**
     * Load state from localStorage
     */
    loadFromStorage() {
        if (typeof localStorage !== 'undefined') {
            try {
                const stored = localStorage.getItem('gaugeforge_undo_state');
                if (stored) {
                    const state = JSON.parse(stored);
                    this.savedState = state.savedState;
                    this.setDirty(state.isDirty || false);
                    this.metrics = { ...this.metrics, ...state.metrics };
                }
            } catch (error) {
                console.warn('Failed to load undo state from localStorage:', error);
            }
        }
    }

    /**
     * Get memory usage report
     * @returns {object} Memory usage details
     */
    getMemoryUsage() {
        return {
            undoStackSize: this.undoStack.length,
            redoStackSize: this.redoStack.length,
            estimatedMemoryKB: Math.round(this.metrics.memoryUsage / 1024),
            maxHistorySize: this.maxHistorySize
        };
    }

    /**
     * Clean up resources
     */
    destroy() {
        this.clear();
        this.changeListeners.clear();
        
        if (typeof localStorage !== 'undefined') {
            localStorage.removeItem('gaugeforge_undo_state');
        }
        
        console.log('UndoRedoManager destroyed');
    }
}

/**
 * Base command class following command pattern
 */
class Command {
    constructor(type, description) {
        this.type = type;
        this.description = description;
        this.timestamp = Date.now();
        this.id = Math.random().toString(36).substr(2, 9);
    }

    /**
     * Execute the command
     * @returns {Promise<boolean>} Success status
     */
    async execute() {
        throw new Error('Execute method must be implemented by subclass');
    }

    /**
     * Undo the command
     * @returns {Promise<boolean>} Success status
     */
    async undo() {
        throw new Error('Undo method must be implemented by subclass');
    }

    /**
     * Clean up resources when command is removed from history
     */
    cleanup() {
        // Override in subclasses if cleanup needed
    }
}

/**
 * Batch command for grouping multiple operations
 */
class BatchCommand extends Command {
    constructor(description, commands) {
        super('batch', description);
        this.commands = [...commands];
    }

    async execute() {
        try {
            for (const command of this.commands) {
                const result = await command.execute();
                if (!result) {
                    console.error(`Batch execution failed at command: ${command.type}`);
                    return false;
                }
            }
            return true;
        } catch (error) {
            console.error('Error executing batch command:', error);
            return false;
        }
    }

    async undo() {
        try {
            // Undo in reverse order
            for (let i = this.commands.length - 1; i >= 0; i--) {
                const command = this.commands[i];
                const result = await command.undo();
                if (!result) {
                    console.error(`Batch undo failed at command: ${command.type}`);
                    return false;
                }
            }
            return true;
        } catch (error) {
            console.error('Error undoing batch command:', error);
            return false;
        }
    }

    cleanup() {
        this.commands.forEach(command => {
            if (typeof command.cleanup === 'function') {
                command.cleanup();
            }
        });
    }
}

/**
 * Configuration change command
 */
class ConfigChangeCommand extends Command {
    constructor(target, property, newValue, oldValue) {
        super('config_change', `Change ${property}`);
        this.target = target;
        this.property = property;
        this.newValue = newValue;
        this.oldValue = oldValue;
    }

    async execute() {
        try {
            if (this.target && typeof this.target === 'object') {
                this.target[this.property] = this.newValue;
                return true;
            }
            return false;
        } catch (error) {
            console.error('Error executing config change:', error);
            return false;
        }
    }

    async undo() {
        try {
            if (this.target && typeof this.target === 'object') {
                this.target[this.property] = this.oldValue;
                return true;
            }
            return false;
        } catch (error) {
            console.error('Error undoing config change:', error);
            return false;
        }
    }
}

/**
 * Pin assignment command
 */
class PinAssignmentCommand extends Command {
    constructor(gaugeId, newPin, oldPin, pinMappings) {
        super('pin_assignment', `Assign pin ${newPin} to gauge ${gaugeId}`);
        this.gaugeId = gaugeId;
        this.newPin = newPin;
        this.oldPin = oldPin;
        this.pinMappings = pinMappings;
    }

    async execute() {
        try {
            if (this.pinMappings && this.gaugeId) {
                // Remove old pin assignment
                if (this.oldPin && this.pinMappings[this.oldPin]) {
                    delete this.pinMappings[this.oldPin];
                }
                
                // Add new pin assignment
                if (this.newPin) {
                    this.pinMappings[this.newPin] = this.gaugeId;
                }
                
                return true;
            }
            return false;
        } catch (error) {
            console.error('Error executing pin assignment:', error);
            return false;
        }
    }

    async undo() {
        try {
            if (this.pinMappings && this.gaugeId) {
                // Remove new pin assignment
                if (this.newPin && this.pinMappings[this.newPin]) {
                    delete this.pinMappings[this.newPin];
                }
                
                // Restore old pin assignment
                if (this.oldPin) {
                    this.pinMappings[this.oldPin] = this.gaugeId;
                }
                
                return true;
            }
            return false;
        } catch (error) {
            console.error('Error undoing pin assignment:', error);
            return false;
        }
    }
}

// Export classes for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        UndoRedoManager,
        Command,
        BatchCommand,
        ConfigChangeCommand,
        PinAssignmentCommand
    };
} else if (typeof window !== 'undefined') {
    window.UndoRedoManager = UndoRedoManager;
    window.Command = Command;
    window.BatchCommand = BatchCommand;
    window.ConfigChangeCommand = ConfigChangeCommand;
    window.PinAssignmentCommand = PinAssignmentCommand;
}