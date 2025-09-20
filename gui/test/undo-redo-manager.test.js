const { expect } = require('@jest/globals');

/**
 * Undo/Redo Management System Test Suite
 * 
 * This test suite validates the complete undo/redo functionality including:
 * - Command pattern implementation and execution
 * - State management and persistence
 * - Memory management and cleanup
 * - Integration with keyboard shortcuts
 * - Configuration change tracking
 * - Pin assignment operations
 * - Batch operations and error handling
 */

describe('UndoRedoManager', () => {
    let undoRedoManager;
    let mockConfig;
    let mockTarget;

    beforeEach(() => {
        // Mock DOM environment
        global.document = {
            title: 'Test App',
            addEventListener: jest.fn(),
            removeEventListener: jest.fn()
        };

        global.window = {
            document: global.document
        };

        global.localStorage = {
            setItem: jest.fn(),
            getItem: jest.fn(() => null),
            removeItem: jest.fn()
        };

        global.performance = {
            now: jest.fn().mockImplementation(() => Date.now())
        };

        global.console = {
            log: jest.fn(),
            warn: jest.fn(),
            error: jest.fn()
        };

        // Load the classes
        const {
            UndoRedoManager,
            Command,
            BatchCommand,
            ConfigChangeCommand,
            PinAssignmentCommand
        } = require('../undo-redo-manager.js');

        global.UndoRedoManager = UndoRedoManager;
        global.Command = Command;
        global.BatchCommand = BatchCommand;
        global.ConfigChangeCommand = ConfigChangeCommand;
        global.PinAssignmentCommand = PinAssignmentCommand;

        // Initialize manager
        undoRedoManager = new UndoRedoManager({
            maxHistorySize: 10
        });

        // Mock configuration object
        mockConfig = {
            gauges: {
                gauge1: {
                    name: 'Speed',
                    pid: '010D',
                    pins: { a1: 2, a2: 3, b1: 4, b2: 5 }
                }
            }
        };

        // Mock target object for testing
        mockTarget = {
            name: 'Initial Value',
            value: 100,
            enabled: true
        };
    });

    afterEach(() => {
        if (undoRedoManager) {
            undoRedoManager.destroy();
        }
        jest.clearAllMocks();
    });

    describe('Initialization', () => {
        test('should create undo/redo manager with default settings', () => {
            expect(undoRedoManager.maxHistorySize).toBe(10);
            expect(undoRedoManager.undoStack).toEqual([]);
            expect(undoRedoManager.redoStack).toEqual([]);
            expect(undoRedoManager.isExecuting).toBe(false);
            expect(undoRedoManager.isDirty).toBe(false);
        });

        test('should initialize with custom settings', () => {
            const customManager = new UndoRedoManager({
                maxHistorySize: 50
            });
            
            expect(customManager.maxHistorySize).toBe(50);
            customManager.destroy();
        });

        test('should bind keyboard event listeners', () => {
            expect(document.addEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
        });

        test('should initialize performance metrics', () => {
            expect(undoRedoManager.metrics).toBeDefined();
            expect(undoRedoManager.metrics.totalCommands).toBe(0);
            expect(undoRedoManager.metrics.undoCount).toBe(0);
            expect(undoRedoManager.metrics.redoCount).toBe(0);
        });
    });

    describe('Command Execution', () => {
        test('should execute simple command', async () => {
            const command = new ConfigChangeCommand(
                mockTarget, 
                'name', 
                'New Value', 
                'Initial Value'
            );
            
            const result = await undoRedoManager.executeCommand(command);
            
            expect(result).toBe(true);
            expect(mockTarget.name).toBe('New Value');
            expect(undoRedoManager.undoStack.length).toBe(1);
            expect(undoRedoManager.isDirty).toBe(true);
        });

        test('should prevent concurrent execution', async () => {
            const command1 = new ConfigChangeCommand(mockTarget, 'name', 'Value1', 'Initial');
            const command2 = new ConfigChangeCommand(mockTarget, 'name', 'Value2', 'Value1');
            
            undoRedoManager.isExecuting = true;
            const result = await undoRedoManager.executeCommand(command2);
            
            expect(result).toBe(false);
            expect(console.warn).toHaveBeenCalledWith('Command execution already in progress');
        });

        test('should clear redo stack when new command executed', async () => {
            const command1 = new ConfigChangeCommand(mockTarget, 'name', 'Value1', 'Initial');
            const command2 = new ConfigChangeCommand(mockTarget, 'name', 'Value2', 'Value1');
            
            await undoRedoManager.executeCommand(command1);
            await undoRedoManager.undo();
            
            expect(undoRedoManager.redoStack.length).toBe(1);
            
            await undoRedoManager.executeCommand(command2);
            
            expect(undoRedoManager.redoStack.length).toBe(0);
        });

        test('should update performance metrics', async () => {
            // Mock performance.now to return different values for start and end
            let callCount = 0;
            performance.now.mockImplementation(() => {
                return callCount++ * 100; // Returns 0, then 100, then 200, etc.
            });

            const command = new ConfigChangeCommand(mockTarget, 'name', 'New Value', 'Initial');
            
            await undoRedoManager.executeCommand(command);
            
            expect(undoRedoManager.metrics.totalCommands).toBe(1);
            expect(undoRedoManager.metrics.avgExecutionTime).toBeGreaterThan(0);
        });
    });

    describe('Undo Operations', () => {
        test('should undo single command', async () => {
            const command = new ConfigChangeCommand(
                mockTarget, 
                'name', 
                'New Value', 
                'Initial Value'
            );
            
            await undoRedoManager.executeCommand(command);
            expect(mockTarget.name).toBe('New Value');
            
            const undoResult = await undoRedoManager.undo();
            
            expect(undoResult).toBe(true);
            expect(mockTarget.name).toBe('Initial Value');
            expect(undoRedoManager.undoStack.length).toBe(0);
            expect(undoRedoManager.redoStack.length).toBe(1);
        });

        test('should handle empty undo stack', async () => {
            const result = await undoRedoManager.undo();
            
            expect(result).toBe(false);
            expect(console.log).toHaveBeenCalledWith('Nothing to undo');
        });

        test('should prevent undo during execution', async () => {
            const command = new ConfigChangeCommand(mockTarget, 'name', 'Value', 'Initial');
            await undoRedoManager.executeCommand(command);
            
            undoRedoManager.isExecuting = true;
            const result = await undoRedoManager.undo();
            
            expect(result).toBe(false);
            expect(console.warn).toHaveBeenCalledWith('Cannot undo while executing command');
        });

        test('should update dirty state after undo', async () => {
            const command = new ConfigChangeCommand(mockTarget, 'name', 'Value', 'Initial');
            
            await undoRedoManager.executeCommand(command);
            undoRedoManager.markSaved();
            
            expect(undoRedoManager.isDirty).toBe(false);
            
            await undoRedoManager.undo();
            
            expect(undoRedoManager.isDirty).toBe(true);
        });
    });

    describe('Redo Operations', () => {
        test('should redo single command', async () => {
            const command = new ConfigChangeCommand(mockTarget, 'name', 'New Value', 'Initial');
            
            await undoRedoManager.executeCommand(command);
            await undoRedoManager.undo();
            
            expect(mockTarget.name).toBe('Initial');
            
            const redoResult = await undoRedoManager.redo();
            
            expect(redoResult).toBe(true);
            expect(mockTarget.name).toBe('New Value');
            expect(undoRedoManager.undoStack.length).toBe(1);
            expect(undoRedoManager.redoStack.length).toBe(0);
        });

        test('should handle empty redo stack', async () => {
            const result = await undoRedoManager.redo();
            
            expect(result).toBe(false);
            expect(console.log).toHaveBeenCalledWith('Nothing to redo');
        });

        test('should prevent redo during execution', async () => {
            const command = new ConfigChangeCommand(mockTarget, 'name', 'Value', 'Initial');
            await undoRedoManager.executeCommand(command);
            await undoRedoManager.undo();
            
            undoRedoManager.isExecuting = true;
            const result = await undoRedoManager.redo();
            
            expect(result).toBe(false);
            expect(console.warn).toHaveBeenCalledWith('Cannot redo while executing command');
        });
    });

    describe('Batch Operations', () => {
        test('should handle batch commands', () => {
            undoRedoManager.startBatch('Test Batch');
            
            expect(undoRedoManager.batchMode).toBe(true);
            expect(undoRedoManager.batchCommands).toEqual([]);
        });

        test('should create composite command from batch', async () => {
            const command1 = new ConfigChangeCommand(mockTarget, 'name', 'Value1', 'Initial');
            const command2 = new ConfigChangeCommand(mockTarget, 'value', 200, 100);
            
            undoRedoManager.startBatch('Multi-Change');
            
            await undoRedoManager.executeCommand(command1);
            await undoRedoManager.executeCommand(command2);
            
            expect(undoRedoManager.batchCommands.length).toBe(2);
            
            undoRedoManager.endBatch('Multi-Change');
            
            expect(undoRedoManager.batchMode).toBe(false);
            expect(undoRedoManager.undoStack.length).toBe(1);
            expect(undoRedoManager.undoStack[0].type).toBe('batch');
        });

        test('should undo batch command', async () => {
            const command1 = new ConfigChangeCommand(mockTarget, 'name', 'Value1', 'Initial Value');
            const command2 = new ConfigChangeCommand(mockTarget, 'value', 200, 100);
            
            undoRedoManager.startBatch('Multi-Change');
            await undoRedoManager.executeCommand(command1);
            await undoRedoManager.executeCommand(command2);
            undoRedoManager.endBatch('Multi-Change');
            
            expect(mockTarget.name).toBe('Value1');
            expect(mockTarget.value).toBe(200);
            
            await undoRedoManager.undo();
            
            expect(mockTarget.name).toBe('Initial Value');
            expect(mockTarget.value).toBe(100);
        });

        test('should handle empty batch', () => {
            undoRedoManager.startBatch('Empty Batch');
            undoRedoManager.endBatch('Empty Batch');
            
            expect(undoRedoManager.undoStack.length).toBe(0);
            expect(console.log).toHaveBeenCalledWith('No commands in batch');
        });
    });

    describe('Pin Assignment Commands', () => {
        test('should execute pin assignment command', async () => {
            const pinMappings = { 2: 'gauge1' };
            const command = new PinAssignmentCommand('gauge1', 5, 2, pinMappings);
            
            const result = await undoRedoManager.executeCommand(command);
            
            expect(result).toBe(true);
            expect(pinMappings[5]).toBe('gauge1');
            expect(pinMappings[2]).toBeUndefined();
        });

        test('should undo pin assignment command', async () => {
            const pinMappings = { 2: 'gauge1' };
            const command = new PinAssignmentCommand('gauge1', 5, 2, pinMappings);
            
            await undoRedoManager.executeCommand(command);
            await undoRedoManager.undo();
            
            expect(pinMappings[2]).toBe('gauge1');
            expect(pinMappings[5]).toBeUndefined();
        });
    });

    describe('State Management', () => {
        test('should get current state information', () => {
            const state = undoRedoManager.getState();
            
            expect(state).toHaveProperty('canUndo');
            expect(state).toHaveProperty('canRedo');
            expect(state).toHaveProperty('isDirty');
            expect(state).toHaveProperty('isExecuting');
            expect(state).toHaveProperty('metrics');
            
            expect(state.canUndo).toBe(false);
            expect(state.canRedo).toBe(false);
            expect(state.isDirty).toBe(false);
        });

        test('should update state after operations', async () => {
            const command = new ConfigChangeCommand(mockTarget, 'name', 'Value', 'Initial');
            
            await undoRedoManager.executeCommand(command);
            const afterExecute = undoRedoManager.getState();
            
            expect(afterExecute.canUndo).toBe(true);
            expect(afterExecute.isDirty).toBe(true);
            expect(afterExecute.nextUndoCommand).toBe('config_change');
            
            await undoRedoManager.undo();
            const afterUndo = undoRedoManager.getState();
            
            expect(afterUndo.canRedo).toBe(true);
            expect(afterUndo.nextRedoCommand).toBe('config_change');
        });

        test('should mark state as saved', () => {
            undoRedoManager.markSaved();
            
            expect(undoRedoManager.isDirty).toBe(false);
            expect(undoRedoManager.savedState).toBe(0);
        });

        test('should update dirty state based on saved position', async () => {
            const command = new ConfigChangeCommand(mockTarget, 'name', 'Value', 'Initial');
            
            await undoRedoManager.executeCommand(command);
            undoRedoManager.markSaved();
            
            expect(undoRedoManager.isDirty).toBe(false);
            
            await undoRedoManager.undo();
            
            expect(undoRedoManager.isDirty).toBe(true);
        });
    });

    describe('Memory Management', () => {
        test('should trim undo stack when exceeding max size', async () => {
            // Execute more commands than max size
            for (let i = 0; i < 15; i++) {
                const command = new ConfigChangeCommand(mockTarget, 'name', `Value${i}`, `Value${i-1}`);
                await undoRedoManager.executeCommand(command);
            }
            
            expect(undoRedoManager.undoStack.length).toBe(10); // Should be limited to maxHistorySize
        });

        test('should update memory usage metrics', () => {
            undoRedoManager.updateMemoryUsage();
            
            expect(undoRedoManager.metrics.memoryUsage).toBeGreaterThanOrEqual(0);
        });

        test('should get memory usage report', async () => {
            const command = new ConfigChangeCommand(mockTarget, 'name', 'Value', 'Initial');
            await undoRedoManager.executeCommand(command);
            
            const memoryReport = undoRedoManager.getMemoryUsage();
            
            expect(memoryReport).toHaveProperty('undoStackSize');
            expect(memoryReport).toHaveProperty('redoStackSize');
            expect(memoryReport).toHaveProperty('estimatedMemoryKB');
            expect(memoryReport.undoStackSize).toBe(1);
        });

        test('should clean up commands when clearing history', () => {
            const cleanupSpy = jest.fn();
            const command = new ConfigChangeCommand(mockTarget, 'name', 'Value', 'Initial');
            command.cleanup = cleanupSpy;
            
            undoRedoManager.addToUndoStack(command);
            undoRedoManager.clear();
            
            expect(cleanupSpy).toHaveBeenCalled();
            expect(undoRedoManager.undoStack.length).toBe(0);
        });
    });

    describe('Change Listeners', () => {
        test('should add and notify change listeners', async () => {
            const listener = jest.fn();
            undoRedoManager.addChangeListener(listener);
            
            const command = new ConfigChangeCommand(mockTarget, 'name', 'Value', 'Initial');
            await undoRedoManager.executeCommand(command);
            
            expect(listener).toHaveBeenCalledWith({
                event: 'execute',
                data: command,
                state: expect.any(Object)
            });
        });

        test('should remove change listeners', () => {
            const listener = jest.fn();
            undoRedoManager.addChangeListener(listener);
            undoRedoManager.removeChangeListener(listener);
            
            expect(undoRedoManager.changeListeners.has(listener)).toBe(false);
        });

        test('should handle listener errors gracefully', async () => {
            const faultyListener = jest.fn(() => {
                throw new Error('Listener error');
            });
            
            undoRedoManager.addChangeListener(faultyListener);
            
            const command = new ConfigChangeCommand(mockTarget, 'name', 'Value', 'Initial');
            await undoRedoManager.executeCommand(command);
            
            expect(console.error).toHaveBeenCalledWith('Error in change listener:', expect.any(Error));
        });
    });

    describe('Persistence', () => {
        test('should save state to localStorage', () => {
            undoRedoManager.saveToStorage();
            
            expect(localStorage.setItem).toHaveBeenCalledWith(
                'gaugeforge_undo_state',
                expect.any(String)
            );
        });

        test('should load state from localStorage', () => {
            const mockState = {
                savedState: 5,
                isDirty: true,
                metrics: { totalCommands: 10 }
            };
            
            localStorage.getItem.mockReturnValue(JSON.stringify(mockState));
            
            undoRedoManager.loadFromStorage();
            
            expect(undoRedoManager.savedState).toBe(5);
            expect(undoRedoManager.isDirty).toBe(true);
        });

        test('should handle localStorage errors gracefully', () => {
            localStorage.setItem.mockImplementation(() => {
                throw new Error('Storage error');
            });
            
            undoRedoManager.saveToStorage();
            
            expect(console.warn).toHaveBeenCalledWith(
                'Failed to save undo state to localStorage:',
                expect.any(Error)
            );
        });
    });

    describe('Error Handling', () => {
        test('should handle command execution errors', async () => {
            const command = new ConfigChangeCommand(null, 'name', 'Value', 'Initial');
            
            const result = await undoRedoManager.executeCommand(command);
            
            expect(result).toBe(false);
            expect(undoRedoManager.undoStack.length).toBe(0);
        });

        test('should handle undo errors', async () => {
            const command = new ConfigChangeCommand(mockTarget, 'name', 'Value', 'Initial');
            await undoRedoManager.executeCommand(command);
            
            // Make undo fail
            command.undo = jest.fn(() => {
                throw new Error('Undo failed');
            });
            
            const result = await undoRedoManager.undo();
            
            expect(result).toBe(false);
            expect(console.error).toHaveBeenCalledWith('Error undoing command:', expect.any(Error));
        });
    });

    describe('Window Title Integration', () => {
        test('should update window title when dirty state changes', () => {
            global.window.document.title = 'GaugeForge';
            
            undoRedoManager.setDirty(true);
            
            expect(global.window.document.title).toBe('GaugeForge *');
            
            undoRedoManager.setDirty(false);
            
            expect(global.window.document.title).toBe('GaugeForge');
        });
    });

    describe('Cleanup', () => {
        test('should destroy manager and clean up resources', () => {
            const command = new ConfigChangeCommand(mockTarget, 'name', 'Value', 'Initial');
            undoRedoManager.addToUndoStack(command);
            
            undoRedoManager.destroy();
            
            expect(undoRedoManager.undoStack.length).toBe(0);
            expect(undoRedoManager.changeListeners.size).toBe(0);
            expect(localStorage.removeItem).toHaveBeenCalledWith('gaugeforge_undo_state');
        });
    });
});

describe('Command Classes', () => {
    let mockTarget;

    beforeEach(() => {
        mockTarget = {
            name: 'Initial',
            value: 100
        };
    });

    describe('Command Base Class', () => {
        test('should throw error when execute not implemented', async () => {
            const command = new Command('test', 'Test command');
            
            await expect(command.execute()).rejects.toThrow('Execute method must be implemented by subclass');
        });

        test('should throw error when undo not implemented', async () => {
            const command = new Command('test', 'Test command');
            
            await expect(command.undo()).rejects.toThrow('Undo method must be implemented by subclass');
        });

        test('should have proper properties', () => {
            const command = new Command('test', 'Test description');
            
            expect(command.type).toBe('test');
            expect(command.description).toBe('Test description');
            expect(command.timestamp).toBeGreaterThan(0);
            expect(command.id).toBeDefined();
        });
    });

    describe('ConfigChangeCommand', () => {
        test('should execute configuration change', async () => {
            const command = new ConfigChangeCommand(mockTarget, 'name', 'New Value', 'Initial');
            
            const result = await command.execute();
            
            expect(result).toBe(true);
            expect(mockTarget.name).toBe('New Value');
        });

        test('should undo configuration change', async () => {
            const command = new ConfigChangeCommand(mockTarget, 'name', 'New Value', 'Initial');
            
            await command.execute();
            const undoResult = await command.undo();
            
            expect(undoResult).toBe(true);
            expect(mockTarget.name).toBe('Initial');
        });

        test('should handle invalid target', async () => {
            const command = new ConfigChangeCommand(null, 'name', 'New Value', 'Initial');
            
            const result = await command.execute();
            
            expect(result).toBe(false);
        });
    });

    describe('PinAssignmentCommand', () => {
        test('should execute pin assignment', async () => {
            const pinMappings = { 2: 'gauge1' };
            const command = new PinAssignmentCommand('gauge1', 5, 2, pinMappings);
            
            const result = await command.execute();
            
            expect(result).toBe(true);
            expect(pinMappings[5]).toBe('gauge1');
            expect(pinMappings[2]).toBeUndefined();
        });

        test('should undo pin assignment', async () => {
            const pinMappings = { 2: 'gauge1' };
            const command = new PinAssignmentCommand('gauge1', 5, 2, pinMappings);
            
            await command.execute();
            const undoResult = await command.undo();
            
            expect(undoResult).toBe(true);
            expect(pinMappings[2]).toBe('gauge1');
            expect(pinMappings[5]).toBeUndefined();
        });
    });

    describe('BatchCommand', () => {
        test('should execute all commands in batch', async () => {
            const command1 = new ConfigChangeCommand(mockTarget, 'name', 'Value1', 'Initial');
            const command2 = new ConfigChangeCommand(mockTarget, 'value', 200, 100);
            
            const batchCommand = new BatchCommand('Multi-change', [command1, command2]);
            
            const result = await batchCommand.execute();
            
            expect(result).toBe(true);
            expect(mockTarget.name).toBe('Value1');
            expect(mockTarget.value).toBe(200);
        });

        test('should undo all commands in reverse order', async () => {
            const command1 = new ConfigChangeCommand(mockTarget, 'name', 'Value1', 'Initial');
            const command2 = new ConfigChangeCommand(mockTarget, 'value', 200, 100);
            
            const batchCommand = new BatchCommand('Multi-change', [command1, command2]);
            
            await batchCommand.execute();
            const undoResult = await batchCommand.undo();
            
            expect(undoResult).toBe(true);
            expect(mockTarget.name).toBe('Initial');
            expect(mockTarget.value).toBe(100);
        });

        test('should handle command failure in batch', async () => {
            const goodCommand = new ConfigChangeCommand(mockTarget, 'name', 'Value1', 'Initial');
            const badCommand = new ConfigChangeCommand(null, 'name', 'Value2', 'Initial');
            
            const batchCommand = new BatchCommand('Mixed batch', [goodCommand, badCommand]);
            
            const result = await batchCommand.execute();
            
            expect(result).toBe(false);
            expect(console.error).toHaveBeenCalledWith('Batch execution failed at command: config_change');
        });
    });
});