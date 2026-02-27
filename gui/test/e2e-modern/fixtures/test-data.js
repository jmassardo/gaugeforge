/**
 * Test Fixtures for GaugeForge E2E Tests
 * Comprehensive test data for various scenarios
 */

const path = require('path');

// Vehicle configuration templates
const vehicleTemplates = {
  cobaltSS: {
    name: '2010 Chevrolet Cobalt SS',
    general: {
      projectName: 'Cobalt SS Track Build',
      arduinoBoard: 'mega',
      baudRate: '115200'
    },
    gauges: [
      {
        type: 'tachometer',
        pid: 'ENGINE_RPM',
        pins: [2, 3, 4, 5],
        range: { min: 0, max: 7000 },
        label: 'RPM x1000',
        position: { x: 100, y: 100 }
      },
      {
        type: 'speedometer',
        pid: 'VEHICLE_SPEED',
        pins: [6, 7, 8, 9],
        range: { min: 0, max: 160 },
        label: 'Speed MPH',
        position: { x: 250, y: 100 }
      },
      {
        type: 'temperature',
        pid: 'ENGINE_COOLANT_TEMP',
        pins: [10, 11, 12, 13],
        range: { min: 60, max: 120 },
        label: 'Coolant °C',
        position: { x: 400, y: 100 }
      },
      {
        type: 'pressure',
        pid: 'INTAKE_PRESSURE',
        pins: [14, 15, 16, 17],
        range: { min: 0, max: 30 },
        label: 'Boost PSI',
        position: { x: 100, y: 250 }
      }
    ],
    calculatedPids: [
      {
        name: 'Horsepower_Estimate',
        formula: '(ENGINE_RPM * INTAKE_PRESSURE * 0.5) / 100',
        unit: 'HP',
        description: 'Estimated horsepower based on RPM and boost'
      },
      {
        name: 'AFR_Target',
        formula: 'ENGINE_LOAD > 80 ? 11.5 : 14.7',
        unit: 'AFR',
        description: 'Target air/fuel ratio based on engine load'
      }
    ],
    obd: {
      connectionType: 'bluetooth',
      serialPort: 'auto',
      baudRate: '38400',
      protocol: 'CAN',
      timeout: 5000
    },
    alerts: [
      {
        name: 'High_Coolant_Temperature',
        condition: 'ENGINE_COOLANT_TEMP > 110',
        severity: 'critical',
        action: 'flash_red'
      },
      {
        name: 'Low_Oil_Pressure',
        condition: 'OIL_PRESSURE < 10',
        severity: 'critical',
        action: 'buzzer'
      }
    ]
  },

  goblinTrack: {
    name: 'DF Goblin Track Configuration',
    general: {
      projectName: 'Goblin Track Day Special',
      arduinoBoard: 'mega',
      baudRate: '115200'
    },
    gauges: [
      {
        type: 'tachometer',
        pid: 'ENGINE_RPM',
        pins: [2, 3, 4, 5],
        range: { min: 0, max: 8000 },
        label: 'RPM',
        position: { x: 150, y: 50 }
      },
      {
        type: 'speedometer',
        pid: 'VEHICLE_SPEED',
        pins: [6, 7, 8, 9],
        range: { min: 0, max: 200 },
        label: 'MPH',
        position: { x: 300, y: 50 }
      },
      {
        type: 'temperature',
        pid: 'ENGINE_COOLANT_TEMP',
        pins: [10, 11, 12, 13],
        range: { min: 70, max: 115 },
        label: 'Water Temp',
        position: { x: 450, y: 50 }
      },
      {
        type: 'temperature',
        pid: 'OIL_TEMPERATURE',
        pins: [14, 15, 16, 17],
        range: { min: 70, max: 130 },
        label: 'Oil Temp',
        position: { x: 150, y: 200 }
      },
      {
        type: 'pressure',
        pid: 'OIL_PRESSURE',
        pins: [18, 19, 20, 21],
        range: { min: 0, max: 80 },
        label: 'Oil Press PSI',
        position: { x: 300, y: 200 }
      },
      {
        type: 'fuel',
        pid: 'FUEL_LEVEL',
        pins: [22, 23, 24, 25],
        range: { min: 0, max: 100 },
        label: 'Fuel %',
        position: { x: 450, y: 200 }
      }
    ],
    calculatedPids: [
      {
        name: 'Lap_Timer',
        formula: 'VEHICLE_SPEED > 5 ? timer_start() : timer_stop()',
        unit: 'seconds',
        description: 'Basic lap timer based on vehicle movement'
      },
      {
        name: 'Performance_Index',
        formula: '(ENGINE_RPM / 1000) * (THROTTLE_POS / 100)',
        unit: 'PI',
        description: 'Performance index for driver feedback'
      }
    ],
    obd: {
      connectionType: 'bluetooth',
      baudRate: '38400',
      protocol: 'CAN',
      timeout: 3000
    }
  },

  educational: {
    name: 'Educational Demonstration Setup',
    general: {
      projectName: 'Automotive Technology Class',
      arduinoBoard: 'mega',
      baudRate: '9600'
    },
    gauges: [
      {
        type: 'tachometer',
        pid: 'ENGINE_RPM',
        pins: [2, 3, 4, 5],
        range: { min: 0, max: 6000 },
        label: 'Engine RPM',
        position: { x: 100, y: 100 }
      },
      {
        type: 'speedometer',
        pid: 'VEHICLE_SPEED',
        pins: [6, 7, 8, 9],
        range: { min: 0, max: 100 },
        label: 'Speed KPH',
        position: { x: 300, y: 100 }
      },
      {
        type: 'temperature',
        pid: 'ENGINE_COOLANT_TEMP',
        pins: [10, 11, 12, 13],
        range: { min: 40, max: 120 },
        label: 'Coolant Temp °C',
        position: { x: 500, y: 100 }
      }
    ],
    calculatedPids: [
      {
        name: 'Fuel_Economy',
        formula: 'VEHICLE_SPEED / (FUEL_FLOW_RATE * 100)',
        unit: 'L/100km',
        description: 'Real-time fuel economy calculation'
      }
    ],
    obd: {
      connectionType: 'simulator',
      protocol: 'demo',
      simulationSpeed: 'slow'
    },
    features: {
      demoMode: true,
      simulationData: true,
      educationalTooltips: true
    }
  },

  minimalist: {
    name: 'Arduino Nano Minimalist',
    general: {
      projectName: 'Basic Three Gauge Setup',
      arduinoBoard: 'nano',
      baudRate: '9600'
    },
    gauges: [
      {
        type: 'tachometer',
        pid: 'ENGINE_RPM',
        pins: [2, 3, 4, 5],
        range: { min: 0, max: 6500 },
        label: 'RPM'
      },
      {
        type: 'speedometer',
        pid: 'VEHICLE_SPEED',
        pins: [6, 7, 8, 9],
        range: { min: 0, max: 120 },
        label: 'KPH'
      },
      {
        type: 'fuel',
        pid: 'FUEL_LEVEL',
        pins: [10, 11, 12, 13],
        range: { min: 0, max: 100 },
        label: 'Fuel'
      }
    ],
    obd: {
      connectionType: 'serial',
      serialPort: 'COM1',
      baudRate: '38400',
      protocol: 'ISO9141'
    }
  }
};

