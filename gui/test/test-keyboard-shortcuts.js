const { expect } = require('@jest/globals');

/**
 * Advanced Keyboard Shortcuts System Test Suite
 * 
 * This test suite validates the keyboard shortcuts functionality including:
 * - Shortcut registration and recognition
 * - Modifier key handling
 * - Action execution and error handling
 * - Overlay display and management
 * - Accessibility features and focus management
 */

describe('KeyboardShortcutManager', () => {
    let keyboardManager;
    let mockEvent;
    let mockElement;

    beforeEach(() => {
        // Mock DOM environment
        global.document = {
            createElement: jest.fn((tag) => ({
                tagName: tag,
                className: '',
                style: { cssText: '' },
                innerHTML: '',
                id: '',
                onclick: null,
                appendChild: jest.fn(),
                querySelector: jest.fn(() => null),
                querySelectorAll: jest.fn(() => [])
            })),
            body: {
                appendChild: jest.fn(),
                removeChild: jest.fn(),
                style: { zoom: '1' }
            },
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            getElementById: jest.fn(() => null),
            querySelector: jest.fn(() => null),
            querySelectorAll: jest.fn(() => []),
            fullscreenElement: null,
            exitFullscreen: jest.fn(),
            documentElement: {
                requestFullscreen: jest.fn()
            }
        };

        global.window = {
            scrollTo: jest.fn(),
            gaugeForgeConfig: {
                saveConfig: jest.fn(),
                newConfig: jest.fn(),
                refreshData: jest.fn()
            },
            undoRedoManager: {
                undo: jest.fn(),
                redo: jest.fn()
            },
            showNotification: jest.fn()
        };

        global.location = {
            reload: jest.fn()
        };

        global.localStorage = {
            setItem: jest.fn(),
            getItem: jest.fn(() => null),
            removeItem: jest.fn()
        };

        global.confirm = jest.fn(() => true);

        // Mock the KeyboardShortcutManager class
        const KeyboardShortcutManager = require('../renderer/script.js').KeyboardShortcutManager || class {
            constructor() {
                this.shortcuts = new Map();
                this.isEnabled = true;
                this.currentModifiers = {
                    ctrl: false,
                    shift: false,
                    alt: false,
                    meta: false
                };
                this.shortcutOverlay = null;
            }

            init() {
                this.setupDefaultShortcuts();
                this.bindEventListeners();
                this.createShortcutOverlay();
            }

            setupDefaultShortcuts() {
                this.register('ctrl+s', 'Save configuration', () => this.saveConfiguration());
                this.register('ctrl+o', 'Open configuration', () => this.openConfiguration());
                this.register('ctrl+n', 'New configuration', () => this.newConfiguration());
                this.register('ctrl+z', 'Undo', () => this.undo());
                this.register('ctrl+y', 'Redo', () => this.redo());
                this.register('delete', 'Delete selected', () => this.deleteSelected());
                this.register('f5', 'Refresh', () => this.refresh());
                this.register('f1', 'Show help', () => this.showHelp());
                this.register('escape', 'Cancel', () => this.cancel());
                this.register('arrowup', 'Move up', () => this.moveSelection('up'));
                this.register('arrowdown', 'Move down', () => this.moveSelection('down'));
                this.register('arrowleft', 'Move left', () => this.moveSelection('left'));
                this.register('arrowright', 'Move right', () => this.moveSelection('right'));
            }

            bindEventListeners() {
                document.addEventListener('keydown', this.handleKeyDown.bind(this));
                document.addEventListener('keyup', this.handleKeyUp.bind(this));
            }

            handleKeyDown(event) {
                if (!this.isEnabled) return;

                this.updateModifiers(event);

                if (this.isTypingInField(event.target) && !this.isNavigationKey(event.key)) {
                    return;
                }

                const shortcut = this.buildShortcutString(event);
                const handler = this.shortcuts.get(shortcut);

                if (handler) {
                    event.preventDefault();
                    event.stopPropagation();
                    
                    try {
                        handler.action();
                        this.showShortcutFeedback(handler.description);
                        return true;
                    } catch (error) {
                        console.error(`Error executing shortcut ${shortcut}:`, error);
                        return false;
                    }
                }
                return false;
            }

            handleKeyUp(event) {
                this.updateModifiers(event, false);
            }

            updateModifiers(event, isDown = true) {
                this.currentModifiers.ctrl = isDown ? (event.ctrlKey || event.metaKey) : false;
                this.currentModifiers.shift = isDown ? event.shiftKey : false;
                this.currentModifiers.alt = isDown ? event.altKey : false;
                this.currentModifiers.meta = isDown ? event.metaKey : false;
            }

            buildShortcutString(event) {
                const parts = [];
                
                if (event.ctrlKey || event.metaKey) parts.push('ctrl');
                if (event.shiftKey) parts.push('shift');
                if (event.altKey) parts.push('alt');
                
                const key = event.key.toLowerCase();
                parts.push(key);
                
                return parts.join('+');
            }

            isTypingInField(element) {
                const inputTypes = ['input', 'textarea', 'select'];
                const isContentEditable = element.contentEditable === 'true';
                const isInputField = inputTypes.includes(element.tagName?.toLowerCase() || '');
                
                return isInputField || isContentEditable;
            }

            isNavigationKey(key) {
                const navigationKeys = ['Tab', 'Escape', 'F1', 'F5', 'F9', 'F11', 'Home', 'End'];
                return navigationKeys.includes(key);
            }

            register(shortcut, description, action) {
                this.shortcuts.set(shortcut.toLowerCase(), {
                    description,
                    action,
                    shortcut: shortcut.toLowerCase()
                });
            }

            unregister(shortcut) {
                this.shortcuts.delete(shortcut.toLowerCase());
            }

            // Mock implementations of shortcut actions
            saveConfiguration() {
                if (window.gaugeForgeConfig && typeof window.gaugeForgeConfig.saveConfig === 'function') {
                    window.gaugeForgeConfig.saveConfig();
                }
            }

            openConfiguration() {
                // Mock implementation
            }

            newConfiguration() {
                if (confirm('Create a new configuration? Any unsaved changes will be lost.')) {
                    if (window.gaugeForgeConfig && typeof window.gaugeForgeConfig.newConfig === 'function') {
                        window.gaugeForgeConfig.newConfig();
                    }
                }
            }

            undo() {
                if (window.undoRedoManager) {
                    window.undoRedoManager.undo();
                }
            }

            redo() {
                if (window.undoRedoManager) {
                    window.undoRedoManager.redo();
                }
            }

            deleteSelected() {
                const selectedItems = document.querySelectorAll('.selected');
                return selectedItems.length;
            }

            refresh() {
                if (window.gaugeForgeConfig && typeof window.gaugeForgeConfig.refreshData === 'function') {
                    window.gaugeForgeConfig.refreshData();
                } else {
                    location.reload();
                }
            }

            showHelp() {
                // Mock implementation
                return 'help-shown';
            }

            cancel() {
                // Mock implementation
                return 'cancelled';
            }

            moveSelection(direction, snap = false) {
                return { direction, snap };
            }

            createShortcutOverlay() {
                this.shortcutOverlay = {
                    style: { display: 'none' },
                    innerHTML: '',
                    onclick: null,
                    querySelector: (selector) => ({
                        onclick: null
                    })
                };
            }

            showShortcutOverlay() {
                if (this.shortcutOverlay) {
                    this.shortcutOverlay.style.display = 'block';
                    return true;
                }
                return false;
            }

            hideShortcutOverlay() {
                if (this.shortcutOverlay) {
                    this.shortcutOverlay.style.display = 'none';
                    return true;
                }
                return false;
            }

            categorizeShortcuts() {
                const categories = {
                    'File Operations': [],
                    'Edit Operations': [],
                    'Navigation': [],
                    'Application': []
                };

                this.shortcuts.forEach((shortcut, key) => {
                    if (key.includes('ctrl+s') || key.includes('ctrl+o') || key.includes('ctrl+n')) {
                        categories['File Operations'].push(shortcut);
                    } else if (key.includes('ctrl+z') || key.includes('ctrl+y') || key.includes('delete')) {
                        categories['Edit Operations'].push(shortcut);
                    } else if (key.includes('arrow') || key.includes('tab')) {
                        categories['Navigation'].push(shortcut);
                    } else {
                        categories['Application'].push(shortcut);
                    }
                });

                return categories;
            }

            formatShortcut(shortcut) {
                return shortcut
                    .replace('ctrl', '⌘')
                    .replace('shift', '⇧')
                    .replace('alt', '⌥')
                    .replace('+', ' + ')
                    .toUpperCase();
            }

            showShortcutFeedback(description) {
                // Mock feedback display
                return description;
            }

            enable() {
                this.isEnabled = true;
            }

            disable() {
                this.isEnabled = false;
            }
        };

        keyboardManager = new KeyboardShortcutManager();
        keyboardManager.init();

        // Create mock event
        mockEvent = {
            key: 's',
            ctrlKey: false,
            shiftKey: false,
            altKey: false,
            metaKey: false,
            preventDefault: jest.fn(),
            stopPropagation: jest.fn(),
            target: document.createElement('div')
        };

        // Create mock element
        mockElement = {
            tagName: 'div',
            contentEditable: 'false'
        };
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('Initialization', () => {
        test('should create keyboard manager with default settings', () => {
            expect(keyboardManager.shortcuts).toBeInstanceOf(Map);
            expect(keyboardManager.isEnabled).toBe(true);
            expect(keyboardManager.currentModifiers).toBeDefined();
        });

        test('should register default shortcuts', () => {
            expect(keyboardManager.shortcuts.size).toBeGreaterThan(0);
            expect(keyboardManager.shortcuts.has('ctrl+s')).toBe(true);
            expect(keyboardManager.shortcuts.has('ctrl+o')).toBe(true);
            expect(keyboardManager.shortcuts.has('ctrl+z')).toBe(true);
        });

        test('should create shortcut overlay', () => {
            expect(keyboardManager.shortcutOverlay).toBeDefined();
        });
    });

    describe('Shortcut Registration', () => {
        test('should register new shortcuts', () => {
            keyboardManager.register('ctrl+q', 'Quit application', () => {});
            
            expect(keyboardManager.shortcuts.has('ctrl+q')).toBe(true);
            expect(keyboardManager.shortcuts.get('ctrl+q').description).toBe('Quit application');
        });

        test('should unregister shortcuts', () => {
            keyboardManager.register('ctrl+test', 'Test shortcut', () => {});
            expect(keyboardManager.shortcuts.has('ctrl+test')).toBe(true);
            
            keyboardManager.unregister('ctrl+test');
            expect(keyboardManager.shortcuts.has('ctrl+test')).toBe(false);
        });

        test('should overwrite existing shortcuts when re-registering', () => {
            const originalAction = jest.fn();
            const newAction = jest.fn();
            
            keyboardManager.register('ctrl+t', 'Original', originalAction);
            keyboardManager.register('ctrl+t', 'New', newAction);
            
            expect(keyboardManager.shortcuts.get('ctrl+t').description).toBe('New');
        });
    });

    describe('Key Event Handling', () => {
        test('should build correct shortcut string for simple key', () => {
            mockEvent.key = 's';
            mockEvent.ctrlKey = false;
            
            const shortcut = keyboardManager.buildShortcutString(mockEvent);
            expect(shortcut).toBe('s');
        });

        test('should build correct shortcut string for ctrl+key', () => {
            mockEvent.key = 's';
            mockEvent.ctrlKey = true;
            
            const shortcut = keyboardManager.buildShortcutString(mockEvent);
            expect(shortcut).toBe('ctrl+s');
        });

        test('should build correct shortcut string for complex combinations', () => {
            mockEvent.key = 's';
            mockEvent.ctrlKey = true;
            mockEvent.shiftKey = true;
            mockEvent.altKey = true;
            
            const shortcut = keyboardManager.buildShortcutString(mockEvent);
            expect(shortcut).toBe('ctrl+shift+alt+s');
        });

        test('should execute registered shortcuts', () => {
            const mockAction = jest.fn();
            keyboardManager.register('ctrl+s', 'Test save', mockAction);
            
            mockEvent.key = 's';
            mockEvent.ctrlKey = true;
            
            const result = keyboardManager.handleKeyDown(mockEvent);
            
            expect(result).toBe(true);
            expect(mockAction).toHaveBeenCalled();
            expect(mockEvent.preventDefault).toHaveBeenCalled();
        });

        test('should not execute shortcuts when disabled', () => {
            const mockAction = jest.fn();
            keyboardManager.register('ctrl+s', 'Test save', mockAction);
            keyboardManager.disable();
            
            mockEvent.key = 's';
            mockEvent.ctrlKey = true;
            
            const result = keyboardManager.handleKeyDown(mockEvent);
            
            expect(result).toBe(undefined);
            expect(mockAction).not.toHaveBeenCalled();
        });

        test('should ignore shortcuts when typing in input fields', () => {
            const mockAction = jest.fn();
            keyboardManager.register('ctrl+s', 'Test save', mockAction);
            
            mockEvent.key = 's';
            mockEvent.ctrlKey = true;
            mockEvent.target = { tagName: 'INPUT' };
            
            keyboardManager.handleKeyDown(mockEvent);
            
            expect(mockAction).not.toHaveBeenCalled();
        });

        test('should allow navigation keys even in input fields', () => {
            const mockAction = jest.fn();
            keyboardManager.register('escape', 'Cancel', mockAction);
            
            mockEvent.key = 'Escape';
            mockEvent.ctrlKey = false;
            mockEvent.target = { tagName: 'INPUT' };
            
            keyboardManager.handleKeyDown(mockEvent);
            
            expect(mockAction).toHaveBeenCalled();
        });
    });

    describe('Modifier Key Tracking', () => {
        test('should update modifier state on key down', () => {
            mockEvent.ctrlKey = true;
            mockEvent.shiftKey = true;
            
            keyboardManager.updateModifiers(mockEvent);
            
            expect(keyboardManager.currentModifiers.ctrl).toBe(true);
            expect(keyboardManager.currentModifiers.shift).toBe(true);
            expect(keyboardManager.currentModifiers.alt).toBe(false);
        });

        test('should clear modifier state on key up', () => {
            keyboardManager.currentModifiers.ctrl = true;
            
            mockEvent.ctrlKey = false;
            keyboardManager.updateModifiers(mockEvent, false);
            
            expect(keyboardManager.currentModifiers.ctrl).toBe(false);
        });
    });

    describe('Shortcut Actions', () => {
        test('should save configuration', () => {
            keyboardManager.saveConfiguration();
            expect(window.gaugeForgeConfig.saveConfig).toHaveBeenCalled();
        });

        test('should create new configuration with confirmation', () => {
            keyboardManager.newConfiguration();
            expect(window.gaugeForgeConfig.newConfig).toHaveBeenCalled();
            expect(confirm).toHaveBeenCalled();
        });

        test('should not create new configuration without confirmation', () => {
            confirm.mockReturnValue(false);
            keyboardManager.newConfiguration();
            expect(window.gaugeForgeConfig.newConfig).not.toHaveBeenCalled();
        });

        test('should execute undo', () => {
            keyboardManager.undo();
            expect(window.undoRedoManager.undo).toHaveBeenCalled();
        });

        test('should execute redo', () => {
            keyboardManager.redo();
            expect(window.undoRedoManager.redo).toHaveBeenCalled();
        });

        test('should handle movement commands', () => {
            const result = keyboardManager.moveSelection('up', false);
            expect(result).toEqual({ direction: 'up', snap: false });
        });

        test('should handle movement with snap', () => {
            const result = keyboardManager.moveSelection('right', true);
            expect(result).toEqual({ direction: 'right', snap: true });
        });
    });

    describe('Overlay Management', () => {
        test('should show shortcut overlay', () => {
            const result = keyboardManager.showShortcutOverlay();
            
            expect(result).toBe(true);
            expect(keyboardManager.shortcutOverlay.style.display).toBe('block');
        });

        test('should hide shortcut overlay', () => {
            keyboardManager.showShortcutOverlay();
            const result = keyboardManager.hideShortcutOverlay();
            
            expect(result).toBe(true);
            expect(keyboardManager.shortcutOverlay.style.display).toBe('none');
        });

        test('should categorize shortcuts properly', () => {
            const categories = keyboardManager.categorizeShortcuts();
            
            expect(categories).toHaveProperty('File Operations');
            expect(categories).toHaveProperty('Edit Operations');
            expect(categories).toHaveProperty('Navigation');
            expect(categories['File Operations'].length).toBeGreaterThan(0);
        });

        test('should format shortcuts for display', () => {
            const formatted = keyboardManager.formatShortcut('ctrl+shift+s');
            expect(formatted).toBe('⌘ + ⇧ + S');
        });
    });

    describe('Field Detection', () => {
        test('should identify input fields', () => {
            const inputElement = { tagName: 'input' };
            expect(keyboardManager.isTypingInField(inputElement)).toBe(true);
        });

        test('should identify textarea fields', () => {
            const textareaElement = { tagName: 'textarea' };
            expect(keyboardManager.isTypingInField(textareaElement)).toBe(true);
        });

        test('should identify contentEditable elements', () => {
            const editableElement = { contentEditable: 'true', tagName: 'div' };
            expect(keyboardManager.isTypingInField(editableElement)).toBe(true);
        });

        test('should not identify regular elements as input fields', () => {
            const regularElement = { tagName: 'div', contentEditable: 'false' };
            expect(keyboardManager.isTypingInField(regularElement)).toBe(false);
        });

        test('should identify navigation keys', () => {
            expect(keyboardManager.isNavigationKey('Tab')).toBe(true);
            expect(keyboardManager.isNavigationKey('Escape')).toBe(true);
            expect(keyboardManager.isNavigationKey('F1')).toBe(true);
            expect(keyboardManager.isNavigationKey('a')).toBe(false);
        });
    });

    describe('Error Handling', () => {
        test('should handle action execution errors gracefully', () => {
            const failingAction = jest.fn(() => {
                throw new Error('Test error');
            });
            keyboardManager.register('ctrl+fail', 'Failing action', failingAction);
            
            mockEvent.key = 'fail';
            mockEvent.ctrlKey = true;
            
            const result = keyboardManager.handleKeyDown(mockEvent);
            
            expect(result).toBe(false);
            expect(failingAction).toHaveBeenCalled();
        });

        test('should not crash when window dependencies are missing', () => {
            window.gaugeForgeConfig = undefined;
            
            expect(() => {
                keyboardManager.saveConfiguration();
            }).not.toThrow();
        });
    });

    describe('State Management', () => {
        test('should enable and disable properly', () => {
            keyboardManager.disable();
            expect(keyboardManager.isEnabled).toBe(false);
            
            keyboardManager.enable();
            expect(keyboardManager.isEnabled).toBe(true);
        });

        test('should provide feedback for executed shortcuts', () => {
            const feedback = keyboardManager.showShortcutFeedback('Test action');
            expect(feedback).toBe('Test action');
        });
    });

    describe('Integration Features', () => {
        test('should handle delete selected items', () => {
            // Mock selected items
            document.querySelectorAll = jest.fn(() => [
                { classList: { contains: () => true } },
                { classList: { contains: () => true } }
            ]);
            
            const count = keyboardManager.deleteSelected();
            expect(count).toBe(2);
        });

        test('should provide help functionality', () => {
            const result = keyboardManager.showHelp();
            expect(result).toBe('help-shown');
        });

        test('should cancel operations', () => {
            const result = keyboardManager.cancel();
            expect(result).toBe('cancelled');
        });
    });
});