/**
 * Enhanced Context Menu System for GaugeForge
 * Provides comprehensive right-click context menus with advanced functionality
 * 
 * Features:
 * - Copy/paste functionality for gauges and configurations
 * - Batch operations for multiple gauge selections
 * - Canvas context menus for dashboard operations
 * - Keyboard shortcut integration
 * - Accessibility compliance
 */

class EnhancedContextMenuManager {
    constructor() {
        this.currentMenu = null;
        this.currentTarget = null;
        this.multiSelectionMode = false;
        this.selectedItems = new Set();
        this.clipboard = new GaugeClipboard();
        this.batchOperations = new BatchOperations(this);
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.createMenuTemplates();
        this.initializeKeyboardShortcuts();
    }

    setupEventListeners() {
        // Hide context menu on clicks outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.context-menu')) {
                this.hide();
            }
        });

        // Handle escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.hide();
                this.clearMultiSelection();
            }
        });

        // Handle keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            this.handleKeyboardShortcuts(e);
        });

        // Prevent default context menu and show custom menu
        document.addEventListener('contextmenu', (e) => {
            if (this.shouldShowContextMenu(e.target)) {
                e.preventDefault();
                this.show(e);
            }
        });

        // Handle context menu actions
        document.addEventListener('click', (e) => {
            const menuItem = e.target.closest('.context-menu-item[data-action]');
            if (menuItem && !menuItem.classList.contains('disabled')) {
                const action = menuItem.dataset.action;
                this.executeAction(action, this.currentTarget);
                this.hide();
            }
        });

        // Handle multi-selection
        document.addEventListener('click', (e) => {
            if (e.ctrlKey || e.metaKey) {
                const selectable = e.target.closest('[data-selectable="gauge"]');
                if (selectable) {
                    e.preventDefault();
                    this.toggleSelection(selectable);
                }
            }
        });

        // Clear selection on regular clicks
        document.addEventListener('click', (e) => {
            if (!e.ctrlKey && !e.metaKey && !e.target.closest('.context-menu')) {
                const selectable = e.target.closest('[data-selectable="gauge"]');
                if (!selectable) {
                    this.clearMultiSelection();
                }
            }
        });
    }

    createMenuTemplates() {
        this.menuTemplates = {
            gauge: {
                items: [
                    { label: 'Configure Gauge', action: 'configure', shortcut: 'Enter', icon: '⚙️' },
                    { label: 'Duplicate Gauge', action: 'duplicate', shortcut: 'Ctrl+D', icon: '📋' },
                    { label: 'Copy Configuration', action: 'copy', shortcut: 'Ctrl+C', icon: '📄' },
                    { label: 'Paste Configuration', action: 'paste', shortcut: 'Ctrl+V', icon: '📋', 
                      condition: () => this.clipboard.canPaste() },
                    { type: 'separator' },
                    { label: 'Test Gauge', action: 'test', icon: '🧪',
                      condition: (target) => target.dataset.pid && target.dataset.pid !== 'none' },
                    { label: 'Calibrate', action: 'calibrate', icon: '🎯' },
                    { label: 'Reset Position', action: 'reset-position', icon: '↺' },
                    { type: 'separator' },
                    { label: 'Delete Gauge', action: 'delete', shortcut: 'Delete', icon: '🗑️', class: 'danger' }
                ]
            },
            
            multipleGauges: {
                items: [
                    { label: '', action: 'duplicateMultiple', icon: '📋',
                      dynamic: (count) => ({ label: `Duplicate ${count} Gauges` }) },
                    { label: '', action: 'copyMultiple', shortcut: 'Ctrl+C', icon: '📄',
                      dynamic: (count) => ({ label: `Copy ${count} Configurations` }) },
                    { type: 'separator' },
                    { label: 'Align Horizontally', action: 'alignHorizontal', icon: '↔️' },
                    { label: 'Align Vertically', action: 'alignVertical', icon: '↕️' },
                    { label: 'Distribute Evenly', action: 'distribute', icon: '⚊' },
                    { type: 'separator' },
                    { label: '', action: 'deleteMultiple', icon: '🗑️', class: 'danger',
                      dynamic: (count) => ({ label: `Delete ${count} Gauges` }) }
                ]
            },
            
            canvas: {
                items: [
                    { label: 'Add New Gauge', action: 'addGauge', shortcut: 'Ctrl+N', icon: '➕' },
                    { label: 'Paste Gauge', action: 'pasteGauge', shortcut: 'Ctrl+V', icon: '📋',
                      condition: () => this.clipboard.canPaste() },
                    { type: 'separator' },
                    { label: 'Select All Gauges', action: 'selectAll', shortcut: 'Ctrl+A', icon: '☑️' },
                    { label: 'Clear Selection', action: 'clearSelection', shortcut: 'Escape', icon: '🚫',
                      condition: () => this.selectedItems.size > 0 },
                    { type: 'separator' },
                    { label: 'Reset Layout', action: 'resetLayout', icon: '🔄' },
                    { label: 'Auto-arrange Gauges', action: 'autoArrange', icon: '📐' }
                ]
            },

            pid: {
                items: [
                    { label: 'Edit PID', action: 'editPID', shortcut: 'Enter', icon: '✏️' },
                    { label: 'Duplicate PID', action: 'duplicatePID', shortcut: 'Ctrl+D', icon: '📋' },
                    { label: 'Test PID Query', action: 'testPID', icon: '🧪' },
                    { type: 'separator' },
                    { label: 'Export PID', action: 'exportPID', icon: '📤' },
                    { label: 'View Details', action: 'viewDetails', icon: '👁️' },
                    { type: 'separator' },
                    { label: 'Delete PID', action: 'deletePID', shortcut: 'Delete', icon: '🗑️', class: 'danger',
                      condition: (target) => target.dataset.custom === 'true' }
                ]
            },

            section: {
                items: [
                    { label: 'Export Section', action: 'exportSection', icon: '📤' },
                    { label: 'Import Section', action: 'importSection', icon: '📥' },
                    { label: 'Reset to Defaults', action: 'resetSection', icon: '↺',
                      condition: (target) => target.classList.contains('modified') },
                    { type: 'separator' },
                    { label: 'Copy Settings', action: 'copySettings', shortcut: 'Ctrl+C', icon: '📄' },
                    { label: 'Paste Settings', action: 'pasteSettings', shortcut: 'Ctrl+V', icon: '📋',
                      condition: () => this.hasClipboardData() }
                ]
            }
        };
    }

    initializeKeyboardShortcuts() {
        this.shortcuts = {
            'Ctrl+C': () => this.copySelected(),
            'Ctrl+V': () => this.pasteAtCursor(),
            'Ctrl+D': () => this.duplicateSelected(),
            'Ctrl+A': () => this.selectAll(),
            'Ctrl+N': () => this.addNewGauge(),
            'Delete': () => this.deleteSelected(),
            'Escape': () => this.clearMultiSelection()
        };
    }

    shouldShowContextMenu(target) {
        return target.closest('[data-context-menu], [data-selectable="gauge"], .dashboard-container, .config-section, .pid-row');
    }

    show(event) {
        const target = this.determineTarget(event.target);
        if (!target) return;

        const menuType = this.determineMenuType(target);
        const menuItems = this.buildMenuItems(menuType, target);
        
        if (menuItems.length === 0) return;

        this.hide(); // Hide any existing menu
        
        const menu = this.createMenu(menuItems);
        this.positionMenu(menu, event.clientX, event.clientY);
        
        this.currentTarget = target;
        this.currentMenu = menu;
        
        // Add ARIA attributes for accessibility
        menu.setAttribute('role', 'menu');
        menu.setAttribute('aria-label', `${menuType} context menu`);
        
        menu.style.display = 'block';
        
        // Focus first menu item for keyboard navigation
        const firstItem = menu.querySelector('.context-menu-item:not(.disabled)');
        if (firstItem) {
            firstItem.focus();
        }
    }

    determineTarget(element) {
        // Check for specific context menu targets
        let target = element.closest('[data-context-menu]');
        if (target) return target;

        // Check for selectable gauges
        target = element.closest('[data-selectable="gauge"]');
        if (target) return target;

        // Check for dashboard canvas
        target = element.closest('.dashboard-container');
        if (target && !element.closest('.gauge-element')) return target;

        // Check for PID rows
        target = element.closest('.pid-row');
        if (target) return target;

        // Check for config sections
        target = element.closest('.config-section');
        if (target) return target;

        return null;
    }

    determineMenuType(target) {
        if (this.selectedItems.size > 1) {
            return 'multipleGauges';
        }
        
        if (target.dataset.contextMenu) {
            return target.dataset.contextMenu;
        }
        
        if (target.classList.contains('gauge-element') || target.dataset.selectable === 'gauge') {
            return 'gauge';
        }
        
        if (target.classList.contains('dashboard-container')) {
            return 'canvas';
        }
        
        if (target.classList.contains('pid-row')) {
            return 'pid';
        }
        
        if (target.classList.contains('config-section')) {
            return 'section';
        }
        
        return 'canvas'; // Default fallback
    }

    buildMenuItems(menuType, target) {
        const template = this.menuTemplates[menuType];
        if (!template) return [];

        const count = this.selectedItems.size;
        
        return template.items.filter(item => {
            if (item.condition && !item.condition(target)) {
                return false;
            }
            return true;
        }).map(item => {
            if (item.dynamic && count > 0) {
                return { ...item, ...item.dynamic(count) };
            }
            return item;
        });
    }

    createMenu(items) {
        const menu = document.createElement('div');
        menu.className = 'context-menu enhanced';
        
        items.forEach(item => {
            if (item.type === 'separator') {
                const separator = document.createElement('div');
                separator.className = 'context-menu-separator';
                separator.setAttribute('role', 'separator');
                menu.appendChild(separator);
            } else {
                const menuItem = this.createMenuItem(item);
                menu.appendChild(menuItem);
            }
        });
        
        document.body.appendChild(menu);
        return menu;
    }

    createMenuItem(item) {
        const menuItem = document.createElement('div');
        menuItem.className = `context-menu-item ${item.class || ''}`;
        menuItem.setAttribute('data-action', item.action);
        menuItem.setAttribute('role', 'menuitem');
        menuItem.setAttribute('tabindex', '-1');
        
        if (item.icon) {
            const icon = document.createElement('span');
            icon.className = 'menu-icon';
            icon.textContent = item.icon;
            menuItem.appendChild(icon);
        }
        
        const label = document.createElement('span');
        label.className = 'menu-label';
        label.textContent = item.label;
        menuItem.appendChild(label);
        
        if (item.shortcut) {
            const shortcut = document.createElement('span');
            shortcut.className = 'menu-shortcut';
            shortcut.textContent = item.shortcut;
            menuItem.appendChild(shortcut);
        }
        
        // Add keyboard navigation
        menuItem.addEventListener('keydown', (e) => {
            this.handleMenuKeyNavigation(e, menuItem);
        });
        
        return menuItem;
    }

    positionMenu(menu, x, y) {
        // Initial positioning
        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;

        // Ensure menu stays within viewport
        const menuRect = menu.getBoundingClientRect();
        const viewport = {
            width: window.innerWidth,
            height: window.innerHeight
        };

        // Adjust horizontal position if menu goes off-screen
        if (menuRect.right > viewport.width) {
            menu.style.left = `${Math.max(5, viewport.width - menuRect.width - 5)}px`;
        }

        // Adjust vertical position if menu goes off-screen
        if (menuRect.bottom > viewport.height) {
            menu.style.top = `${Math.max(5, viewport.height - menuRect.height - 5)}px`;
        }
    }

    hide() {
        if (this.currentMenu) {
            this.currentMenu.remove();
            this.currentMenu = null;
            this.currentTarget = null;
        }
    }

    handleKeyboardShortcuts(event) {
        const key = this.getKeyCombo(event);
        const handler = this.shortcuts[key];
        
        if (handler && !event.target.closest('input, textarea, select')) {
            event.preventDefault();
            handler();
        }
    }

    handleMenuKeyNavigation(event, menuItem) {
        const menu = menuItem.closest('.context-menu');
        const items = Array.from(menu.querySelectorAll('.context-menu-item:not(.disabled)'));
        const currentIndex = items.indexOf(menuItem);

        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault();
                const nextIndex = (currentIndex + 1) % items.length;
                items[nextIndex].focus();
                break;
                
            case 'ArrowUp':
                event.preventDefault();
                const prevIndex = currentIndex === 0 ? items.length - 1 : currentIndex - 1;
                items[prevIndex].focus();
                break;
                
            case 'Enter':
            case ' ':
                event.preventDefault();
                menuItem.click();
                break;
                
            case 'Escape':
                event.preventDefault();
                this.hide();
                break;
        }
    }

    getKeyCombo(event) {
        const parts = [];
        if (event.ctrlKey) parts.push('Ctrl');
        if (event.metaKey) parts.push('Cmd');
        if (event.shiftKey) parts.push('Shift');
        if (event.altKey) parts.push('Alt');
        
        if (event.key && !['Control', 'Meta', 'Shift', 'Alt'].includes(event.key)) {
            parts.push(event.key);
        }
        
        return parts.join('+');
    }

    // Selection Management
    toggleSelection(element) {
        if (this.selectedItems.has(element)) {
            this.selectedItems.delete(element);
            element.classList.remove('selected');
        } else {
            this.selectedItems.add(element);
            element.classList.add('selected');
        }
        
        this.multiSelectionMode = this.selectedItems.size > 1;
        this.updateSelectionUI();
    }

    clearMultiSelection() {
        this.selectedItems.forEach(item => {
            item.classList.remove('selected');
        });
        this.selectedItems.clear();
        this.multiSelectionMode = false;
        this.updateSelectionUI();
    }

    selectAll() {
        const selectableElements = document.querySelectorAll('[data-selectable="gauge"]');
        selectableElements.forEach(element => {
            this.selectedItems.add(element);
            element.classList.add('selected');
        });
        
        this.multiSelectionMode = this.selectedItems.size > 1;
        this.updateSelectionUI();
    }

    updateSelectionUI() {
        const selectionInfo = document.querySelector('.selection-info');
        if (this.selectedItems.size > 1) {
            if (!selectionInfo) {
                this.createSelectionInfo();
            }
            this.updateSelectionInfo();
        } else if (selectionInfo) {
            selectionInfo.remove();
        }
    }

    createSelectionInfo() {
        const info = document.createElement('div');
        info.className = 'selection-info';
        info.innerHTML = `
            <span class="selection-count"></span>
            <button class="btn btn-sm btn-secondary" onclick="window.contextMenuManager.clearMultiSelection()">
                Clear Selection
            </button>
        `;
        
        const dashboard = document.querySelector('.dashboard-container');
        if (dashboard) {
            dashboard.appendChild(info);
        }
    }

    updateSelectionInfo() {
        const countElement = document.querySelector('.selection-count');
        if (countElement) {
            countElement.textContent = `${this.selectedItems.size} gauges selected`;
        }
    }

    // Action Handlers
    executeAction(action, target) {
        console.log(`Executing context menu action: ${action}`, target);

        // Dispatch custom event for external handling
        const event = new CustomEvent('contextMenuAction', {
            detail: { action, target, selectedItems: Array.from(this.selectedItems) }
        });
        document.dispatchEvent(event);

        // Handle built-in actions
        try {
            switch (action) {
                // Gauge actions
                case 'configure':
                    this.configureGauge(target);
                    break;
                case 'duplicate':
                    this.duplicateGauge(target);
                    break;
                case 'copy':
                    this.copyGauge(target);
                    break;
                case 'paste':
                    this.pasteGaugeConfiguration(target);
                    break;
                case 'test':
                    this.testGauge(target);
                    break;
                case 'calibrate':
                    this.calibrateGauge(target);
                    break;
                case 'reset-position':
                    this.resetGaugePosition(target);
                    break;
                case 'delete':
                    this.deleteGauge(target);
                    break;

                // Multi-selection actions
                case 'duplicateMultiple':
                    this.batchOperations.duplicateMultiple(Array.from(this.selectedItems));
                    break;
                case 'copyMultiple':
                    this.batchOperations.copyMultiple(Array.from(this.selectedItems));
                    break;
                case 'deleteMultiple':
                    this.batchOperations.deleteMultiple(Array.from(this.selectedItems));
                    break;
                case 'alignHorizontal':
                    this.batchOperations.alignHorizontally(Array.from(this.selectedItems));
                    break;
                case 'alignVertical':
                    this.batchOperations.alignVertically(Array.from(this.selectedItems));
                    break;
                case 'distribute':
                    this.batchOperations.distributeEvenly(Array.from(this.selectedItems));
                    break;

                // Canvas actions
                case 'addGauge':
                    this.addNewGauge();
                    break;
                case 'pasteGauge':
                    this.pasteGaugeAtPosition(target);
                    break;
                case 'selectAll':
                    this.selectAll();
                    break;
                case 'clearSelection':
                    this.clearMultiSelection();
                    break;
                case 'resetLayout':
                    this.resetLayout();
                    break;
                case 'autoArrange':
                    this.autoArrangeGauges();
                    break;

                // PID actions
                case 'editPID':
                    this.editPID(target);
                    break;
                case 'duplicatePID':
                    this.duplicatePID(target);
                    break;
                case 'testPID':
                    this.testPID(target);
                    break;
                case 'exportPID':
                    this.exportPID(target);
                    break;
                case 'viewDetails':
                    this.viewPIDDetails(target);
                    break;
                case 'deletePID':
                    this.deletePID(target);
                    break;

                // Section actions
                case 'exportSection':
                    this.exportSection(target);
                    break;
                case 'importSection':
                    this.importSection(target);
                    break;
                case 'resetSection':
                    this.resetSection(target);
                    break;
                case 'copySettings':
                    this.copySettings(target);
                    break;
                case 'pasteSettings':
                    this.pasteSettings(target);
                    break;

                default:
                    console.warn(`Unhandled context menu action: ${action}`);
            }
        } catch (error) {
            console.error(`Error executing context menu action ${action}:`, error);
            this.showNotification(`Error: ${error.message}`, 'error');
        }
    }

    // Gauge Actions
    configureGauge(target) {
        const gaugeId = target.dataset.gaugeId || target.id;
        if (window.openGaugeConfig) {
            window.openGaugeConfig(gaugeId);
        }
    }

    duplicateGauge(target) {
        const gaugeData = this.extractGaugeData(target);
        const duplicate = this.clipboard.duplicateGauge(gaugeData);
        if (duplicate) {
            this.createGaugeFromData(duplicate);
            this.showNotification('Gauge duplicated successfully', 'success');
        }
    }

    copyGauge(target) {
        const gaugeData = this.extractGaugeData(target);
        this.clipboard.copy(gaugeData);
    }

    pasteGaugeConfiguration(target) {
        const pastedData = this.clipboard.paste();
        if (pastedData && target.classList.contains('gauge-element')) {
            this.applyGaugeConfiguration(target, pastedData);
            this.showNotification('Configuration pasted successfully', 'success');
        }
    }

    // Canvas Actions
    addNewGauge() {
        if (window.addNewGauge) {
            window.addNewGauge();
        }
    }

    pasteGaugeAtPosition(target) {
        const pastedGauge = this.clipboard.paste();
        if (pastedGauge) {
            // Calculate position based on click location
            const rect = target.getBoundingClientRect();
            const position = this.calculateGaugePosition(event.clientX - rect.left, event.clientY - rect.top);
            pastedGauge.position = position;
            
            this.createGaugeFromData(pastedGauge);
            this.showNotification('Gauge pasted successfully', 'success');
        }
    }

    resetLayout() {
        if (confirm('Reset all gauges to default positions? This cannot be undone.')) {
            if (window.resetGaugeLayout) {
                window.resetGaugeLayout();
                this.showNotification('Layout reset to defaults', 'success');
            }
        }
    }

    autoArrangeGauges() {
        if (window.autoArrangeGauges) {
            window.autoArrangeGauges();
            this.showNotification('Gauges auto-arranged', 'success');
        }
    }

    // Helper Methods
    extractGaugeData(target) {
        return {
            id: target.dataset.gaugeId || target.id,
            name: target.dataset.name || target.title,
            type: target.dataset.type || 'analog',
            pid: target.dataset.pid,
            position: this.getElementPosition(target),
            pins: this.getGaugePins(target),
            range: this.getGaugeRange(target),
            // Add more properties as needed
        };
    }

    createGaugeFromData(gaugeData) {
        if (window.createGauge) {
            window.createGauge(gaugeData);
        }
    }

    applyGaugeConfiguration(target, config) {
        if (window.updateGaugeConfiguration) {
            window.updateGaugeConfiguration(target.dataset.gaugeId, config);
        }
    }

    getElementPosition(element) {
        const rect = element.getBoundingClientRect();
        const container = element.closest('.dashboard-container').getBoundingClientRect();
        
        return {
            x: rect.left - container.left,
            y: rect.top - container.top
        };
    }

    calculateGaugePosition(x, y) {
        // Snap to grid if enabled
        const gridSize = 20;
        return {
            x: Math.round(x / gridSize) * gridSize,
            y: Math.round(y / gridSize) * gridSize
        };
    }

    hasClipboardData() {
        return this.clipboard.hasData() || localStorage.getItem('gaugeforge-clipboard') !== null;
    }

    showNotification(message, type = 'info') {
        if (window.showNotification) {
            window.showNotification(message, type);
        } else {
            console.log(`${type.toUpperCase()}: ${message}`);
        }
    }

    // Shortcut handlers
    copySelected() {
        if (this.selectedItems.size === 1) {
            this.copyGauge(this.selectedItems.values().next().value);
        } else if (this.selectedItems.size > 1) {
            this.batchOperations.copyMultiple(Array.from(this.selectedItems));
        }
    }

    pasteAtCursor() {
        const dashboard = document.querySelector('.dashboard-container');
        if (dashboard && this.clipboard.canPaste()) {
            this.pasteGaugeAtPosition(dashboard);
        }
    }

    duplicateSelected() {
        if (this.selectedItems.size === 1) {
            this.duplicateGauge(this.selectedItems.values().next().value);
        } else if (this.selectedItems.size > 1) {
            this.batchOperations.duplicateMultiple(Array.from(this.selectedItems));
        }
    }

    deleteSelected() {
        if (this.selectedItems.size > 0) {
            if (confirm(`Delete ${this.selectedItems.size} selected gauge(s)?`)) {
                this.batchOperations.deleteMultiple(Array.from(this.selectedItems));
                this.clearMultiSelection();
            }
        }
    }
}

