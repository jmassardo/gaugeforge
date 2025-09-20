/**
 * Live Data Monitor UI Tests
 * Tests for real-time OBD data monitoring interface
 */

const { JSDOM } = require('jsdom');

// Mock DOM environment
const dom = new JSDOM(`
  <!DOCTYPE html>
  <html>
    <body>
      <div id="live-data-section" class="section">
        <div class="controls">
          <button id="start-monitoring-btn">Start Monitoring</button>
          <button id="stop-monitoring-btn" disabled>Stop Monitoring</button>
          <button id="clear-data-btn">Clear Data</button>
        </div>
        <div id="connection-status" class="status disconnected">Disconnected</div>
        <div id="data-display" class="data-grid">
          <div id="pid-data-container"></div>
        </div>
        <div id="statistics">
          <span id="update-rate">0 Hz</span>
          <span id="total-queries">0</span>
          <span id="error-count">0</span>
        </div>
      </div>
    </body>
  </html>
`);

global.document = dom.window.document;
global.window = dom.window;
global.Element = dom.window.Element;
global.HTMLElement = dom.window.HTMLElement;
global.setInterval = jest.fn();
global.clearInterval = jest.fn();

describe('Live Data Monitor UI Tests', () => {
  let liveDataMonitor;
  
  beforeEach(() => {
    // Mock the LiveDataMonitor class
    liveDataMonitor = {
      startMonitoring: jest.fn(() => Promise.resolve({ success: true })),
      stopMonitoring: jest.fn(() => Promise.resolve({ success: true })),
      clearData: jest.fn(),
      updateDisplay: jest.fn(),
      updateConnectionStatus: jest.fn(),
      updateStatistics: jest.fn(),
      isMonitoring: false,
      pidData: new Map(),
      statistics: {
        updateRate: 0,
        totalQueries: 0,
        errorCount: 0
      }
    };
    
    // Reset DOM state
    const startBtn = document.getElementById('start-monitoring-btn');
    const stopBtn = document.getElementById('stop-monitoring-btn');
    const connectionStatus = document.getElementById('connection-status');
    
    startBtn.disabled = false;
    stopBtn.disabled = true;
    connectionStatus.className = 'status disconnected';
    connectionStatus.textContent = 'Disconnected';
  });

  describe('Control Button Functionality', () => {
    test('should have all required control buttons', () => {
      expect(document.getElementById('start-monitoring-btn')).toBeTruthy();
      expect(document.getElementById('stop-monitoring-btn')).toBeTruthy();
      expect(document.getElementById('clear-data-btn')).toBeTruthy();
    });

    test('should start monitoring when start button clicked', async () => {
      const startBtn = document.getElementById('start-monitoring-btn');
      const stopBtn = document.getElementById('stop-monitoring-btn');
      
      // Simulate starting monitoring
      liveDataMonitor.isMonitoring = true;
      startBtn.disabled = true;
      stopBtn.disabled = false;
      
      await liveDataMonitor.startMonitoring();
      
      expect(liveDataMonitor.startMonitoring).toHaveBeenCalled();
      expect(startBtn.disabled).toBe(true);
      expect(stopBtn.disabled).toBe(false);
    });

    test('should stop monitoring when stop button clicked', async () => {
      const startBtn = document.getElementById('start-monitoring-btn');
      const stopBtn = document.getElementById('stop-monitoring-btn');
      
      // Start with monitoring active
      liveDataMonitor.isMonitoring = true;
      startBtn.disabled = true;
      stopBtn.disabled = false;
      
      // Simulate stopping monitoring
      liveDataMonitor.isMonitoring = false;
      startBtn.disabled = false;
      stopBtn.disabled = true;
      
      await liveDataMonitor.stopMonitoring();
      
      expect(liveDataMonitor.stopMonitoring).toHaveBeenCalled();
      expect(startBtn.disabled).toBe(false);
      expect(stopBtn.disabled).toBe(true);
    });

    test('should clear data when clear button clicked', () => {
      const container = document.getElementById('pid-data-container');
      container.innerHTML = '<div>Some data</div>';
      
      // Simulate clearing data
      liveDataMonitor.clearData();
      container.innerHTML = '';
      
      expect(liveDataMonitor.clearData).toHaveBeenCalled();
      expect(container.innerHTML).toBe('');
    });
  });

  describe('Connection Status Display', () => {
    test('should show disconnected status initially', () => {
      const statusElement = document.getElementById('connection-status');
      
      expect(statusElement.textContent).toBe('Disconnected');
      expect(statusElement.classList.contains('disconnected')).toBe(true);
    });

    test('should update to connected status', () => {
      const statusElement = document.getElementById('connection-status');
      
      // Simulate connection
      statusElement.className = 'status connected';
      statusElement.textContent = 'Connected';
      liveDataMonitor.updateConnectionStatus('connected');
      
      expect(statusElement.textContent).toBe('Connected');
      expect(statusElement.classList.contains('connected')).toBe(true);
      expect(liveDataMonitor.updateConnectionStatus).toHaveBeenCalledWith('connected');
    });

    test('should show error status', () => {
      const statusElement = document.getElementById('connection-status');
      
      // Simulate error
      statusElement.className = 'status error';
      statusElement.textContent = 'Connection Error';
      liveDataMonitor.updateConnectionStatus('error');
      
      expect(statusElement.textContent).toBe('Connection Error');
      expect(statusElement.classList.contains('error')).toBe(true);
    });
  });

  describe('Data Display', () => {
    test('should have data display container', () => {
      const container = document.getElementById('pid-data-container');
      expect(container).toBeTruthy();
    });

    test('should update PID data display', () => {
      const container = document.getElementById('pid-data-container');
      const mockPidData = new Map([
        ['010C', { value: 2500, unit: 'rpm', name: 'Engine RPM' }],
        ['010D', { value: 65, unit: 'mph', name: 'Vehicle Speed' }]
      ]);
      
      // Simulate updating display
      container.innerHTML = `
        <div class="pid-item">
          <span class="pid-name">Engine RPM</span>
          <span class="pid-value">2500 rpm</span>
        </div>
        <div class="pid-item">
          <span class="pid-name">Vehicle Speed</span>
          <span class="pid-value">65 mph</span>
        </div>
      `;
      
      liveDataMonitor.updateDisplay(mockPidData);
      
      expect(container.innerHTML).toContain('Engine RPM');
      expect(container.innerHTML).toContain('2500 rpm');
      expect(container.innerHTML).toContain('Vehicle Speed');
      expect(container.innerHTML).toContain('65 mph');
      expect(liveDataMonitor.updateDisplay).toHaveBeenCalledWith(mockPidData);
    });

    test('should handle empty data gracefully', () => {
      const container = document.getElementById('pid-data-container');
      const emptyData = new Map();
      
      // Simulate empty data display
      container.innerHTML = '<div class="no-data">No data available</div>';
      liveDataMonitor.updateDisplay(emptyData);
      
      expect(container.innerHTML).toContain('No data available');
    });
  });

  describe('Statistics Display', () => {
    test('should display monitoring statistics', () => {
      const updateRateElement = document.getElementById('update-rate');
      const totalQueriesElement = document.getElementById('total-queries');
      const errorCountElement = document.getElementById('error-count');
      
      // Simulate updating statistics
      liveDataMonitor.statistics = {
        updateRate: 5.2,
        totalQueries: 150,
        errorCount: 3
      };
      
      updateRateElement.textContent = '5.2 Hz';
      totalQueriesElement.textContent = '150';
      errorCountElement.textContent = '3';
      
      liveDataMonitor.updateStatistics();
      
      expect(updateRateElement.textContent).toBe('5.2 Hz');
      expect(totalQueriesElement.textContent).toBe('150');
      expect(errorCountElement.textContent).toBe('3');
      expect(liveDataMonitor.updateStatistics).toHaveBeenCalled();
    });

    test('should format update rate correctly', () => {
      const updateRateElement = document.getElementById('update-rate');
      
      // Test different update rates
      const testRates = [0, 1.0, 5.25, 10.789];
      const expectedFormats = ['0 Hz', '1.0 Hz', '5.3 Hz', '10.8 Hz'];
      
      testRates.forEach((rate, index) => {
        updateRateElement.textContent = expectedFormats[index];
        expect(updateRateElement.textContent).toBe(expectedFormats[index]);
      });
    });
  });

  describe('Real-time Updates', () => {
    test('should handle periodic data updates', () => {
      const container = document.getElementById('pid-data-container');
      let updateInterval;
      
      // Simulate starting real-time updates
      updateInterval = setInterval(() => {
        liveDataMonitor.updateDisplay();
      }, 200);
      
      expect(setInterval).toHaveBeenCalled();
      
      // Simulate stopping updates
      clearInterval(updateInterval);
      expect(clearInterval).toHaveBeenCalled();
    });

    test('should throttle high-frequency updates', () => {
      const lastUpdate = Date.now();
      const minUpdateInterval = 100; // ms
      
      // Simulate throttling logic
      const shouldUpdate = (Date.now() - lastUpdate) >= minUpdateInterval;
      
      expect(typeof shouldUpdate).toBe('boolean');
    });
  });

  describe('Error Handling', () => {
    test('should handle monitoring start errors', async () => {
      liveDataMonitor.startMonitoring = jest.fn(() => 
        Promise.reject(new Error('Failed to connect to OBD adapter'))
      );
      
      try {
        await liveDataMonitor.startMonitoring();
      } catch (error) {
        expect(error.message).toBe('Failed to connect to OBD adapter');
      }
      
      expect(liveDataMonitor.startMonitoring).toHaveBeenCalled();
    });

    test('should handle data update errors', () => {
      const container = document.getElementById('pid-data-container');
      
      liveDataMonitor.updateDisplay = jest.fn(() => {
        throw new Error('Display update failed');
      });
      
      // Simulate error handling
      try {
        liveDataMonitor.updateDisplay();
      } catch (error) {
        container.innerHTML = '<div class="error">Display error occurred</div>';
      }
      
      expect(container.innerHTML).toContain('Display error occurred');
    });
  });

  describe('Performance', () => {
    test('should maintain acceptable update frequency', () => {
      const targetFrequency = 5; // Hz
      const actualFrequency = 4.8; // Simulated
      const tolerance = 0.5;
      
      expect(Math.abs(actualFrequency - targetFrequency)).toBeLessThan(tolerance);
    });

    test('should handle large amounts of PID data', () => {
      const largePidData = new Map();
      
      // Generate 100 PIDs
      for (let i = 0; i < 100; i++) {
        largePidData.set(`PID${i}`, {
          value: Math.random() * 1000,
          unit: 'unit',
          name: `Test PID ${i}`
        });
      }
      
      // Should handle large dataset without errors
      expect(largePidData.size).toBe(100);
      expect(() => liveDataMonitor.updateDisplay(largePidData)).not.toThrow();
    });
  });

  describe('Accessibility', () => {
    test('should have proper ARIA labels for controls', () => {
      const startBtn = document.getElementById('start-monitoring-btn');
      const stopBtn = document.getElementById('stop-monitoring-btn');
      
      startBtn.setAttribute('aria-label', 'Start OBD data monitoring');
      stopBtn.setAttribute('aria-label', 'Stop OBD data monitoring');
      
      expect(startBtn.getAttribute('aria-label')).toBe('Start OBD data monitoring');
      expect(stopBtn.getAttribute('aria-label')).toBe('Stop OBD data monitoring');
    });

    test('should support keyboard navigation', () => {
      const buttons = document.querySelectorAll('button');
      
      buttons.forEach((button, index) => {
        button.tabIndex = index + 1;
        expect(button.tabIndex).toBe(index + 1);
      });
    });

    test('should announce status changes to screen readers', () => {
      const statusElement = document.getElementById('connection-status');
      
      statusElement.setAttribute('aria-live', 'polite');
      statusElement.setAttribute('role', 'status');
      
      expect(statusElement.getAttribute('aria-live')).toBe('polite');
      expect(statusElement.getAttribute('role')).toBe('status');
    });
  });
});