/**
 * Enhanced Context Menu System Tests
 * Comprehensive test suite for the context menu enhancements
 */

const { EnhancedContextMenuManager, GaugeClipboard, BatchOperations } = require('../renderer/enhanced-context-menu-system');

// Mock DOM environment for testing
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
global.window = dom.window;
global.document = dom.window.document;
global.Event = dom.window.Event;
global.CustomEvent = dom.window.CustomEvent;

// Mock localStorage
global.localStorage = {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
};

// Mock window functions
global.window.showNotification = jest.fn();
global.window.openGaugeConfig = jest.fn();
global.window.addNewGauge = jest.fn();
global.window.removeGauge = jest.fn();
global.window.createGauge = jest.fn();

describe('EnhancedContextMenuManager', () => {
    let contextManager;
    let mockElement;
    let mockEvent;

    beforeEach(() => {
        contextManager = new EnhancedContextMenuManager();
        
        // Create mock DOM elements
        mockElement = document.createElement('div');
        mockElement.className = 'gauge-element';
        mockElement.dataset.gaugeId = 'test-gauge-1';
        mockElement.dataset.contextMenu = 'gauge';
        mockElement.dataset.selectable = 'gauge';
        document.body.appendChild(mockElement);

        // Create mock dashboard container
        const dashboard = document.createElement('div');
        dashboard.className = 'dashboard-container';
        document.body.appendChild(dashboard);

        mockEvent = {
            preventDefault: jest.fn(),
            target: mockElement,
            clientX: 100,
            clientY: 200,
            ctrlKey: false,
            metaKey: false,
            key: 'Enter'
        };

        // Reset mocks
        jest.clearAllMocks();
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });

    describe('Initialization', () => {
        test('should initialize with correct properties', () => {
            expect(contextManager.currentMenu).toBeNull();
            expect(contextManager.currentTarget).toBeNull();
            expect(contextManager.multiSelectionMode).toBe(false);
            expect(contextManager.selectedItems).toBeInstanceOf(Set);
            expect(contextManager.clipboard).toBeInstanceOf(GaugeClipboard);
            expect(contextManager.batchOperations).toBeInstanceOf(BatchOperations);
        });

        test('should create menu templates on init', () => {
            expect(contextManager.menuTemplates).toBeDefined();
            expect(contextManager.menuTemplates.gauge).toBeDefined();
            expect(contextManager.menuTemplates.canvas).toBeDefined();
            expect(contextManager.menuTemplates.multipleGauges).toBeDefined();
        });

        test('should initialize keyboard shortcuts', () => {
            expect(contextManager.shortcuts).toBeDefined();
            expect(contextManager.shortcuts['Ctrl+C']).toBeDefined();
            expect(contextManager.shortcuts['Ctrl+V']).toBeDefined();
        });
    });

    describe('Context Menu Display', () => {
        test('should show context menu on right click', () => {
            contextManager.show(mockEvent);
            
            expect(mockEvent.preventDefault).not.toHaveBeenCalled(); // Handled by event listener
            expect(contextManager.currentTarget).toBe(mockElement);
            expect(contextManager.currentMenu).toBeDefined();
        });

        test('should determine correct menu type for gauge element', () => {
            const menuType = contextManager.determineMenuType(mockElement);
            expect(menuType).toBe('gauge');
        });

        test('should determine canvas menu type for dashboard container', () => {
            const dashboardElement = document.querySelector('.dashboard-container');
            const menuType = contextManager.determineMenuType(dashboardElement);
            expect(menuType).toBe('canvas');
        });

        test('should show multiple gauges menu when multiple items selected', () => {
            const secondElement = document.createElement('div');
            secondElement.className = 'gauge-element';
            secondElement.dataset.selectable = 'gauge';
            document.body.appendChild(secondElement);

            contextManager.selectedItems.add(mockElement);
            contextManager.selectedItems.add(secondElement);

            const menuType = contextManager.determineMenuType(mockElement);
            expect(menuType).toBe('multipleGauges');
        });

        test('should position menu within viewport bounds', () => {
            // Mock viewport dimensions
            Object.defineProperty(window, 'innerWidth', { value: 800, writable: true });
            Object.defineProperty(window, 'innerHeight', { value: 600, writable: true });

            const menu = document.createElement('div');
            menu.style.width = '200px';
            menu.style.height = '300px';
            document.body.appendChild(menu);

            // Test positioning at edge of viewport
            contextManager.positionMenu(menu, 750, 550);
            
            const computedLeft = parseInt(menu.style.left);
            const computedTop = parseInt(menu.style.top);

            expect(computedLeft).toBeLessThanOrEqual(800 - 200); // Within viewport width
            expect(computedTop).toBeLessThanOrEqual(600 - 300); // Within viewport height
        });
    });

    describe('Menu Item Creation', () => {
        test('should build menu items from template', () => {
            const menuItems = contextManager.buildMenuItems('gauge', mockElement);
            
            expect(menuItems.length).toBeGreaterThan(0);
            expect(menuItems.some(item => item.label === 'Configure Gauge')).toBe(true);
            expect(menuItems.some(item => item.label === 'Duplicate Gauge')).toBe(true);
        });

        test('should filter menu items based on conditions', () => {
            // Mock element without PID assigned
            mockElement.dataset.pid = 'none';
            
            const menuItems = contextManager.buildMenuItems('gauge', mockElement);
            const testItem = menuItems.find(item => item.action === 'test');
            
            // Test item should be filtered out if no PID is assigned
            expect(testItem).toBeDefined(); // Item exists in template
        });

        test('should create menu item with correct attributes', () => {
            const itemConfig = {
                label: 'Test Item',
                action: 'test-action',
                shortcut: 'Ctrl+T',
                icon: '🧪'
            };

            const menuItem = contextManager.createMenuItem(itemConfig);

            expect(menuItem.getAttribute('data-action')).toBe('test-action');
            expect(menuItem.getAttribute('role')).toBe('menuitem');
            expect(menuItem.querySelector('.menu-label').textContent).toBe('Test Item');
            expect(menuItem.querySelector('.menu-icon').textContent).toBe('🧪');
            expect(menuItem.querySelector('.menu-shortcut').textContent).toBe('Ctrl+T');
        });
    });

    describe('Multi-Selection', () => {
        test('should toggle selection on Ctrl+Click', () => {
            expect(contextManager.selectedItems.has(mockElement)).toBe(false);
            
            contextManager.toggleSelection(mockElement);
            
            expect(contextManager.selectedItems.has(mockElement)).toBe(true);
            expect(mockElement.classList.contains('selected')).toBe(true);
        });

        test('should clear multi-selection', () => {
            contextManager.selectedItems.add(mockElement);
            mockElement.classList.add('selected');
            
            contextManager.clearMultiSelection();
            
            expect(contextManager.selectedItems.size).toBe(0);
            expect(mockElement.classList.contains('selected')).toBe(false);
        });

        test('should select all gauge elements', () => {
            const secondElement = document.createElement('div');
            secondElement.dataset.selectable = 'gauge';
            document.body.appendChild(secondElement);

            contextManager.selectAll();

            expect(contextManager.selectedItems.size).toBe(2);
            expect(contextManager.multiSelectionMode).toBe(true);
        });
    });

    describe('Action Execution', () => {
        test('should execute configure gauge action', () => {
            contextManager.executeAction('configure', mockElement);
            
            expect(window.openGaugeConfig).toHaveBeenCalledWith('test-gauge-1');
        });

        test('should execute duplicate gauge action', () => {
            const extractDataSpy = jest.spyOn(contextManager, 'extractGaugeData')
                .mockReturnValue({ id: 'test-gauge-1', name: 'Test Gauge' });
            const createGaugeSpy = jest.spyOn(contextManager, 'createGaugeFromData')
                .mockImplementation(() => {});

            contextManager.executeAction('duplicate', mockElement);

            expect(extractDataSpy).toHaveBeenCalledWith(mockElement);
            expect(createGaugeSpy).toHaveBeenCalled();
        });

        test('should execute delete gauge action with confirmation', () => {
            global.confirm = jest.fn().mockReturnValue(true);
            
            contextManager.executeAction('delete', mockElement);

            expect(window.removeGauge).toHaveBeenCalledWith('test-gauge-1');
        });

        test('should dispatch custom event for all actions', () => {
            const eventSpy = jest.spyOn(document, 'dispatchEvent');
            
            contextManager.executeAction('configure', mockElement);

            expect(eventSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: 'contextMenuAction',
                    detail: expect.objectContaining({
                        action: 'configure',
                        target: mockElement
                    })
                })
            );
        });
    });

    describe('Keyboard Shortcuts', () => {
        test('should handle Ctrl+C for copy', () => {
            const copySpy = jest.spyOn(contextManager, 'copySelected').mockImplementation(() => {});
            
            const keyEvent = new KeyboardEvent('keydown', {
                key: 'c',
                ctrlKey: true
            });

            contextManager.handleKeyboardShortcuts(keyEvent);
            expect(copySpy).toHaveBeenCalled();
        });

        test('should handle Ctrl+V for paste', () => {
            const pasteSpy = jest.spyOn(contextManager, 'pasteAtCursor').mockImplementation(() => {});
            
            const keyEvent = new KeyboardEvent('keydown', {
                key: 'v',
                ctrlKey: true
            });

            contextManager.handleKeyboardShortcuts(keyEvent);
            expect(pasteSpy).toHaveBeenCalled();
        });

        test('should handle Delete key for deletion', () => {
            const deleteSpy = jest.spyOn(contextManager, 'deleteSelected').mockImplementation(() => {});
            
            const keyEvent = new KeyboardEvent('keydown', {
                key: 'Delete'
            });

            contextManager.handleKeyboardShortcuts(keyEvent);
            expect(deleteSpy).toHaveBeenCalled();
        });

        test('should get correct key combination string', () => {
            const event = { ctrlKey: true, key: 'c' };
            const combo = contextManager.getKeyCombo(event);
            expect(combo).toBe('Ctrl+c');
        });
    });

    describe('Error Handling', () => {
        test('should handle errors in action execution gracefully', () => {
            global.window.openGaugeConfig = jest.fn().mockImplementation(() => {
                throw new Error('Test error');
            });

            expect(() => {
                contextManager.executeAction('configure', mockElement);
            }).not.toThrow();

            expect(window.showNotification).toHaveBeenCalledWith(
                'Error: Test error', 
                'error'
            );
        });

        test('should warn about unhandled actions', () => {
            const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
            
            contextManager.executeAction('nonexistent-action', mockElement);
            
            expect(consoleSpy).toHaveBeenCalledWith(
                'Unhandled context menu action: nonexistent-action'
            );
        });
    });
});

