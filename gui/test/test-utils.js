// Test utilities and helpers
const fs = require('fs');
const path = require('path');

/**
 * Create a mock DOM element with basic functionality
 */
function createMockElement(tagName = 'div', id = null) {
  const element = document.createElement(tagName);
  if (id) element.id = id;
  
  // Add common properties that tests might need
  element.style = {};
  element.dataset = {};
  element.classList = {
    add: jest.fn(),
    remove: jest.fn(),
    contains: jest.fn().mockReturnValue(false),
    toggle: jest.fn()
  };
  
  return element;
}

/**
 * Create a complete mock configuration object
 */
function createMockConfig(overrides = {}) {
  const defaultConfig = {
    version: '1.1',
    description: 'Test Configuration',
    vehicle: {
      make: 'Toyota',
      model: 'Camry',
      years: '2006-2015',
      protocol: 'Generic'
    },
    hardware: {
      platform: 'Arduino Mega 2560',
      alternatives: []
    },
    gauges: {
      speedometer: {
        name: 'Speedometer',
        pid: '010D',
        unit: 'mph',
        minValue: 0,
        maxValue: 160,
        pins: { a1: 2, a2: 3, b1: 4, b2: 5 },
        enabled: true
      }
    },
    obd: {
      rxPin: 2,
      txPin: 3,
      baudRate: 9600,
      timeout: 3000
    },
    stepper: {
      type: 'X27',
      stepsPerRevolution: 945,
      maxAngle: 315,
      speed: 100
    },
    display: {
      smoothMovement: true,
      selfTestOnStartup: true
    },
    illumination: {
      enabled: true,
      illuminatorPin: 'A0',
      rgbPins: { red: 44, green: 45, blue: 46 },
      defaultColor: { red: 255, green: 255, blue: 255 }
    }
  };

  return { ...defaultConfig, ...overrides };
}

/**
 * Setup DOM elements that the GUI expects
 */
function setupMockDOM() {
  // Clear existing DOM
  document.body.innerHTML = '';

  // Create essential elements
  const elements = [
    { id: 'open-config-btn', tag: 'button' },
    { id: 'save-config-btn', tag: 'button' },
    { id: 'save-as-config-btn', tag: 'button' },
    { id: 'load-defaults-btn', tag: 'button' },
    { id: 'discard-changes-btn', tag: 'button' },
    { id: 'validate-config', tag: 'button' },
    { id: 'update-controller', tag: 'button' },
    { id: 'rgb-red', tag: 'input', props: { type: 'range', value: '0', min: 0, max: 255 } },
    { id: 'rgb-green', tag: 'input', props: { type: 'range', value: '0', min: 0, max: 255 } },
    { id: 'rgb-blue', tag: 'input', props: { type: 'range', value: '0', min: 0, max: 255 } },
    { id: 'rgb-red-value', tag: 'input', props: { type: 'number', value: '0' } },
    { id: 'rgb-green-value', tag: 'input', props: { type: 'number', value: '0' } },
    { id: 'rgb-blue-value', tag: 'input', props: { type: 'number', value: '0' } },
    { id: 'color-preview', tag: 'div' },
    { id: 'unsaved-indicator', tag: 'div', props: { className: 'hidden' } },
    { id: 'dashboard', tag: 'div', props: { className: 'config-section' } },
    { id: 'settings', tag: 'div', props: { className: 'config-section' } },
    { id: 'live-data', tag: 'div', props: { className: 'config-section' } }
  ];

  elements.forEach(({ id, tag, props = {} }) => {
    const element = document.createElement(tag);
    element.id = id;
    Object.assign(element, props);
    document.body.appendChild(element);
  });

  // Create navigation links
  ['dashboard', 'settings', 'live-data'].forEach(section => {
    const navLink = document.createElement('a');
    navLink.className = 'nav-link';
    navLink.dataset.section = section;
    navLink.href = '#';
    document.body.appendChild(navLink);
  });

  // Create preset buttons container
  const presetContainer = document.createElement('div');
  presetContainer.className = 'preset-buttons';
  
  const presetColors = [
    '255,255,255', // White
    '255,0,0',     // Red
    '0,255,0',     // Green
    '0,0,255',     // Blue
    '255,255,0',   // Yellow
    '255,0,255',   // Magenta
    '0,255,255'    // Cyan
  ];

  presetColors.forEach(color => {
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.dataset.color = color;
    presetContainer.appendChild(btn);
  });

  document.body.appendChild(presetContainer);
}

/**
 * Validate a configuration object structure
 */
function validateConfigStructure(config) {
  const errors = [];
  
  // Check required top-level fields
  const requiredFields = ['version', 'description', 'gauges'];
  requiredFields.forEach(field => {
    if (!config.hasOwnProperty(field)) {
      errors.push(`Missing required field: ${field}`);
    }
  });

  // Validate version format
  if (config.version && !/^\d+\.\d+$/.test(config.version)) {
    errors.push('Invalid version format. Expected X.Y');
  }

  // Validate gauges
  if (config.gauges) {
    Object.entries(config.gauges).forEach(([gaugeName, gauge]) => {
      const requiredGaugeFields = ['name', 'pid', 'unit', 'minValue', 'maxValue'];
      requiredGaugeFields.forEach(field => {
        if (!gauge.hasOwnProperty(field)) {
          errors.push(`Gauge ${gaugeName} missing required field: ${field}`);
        }
      });

      // Validate PID format
      if (gauge.pid && !/^[0-9A-F]{4}$/i.test(gauge.pid)) {
        errors.push(`Gauge ${gaugeName} has invalid PID format: ${gauge.pid}`);
      }

      // Validate value range
      if (gauge.minValue >= gauge.maxValue) {
        errors.push(`Gauge ${gaugeName} has invalid value range`);
      }
    });
  }

  return errors;
}

/**
 * Create a mock IPC renderer for testing
 */
function createMockIpcRenderer() {
  return {
    invoke: jest.fn(),
    on: jest.fn(),
    send: jest.fn(),
    removeAllListeners: jest.fn()
  };
}

/**
 * Create a mock file system for testing
 */
function createMockFileSystem() {
  const mockFiles = new Map();
  
  return {
    readFileSync: jest.fn((filePath) => {
      if (mockFiles.has(filePath)) {
        return mockFiles.get(filePath);
      }
      throw new Error(`File not found: ${filePath}`);
    }),
    writeFileSync: jest.fn((filePath, content) => {
      mockFiles.set(filePath, content);
    }),
    existsSync: jest.fn((filePath) => {
      return mockFiles.has(filePath);
    }),
    setMockFile: (filePath, content) => {
      mockFiles.set(filePath, content);
    },
    clearMockFiles: () => {
      mockFiles.clear();
    }
  };
}

/**
 * Wait for next tick (useful for async operations)
 */
function waitForNextTick() {
  return new Promise(resolve => process.nextTick(resolve));
}

/**
 * Wait for specified time (useful for testing timers)
 */
function waitFor(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = {
  createMockElement,
  createMockConfig,
  setupMockDOM,
  validateConfigStructure,
  createMockIpcRenderer,
  createMockFileSystem,
  waitForNextTick,
  waitFor
};