/**
 * Enhanced Clipboard System for gauge configurations
 */
class GaugeClipboard {
    constructor() {
        this.clipboard = null;
        this.multiClipboard = [];
    }

    copy(gaugeData) {
        this.clipboard = {
            type: 'gauge',
            data: JSON.parse(JSON.stringify(gaugeData)),
            timestamp: Date.now()
        };

        // Also store in localStorage for persistence
        localStorage.setItem('gaugeforge-clipboard', JSON.stringify(this.clipboard));
        
        this.showCopyFeedback('Gauge configuration copied');
    }

    copyMultiple(gaugeDataArray) {
        this.multiClipboard = gaugeDataArray.map(data => ({
            type: 'gauge',
            data: JSON.parse(JSON.stringify(data)),
            timestamp: Date.now()
        }));

        localStorage.setItem('gaugeforge-multi-clipboard', JSON.stringify(this.multiClipboard));
        
        this.showCopyFeedback(`${gaugeDataArray.length} gauge configurations copied`);
    }

    paste() {
        if (!this.clipboard && localStorage.getItem('gaugeforge-clipboard')) {
            this.clipboard = JSON.parse(localStorage.getItem('gaugeforge-clipboard'));
        }

        if (!this.clipboard || this.clipboard.type !== 'gauge') {
            return null;
        }

        const newGauge = {
            ...this.clipboard.data,
            id: this.generateUniqueId(),
            name: `${this.clipboard.data.name} (Copy)`,
            pins: this.assignAvailablePins()
        };

        this.showPasteFeedback('Gauge configuration pasted');
        return newGauge;
    }

