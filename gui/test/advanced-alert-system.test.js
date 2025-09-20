/**
 * Advanced Alert System Test Suite
 * 
 * Comprehensive tests for alert condition evaluation, notification delivery,
 * escalation logic, dashboard functionality, and system integration.
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

const {
    AdvancedAlertSystem,
    AlertCondition,
    Alert,
    NotificationManager,
    ALERT_TYPES,
    SEVERITY_LEVELS,
    NOTIFICATION_TYPES
} = require('../modules/advanced-alert-system');

const { AlertDashboard } = require('../modules/alert-dashboard');

// Mock data sources for testing
class MockDataSource {
    constructor(initialData = {}) {
        this.data = initialData;
        this.updateInterval = null;
        this.listeners = [];
    }
    
    getCurrentData() {
        return Promise.resolve(this.data);
    }
    
    updateData(newData) {
        this.data = { ...this.data, ...newData };
        this.notifyListeners();
    }
    
    setPidValue(pidId, value) {
        if (!this.data.pids) this.data.pids = {};
        this.data.pids[pidId] = { value, timestamp: Date.now() };
        this.notifyListeners();
    }
    
    notifyListeners() {
        this.listeners.forEach(listener => listener(this.data));
    }
    
    addEventListener(listener) {
        this.listeners.push(listener);
    }
    
    removeEventListener(listener) {
        const index = this.listeners.indexOf(listener);
        if (index !== -1) {
            this.listeners.splice(index, 1);
        }
    }
    
    startSimulation() {
        this.updateInterval = setInterval(() => {
            // Simulate changing data
            this.setPidValue('ENGINE_RPM', Math.random() * 6000);
            this.setPidValue('COOLANT_TEMP', 80 + Math.random() * 40);
            this.setPidValue('FUEL_LEVEL', Math.random() * 100);
        }, 100);
    }
    
    stopSimulation() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }
    }
}

// Mock DOM elements for dashboard testing
class MockElement {
    constructor(tagName = 'div') {
        this.tagName = tagName;
        this.id = '';
        this.className = '';
        this.innerHTML = '';
        this.textContent = '';
        this.style = {};
        this.attributes = new Map();
        this.children = [];
        this.parent = null;
        this.listeners = new Map();
    }
    
    appendChild(child) {
        this.children.push(child);
        child.parent = this;
        return child;
    }
    
    removeChild(child) {
        const index = this.children.indexOf(child);
        if (index !== -1) {
            this.children.splice(index, 1);
            child.parent = null;
        }
        return child;
    }
    
    addEventListener(type, listener) {
        if (!this.listeners.has(type)) {
            this.listeners.set(type, []);
        }
        this.listeners.get(type).push(listener);
    }
    
    removeEventListener(type, listener) {
        if (this.listeners.has(type)) {
            const listeners = this.listeners.get(type);
            const index = listeners.indexOf(listener);
            if (index !== -1) {
                listeners.splice(index, 1);
            }
        }
    }
    
    dispatchEvent(event) {
        const type = event.type || event;
        if (this.listeners.has(type)) {
            this.listeners.get(type).forEach(listener => listener(event));
        }
    }
    
    querySelector(selector) {
        // Simple mock implementation
        if (selector.startsWith('#')) {
            const id = selector.substring(1);
            return this.children.find(child => child.id === id) || null;
        }
        if (selector.startsWith('.')) {
            const className = selector.substring(1);
            return this.children.find(child => child.className.includes(className)) || null;
        }
        return this.children.find(child => child.tagName.toLowerCase() === selector.toLowerCase()) || null;
    }
    
    querySelectorAll(selector) {
        // Simple mock implementation
        if (selector.startsWith('.')) {
            const className = selector.substring(1);
            return this.children.filter(child => child.className.includes(className));
        }
        return this.children.filter(child => child.tagName.toLowerCase() === selector.toLowerCase());
    }
    
    getAttribute(name) {
        return this.attributes.get(name) || null;
    }
    
    setAttribute(name, value) {
        this.attributes.set(name, value);
    }
    
    get classList() {
        return {
            add: (className) => {
                if (!this.className.includes(className)) {
                    this.className = this.className ? `${this.className} ${className}` : className;
                }
            },
            remove: (className) => {
                this.className = this.className.replace(new RegExp(`\\b${className}\\b`, 'g'), '').trim();
            },
            contains: (className) => {
                return this.className.includes(className);
            },
            toggle: (className) => {
                if (this.classList.contains(className)) {
                    this.classList.remove(className);
                } else {
                    this.classList.add(className);
                }
            }
        };
    }
}

// Mock document object
const createMockDocument = () => ({
    createElement: (tagName) => new MockElement(tagName),
    getElementById: (id) => new MockElement('div'),
    body: new MockElement('body')
});

// Mock window object
const createMockWindow = () => ({
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    innerWidth: 1920,
    innerHeight: 1080,
    Notification: class {
        constructor(title, options = {}) {
            this.title = title;
            this.body = options.body || '';
            this.icon = options.icon || '';
            this.tag = options.tag || '';
        }
        
        close() {
            // Mock close method
        }
        
        static requestPermission() {
            return Promise.resolve('granted');
        }
        
        static get permission() {
            return 'granted';
        }
    },
    Audio: class {
        constructor(src) {
            this.src = src;
            this.volume = 1;
        }
        
        play() {
            return Promise.resolve();
        }
    }
});

describe('Advanced Alert System Tests', () => {
    let alertSystem;
    let mockDataSource;
    
    beforeEach(() => {
        alertSystem = new AdvancedAlertSystem({
            maxActiveAlerts: 50,
            alertHistorySize: 100,
            evaluationInterval: 100,
            notificationConfig: {
                enableAudio: true,
                enableDesktop: true
            }
        });
        
        mockDataSource = new MockDataSource({
            pids: {
                ENGINE_RPM: { value: 2000, timestamp: Date.now() },
                COOLANT_TEMP: { value: 85, timestamp: Date.now() },
                FUEL_LEVEL: { value: 75, timestamp: Date.now() }
            }
        });
        
        alertSystem.registerDataSource('obd', mockDataSource);
    });
    
    afterEach(() => {
        alertSystem.destroy();
        mockDataSource.stopSimulation();
    });

    describe('Alert Condition Creation and Management', () => {
        test('should create threshold condition correctly', () => {
            const conditionConfig = {
                name: 'High RPM Warning',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'ENGINE_RPM',
                threshold: 5000,
                operator: '>',
                severity: SEVERITY_LEVELS.WARNING,
                message: 'Engine RPM exceeds safe limit'
            };
            
            const conditionId = alertSystem.addCondition(conditionConfig);
            expect(conditionId).toBeDefined();
            expect(typeof conditionId).toBe('string');
            
            const conditions = Array.from(alertSystem.conditions.values());
            expect(conditions).toHaveLength(1);
            expect(conditions[0].name).toBe('High RPM Warning');
            expect(conditions[0].type).toBe(ALERT_TYPES.THRESHOLD);
            expect(conditions[0].threshold).toBe(5000);
            expect(conditions[0].operator).toBe('>');
        });
        
        test('should create range condition correctly', () => {
            const conditionConfig = {
                name: 'Coolant Temperature Range',
                type: ALERT_TYPES.RANGE,
                pidId: 'COOLANT_TEMP',
                range: { min: 70, max: 105 },
                severity: SEVERITY_LEVELS.CRITICAL,
                message: 'Coolant temperature out of safe range'
            };
            
            const conditionId = alertSystem.addCondition(conditionConfig);
            const condition = alertSystem.conditions.get(conditionId);
            
            expect(condition.range).toEqual({ min: 70, max: 105 });
            expect(condition.type).toBe(ALERT_TYPES.RANGE);
        });
        
        test('should create rate of change condition correctly', () => {
            const conditionConfig = {
                name: 'Rapid RPM Change',
                type: ALERT_TYPES.RATE_OF_CHANGE,
                pidId: 'ENGINE_RPM',
                rateThreshold: 1000,
                rateTimeWindow: 2000,
                severity: SEVERITY_LEVELS.WARNING,
                message: 'Engine RPM changing too rapidly'
            };
            
            const conditionId = alertSystem.addCondition(conditionConfig);
            const condition = alertSystem.conditions.get(conditionId);
            
            expect(condition.rateThreshold).toBe(1000);
            expect(condition.rateTimeWindow).toBe(2000);
        });
        
        test('should create composite condition correctly', () => {
            const subCondition1 = new AlertCondition({
                name: 'Sub 1',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'ENGINE_RPM',
                threshold: 4000,
                operator: '>'
            });
            
            const subCondition2 = new AlertCondition({
                name: 'Sub 2',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'COOLANT_TEMP',
                threshold: 100,
                operator: '>'
            });
            
            const conditionConfig = {
                name: 'High RPM and Temperature',
                type: ALERT_TYPES.COMPOSITE,
                subConditions: [subCondition1, subCondition2],
                logicOperator: 'AND',
                severity: SEVERITY_LEVELS.CRITICAL,
                message: 'Both RPM and temperature are high'
            };
            
            const conditionId = alertSystem.addCondition(conditionConfig);
            const condition = alertSystem.conditions.get(conditionId);
            
            expect(condition.subConditions).toHaveLength(2);
            expect(condition.logicOperator).toBe('AND');
        });
        
        test('should update condition correctly', () => {
            const conditionId = alertSystem.addCondition({
                name: 'Test Condition',
                type: ALERT_TYPES.THRESHOLD,
                threshold: 100
            });
            
            const updated = alertSystem.updateCondition(conditionId, {
                threshold: 200,
                message: 'Updated message'
            });
            
            expect(updated).toBe(true);
            const condition = alertSystem.conditions.get(conditionId);
            expect(condition.threshold).toBe(200);
            expect(condition.message).toBe('Updated message');
        });
        
        test('should remove condition correctly', () => {
            const conditionId = alertSystem.addCondition({
                name: 'Test Condition',
                type: ALERT_TYPES.THRESHOLD
            });
            
            expect(alertSystem.conditions.size).toBe(1);
            
            const removed = alertSystem.removeCondition(conditionId);
            expect(removed).toBe(true);
            expect(alertSystem.conditions.size).toBe(0);
        });
        
        test('should toggle condition enabled state', () => {
            const conditionId = alertSystem.addCondition({
                name: 'Test Condition',
                type: ALERT_TYPES.THRESHOLD,
                enabled: true
            });
            
            const condition = alertSystem.conditions.get(conditionId);
            expect(condition.enabled).toBe(true);
            
            alertSystem.toggleCondition(conditionId, false);
            expect(condition.enabled).toBe(false);
            
            alertSystem.toggleCondition(conditionId, true);
            expect(condition.enabled).toBe(true);
        });
    });

    describe('Alert Condition Evaluation', () => {
        test('should evaluate threshold condition correctly', async () => {
            const conditionId = alertSystem.addCondition({
                name: 'High RPM',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'ENGINE_RPM',
                threshold: 1500,
                operator: '>',
                severity: SEVERITY_LEVELS.WARNING
            });
            
            const condition = alertSystem.conditions.get(conditionId);
            
            // Test with value below threshold
            mockDataSource.setPidValue('ENGINE_RPM', 1000);
            let data = await mockDataSource.getCurrentData();
            expect(condition.evaluate(data)).toBe(false);
            
            // Test with value above threshold
            mockDataSource.setPidValue('ENGINE_RPM', 2000);
            data = await mockDataSource.getCurrentData();
            expect(condition.evaluate(data)).toBe(true);
        });
        
        test('should evaluate range condition correctly', async () => {
            const conditionId = alertSystem.addCondition({
                name: 'Temperature Range',
                type: ALERT_TYPES.RANGE,
                pidId: 'COOLANT_TEMP',
                range: { min: 70, max: 105 },
                severity: SEVERITY_LEVELS.WARNING
            });
            
            const condition = alertSystem.conditions.get(conditionId);
            
            // Test within range
            mockDataSource.setPidValue('COOLANT_TEMP', 85);
            let data = await mockDataSource.getCurrentData();
            expect(condition.evaluate(data)).toBe(false);
            
            // Test below range
            mockDataSource.setPidValue('COOLANT_TEMP', 60);
            data = await mockDataSource.getCurrentData();
            expect(condition.evaluate(data)).toBe(true);
            
            // Test above range
            mockDataSource.setPidValue('COOLANT_TEMP', 110);
            data = await mockDataSource.getCurrentData();
            expect(condition.evaluate(data)).toBe(true);
        });
        
        test('should evaluate rate of change condition correctly', async () => {
            const conditionId = alertSystem.addCondition({
                name: 'RPM Rate Change',
                type: ALERT_TYPES.RATE_OF_CHANGE,
                pidId: 'ENGINE_RPM',
                rateThreshold: 500, // 500 RPM per second
                rateTimeWindow: 1000, // 1 second window
                severity: SEVERITY_LEVELS.WARNING
            });
            
            const condition = alertSystem.conditions.get(conditionId);
            
            // Initial value
            mockDataSource.setPidValue('ENGINE_RPM', 1000);
            let data = await mockDataSource.getCurrentData();
            condition.evaluate(data);
            
            // Wait a bit and set higher value
            await new Promise(resolve => setTimeout(resolve, 500));
            mockDataSource.setPidValue('ENGINE_RPM', 2000); // 1000 RPM change in ~0.5s = 2000 RPM/s
            data = await mockDataSource.getCurrentData();
            
            // Should trigger due to high rate of change
            expect(condition.evaluate(data)).toBe(true);
        });
        
        test('should handle duration requirement correctly', async () => {
            const conditionId = alertSystem.addCondition({
                name: 'High RPM with Duration',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'ENGINE_RPM',
                threshold: 1500,
                operator: '>',
                duration: 500, // Must persist for 500ms
                severity: SEVERITY_LEVELS.WARNING
            });
            
            const condition = alertSystem.conditions.get(conditionId);
            
            // Set value above threshold
            mockDataSource.setPidValue('ENGINE_RPM', 2000);
            const data = await mockDataSource.getCurrentData();
            
            // Should not trigger immediately
            expect(condition.evaluate(data)).toBe(false);
            expect(condition.status).toBe('active');
            
            // Wait for duration and evaluate again
            await new Promise(resolve => setTimeout(resolve, 600));
            expect(condition.evaluate(data)).toBe(true);
        });
        
        test('should respect cooldown period', async () => {
            const conditionId = alertSystem.addCondition({
                name: 'High RPM with Cooldown',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'ENGINE_RPM',
                threshold: 1500,
                operator: '>',
                cooldown: 1000, // 1 second cooldown
                severity: SEVERITY_LEVELS.WARNING
            });
            
            const condition = alertSystem.conditions.get(conditionId);
            
            // Set value above threshold and trigger
            mockDataSource.setPidValue('ENGINE_RPM', 2000);
            const data = await mockDataSource.getCurrentData();
            
            // First evaluation should trigger
            expect(condition.evaluate(data)).toBe(true);
            expect(condition.status).toBe('triggered');
            
            // Immediate second evaluation should not trigger (cooldown)
            expect(condition.evaluate(data)).toBe(false);
            expect(condition.status).toBe('cooldown');
            
            // Wait for cooldown and evaluate again
            await new Promise(resolve => setTimeout(resolve, 1100));
            expect(condition.evaluate(data)).toBe(true);
        });
    });

    describe('Alert Generation and Management', () => {
        let alertTriggeredSpy;
        
        beforeEach(() => {
            alertTriggeredSpy = jest.fn();
            alertSystem.on('alertTriggered', alertTriggeredSpy);
        });
        
        test('should generate alert when condition triggers', async () => {
            alertSystem.addCondition({
                name: 'High RPM',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'ENGINE_RPM',
                threshold: 1500,
                operator: '>',
                severity: SEVERITY_LEVELS.WARNING,
                message: 'RPM too high: {value}'
            });
            
            // Set high RPM value
            mockDataSource.setPidValue('ENGINE_RPM', 3000);
            
            // Start monitoring and wait for evaluation
            alertSystem.startMonitoring();
            await new Promise(resolve => setTimeout(resolve, 200));
            
            expect(alertTriggeredSpy).toHaveBeenCalled();
            
            const activeAlerts = alertSystem.getActiveAlerts();
            expect(activeAlerts).toHaveLength(1);
            expect(activeAlerts[0].message).toBe('RPM too high: 3000');
            expect(activeAlerts[0].severity).toBe(SEVERITY_LEVELS.WARNING);
        });
        
        test('should acknowledge alert correctly', async () => {
            alertSystem.addCondition({
                name: 'Test Alert',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'ENGINE_RPM',
                threshold: 1000,
                operator: '>',
                severity: SEVERITY_LEVELS.WARNING
            });
            
            mockDataSource.setPidValue('ENGINE_RPM', 2000);
            alertSystem.startMonitoring();
            await new Promise(resolve => setTimeout(resolve, 200));
            
            const activeAlerts = alertSystem.getActiveAlerts();
            expect(activeAlerts).toHaveLength(1);
            
            const alertId = activeAlerts[0].id;
            const acknowledged = alertSystem.acknowledgeAlert(alertId, 'testUser');
            
            expect(acknowledged).toBe(true);
            
            const updatedAlert = alertSystem.activeAlerts.get(alertId);
            expect(updatedAlert.status).toBe('acknowledged');
            expect(updatedAlert.acknowledgedBy).toBe('testUser');
        });
        
        test('should resolve alert correctly', async () => {
            alertSystem.addCondition({
                name: 'Test Alert',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'ENGINE_RPM',
                threshold: 1000,
                operator: '>',
                severity: SEVERITY_LEVELS.WARNING
            });
            
            mockDataSource.setPidValue('ENGINE_RPM', 2000);
            alertSystem.startMonitoring();
            await new Promise(resolve => setTimeout(resolve, 200));
            
            const activeAlerts = alertSystem.getActiveAlerts();
            expect(activeAlerts).toHaveLength(1);
            
            const alertId = activeAlerts[0].id;
            const resolved = alertSystem.resolveAlert(alertId);
            
            expect(resolved).toBe(true);
            expect(alertSystem.getActiveAlerts()).toHaveLength(0);
            
            const history = alertSystem.getAlertHistory(10);
            expect(history).toHaveLength(1);
            expect(history[0].status).toBe('resolved');
        });
        
        test('should handle max active alerts limit', async () => {
            // Create system with low limit
            const limitedSystem = new AdvancedAlertSystem({
                maxActiveAlerts: 2
            });
            
            limitedSystem.registerDataSource('obd', mockDataSource);
            
            // Add conditions that will trigger
            limitedSystem.addCondition({
                name: 'Alert 1',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'ENGINE_RPM',
                threshold: 500,
                operator: '>',
                severity: SEVERITY_LEVELS.WARNING
            });
            
            limitedSystem.addCondition({
                name: 'Alert 2',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'COOLANT_TEMP',
                threshold: 50,
                operator: '>',
                severity: SEVERITY_LEVELS.WARNING
            });
            
            limitedSystem.addCondition({
                name: 'Alert 3',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'FUEL_LEVEL',
                threshold: 0,
                operator: '>',
                severity: SEVERITY_LEVELS.WARNING
            });
            
            // Set values to trigger all conditions
            mockDataSource.setPidValue('ENGINE_RPM', 1000);
            mockDataSource.setPidValue('COOLANT_TEMP', 100);
            mockDataSource.setPidValue('FUEL_LEVEL', 50);
            
            limitedSystem.startMonitoring();
            await new Promise(resolve => setTimeout(resolve, 300));
            
            // Should only have 2 active alerts (limit)
            const activeAlerts = limitedSystem.getActiveAlerts();
            expect(activeAlerts.length).toBeLessThanOrEqual(2);
            
            limitedSystem.destroy();
        });
    });

    describe('Notification System', () => {
        let notificationManager;
        let notificationDeliveredSpy;
        
        beforeEach(() => {
            notificationManager = new NotificationManager({
                maxRetries: 2,
                retryDelay: 100,
                enableAudio: true,
                enableDesktop: true
            });
            
            notificationDeliveredSpy = jest.fn();
            notificationManager.on('notificationDelivered', notificationDeliveredSpy);
        });
        
        afterEach(() => {
            notificationManager.removeAllListeners();
        });
        
        test('should send visual notification correctly', async () => {
            const alert = new Alert({
                name: 'Test Alert',
                severity: SEVERITY_LEVELS.WARNING,
                message: 'Test message',
                currentValue: 100
            });
            
            const recipients = [
                { type: NOTIFICATION_TYPES.VISUAL, position: 'top-right', duration: 1000 }
            ];
            
            await notificationManager.sendNotification(alert, recipients);
            
            // Wait for delivery
            await new Promise(resolve => setTimeout(resolve, 200));
            
            expect(notificationDeliveredSpy).toHaveBeenCalled();
        });
        
        test('should handle notification retry logic', async () => {
            // Mock a failing notification type
            const originalSendVisual = notificationManager.sendVisualNotification.bind(notificationManager);
            let attemptCount = 0;
            
            notificationManager.sendVisualNotification = async function() {
                attemptCount++;
                if (attemptCount < 3) {
                    throw new Error('Simulated failure');
                }
                return originalSendVisual.apply(this, arguments);
            };
            
            const alert = new Alert({
                name: 'Test Alert',
                severity: SEVERITY_LEVELS.WARNING,
                message: 'Test message'
            });
            
            const recipients = [
                { type: NOTIFICATION_TYPES.VISUAL }
            ];
            
            await notificationManager.sendNotification(alert, recipients);
            
            // Wait for retries
            await new Promise(resolve => setTimeout(resolve, 500));
            
            expect(attemptCount).toBe(3); // Initial + 2 retries
            expect(notificationDeliveredSpy).toHaveBeenCalled();
        });
        
        test('should add custom notification template', () => {
            const customTemplate = {
                title: 'Custom Alert: {severity}',
                body: 'Custom message: {message}',
                icon: 'custom-icon.png'
            };
            
            notificationManager.addTemplate('custom', customTemplate);
            
            expect(notificationManager.templates.has('custom')).toBe(true);
            expect(notificationManager.templates.get('custom')).toEqual(customTemplate);
        });
    });

    describe('Alert System Integration', () => {
        test('should start and stop monitoring correctly', () => {
            expect(alertSystem.monitoringActive).toBe(false);
            
            alertSystem.startMonitoring();
            expect(alertSystem.monitoringActive).toBe(true);
            expect(alertSystem.evaluationTimer).toBeDefined();
            
            alertSystem.stopMonitoring();
            expect(alertSystem.monitoringActive).toBe(false);
            expect(alertSystem.evaluationTimer).toBeNull();
        });
        
        test('should collect data from multiple sources', async () => {
            const secondSource = new MockDataSource({
                sensors: {
                    PRESSURE: { value: 30, timestamp: Date.now() }
                }
            });
            
            alertSystem.registerDataSource('sensors', secondSource);
            
            const data = await alertSystem.collectCurrentData();
            
            expect(data.obd).toBeDefined();
            expect(data.sensors).toBeDefined();
            expect(data.pids).toBeDefined();
            expect(data.pids.ENGINE_RPM).toBeDefined();
            expect(data.sensors.PRESSURE).toBeDefined();
        });
        
        test('should export and import configuration', () => {
            // Add some conditions
            alertSystem.addCondition({
                name: 'Test Condition 1',
                type: ALERT_TYPES.THRESHOLD,
                threshold: 100,
                severity: SEVERITY_LEVELS.WARNING
            });
            
            alertSystem.addCondition({
                name: 'Test Condition 2',
                type: ALERT_TYPES.RANGE,
                range: { min: 50, max: 150 },
                severity: SEVERITY_LEVELS.CRITICAL
            });
            
            // Export configuration
            const config = alertSystem.exportConfiguration();
            
            expect(config.version).toBeDefined();
            expect(config.conditions).toHaveLength(2);
            expect(config.globalSettings).toBeDefined();
            expect(config.notificationSettings).toBeDefined();
            
            // Clear and import
            alertSystem.reset();
            expect(alertSystem.conditions.size).toBe(0);
            
            alertSystem.importConfiguration(config);
            expect(alertSystem.conditions.size).toBe(2);
            
            const conditions = Array.from(alertSystem.conditions.values());
            expect(conditions[0].name).toBe('Test Condition 1');
            expect(conditions[1].name).toBe('Test Condition 2');
        });
        
        test('should generate statistics correctly', () => {
            alertSystem.addCondition({
                name: 'Test 1',
                enabled: true,
                type: ALERT_TYPES.THRESHOLD
            });
            
            alertSystem.addCondition({
                name: 'Test 2',
                enabled: false,
                type: ALERT_TYPES.RANGE
            });
            
            // Simulate some statistics
            alertSystem.statistics.totalAlertsGenerated = 10;
            alertSystem.statistics.severityBreakdown.warning = 5;
            alertSystem.statistics.severityBreakdown.critical = 3;
            alertSystem.statistics.severityBreakdown.info = 2;
            
            const stats = alertSystem.getStatistics();
            
            expect(stats.conditionsCount).toBe(2);
            expect(stats.enabledConditionsCount).toBe(1);
            expect(stats.totalAlertsGenerated).toBe(10);
            expect(stats.severityBreakdown.warning).toBe(5);
            expect(stats.severityBreakdown.critical).toBe(3);
            expect(stats.severityBreakdown.info).toBe(2);
        });
    });

    describe('Alert Dashboard Tests', () => {
        let dashboard;
        let container;
        let mockDocument;
        let mockWindow;
        
        beforeEach(() => {
            // Create fresh mock objects for each test
            mockDocument = createMockDocument();
            mockWindow = createMockWindow();
            
            // Mock global objects for dashboard
            global.document = mockDocument;
            global.window = mockWindow;
            
            container = new MockElement('div');
            container.id = 'alertDashboard';
            
            dashboard = new AlertDashboard(alertSystem, container);
        });
        
        afterEach(() => {
            if (dashboard) {
                dashboard.destroy();
            }
            delete global.document;
            delete global.window;
        });
        
        test('should initialize dashboard correctly', () => {
            dashboard.initialize();
            
            expect(container.className).toBe('alert-dashboard');
            expect(dashboard.components.toolbar).toBeDefined();
            expect(dashboard.components.sidebar).toBeDefined();
            expect(dashboard.components.mainContent).toBeDefined();
            expect(dashboard.components.statusBar).toBeDefined();
            expect(dashboard.isVisible).toBe(false);
        });
        
        test('should switch views correctly', () => {
            dashboard.initialize();
            
            expect(dashboard.activeView).toBe('overview');
            
            dashboard.switchView('conditions');
            expect(dashboard.activeView).toBe('conditions');
            
            dashboard.switchView('alerts');
            expect(dashboard.activeView).toBe('alerts');
        });
        
        test('should show and hide visual notifications', () => {
            dashboard.initialize();
            
            const notification = {
                id: 'test-alert-1',
                title: 'Test Alert',
                body: 'This is a test alert',
                severity: SEVERITY_LEVELS.WARNING,
                timestamp: Date.now(),
                duration: 1000
            };
            
            dashboard.showVisualNotification(notification);
            
            const notificationEl = dashboard.components.notifications.children[0];
            expect(notificationEl).toBeDefined();
            expect(notificationEl.className).toContain('visual-notification');
            expect(notificationEl.className).toContain('severity-warning');
        });
        
        test('should handle alert system events', async () => {
            dashboard.initialize();
            
            const updateCountersSpy = jest.spyOn(dashboard, 'updateCounters');
            const refreshSpy = jest.spyOn(dashboard, 'refresh');
            
            // Add condition and trigger alert
            alertSystem.addCondition({
                name: 'Test Alert',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'ENGINE_RPM',
                threshold: 1000,
                operator: '>',
                severity: SEVERITY_LEVELS.WARNING
            });
            
            mockDataSource.setPidValue('ENGINE_RPM', 2000);
            alertSystem.startMonitoring();
            
            await new Promise(resolve => setTimeout(resolve, 200));
            
            expect(updateCountersSpy).toHaveBeenCalled();
        });
        
        test('should handle keyboard shortcuts', () => {
            dashboard.initialize();
            
            const showConditionEditorSpy = jest.spyOn(dashboard, 'showConditionEditor');
            const refreshSpy = jest.spyOn(dashboard, 'refresh');
            
            // Test Ctrl+N for new condition
            dashboard.handleKeydown({
                ctrlKey: true,
                key: 'n',
                preventDefault: jest.fn()
            });
            
            expect(showConditionEditorSpy).toHaveBeenCalled();
            
            // Test Ctrl+R for refresh
            dashboard.handleKeydown({
                ctrlKey: true,
                key: 'r',
                preventDefault: jest.fn()
            });
            
            expect(refreshSpy).toHaveBeenCalled();
        });
        
        test('should export configuration correctly', () => {
            dashboard.initialize();
            
            // Mock URL and createElement for download
            global.URL = {
                createObjectURL: jest.fn(() => 'blob:mock-url'),
                revokeObjectURL: jest.fn()
            };
            
            global.Blob = class {
                constructor(content, options) {
                    this.content = content;
                    this.options = options;
                }
            };
            
            const mockA = new MockElement('a');
            mockA.click = jest.fn();
            mockDocument.createElement = jest.fn(() => mockA);
            
            dashboard.exportConfiguration();
            
            expect(global.URL.createObjectURL).toHaveBeenCalled();
            expect(mockA.click).toHaveBeenCalled();
            expect(global.URL.revokeObjectURL).toHaveBeenCalled();
        });
        
        test('should handle responsive design', () => {
            dashboard.initialize();
            
            // Test mobile breakpoint
            mockWindow.innerWidth = 600;
            dashboard.handleResize();
            
            expect(container.classList.contains('mobile')).toBe(true);
            
            // Test desktop breakpoint
            mockWindow.innerWidth = 1200;
            dashboard.handleResize();
            
            expect(container.classList.contains('mobile')).toBe(false);
        });
    });

    describe('Performance and Edge Cases', () => {
        test('should handle rapid condition evaluations', async () => {
            alertSystem.addCondition({
                name: 'Rapid Test',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'ENGINE_RPM',
                threshold: 1000,
                operator: '>',
                severity: SEVERITY_LEVELS.INFO
            });
            
            alertSystem.startMonitoring();
            
            // Rapidly change values
            for (let i = 0; i < 100; i++) {
                mockDataSource.setPidValue('ENGINE_RPM', Math.random() * 5000);
                await new Promise(resolve => setTimeout(resolve, 10));
            }
            
            // Should handle without crashing
            const stats = alertSystem.getStatistics();
            expect(stats.totalConditionEvaluations).toBeGreaterThan(0);
            
            alertSystem.stopMonitoring();
        });
        
        test('should handle invalid data gracefully', async () => {
            const conditionId = alertSystem.addCondition({
                name: 'Test',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'INVALID_PID',
                threshold: 100,
                operator: '>',
                severity: SEVERITY_LEVELS.WARNING
            });
            
            const condition = alertSystem.conditions.get(conditionId);
            
            // Test with null data
            expect(condition.evaluate(null)).toBe(false);
            
            // Test with undefined value
            expect(condition.evaluate({})).toBe(false);
            
            // Test with invalid structure
            expect(condition.evaluate({ invalid: 'data' })).toBe(false);
        });
        
        test('should handle memory limits with large alert history', async () => {
            const system = new AdvancedAlertSystem({
                alertHistorySize: 5 // Small limit for testing
            });
            
            const mockSource = new MockDataSource({
                pids: { TEST: { value: 100 } }
            });
            
            system.registerDataSource('test', mockSource);
            
            system.addCondition({
                name: 'Test',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'TEST',
                threshold: 50,
                operator: '>',
                severity: SEVERITY_LEVELS.INFO,
                cooldown: 0 // No cooldown for rapid testing
            });
            
            system.startMonitoring();
            
            // Generate many alerts
            for (let i = 0; i < 10; i++) {
                mockSource.setPidValue('TEST', 200);
                await new Promise(resolve => setTimeout(resolve, 50));
                mockSource.setPidValue('TEST', 0);
                await new Promise(resolve => setTimeout(resolve, 50));
            }
            
            const history = system.getAlertHistory();
            expect(history.length).toBeLessThanOrEqual(5);
            
            system.destroy();
        });
        
        test('should handle concurrent alert operations', async () => {
            alertSystem.addCondition({
                name: 'Concurrent Test',
                type: ALERT_TYPES.THRESHOLD,
                pidId: 'ENGINE_RPM',
                threshold: 1000,
                operator: '>',
                severity: SEVERITY_LEVELS.WARNING
            });
            
            mockDataSource.setPidValue('ENGINE_RPM', 2000);
            alertSystem.startMonitoring();
            
            // Wait for alert generation
            await new Promise(resolve => setTimeout(resolve, 200));
            
            const activeAlerts = alertSystem.getActiveAlerts();
            expect(activeAlerts.length).toBeGreaterThan(0);
            
            const alertId = activeAlerts[0].id;
            
            // Perform concurrent operations
            const operations = [
                alertSystem.acknowledgeAlert(alertId, 'user1'),
                alertSystem.resolveAlert(alertId),
                alertSystem.acknowledgeAlert(alertId, 'user2')
            ];
            
            const results = await Promise.allSettled(operations);
            
            // At least one operation should succeed
            expect(results.some(result => result.status === 'fulfilled' && result.value === true)).toBe(true);
        });
    });
});

console.log('Advanced Alert System Test Suite loaded successfully');