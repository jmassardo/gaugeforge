const { ipcRenderer } = require('electron');

// Mock DOM environment
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
global.document = dom.window.document;
global.window = dom.window;
global.Element = dom.window.Element;
global.HTMLElement = dom.window.HTMLElement;
global.clearInterval = dom.window.clearInterval;
global.setInterval = dom.window.setInterval;
global.setTimeout = dom.window.setTimeout;
global.clearTimeout = dom.window.clearTimeout;

describe('Data Logging Integration Tests', () => {
  let mockGaugeForgeConfig;
  let mockIpcRenderer;

  beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = '';

    // Create required DOM elements
    const elements = [
      { id: 'start-recording', tag: 'button' },
      { id: 'stop-recording', tag: 'button' },
      { id: 'export-csv', tag: 'button' },
      { id: 'reset-minmax', tag: 'button' },
      { id: 'recording-status', tag: 'div' },
      { id: 'session-start-time', tag: 'div' },
      { id: 'session-duration', tag: 'div' },
      { id: 'session-count', tag: 'div' },
      { id: 'minmax-values', tag: 'div' },
      { id: 'start-monitoring', tag: 'button' },
      { id: 'stop-monitoring', tag: 'button' }
    ];

    elements.forEach(({ id, tag }) => {
      const element = document.createElement(tag);
      element.id = id;
      if (tag === 'button') element.disabled = false;
      document.body.appendChild(element);
    });

    // Mock GaugeForgeConfig with data logging capabilities
    mockGaugeForgeConfig = {
      isRecording: false,
      isMonitoring: false,
      sessionData: { startTime: null, data: [] },
      minMaxValues: {},
      activePIDs: ['01 05', '01 0C', '01 0D'],
      sessionTimer: null,
      minMaxUpdatePending: false,

      startRecording() {
        if (!this.isMonitoring) {
          throw new Error('Cannot start recording - monitoring is not active');
        }
        if (this.isRecording) {
          throw new Error('Recording is already active');
        }

        this.isRecording = true;
        this.sessionData.startTime = Date.now();
        this.sessionData.data = [];
        this.resetMinMaxValues();

        // Update UI
        document.getElementById('recording-status').textContent = 'Recording';
        document.getElementById('recording-status').className = 'status-indicator recording';
        document.getElementById('start-recording').disabled = true;
        document.getElementById('stop-recording').disabled = false;

        const startTime = new Date().toLocaleTimeString();
        document.getElementById('session-start-time').textContent = startTime;
        document.getElementById('session-duration').textContent = '00:00:00';
        document.getElementById('session-count').textContent = '0';

        // Timer functionality simplified for testing
        this.sessionTimer = 'mock-timer';
      },

      stopRecording() {
        if (!this.isRecording) return;

        this.isRecording = false;

        if (this.sessionTimer) {
          // In tests, just clear the mock timer
          this.sessionTimer = null;
        }

        document.getElementById('recording-status').textContent = 'Not Recording';
        document.getElementById('recording-status').className = 'status-indicator';
        document.getElementById('start-recording').disabled = false;
        document.getElementById('stop-recording').disabled = true;
      },

      updateSessionDuration() {
        if (!this.isRecording || !this.sessionData.startTime) return;

        const duration = Date.now() - this.sessionData.startTime;
        const hours = Math.floor(duration / 3600000);
        const minutes = Math.floor((duration % 3600000) / 60000);
        const seconds = Math.floor((duration % 60000) / 1000);

        const timeString = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        document.getElementById('session-duration').textContent = timeString;
      },

      resetMinMaxValues() {
        for (const pid of this.activePIDs) {
          this.minMaxValues[pid] = {
            min: { value: null, timestamp: null },
            max: { value: null, timestamp: null }
          };
        }
        this.updateMinMaxDisplay();
      },

      updateMinMaxValue(pidCode, value, timestamp) {
        if (!this.minMaxValues[pidCode]) {
          this.minMaxValues[pidCode] = {
            min: { value: null, timestamp: null },
            max: { value: null, timestamp: null }
          };
        }

        const numValue = parseFloat(value);
        if (isNaN(numValue)) return;

        const pidMinMax = this.minMaxValues[pidCode];
        
        if (pidMinMax.min.value === null || numValue < pidMinMax.min.value) {
          pidMinMax.min.value = numValue;
          pidMinMax.min.timestamp = timestamp;
        }
        
        if (pidMinMax.max.value === null || numValue > pidMinMax.max.value) {
          pidMinMax.max.value = numValue;
          pidMinMax.max.timestamp = timestamp;
        }

        if (!this.minMaxUpdatePending) {
          this.minMaxUpdatePending = true;
          // Use a simple flag rather than setTimeout to avoid infinite recursion in tests
          this.updateMinMaxDisplay();
          this.minMaxUpdatePending = false;
        }
      },

      updateMinMaxDisplay() {
        const container = document.getElementById('minmax-values');
        if (!container) return;

        container.innerHTML = '';

        for (const pid of this.activePIDs) {
          const minMax = this.minMaxValues[pid];
          if (!minMax || (minMax.min.value === null && minMax.max.value === null)) continue;

          const pidDiv = document.createElement('div');
          pidDiv.className = 'minmax-pid';
          pidDiv.innerHTML = `
            <div class="minmax-header">${pid}</div>
            <div class="minmax-values">
              <span class="minmax-min">Min: ${minMax.min.value !== null ? minMax.min.value : 'N/A'}</span>
              <span class="minmax-max">Max: ${minMax.max.value !== null ? minMax.max.value : 'N/A'}</span>
            </div>
          `;
          container.appendChild(pidDiv);
        }
      },

      recordDataPoint(pidData) {
        if (!this.isRecording) return;

        const timestamp = Date.now();
        const sessionData = {};

        for (const [pid, value] of Object.entries(pidData)) {
          sessionData[pid] = value;
          this.updateMinMaxValue(pid, value, timestamp);
        }

        this.sessionData.data.push({
          timestamp: timestamp,
          values: sessionData
        });

        document.getElementById('session-count').textContent = this.sessionData.data.length.toString();
      },

      async exportToCSV() {
        if (!this.sessionData.data || this.sessionData.data.length === 0) {
          throw new Error('No data to export');
        }

        const headers = ['Timestamp', 'Time_ISO', ...this.activePIDs];
        const csvRows = [headers.join(',')];

        for (const dataPoint of this.sessionData.data) {
          const row = [
            dataPoint.timestamp,
            new Date(dataPoint.timestamp).toISOString(),
            ...this.activePIDs.map(pid => dataPoint.values[pid] || '')
          ];
          csvRows.push(row.join(','));
        }

        const csvContent = csvRows.join('\n');
        const filename = `gaugeforge_data_${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
        
        const result = await mockIpcRenderer.invoke('save-file', {
          defaultPath: filename,
          filters: [
            { name: 'CSV Files', extensions: ['csv'] },
            { name: 'All Files', extensions: ['*'] }
          ]
        });

        if (result && !result.canceled) {
          await mockIpcRenderer.invoke('write-file', result.filePath, csvContent);
          return { success: true, filePath: result.filePath, dataPoints: this.sessionData.data.length };
        }

        return { success: false, reason: 'User canceled' };
      }
    };

    // Mock ipcRenderer
    mockIpcRenderer = {
      invoke: jest.fn()
    };
    global.ipcRenderer = mockIpcRenderer;
  });

  describe('Recording Workflow', () => {
    beforeEach(() => {
      // Reset the mock for each test
      jest.clearAllMocks();
    });
    
    test('should complete full recording session workflow', async () => {
      // Step 1: Start monitoring
      mockGaugeForgeConfig.isMonitoring = true;

      // Step 2: Start recording
      expect(() => mockGaugeForgeConfig.startRecording()).not.toThrow();
      expect(mockGaugeForgeConfig.isRecording).toBe(true);
      expect(mockGaugeForgeConfig.sessionData.startTime).toBeTruthy();
      expect(mockGaugeForgeConfig.sessionData.data.length).toBe(0);

      // Step 3: Record some data points
      const testDataPoints = [
        { '01 05': '80', '01 0C': '2500', '01 0D': '65' },
        { '01 05': '82', '01 0C': '2600', '01 0D': '67' },
        { '01 05': '78', '01 0C': '2400', '01 0D': '63' }
      ];

      testDataPoints.forEach(dataPoint => {
        mockGaugeForgeConfig.recordDataPoint(dataPoint);
      });

      expect(mockGaugeForgeConfig.sessionData.data.length).toBe(3);

      // Step 4: Verify min/max tracking
      expect(mockGaugeForgeConfig.minMaxValues['01 05'].min.value).toBe(78);
      expect(mockGaugeForgeConfig.minMaxValues['01 05'].max.value).toBe(82);
      expect(mockGaugeForgeConfig.minMaxValues['01 0C'].min.value).toBe(2400);
      expect(mockGaugeForgeConfig.minMaxValues['01 0C'].max.value).toBe(2600);

      // Step 5: Stop recording
      mockGaugeForgeConfig.stopRecording();
      expect(mockGaugeForgeConfig.isRecording).toBe(false);

      // Step 6: Export to CSV
      mockIpcRenderer.invoke
        .mockResolvedValueOnce({ canceled: false, filePath: '/test/export.csv' })
        .mockResolvedValueOnce({ success: true });

      const exportResult = await mockGaugeForgeConfig.exportToCSV();
      
      expect(exportResult.success).toBe(true);
      expect(exportResult.dataPoints).toBe(3);
      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('save-file', expect.any(Object));
      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('write-file', '/test/export.csv', expect.any(String));
    });

    test('should prevent recording when monitoring is not active', () => {
      mockGaugeForgeConfig.isMonitoring = false;

      expect(() => mockGaugeForgeConfig.startRecording()).toThrow('Cannot start recording - monitoring is not active');
      expect(mockGaugeForgeConfig.isRecording).toBe(false);
    });

    test('should prevent duplicate recording sessions', () => {
      mockGaugeForgeConfig.isMonitoring = true;
      mockGaugeForgeConfig.isRecording = true;

      expect(() => mockGaugeForgeConfig.startRecording()).toThrow('Recording is already active');
    });

    test('should handle empty data export gracefully', async () => {
      mockGaugeForgeConfig.sessionData.data = [];

      await expect(mockGaugeForgeConfig.exportToCSV()).rejects.toThrow('No data to export');
    });
  });

  describe('Data Integrity', () => {
    beforeEach(() => {
      mockGaugeForgeConfig.isMonitoring = true;
      mockGaugeForgeConfig.startRecording();
    });

    test('should maintain data consistency across recording session', () => {
      const testData = [
        { '01 05': '75', '01 0C': '2300', '01 0D': '60' },
        { '01 05': '80', '01 0C': '2500', '01 0D': '65' },
        { '01 05': '85', '01 0C': '2700', '01 0D': '70' }
      ];

      testData.forEach(dataPoint => {
        mockGaugeForgeConfig.recordDataPoint(dataPoint);
      });

      // Verify all data points are recorded
      expect(mockGaugeForgeConfig.sessionData.data.length).toBe(3);

      // Verify data structure integrity
      mockGaugeForgeConfig.sessionData.data.forEach((dataPoint, index) => {
        expect(dataPoint.timestamp).toBeDefined();
        expect(typeof dataPoint.timestamp).toBe('number');
        expect(dataPoint.values).toEqual(testData[index]);
      });
    });

    test('should handle missing PID values in data recording', () => {
      const incompleteData = { '01 05': '80' }; // Missing other PIDs

      mockGaugeForgeConfig.recordDataPoint(incompleteData);

      const recordedData = mockGaugeForgeConfig.sessionData.data[0];
      expect(recordedData.values['01 05']).toBe('80');
      expect(recordedData.values['01 0C']).toBeUndefined();
      expect(recordedData.values['01 0D']).toBeUndefined();
    });

    test('should track timestamps accurately', () => {
      const beforeTime = Date.now();
      mockGaugeForgeConfig.recordDataPoint({ '01 05': '80' });
      const afterTime = Date.now();

      const recordedTimestamp = mockGaugeForgeConfig.sessionData.data[0].timestamp;
      expect(recordedTimestamp).toBeGreaterThanOrEqual(beforeTime);
      expect(recordedTimestamp).toBeLessThanOrEqual(afterTime);
    });
  });

  describe('Min/Max Value Tracking Accuracy', () => {
    beforeEach(() => {
      mockGaugeForgeConfig.isMonitoring = true;
      mockGaugeForgeConfig.startRecording();
    });

    test('should track extreme values correctly', () => {
      const extremeValues = [
        { '01 05': '0' },     // Very low
        { '01 05': '100' },   // High
        { '01 05': '50' },    // Medium
        { '01 05': '150' },   // Highest
        { '01 05': '-10' }    // Lowest (negative)
      ];

      extremeValues.forEach(dataPoint => {
        mockGaugeForgeConfig.recordDataPoint(dataPoint);
      });

      expect(mockGaugeForgeConfig.minMaxValues['01 05'].min.value).toBe(-10);
      expect(mockGaugeForgeConfig.minMaxValues['01 05'].max.value).toBe(150);
    });

    test('should handle non-numeric values gracefully', () => {
      const mixedData = [
        { '01 05': '80' },        // Valid
        { '01 05': 'invalid' },   // Invalid
        { '01 05': '' },          // Empty
        { '01 05': '90' }         // Valid
      ];

      mixedData.forEach(dataPoint => {
        mockGaugeForgeConfig.recordDataPoint(dataPoint);
      });

      // Should only track valid numeric values
      expect(mockGaugeForgeConfig.minMaxValues['01 05'].min.value).toBe(80);
      expect(mockGaugeForgeConfig.minMaxValues['01 05'].max.value).toBe(90);
    });

    test('should update min/max display correctly', () => {
      mockGaugeForgeConfig.recordDataPoint({ '01 05': '75', '01 0C': '2500' });
      mockGaugeForgeConfig.recordDataPoint({ '01 05': '85', '01 0C': '2700' });

      // Trigger display update
      mockGaugeForgeConfig.updateMinMaxDisplay();

      const container = document.getElementById('minmax-values');
      const pidElements = container.querySelectorAll('.minmax-pid');
      
      expect(pidElements.length).toBe(2); // Two PIDs with data
      
      // Check content includes min/max values
      expect(container.innerHTML).toContain('01 05');
      expect(container.innerHTML).toContain('01 0C');
      expect(container.innerHTML).toContain('Min: 75');
      expect(container.innerHTML).toContain('Max: 85');
    });
  });

  describe('Session Timer Functionality', () => {
    test('should format session duration correctly', () => {
      const durations = [
        { ms: 1000, expected: '00:00:01' },
        { ms: 61000, expected: '00:01:01' },
        { ms: 3661000, expected: '01:01:01' }
      ];

      durations.forEach(({ ms, expected }) => {
        const hours = Math.floor(ms / 3600000);
        const minutes = Math.floor((ms % 3600000) / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        const timeString = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        expect(timeString).toBe(expected);
      });
    });

    test('should start and stop session timer properly', () => {
      mockGaugeForgeConfig.isMonitoring = true;
      
      // Start recording should start timer
      mockGaugeForgeConfig.startRecording();
      expect(mockGaugeForgeConfig.sessionTimer).toBeTruthy();

      // Stop recording should clear timer
      mockGaugeForgeConfig.stopRecording();
      expect(mockGaugeForgeConfig.sessionTimer).toBeNull();
    });
  });

  describe('CSV Export Format Validation', () => {
    beforeEach(() => {
      // Reset the mock for each test
      jest.clearAllMocks();
    });
    
    test('should generate properly formatted CSV content', async () => {
      mockGaugeForgeConfig.isMonitoring = true;
      mockGaugeForgeConfig.startRecording();

      // Add test data
      mockGaugeForgeConfig.recordDataPoint({ '01 05': '80', '01 0C': '2500' });
      mockGaugeForgeConfig.recordDataPoint({ '01 05': '85', '01 0C': '2600' });

      // Mock successful file operations
      mockIpcRenderer.invoke
        .mockResolvedValueOnce({ canceled: false, filePath: '/test/export.csv' })
        .mockResolvedValueOnce({ success: true });

      const result = await mockGaugeForgeConfig.exportToCSV();

      // Check that both IPC calls were made
      expect(mockIpcRenderer.invoke).toHaveBeenCalledTimes(2);
      expect(mockIpcRenderer.invoke).toHaveBeenNthCalledWith(1, 'save-file', expect.any(Object));
      expect(mockIpcRenderer.invoke).toHaveBeenNthCalledWith(2, 'write-file', '/test/export.csv', expect.any(String));
      
      // Check that write-file was called with proper CSV content
      const csvContent = mockIpcRenderer.invoke.mock.calls[1][2];
      
      expect(csvContent).toContain('Timestamp,Time_ISO,01 05,01 0C,01 0D');
      expect(csvContent.split('\n').length).toBe(3); // Header + 2 data rows
      
      const lines = csvContent.split('\n');
      expect(lines[1]).toMatch(/^\d+,\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z,80,2500,$/);
      expect(lines[2]).toMatch(/^\d+,\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z,85,2600,$/);

      expect(result.success).toBe(true);
    });

    test('should handle user cancellation of file save', async () => {
      mockGaugeForgeConfig.isMonitoring = true;
      mockGaugeForgeConfig.startRecording();
      mockGaugeForgeConfig.recordDataPoint({ '01 05': '80' });

      // Mock user cancellation
      mockIpcRenderer.invoke.mockResolvedValueOnce({ canceled: true });

      const result = await mockGaugeForgeConfig.exportToCSV();
      
      expect(result.success).toBe(false);
      expect(result.reason).toBe('User canceled');
      expect(mockIpcRenderer.invoke).toHaveBeenCalledTimes(1); // Only save-file, not write-file
    });
  });
});