// Mock OBD data for testing
const mockOBDData = {
  static: {
    ENGINE_RPM: 2500,
    VEHICLE_SPEED: 65,
    ENGINE_COOLANT_TEMP: 95,
    INTAKE_PRESSURE: 15,
    THROTTLE_POS: 45,
    FUEL_LEVEL: 75,
    OIL_TEMPERATURE: 85,
    OIL_PRESSURE: 35,
    ENGINE_LOAD: 60
  },
  
  dynamic: {
    idle: {
      ENGINE_RPM: [800, 820, 790, 810, 805],
      VEHICLE_SPEED: 0,
      ENGINE_COOLANT_TEMP: 88,
      THROTTLE_POS: 0
    },
    
    acceleration: {
      ENGINE_RPM: [800, 1500, 2500, 3500, 4500, 5500],
      VEHICLE_SPEED: [0, 10, 25, 45, 70, 95],
      ENGINE_COOLANT_TEMP: [88, 90, 92, 95, 98, 102],
      THROTTLE_POS: [0, 20, 40, 60, 80, 95]
    },
    
    highway: {
      ENGINE_RPM: 2200,
      VEHICLE_SPEED: [100, 102, 98, 101, 99, 103],
      ENGINE_COOLANT_TEMP: 92,
      THROTTLE_POS: 25
    },
    
    overheating: {
      ENGINE_RPM: 2000,
      VEHICLE_SPEED: 50,
      ENGINE_COOLANT_TEMP: [105, 108, 112, 115, 118, 120],
      OIL_TEMPERATURE: [120, 125, 130, 135],
      THROTTLE_POS: 20
    }
  }
};