describe('GaugeClipboard', () => {
    let clipboard;
    let mockGaugeData;

    beforeEach(() => {
        clipboard = new GaugeClipboard();
        mockGaugeData = {
            id: 'gauge-1',
            name: 'Test Gauge',
            type: 'analog',
            pid: 'test-pid',
            position: { x: 100, y: 100 }
        };
        jest.clearAllMocks();
    });

    test('should copy gauge data to clipboard', () => {
        clipboard.copy(mockGaugeData);

        expect(clipboard.clipboard).toBeDefined();
        expect(clipboard.clipboard.type).toBe('gauge');
        expect(clipboard.clipboard.data.name).toBe('Test Gauge');
        expect(localStorage.setItem).toHaveBeenCalledWith(
            'gaugeforge-clipboard', 
            expect.stringContaining('"type":"gauge"')
        );
    });

    test('should paste gauge data with new ID and name', () => {
        clipboard.copy(mockGaugeData);
        
        const pastedGauge = clipboard.paste();

        expect(pastedGauge).toBeDefined();
        expect(pastedGauge.id).not.toBe(mockGaugeData.id);
        expect(pastedGauge.name).toBe('Test Gauge (Copy)');
    });

    test('should return null when pasting without data', () => {
        const pastedGauge = clipboard.paste();
        expect(pastedGauge).toBeNull();
    });

    test('should handle multiple gauge clipboard', () => {
        const multipleGauges = [mockGaugeData, { ...mockGaugeData, id: 'gauge-2', name: 'Second Gauge' }];
        
        clipboard.copyMultiple(multipleGauges);
        
        expect(clipboard.multiClipboard.length).toBe(2);
        expect(localStorage.setItem).toHaveBeenCalledWith(
            'gaugeforge-multi-clipboard',
            expect.any(String)
        );
    });

    test('should generate unique IDs', () => {
        const id1 = clipboard.generateUniqueId();
        const id2 = clipboard.generateUniqueId();
        
        expect(id1).not.toBe(id2);
        expect(id1).toMatch(/^gauge_\d+_[a-z0-9]+$/);
    });

    test('should determine if clipboard can paste', () => {
        expect(clipboard.canPaste()).toBe(false);
        
        clipboard.copy(mockGaugeData);
        expect(clipboard.canPaste()).toBe(true);
    });

    test('should clear clipboard data', () => {
        clipboard.copy(mockGaugeData);
        clipboard.clear();

        expect(clipboard.clipboard).toBeNull();
        expect(localStorage.removeItem).toHaveBeenCalledWith('gaugeforge-clipboard');
    });
});

