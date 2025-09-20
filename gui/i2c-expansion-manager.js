/**
 * I2C Expansion Manager for GaugeForge
 * Phase 3.1 - Hardware Expansion Support
 * 
 * Manages MCP23017 I2C GPIO expanders to support 8+ gauge configurations.
 * Provides automatic pin allocation across expanders, GUI-based management,
 * and configuration persistence.
 */

const EventEmitter = require('events');

/**
 * MCP23017 I2C GPIO Expander Configuration
 */
class MCP23017Expander {
    constructor(address, config = {}) {
        this.address = address; // 7-bit I2C address (0x20-0x27)
        this.name = config.name || `Expander ${address.toString(16).toUpperCase()}`;
        this.description = config.description || '';
        
        // MCP23017 has 16 GPIO pins (Port A: GPA0-GPA7, Port B: GPB0-GPB7)
        this.totalPins = 16;
        this.availablePins = [...Array(16).keys()]; // 0-15
        this.usedPins = new Set();
        
        // Pin assignment tracking
        this.pinAssignments = {}; // { pinNumber: { gaugeId, pinType, usage } }
        
        // Hardware configuration
        this.isConnected = false;
        this.lastPingTime = null;
        this.connectionErrors = 0;
        
        // Expander settings
        this.pullUpEnabled = config.pullUpEnabled !== false; // Default true
        this.invertPolarity = config.invertPolarity || false;
        this.interruptEnabled = config.interruptEnabled || false;
        
        console.log(`MCP23017 Expander created: ${this.name} @ 0x${address.toString(16)}`);
    }

    /**
     * Assign pins to a gauge
     */
    assignPinsToGauge(gaugeId, pinCount = 4) {
        if (this.getAvailablePinCount() < pinCount) {
            throw new Error(`Insufficient available pins. Need ${pinCount}, have ${this.getAvailablePinCount()}`);
        }

        const assignedPins = [];
        const pinTypes = ['a1', 'a2', 'b1', 'b2'];
        
        for (let i = 0; i < pinCount && i < pinTypes.length; i++) {
            const availablePin = this.getNextAvailablePin();
            if (availablePin !== null) {
                this.usedPins.add(availablePin);
                this.pinAssignments[availablePin] = {
                    gaugeId,
                    pinType: pinTypes[i],
                    usage: 'stepper_motor',
                    assignedAt: Date.now()
                };
                assignedPins.push({
                    pin: availablePin,
                    type: pinTypes[i],
                    expanderAddress: this.address,
                    expanderPin: `EXP${this.address.toString(16).toUpperCase()}:${availablePin}`
                });
            }
        }

        console.log(`Assigned ${assignedPins.length} pins to gauge ${gaugeId} on expander 0x${this.address.toString(16)}`);
        return assignedPins;
    }

    /**
     * Release pins from a gauge
     */
    releasePinsFromGauge(gaugeId) {
        const releasedPins = [];
        
        for (const [pin, assignment] of Object.entries(this.pinAssignments)) {
            if (assignment.gaugeId === gaugeId) {
                this.usedPins.delete(parseInt(pin));
                delete this.pinAssignments[pin];
                releasedPins.push(parseInt(pin));
            }
        }

        console.log(`Released ${releasedPins.length} pins from gauge ${gaugeId} on expander 0x${this.address.toString(16)}`);
        return releasedPins;
    }

    /**
     * Get next available pin
     */
    getNextAvailablePin() {
        for (const pin of this.availablePins) {
            if (!this.usedPins.has(pin)) {
                return pin;
            }
        }
        return null;
    }

    /**
     * Get available pin count
     */
    getAvailablePinCount() {
        return this.totalPins - this.usedPins.size;
    }

    /**
     * Get expander status
     */
    getStatus() {
        return {
            address: this.address,
            name: this.name,
            totalPins: this.totalPins,
            usedPins: this.usedPins.size,
            availablePins: this.getAvailablePinCount(),
            isConnected: this.isConnected,
            pinAssignments: this.pinAssignments,
            lastPingTime: this.lastPingTime,
            connectionErrors: this.connectionErrors
        };
    }