    pasteMultiple() {
        if (!this.multiClipboard.length && localStorage.getItem('gaugeforge-multi-clipboard')) {
            this.multiClipboard = JSON.parse(localStorage.getItem('gaugeforge-multi-clipboard'));
        }

        if (!this.multiClipboard.length) {
            return [];
        }

        const newGauges = this.multiClipboard.map(item => ({
            ...item.data,
            id: this.generateUniqueId(),
            name: `${item.data.name} (Copy)`,
            pins: this.assignAvailablePins()
        }));

        this.showPasteFeedback(`${newGauges.length} gauge configurations pasted`);
        return newGauges;
    }

    duplicateGauge(gaugeData) {
        const duplicate = {
            ...gaugeData,
            id: this.generateUniqueId(),
            name: `${gaugeData.name} (Copy)`,
            pins: this.assignAvailablePins(),
            position: this.getNextAvailablePosition(gaugeData.position)
        };

        return duplicate;
    }

    canPaste() {
        return this.hasData() || localStorage.getItem('gaugeforge-clipboard') !== null;
    }

    canPasteMultiple() {
        return this.multiClipboard.length > 0 || localStorage.getItem('gaugeforge-multi-clipboard') !== null;
    }

    hasData() {
        return this.clipboard !== null || this.multiClipboard.length > 0;
    }