// Error simulation data
const errorScenarios = {
  pinConflicts: [
    {
      description: 'Duplicate pin assignments',
      gauges: [
        { type: 'tachometer', pins: [2, 3, 4, 5] },
        { type: 'speedometer', pins: [2, 3, 4, 5] } // Conflict
      ]
    },
    {
      description: 'Invalid pin numbers for Arduino Nano',
      arduinoBoard: 'nano',
      gauges: [
        { type: 'tachometer', pins: [20, 21, 22, 23] } // Invalid for Nano
      ]
    }
  ],
  
  connectionFailures: {
    serialPortNotFound: {
      serialPort: 'COM99',
      expectedError: 'Serial port not found'
    },
    
    obdTimeout: {
      timeout: 1,
      expectedError: 'Connection timeout'
    },
    
    invalidBaudRate: {
      baudRate: '999999',
      expectedError: 'Invalid baud rate'
    }
  },
  
  corruptedConfigs: {
    malformedYaml: `
      general:
        projectName: "Test"
        arduinoBoard: mega
      gauges:
        - type: tachometer
          pins: [2, 3, 4 # Missing closing bracket
    `,
    
    invalidPinData: {
      general: { projectName: 'Test', arduinoBoard: 'mega' },
      gauges: [
        { type: 'tachometer', pins: ['a', 'b', 'c', 'd'] } // Non-numeric pins
      ]
    },
    
    missingRequiredFields: {
      general: { projectName: 'Test' }, // Missing arduinoBoard
      gauges: [
        { pins: [2, 3, 4, 5] } // Missing type
      ]
    }
  }
};

// Performance test scenarios
const performanceScenarios = {
  highFrequencyData: {
    updateRate: 10, // 10Hz
    duration: 30000, // 30 seconds
    pidCount: 15,
    gaugeCount: 8,
    expectedLatency: 50 // ms
  },
  
  largeConfiguration: {
    gaugeCount: 12, // Maximum for Arduino Mega
    pidCount: 50,
    calculatedPidCount: 10,
    alertCount: 20,
    expectedLoadTime: 3000 // ms
  },
  
  memoryStress: {
    configurationChanges: 100,
    dataUpdates: 10000,
    maxMemoryUsage: 200 * 1024 * 1024, // 200MB
    allowedMemoryGrowth: 0.1 // 10%
  }
};

// User journey test data
const userJourneys = {
  firstTimeUser: {
    persona: 'technical enthusiast',
    steps: [
      'launch application',
      'view welcome screen',
      'load default template',
      'customize project name',
      'add first gauge',
      'configure pins',
      'test configuration',
      'save project'
    ],
    expectedDuration: 300000, // 5 minutes
    successCriteria: [
      'no error messages',
      'configuration saved successfully',
      'gauge responds to test data'
    ]
  },
  
  powerUser: {
    persona: 'professional technician',
    steps: [
      'launch application',
      'create new project',
      'import vehicle template',
      'add multiple gauges',
      'create calculated PIDs',
      'configure alert system',
      'run hardware tests',
      'validate complete setup',
      'export configuration'
    ],
    expectedDuration: 900000, // 15 minutes
    successCriteria: [
      'all gauges configured correctly',
      'no pin conflicts',
      'calculated PIDs working',
      'hardware tests pass',
      'configuration exports successfully'
    ]
  },
  
  educator: {
    persona: 'automotive instructor',
    steps: [
      'launch application',
      'load educational template',
      'enable demonstration mode',
      'configure simulation data',
      'present to class',
      'modify parameters live',
      'show diagnostic features',
      'save class configuration'
    ],
    expectedDuration: 600000, // 10 minutes
    successCriteria: [
      'demo mode works smoothly',
      'simulation data responsive',
      'all features accessible',
      'no crashes during presentation'
    ]
  }
};