    /**
     * Convert pin assignments to Arduino code format
     */
    generateArduinoCode() {
        let code = `// MCP23017 Expander @ 0x${this.address.toString(16).toUpperCase()}\n`;
        code += `#define MCP23017_ADDR_${this.address.toString(16).toUpperCase()} 0x${this.address.toString(16)}\n`;
        
        for (const [pin, assignment] of Object.entries(this.pinAssignments)) {
            const pinName = `${assignment.gaugeId.toUpperCase()}_${assignment.pinType.toUpperCase()}`;
            code += `#define ${pinName} ${pin} // Expander 0x${this.address.toString(16)}, Pin ${pin}\n`;
        }
        
        return code;
    }
}

/**
 * I2C Expansion Manager
 */
class I2CExpansionManager extends EventEmitter {
    constructor(config = {}) {
        super();
        
        this.expanders = new Map(); // address -> MCP23017Expander
        this.config = config;
        
        // I2C Bus configuration
        this.i2cBus = config.i2cBus || 1; // Default I2C bus (usually /dev/i2c-1)
        this.scanInterval = config.scanInterval || 30000; // 30 seconds
        this.maxExpanders = config.maxExpanders || 8; // Max 8 MCP23017 (0x20-0x27)
        
        // Auto-discovery settings
        this.autoDiscovery = config.autoDiscovery !== false;
        this.autoScanTimer = null;
        
        // Pin allocation strategy
        this.allocationStrategy = config.allocationStrategy || 'balanced'; // 'balanced' | 'sequential'
        
        console.log('I2C Expansion Manager initialized');
        
        if (this.autoDiscovery) {
            this.startAutoDiscovery();
        }
    }

    /**
     * Add an MCP23017 expander
     */
    addExpander(address, config = {}) {
        if (this.expanders.has(address)) {
            throw new Error(`Expander at address 0x${address.toString(16)} already exists`);
        }

        if (address < 0x20 || address > 0x27) {
            throw new Error(`Invalid MCP23017 address 0x${address.toString(16)}. Must be 0x20-0x27`);
        }

        const expander = new MCP23017Expander(address, config);
        this.expanders.set(address, expander);
        
        this.emit('expander-added', { address, expander: expander.getStatus() });
        console.log(`Added MCP23017 expander at 0x${address.toString(16)}`);
        
        return expander;
    }

    /**
     * Remove an expander
     */
    removeExpander(address) {
        const expander = this.expanders.get(address);
        if (!expander) {
            return false;
        }

        // Release all pin assignments
        for (const [pin, assignment] of Object.entries(expander.pinAssignments)) {
            this.emit('pin-released', { 
                expanderAddress: address, 
                pin: parseInt(pin), 
                gaugeId: assignment.gaugeId 
            });
        }

        this.expanders.delete(address);
        this.emit('expander-removed', { address });
        console.log(`Removed MCP23017 expander at 0x${address.toString(16)}`);
        
        return true;
    }