    clear() {
        this.clipboard = null;
        this.multiClipboard = [];
        localStorage.removeItem('gaugeforge-clipboard');
        localStorage.removeItem('gaugeforge-multi-clipboard');
    }

    generateUniqueId() {
        return `gauge_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    assignAvailablePins() {
        // Find available pins for the new gauge
        if (window.pinMappingVisualizer) {
            return window.pinMappingVisualizer.findAvailablePins();
        }
        return null;
    }

    getNextAvailablePosition(originalPosition) {
        const offset = 50; // Offset for duplicated gauges
        return {
            x: originalPosition.x + offset,
            y: originalPosition.y + offset
        };
    }

    showCopyFeedback(message) {
        if (window.showNotification) {
            window.showNotification(message, 'success');
        }
    }

    showPasteFeedback(message) {
        if (window.showNotification) {
            window.showNotification(message, 'success');
        }
    }
}

/**
 * Batch Operations Manager for multiple gauge selections
 */
class BatchOperations {
    constructor(contextMenuManager) {
        this.contextManager = contextMenuManager;
    }

    duplicateMultiple(gauges) {
        const duplicates = [];
        
        gauges.forEach(gauge => {
            const gaugeData = this.contextManager.extractGaugeData(gauge);
            const duplicate = this.contextManager.clipboard.duplicateGauge(gaugeData);
            duplicates.push(duplicate);
        });

        // Create all duplicates
        duplicates.forEach(duplicate => {
            this.contextManager.createGaugeFromData(duplicate);
        });

        this.contextManager.showNotification(`${duplicates.length} gauges duplicated`, 'success');
        return duplicates;
    }

    copyMultiple(gauges) {
        const gaugeDataArray = gauges.map(gauge => this.contextManager.extractGaugeData(gauge));
        this.contextManager.clipboard.copyMultiple(gaugeDataArray);
    }

    deleteMultiple(gauges) {
        if (!confirm(`Delete ${gauges.length} selected gauges? This cannot be undone.`)) {
            return;
        }

        gauges.forEach(gauge => {
            const gaugeId = gauge.dataset.gaugeId || gauge.id;
            if (window.removeGauge) {
                window.removeGauge(gaugeId);
            }
        });

        this.contextManager.showNotification(`${gauges.length} gauges deleted`, 'success');
    }

    alignHorizontally(gauges) {
        if (gauges.length < 2) return;

        const referenceGauge = gauges[0];
        const referenceY = this.contextManager.getElementPosition(referenceGauge).y;

        gauges.forEach(gauge => {
            if (gauge !== referenceGauge) {
                this.updateGaugePosition(gauge, null, referenceY);
            }
        });

        this.contextManager.showNotification('Gauges aligned horizontally', 'success');
    }

    alignVertically(gauges) {
        if (gauges.length < 2) return;

        const referenceGauge = gauges[0];
        const referenceX = this.contextManager.getElementPosition(referenceGauge).x;

        gauges.forEach(gauge => {
            if (gauge !== referenceGauge) {
                this.updateGaugePosition(gauge, referenceX, null);
            }
        });

        this.contextManager.showNotification('Gauges aligned vertically', 'success');
    }

    distributeEvenly(gauges, direction = 'horizontal') {
        if (gauges.length < 3) return;

        // Sort gauges by position
        const sortedGauges = gauges.slice().sort((a, b) => {
            const posA = this.contextManager.getElementPosition(a);
            const posB = this.contextManager.getElementPosition(b);
            return direction === 'horizontal' ? posA.x - posB.x : posA.y - posB.y;
        });

        const first = this.contextManager.getElementPosition(sortedGauges[0]);
        const last = this.contextManager.getElementPosition(sortedGauges[sortedGauges.length - 1]);
        
        const totalDistance = direction === 'horizontal' 
            ? last.x - first.x 
            : last.y - first.y;
        
        const spacing = totalDistance / (sortedGauges.length - 1);

        sortedGauges.forEach((gauge, index) => {
            if (index === 0 || index === sortedGauges.length - 1) return; // Skip first and last
            
            if (direction === 'horizontal') {
                const newX = first.x + (spacing * index);
                this.updateGaugePosition(gauge, newX, null);
            } else {
                const newY = first.y + (spacing * index);
                this.updateGaugePosition(gauge, null, newY);
            }
        });

        this.contextManager.showNotification('Gauges distributed evenly', 'success');
    }

    updateGaugePosition(gauge, x = null, y = null) {
        if (window.updateGaugePosition) {
            const gaugeId = gauge.dataset.gaugeId || gauge.id;
            const currentPos = this.contextManager.getElementPosition(gauge);
            
            window.updateGaugePosition(gaugeId, {
                x: x !== null ? x : currentPos.x,
                y: y !== null ? y : currentPos.y
            });
        }
    }
}

// Export for use in the main application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { EnhancedContextMenuManager, GaugeClipboard, BatchOperations };
}