// Cross-platform test data
const platformTestData = {
  windows: {
    serialPorts: ['COM1', 'COM3', 'COM8'],
    pathSeparator: '\\',
    defaultConfigPath: 'C:\\Users\\test\\Documents\\GaugeForge\\config.yaml',
    expectedFeatures: ['window management', 'system tray', 'auto-updater']
  },
  
  macos: {
    serialPorts: ['/dev/tty.usbserial', '/dev/tty.Bluetooth'],
    pathSeparator: '/',
    defaultConfigPath: '/Users/test/Documents/GaugeForge/config.yaml',
    expectedFeatures: ['dock integration', 'retina support', 'spotlight integration']
  },
  
  linux: {
    serialPorts: ['/dev/ttyUSB0', '/dev/ttyACM0'],
    pathSeparator: '/',
    defaultConfigPath: '/home/test/Documents/GaugeForge/config.yaml',
    expectedFeatures: ['desktop integration', 'appimage support', 'package manager compatibility']
  }
};

// Accessibility test data
const accessibilityTestData = {
  keyboardNavigation: {
    expectedTabStops: [
      'file menu',
      'configuration sections',
      'form inputs',
      'buttons',
      'gauge controls'
    ],
    shortcuts: {
      'Ctrl+N': 'new configuration',
      'Ctrl+O': 'open configuration',
      'Ctrl+S': 'save configuration',
      'F5': 'refresh live data',
      'Escape': 'close dialogs'
    }
  },
  
  screenReader: {
    expectedLabels: [
      'gauge configuration section',
      'pin assignment input',
      'PID selection dropdown',
      'gauge range minimum input',
      'gauge range maximum input'
    ],
    expectedDescriptions: [
      'Configure gauge type and parameters',
      'Assign Arduino pins for gauge motor control',
      'Select OBD PID for gauge data source'
    ]
  },
  
  colorContrast: {
    minimumRatio: 4.5,
    testElements: [
      'button text on background',
      'form labels',
      'error messages',
      'navigation links',
      'gauge indicators'
    ]
  }
};

// Export all test fixtures
module.exports = {
  vehicleTemplates,
  mockOBDData,
  errorScenarios,
  performanceScenarios,
  userJourneys,
  platformTestData,
  accessibilityTestData,
  
  // Helper functions
  getRandomMockData: () => {
    const data = {};
    for (const [key, value] of Object.entries(mockOBDData.static)) {
      data[key] = Array.isArray(value) 
        ? value[Math.floor(Math.random() * value.length)]
        : value + (Math.random() - 0.5) * value * 0.1; // ±5% variation
    }
    return data;
  },
  
  generateTestConfiguration: (templateName, customizations = {}) => {
    const template = vehicleTemplates[templateName];
    if (!template) {
      throw new Error(`Unknown template: ${templateName}`);
    }
    
    return {
      ...template,
      ...customizations,
      general: { ...template.general, ...customizations.general },
      gauges: customizations.gauges || template.gauges,
      obd: { ...template.obd, ...customizations.obd }
    };
  },
  
  createPerformanceTestData: (scenario) => {
    const perfData = performanceScenarios[scenario];
    if (!perfData) {
      throw new Error(`Unknown performance scenario: ${scenario}`);
    }
    
    return {
      ...perfData,
      testData: Array(perfData.pidCount || 10).fill(null).map((_, i) => ({
        pid: `TEST_PID_${i}`,
        value: Math.random() * 100,
        timestamp: Date.now() + i * 100
      }))
    };
  }
};