    /**
     * Auto-assign pins for a gauge across available expanders
     */
    assignPinsForGauge(gaugeId, pinCount = 4) {
        const assignments = [];
        let remainingPins = pinCount;

        // Sort expanders by available pins (balanced strategy)
        const sortedExpanders = Array.from(this.expanders.values())
            .filter(exp => exp.getAvailablePinCount() > 0)
            .sort((a, b) => {
                if (this.allocationStrategy === 'balanced') {
                    return b.getAvailablePinCount() - a.getAvailablePinCount();
                } else {
                    return a.address - b.address; // Sequential
                }
            });

        if (sortedExpanders.length === 0) {
            throw new Error('No expanders available for pin assignment');
        }

        // Try to assign all pins to a single expander if possible
        for (const expander of sortedExpanders) {
            if (expander.getAvailablePinCount() >= remainingPins) {
                const pins = expander.assignPinsToGauge(gaugeId, remainingPins);
                assignments.push(...pins);
                remainingPins = 0;
                break;
            }
        }

        // If couldn't fit in one expander, distribute across multiple
        if (remainingPins > 0) {
            for (const expander of sortedExpanders) {
                if (remainingPins <= 0) break;
                
                const availablePins = expander.getAvailablePinCount();
                const pinsToAssign = Math.min(remainingPins, availablePins);
                
                if (pinsToAssign > 0) {
                    const pins = expander.assignPinsToGauge(gaugeId, pinsToAssign);
                    assignments.push(...pins);
                    remainingPins -= pinsToAssign;
                }
            }
        }

        if (remainingPins > 0) {
            throw new Error(`Could not assign all ${pinCount} pins. ${remainingPins} pins remaining.`);
        }

        this.emit('pins-assigned', { gaugeId, assignments });
        console.log(`Assigned ${assignments.length} pins for gauge ${gaugeId} across ${new Set(assignments.map(a => a.expanderAddress)).size} expander(s)`);
        
        return assignments;
    }

    /**
     * Release pins for a gauge
     */
    releasePinsForGauge(gaugeId) {
        const releasedPins = [];
        
        for (const expander of this.expanders.values()) {
            const pins = expander.releasePinsFromGauge(gaugeId);
            if (pins.length > 0) {
                releasedPins.push({
                    expanderAddress: expander.address,
                    pins: pins
                });
            }
        }

        this.emit('pins-released', { gaugeId, releasedPins });
        console.log(`Released pins for gauge ${gaugeId} from ${releasedPins.length} expander(s)`);
        
        return releasedPins;
    }

    /**
     * Assign pins for any purpose (generic method)
     */
    assignPins(purpose, pinsRequired = 4, preferredExpander = null) {
        console.log(`Attempting to assign ${pinsRequired} pins for ${purpose}`);
        
        // If preferred expander specified, try it first
        if (preferredExpander && this.expanders.has(preferredExpander)) {
            const expander = this.expanders.get(preferredExpander);
            if (expander.getAvailablePinCount() >= pinsRequired) {
                const pins = expander.assignPinsToGauge(`${purpose}_${Date.now()}`, pinsRequired);
                if (pins.length === pinsRequired) {
                    console.log(`Assigned pins ${pins.join(', ')} on preferred expander ${preferredExpander}`);
                    return {
                        expander: preferredExpander,
                        pins: pins
                    };
                }
            }
        }

        // Find expander with enough available pins
        for (const [address, expander] of this.expanders) {
            if (expander.getAvailablePinCount() >= pinsRequired) {
                const pins = expander.assignPinsToGauge(`${purpose}_${Date.now()}`, pinsRequired);
                if (pins.length === pinsRequired) {
                    console.log(`Assigned pins ${pins.join(', ')} on expander ${address}`);
                    return {
                        expander: address,
                        pins: pins
                    };
                }
            }
        }

        console.warn(`Could not assign ${pinsRequired} pins for ${purpose} - insufficient available pins`);
        return null;
    }

    /**
     * Get total available pin count across all expanders
     */
    getTotalAvailablePins() {
        return Array.from(this.expanders.values())
            .reduce((total, exp) => total + exp.getAvailablePinCount(), 0);
    }

    /**
     * Get maximum gauge capacity
     */
    getMaxGaugeCapacity() {
        return Math.floor(this.getTotalAvailablePins() / 4); // 4 pins per gauge
    }

    /**
     * Get all expander statuses
     */
    getAllExpanderStatuses() {
        const statuses = [];
        
        for (const expander of this.expanders.values()) {
            statuses.push(expander.getStatus());
        }

        return {
            totalExpanders: this.expanders.size,
            totalPins: this.expanders.size * 16,
            availablePins: this.getTotalAvailablePins(),
            maxGauges: this.getMaxGaugeCapacity(),
            expanders: statuses
        };
    }