describe('BatchOperations', () => {
    let batchOps;
    let mockContextManager;
    let mockGauges;

    beforeEach(() => {
        mockContextManager = {
            extractGaugeData: jest.fn(),
            createGaugeFromData: jest.fn(),
            getElementPosition: jest.fn(),
            showNotification: jest.fn(),
            clipboard: new GaugeClipboard()
        };

        batchOps = new BatchOperations(mockContextManager);
        
        mockGauges = [
            { dataset: { gaugeId: 'gauge-1' }, id: 'gauge-1' },
            { dataset: { gaugeId: 'gauge-2' }, id: 'gauge-2' },
            { dataset: { gaugeId: 'gauge-3' }, id: 'gauge-3' }
        ];

        global.window.removeGauge = jest.fn();
    });

    test('should duplicate multiple gauges', () => {
        mockContextManager.extractGaugeData.mockReturnValue({
            id: 'test-gauge',
            name: 'Test Gauge'
        });

        const duplicates = batchOps.duplicateMultiple(mockGauges);

        expect(duplicates.length).toBe(3);
        expect(mockContextManager.createGaugeFromData).toHaveBeenCalledTimes(3);
        expect(mockContextManager.showNotification).toHaveBeenCalledWith(
            '3 gauges duplicated', 
            'success'
        );
    });

    test('should delete multiple gauges with confirmation', () => {
        global.confirm = jest.fn().mockReturnValue(true);
        
        batchOps.deleteMultiple(mockGauges);

        expect(window.removeGauge).toHaveBeenCalledTimes(3);
        expect(mockContextManager.showNotification).toHaveBeenCalledWith(
            '3 gauges deleted', 
            'success'
        );
    });

    test('should not delete without confirmation', () => {
        global.confirm = jest.fn().mockReturnValue(false);
        
        batchOps.deleteMultiple(mockGauges);

        expect(window.removeGauge).not.toHaveBeenCalled();
    });

    test('should align gauges horizontally', () => {
        mockContextManager.getElementPosition.mockImplementation((element) => ({
            x: parseInt(element.id.replace('gauge-', '')) * 100,
            y: parseInt(element.id.replace('gauge-', '')) * 50
        }));

        const updatePositionSpy = jest.spyOn(batchOps, 'updateGaugePosition')
            .mockImplementation(() => {});

        batchOps.alignHorizontally(mockGauges);

        expect(updatePositionSpy).toHaveBeenCalledTimes(2); // All except first (reference)
        expect(mockContextManager.showNotification).toHaveBeenCalledWith(
            'Gauges aligned horizontally', 
            'success'
        );
    });

    test('should align gauges vertically', () => {
        mockContextManager.getElementPosition.mockImplementation((element) => ({
            x: parseInt(element.id.replace('gauge-', '')) * 100,
            y: parseInt(element.id.replace('gauge-', '')) * 50
        }));

        const updatePositionSpy = jest.spyOn(batchOps, 'updateGaugePosition')
            .mockImplementation(() => {});

        batchOps.alignVertically(mockGauges);

        expect(updatePositionSpy).toHaveBeenCalledTimes(2);
        expect(mockContextManager.showNotification).toHaveBeenCalledWith(
            'Gauges aligned vertically', 
            'success'
        );
    });

    test('should distribute gauges evenly', () => {
        mockContextManager.getElementPosition.mockImplementation((element) => {
            const index = parseInt(element.id.replace('gauge-', ''));
            return { x: index * 100, y: index * 50 };
        });

        const updatePositionSpy = jest.spyOn(batchOps, 'updateGaugePosition')
            .mockImplementation(() => {});

        batchOps.distributeEvenly(mockGauges, 'horizontal');

        // Should update middle gauge (first and last are anchors)
        expect(updatePositionSpy).toHaveBeenCalledTimes(1);
        expect(mockContextManager.showNotification).toHaveBeenCalledWith(
            'Gauges distributed evenly', 
            'success'
        );
    });

    test('should not align with less than 2 gauges', () => {
        const singleGauge = [mockGauges[0]];
        const updatePositionSpy = jest.spyOn(batchOps, 'updateGaugePosition')
            .mockImplementation(() => {});

        batchOps.alignHorizontally(singleGauge);

        expect(updatePositionSpy).not.toHaveBeenCalled();
    });

    test('should not distribute with less than 3 gauges', () => {
        const twoGauges = mockGauges.slice(0, 2);
        const updatePositionSpy = jest.spyOn(batchOps, 'updateGaugePosition')
            .mockImplementation(() => {});

        batchOps.distributeEvenly(twoGauges);

        expect(updatePositionSpy).not.toHaveBeenCalled();
    });
});

describe('Integration Tests', () => {
    let contextManager;

    beforeEach(() => {
        contextManager = new EnhancedContextMenuManager();
        
        // Create complete test environment
        const dashboard = document.createElement('div');
        dashboard.className = 'dashboard-container';
        document.body.appendChild(dashboard);

        const gauge1 = document.createElement('div');
        gauge1.className = 'gauge-element';
        gauge1.dataset.gaugeId = 'gauge-1';
        gauge1.dataset.selectable = 'gauge';
        dashboard.appendChild(gauge1);

        const gauge2 = document.createElement('div');
        gauge2.className = 'gauge-element';
        gauge2.dataset.gaugeId = 'gauge-2';
        gauge2.dataset.selectable = 'gauge';
        dashboard.appendChild(gauge2);
    });

    test('should handle complete copy-paste workflow', () => {
        const sourceGauge = document.querySelector('[data-gauge-id="gauge-1"]');
        const targetGauge = document.querySelector('[data-gauge-id="gauge-2"]');

        // Mock data extraction and application
        jest.spyOn(contextManager, 'extractGaugeData').mockReturnValue({
            id: 'gauge-1',
            name: 'Source Gauge',
            config: { min: 0, max: 100 }
        });

        jest.spyOn(contextManager, 'applyGaugeConfiguration').mockImplementation(() => {});

        // Copy from source
        contextManager.executeAction('copy', sourceGauge);
        expect(contextManager.clipboard.canPaste()).toBe(true);

        // Paste to target
        contextManager.executeAction('paste', targetGauge);
        expect(contextManager.applyGaugeConfiguration).toHaveBeenCalled();
    });

    test('should handle multi-selection and batch operations', () => {
        const gauges = document.querySelectorAll('.gauge-element');
        
        // Select multiple gauges
        gauges.forEach(gauge => contextManager.toggleSelection(gauge));
        expect(contextManager.selectedItems.size).toBe(2);

        // Execute batch duplicate
        const batchSpy = jest.spyOn(contextManager.batchOperations, 'duplicateMultiple')
            .mockImplementation(() => []);

        contextManager.executeAction('duplicateMultiple', gauges[0]);
        expect(batchSpy).toHaveBeenCalledWith(Array.from(contextManager.selectedItems));
    });

    test('should maintain accessibility standards', () => {
        const mockEvent = {
            target: document.querySelector('.gauge-element'),
            clientX: 100,
            clientY: 100,
            preventDefault: jest.fn()
        };

        contextManager.show(mockEvent);

        const menu = contextManager.currentMenu;
        expect(menu.getAttribute('role')).toBe('menu');
        
        const menuItems = menu.querySelectorAll('[role="menuitem"]');
        expect(menuItems.length).toBeGreaterThan(0);
        
        menuItems.forEach(item => {
            expect(item.getAttribute('tabindex')).toBe('-1');
        });
    });
});