    /**
     * Start auto-discovery of expanders
     */
    startAutoDiscovery() {
        if (this.autoScanTimer) {
            clearInterval(this.autoScanTimer);
        }

        // Initial scan
        this.scanForExpanders();

        // Periodic scanning
        this.autoScanTimer = setInterval(() => {
            this.scanForExpanders();
        }, this.scanInterval);

        console.log('Started I2C auto-discovery');
    }

    /**
     * Stop auto-discovery
     */
    stopAutoDiscovery() {
        if (this.autoScanTimer) {
            clearInterval(this.autoScanTimer);
            this.autoScanTimer = null;
        }

        console.log('Stopped I2C auto-discovery');
    }

    /**
     * Scan for MCP23017 expanders on the I2C bus
     */
    async scanForExpanders() {
        console.log('Scanning for MCP23017 expanders...');
        
        // Scan standard MCP23017 addresses (0x20-0x27)
        for (let address = 0x20; address <= 0x27; address++) {
            try {
                const isPresent = await this.pingExpander(address);
                const exists = this.expanders.has(address);
                
                if (isPresent && !exists) {
                    // New expander detected
                    this.addExpander(address, {
                        name: `Auto-detected MCP23017 0x${address.toString(16).toUpperCase()}`,
                        description: 'Automatically discovered during I2C scan'
                    });
                } else if (!isPresent && exists) {
                    // Expander disappeared
                    this.expanders.get(address).isConnected = false;
                    this.expanders.get(address).connectionErrors++;
                    
                    this.emit('expander-disconnected', { address });
                    console.warn(`Expander at 0x${address.toString(16)} appears disconnected`);
                } else if (isPresent && exists) {
                    // Update connection status
                    this.expanders.get(address).isConnected = true;
                    this.expanders.get(address).lastPingTime = Date.now();
                }
                
            } catch (error) {
                console.error(`Error scanning address 0x${address.toString(16)}:`, error.message);
            }
        }
    }

    /**
     * Ping an expander to check if it's present
     */
    async pingExpander(address) {
        // This would normally use I2C communication
        // For now, simulate detection based on configuration
        
        // In a real implementation, this would:
        // 1. Try to read from the I2C device
        // 2. Check for MCP23017-specific registers
        // 3. Validate device ID if available
        
        return new Promise((resolve) => {
            // Simulate some expanders being present
            // In production, this would be actual I2C communication
            const simulatedPresentAddresses = [0x20, 0x21, 0x22]; // Simulate 3 expanders
            resolve(simulatedPresentAddresses.includes(address));
        });
    }

    /**
     * Generate Arduino code for all expanders
     */
    generateArduinoCode() {
        let code = '// I2C Expansion Configuration\n';
        code += '#include <Wire.h>\n';
        code += '#include <Adafruit_MCP23017.h>\n\n';

        // Create instances for each expander
        for (const expander of this.expanders.values()) {
            code += `Adafruit_MCP23017 mcp_${expander.address.toString(16)};\n`;
        }

        code += '\n// Expander initialization\n';
        code += 'void initializeExpanders() {\n';
        code += '  Wire.begin();\n\n';

        for (const expander of this.expanders.values()) {
            code += `  // Initialize MCP23017 at 0x${expander.address.toString(16)}\n`;
            code += `  mcp_${expander.address.toString(16)}.begin(0x${expander.address.toString(16)});\n`;
            
            // Configure pins as outputs for stepper control
            for (const [pin, assignment] of Object.entries(expander.pinAssignments)) {
                code += `  mcp_${expander.address.toString(16)}.pinMode(${pin}, OUTPUT); // ${assignment.gaugeId}_${assignment.pinType}\n`;
            }
            code += '\n';
        }

        code += '  Serial.println("I2C expanders initialized");\n';
        code += '}\n\n';

        // Generate pin control functions
        code += this.generatePinControlFunctions();

        return code;
    }