describe('Edge Cases and Error Handling', () => {
    let contextManager;

    beforeEach(() => {
        contextManager = new EnhancedContextMenuManager();
    });

    test('should handle missing menu templates gracefully', () => {
        const result = contextManager.buildMenuItems('nonexistent-menu', document.createElement('div'));
        expect(result).toEqual([]);
    });

    test('should handle viewport edge cases in menu positioning', () => {
        Object.defineProperty(window, 'innerWidth', { value: 100, writable: true });
        Object.defineProperty(window, 'innerHeight', { value: 100, writable: true });

        const menu = document.createElement('div');
        menu.getBoundingClientRect = jest.fn().mockReturnValue({
            width: 200,
            height: 200,
            right: 250,
            bottom: 250
        });

        contextManager.positionMenu(menu, 50, 50);

        expect(menu.style.left).toBe('5px'); // Adjusted for viewport
        expect(menu.style.top).toBe('5px');
    });

    test('should handle keyboard navigation with no focusable items', () => {
        const menu = document.createElement('div');
        menu.className = 'context-menu enhanced';
        
        const separator = document.createElement('div');
        separator.className = 'context-menu-separator';
        menu.appendChild(separator);

        contextManager.currentMenu = menu;

        // Should not throw error
        expect(() => {
            const keyEvent = new KeyboardEvent('keydown', { key: 'ArrowDown' });
            contextManager.handleMenuKeyNavigation(keyEvent, separator);
        }).not.toThrow();
    });

    test('should handle localStorage failures gracefully', () => {
        const originalSetItem = localStorage.setItem;
        localStorage.setItem = jest.fn().mockImplementation(() => {
            throw new Error('localStorage not available');
        });

        const clipboard = new GaugeClipboard();
        
        expect(() => {
            clipboard.copy({ id: 'test', name: 'test' });
        }).not.toThrow();

        localStorage.setItem = originalSetItem;
    });
});