    /**
     * Generate pin control functions for Arduino
     */
    generatePinControlFunctions() {
        let code = '// Expander pin control functions\n';
        
        code += 'void setExpanderPin(uint8_t expanderAddr, uint8_t pin, uint8_t value) {\n';
        code += '  switch(expanderAddr) {\n';
        
        for (const expander of this.expanders.values()) {
            code += `    case 0x${expander.address.toString(16)}:\n`;
            code += `      mcp_${expander.address.toString(16)}.digitalWrite(pin, value);\n`;
            code += '      break;\n';
        }
        
        code += '    default:\n';
        code += '      Serial.print("Unknown expander address: 0x");\n';
        code += '      Serial.println(expanderAddr, HEX);\n';
        code += '      break;\n';
        code += '  }\n';
        code += '}\n\n';

        // Generate stepper step function with expander support
        code += 'void stepExpanderMotor(uint8_t expanderAddr, uint8_t pinA1, uint8_t pinA2, uint8_t pinB1, uint8_t pinB2, uint8_t step) {\n';
        code += '  // X27 step sequence\n';
        code += '  const uint8_t stepSequence[4][4] = {\n';
        code += '    {1, 0, 0, 1},\n';
        code += '    {1, 0, 1, 0},\n';
        code += '    {0, 1, 1, 0},\n';
        code += '    {0, 1, 0, 1}\n';
        code += '  };\n\n';
        code += '  uint8_t stepIndex = step % 4;\n';
        code += '  setExpanderPin(expanderAddr, pinA1, stepSequence[stepIndex][0]);\n';
        code += '  setExpanderPin(expanderAddr, pinA2, stepSequence[stepIndex][1]);\n';
        code += '  setExpanderPin(expanderAddr, pinB1, stepSequence[stepIndex][2]);\n';
        code += '  setExpanderPin(expanderAddr, pinB2, stepSequence[stepIndex][3]);\n';
        code += '}\n';

        return code;
    }

    /**
     * Export configuration for persistence
     */
    exportConfiguration() {
        const config = {
            version: '1.0',
            type: 'i2c-expansion-config',
            timestamp: Date.now(),
            i2cBus: this.i2cBus,
            allocationStrategy: this.allocationStrategy,
            autoDiscovery: this.autoDiscovery,
            expanders: {}
        };

        for (const [address, expander] of this.expanders) {
            config.expanders[`0x${address.toString(16)}`] = {
                address: address,
                name: expander.name,
                description: expander.description,
                pinAssignments: expander.pinAssignments,
                pullUpEnabled: expander.pullUpEnabled,
                invertPolarity: expander.invertPolarity,
                interruptEnabled: expander.interruptEnabled
            };
        }

        return config;
    }

    /**
     * Import configuration
     */
    importConfiguration(config) {
        // Clear existing expanders
        this.expanders.clear();

        // Import settings
        this.i2cBus = config.i2cBus || this.i2cBus;
        this.allocationStrategy = config.allocationStrategy || this.allocationStrategy;
        this.autoDiscovery = config.autoDiscovery !== false;

        // Import expanders
        for (const [addrStr, expanderConfig] of Object.entries(config.expanders)) {
            const address = parseInt(addrStr, 16);
            const expander = this.addExpander(address, {
                name: expanderConfig.name,
                description: expanderConfig.description,
                pullUpEnabled: expanderConfig.pullUpEnabled,
                invertPolarity: expanderConfig.invertPolarity,
                interruptEnabled: expanderConfig.interruptEnabled
            });

            // Restore pin assignments
            expander.pinAssignments = expanderConfig.pinAssignments || {};
            expander.usedPins = new Set(Object.keys(expanderConfig.pinAssignments || {}).map(p => parseInt(p)));
        }

        this.emit('configuration-imported', { expanderCount: this.expanders.size });
        console.log(`Imported I2C configuration with ${this.expanders.size} expanders`);
    }

    /**
     * Cleanup resources
     */
    destroy() {
        this.stopAutoDiscovery();
        this.expanders.clear();
        this.removeAllListeners();
        console.log('I2C Expansion Manager destroyed');
    }
}

module.exports = I2CExpansionManager;