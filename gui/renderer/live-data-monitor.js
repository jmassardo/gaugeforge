/**
 * GaugeForge Live Data Monitor JavaScript
 * Real-time display of OBD and calculated PID data
 * Uses secure IPC communication through preload bridge
 */

// Use secure IPC bridge - no direct electron imports in renderer process
class LiveDataMonitor {
  constructor() {
    this.isMonitoring = false;
    this.updateCount = 0;
    this.errorCount = 0;
    this.lastUpdate = null;
    
    this.obdData = {};
    this.calculatedData = {};
    
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.setupIpcListeners();
    this.updateUI();
    this.logMessage('info', 'Live Data Monitor initialized');
  }

  setupEventListeners() {
    document.getElementById('startBtn').addEventListener('click', () => this.startMonitoring());
    document.getElementById('stopBtn').addEventListener('click', () => this.stopMonitoring());
  }

  setupIpcListeners() {
    // Use secure IPC communication through preload bridge
    if (window.gaugeForgeAPI?.liveData) {
      try {
        // Listen for live data updates from main process
        if (window.gaugeForgeAPI.liveData.onUpdate) {
          window.gaugeForgeAPI.liveData.onUpdate((data) => {
            this.handleLiveDataUpdate(data);
          });
        }

        // Listen for live data errors
        if (window.gaugeForgeAPI.liveData.onError) {
          window.gaugeForgeAPI.liveData.onError((error) => {
            this.logMessage('error', `Live data error: ${error.error}`);
            this.errorCount++;
            this.updateStats();
          });
        }

        // Listen for calculated PID events
        if (window.gaugeForgeAPI.liveData.onCalculatedResults) {
          window.gaugeForgeAPI.liveData.onCalculatedResults((results) => {
            this.logMessage('info', `Calculated ${Object.keys(results.results).length} PIDs, ${Object.keys(results.errors).length} errors`);
          });
        }

        if (window.gaugeForgeAPI.liveData.onCalculatedPidAdded) {
          window.gaugeForgeAPI.liveData.onCalculatedPidAdded((details) => {
            this.logMessage('info', `Calculated PID added: ${details.name}`);
          });
        }

        if (window.gaugeForgeAPI.liveData.onCalculatedPidRemoved) {
          window.gaugeForgeAPI.liveData.onCalculatedPidRemoved((details) => {
            this.logMessage('info', `Calculated PID removed: ${details.id}`);
          });
        }
      } catch (error) {
        console.error('Failed to setup live data IPC listeners:', error);
      }
    } else {
      console.warn('Live data IPC API not available through secure bridge');
    }
  }

  async startMonitoring() {
    try {
      const updateInterval = parseInt(document.getElementById('updateInterval').value);
      
      this.logMessage('info', `Starting monitoring with ${updateInterval}ms update interval`);
      
      const config = {
        updateInterval: updateInterval,
        pids: ['05', '0C', '0D', '0F', '10', '11', '0B', '2F'] // Common PIDs
      };

      const result = await window.gaugeForgeAPI?.liveData?.startMonitoring(config) 
        || { success: false, error: 'Live data monitoring API not available' };
      
      if (result.success) {
        this.isMonitoring = true;
        this.updateUI();
        this.logMessage('info', `Monitoring started successfully. PIDs: ${result.pids.join(', ')}`);
      } else {
        this.logMessage('error', `Failed to start monitoring: ${result.error}`);
      }
      
    } catch (error) {
      this.logMessage('error', `Error starting monitoring: ${error.message}`);
    }
  }

  async stopMonitoring() {
    try {
      this.logMessage('info', 'Stopping monitoring...');
      
      const result = await window.gaugeForgeAPI?.liveData?.stopMonitoring()
        || { success: false, error: 'Live data monitoring API not available' };
      
      if (result.success) {
        this.isMonitoring = false;
        this.updateUI();
        this.logMessage('info', 'Monitoring stopped');
      } else {
        this.logMessage('error', `Failed to stop monitoring: ${result.error}`);
      }
      
    } catch (error) {
      this.logMessage('error', `Error stopping monitoring: ${error.message}`);
    }
  }

  handleLiveDataUpdate(data) {
    this.lastUpdate = new Date(data.timestamp);
    this.updateCount++;
    
    // Update data stores
    this.obdData = data.obd || {};
    this.calculatedData = data.calculated || {};
    
    // Count errors
    const newErrors = Object.keys(data.calculatedErrors || {}).length;
    this.errorCount += newErrors;
    
    // Update displays
    this.updateOBDDataDisplay();
    this.updateCalculatedDataDisplay();
    this.updateConnectionStatus(data.obdStatus);
    this.updateStats();
    
    // Log update if there are issues
    if (newErrors > 0) {
      this.logMessage('warn', `Update ${this.updateCount}: ${newErrors} calculation errors`);
    } else if (this.updateCount % 10 === 0) {
      // Log every 10th successful update
      this.logMessage('info', `Update ${this.updateCount}: ${Object.keys(this.obdData).length} OBD, ${Object.keys(this.calculatedData).length} calculated`);
    }
  }

  updateOBDDataDisplay() {
    const obdList = document.getElementById('obdDataList');
    
    if (Object.keys(this.obdData).length === 0) {
      obdList.innerHTML = '<div class="empty-state"><h3>No OBD Data</h3><p>Waiting for OBD connection and data...</p></div>';
      return;
    }

    const pidNames = {
      '05': 'Coolant Temperature',
      '0C': 'Engine RPM',
      '0D': 'Vehicle Speed',
      '0F': 'Intake Air Temperature', 
      '10': 'Mass Air Flow',
      '11': 'Throttle Position',
      '0B': 'Manifold Pressure',
      '2F': 'Fuel Tank Level'
    };

    const pidUnits = {
      '05': '°C',
      '0C': 'RPM',
      '0D': 'km/h',
      '0F': '°C',
      '10': 'g/s',
      '11': '%',
      '0B': 'kPa',
      '2F': '%'
    };

    obdList.innerHTML = Object.entries(this.obdData)
      .map(([pidCode, value]) => {
        const name = pidNames[pidCode] || `PID ${pidCode}`;
        const unit = pidUnits[pidCode] || '';
        const displayValue = typeof value === 'number' ? value.toFixed(2) : value;
        
        return `
          <li class="data-item">
            <span class="data-label">${name} (${pidCode})</span>
            <span class="data-value">${displayValue} ${unit}</span>
          </li>
        `;
      })
      .join('');
  }

  updateCalculatedDataDisplay() {
    const calcList = document.getElementById('calculatedDataList');
    
    if (Object.keys(this.calculatedData).length === 0) {
      calcList.innerHTML = '<div class="empty-state"><h3>No Calculated Data</h3><p>Calculated PIDs will appear here...</p></div>';
      return;
    }

    calcList.innerHTML = Object.entries(this.calculatedData)
      .map(([pidId, value]) => {
        const displayValue = typeof value === 'number' ? value.toFixed(3) : value;
        
        return `
          <li class="data-item">
            <span class="data-label">${this.getCalculatedPIDName(pidId)}</span>
            <span class="data-value">${displayValue}</span>
          </li>
        `;
      })
      .join('');
  }

  getCalculatedPIDName(pidId) {
    // Map calculated PID IDs to friendly names
    const nameMap = {
      'temp_c_to_f': 'Temperature (°F)',
      'temp_f_to_c': 'Temperature (°C)', 
      'pressure_kpa_to_psi': 'Pressure (PSI)',
      'pressure_psi_to_kpa': 'Pressure (kPa)',
      'speed_kmh_to_mph': 'Speed (mph)',
      'speed_mph_to_kmh': 'Speed (km/h)',
      'boost_pressure': 'Boost Pressure',
      'boost_pressure_psi': 'Boost Pressure (PSI)',
      'fuel_economy_mpg': 'Fuel Economy (MPG)',
      'fuel_economy_kml': 'Fuel Economy (km/L)',
      'engine_power_hp': 'Engine Power (HP)',
      'air_fuel_ratio': 'Air/Fuel Ratio'
    };
    
    return nameMap[pidId] || pidId.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  updateConnectionStatus(obdStatus) {
    const statusText = document.getElementById('statusText');
    const statusDot = document.getElementById('statusDot');
    
    if (obdStatus && obdStatus.connected) {
      statusText.textContent = `Connected (${obdStatus.protocol || 'Unknown'})`;
      statusDot.classList.add('connected');
    } else {
      statusText.textContent = 'Disconnected';
      statusDot.classList.remove('connected');
    }
  }

  updateStats() {
    document.getElementById('obdCount').textContent = Object.keys(this.obdData).length;
    document.getElementById('calcCount').textContent = Object.keys(this.calculatedData).length;
    document.getElementById('errorCount').textContent = this.errorCount;
    document.getElementById('updateCount').textContent = this.updateCount;
  }

  updateUI() {
    const startBtn = document.getElementById('startBtn');
    const stopBtn = document.getElementById('stopBtn');
    const updateInterval = document.getElementById('updateInterval');
    
    if (this.isMonitoring) {
      startBtn.style.display = 'none';
      stopBtn.style.display = 'inline-block';
      updateInterval.disabled = true;
    } else {
      startBtn.style.display = 'inline-block';
      stopBtn.style.display = 'none';
      updateInterval.disabled = false;
    }
  }

  logMessage(level, message) {
    const logPanel = document.getElementById('logPanel');
    const timestamp = new Date().toLocaleTimeString();
    
    const logEntry = document.createElement('div');
    logEntry.className = 'log-entry';
    
    logEntry.innerHTML = `
      <span class="log-timestamp">[${timestamp}]</span>
      <span class="log-level-${level}">[${level.toUpperCase()}]</span>
      ${message}
    `;
    
    logPanel.appendChild(logEntry);
    logPanel.scrollTop = logPanel.scrollHeight;
    
    // Keep only last 100 log entries
    while (logPanel.children.length > 100) {
      logPanel.removeChild(logPanel.firstChild);
    }
  }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.liveDataMonitor = new LiveDataMonitor();
});

// Cleanup when window closes
window.addEventListener('beforeunload', async () => {
  if (window.liveDataMonitor && window.liveDataMonitor.isMonitoring) {
    // Use secure IPC bridge for cleanup
    if (window.gaugeForgeAPI?.liveData?.stopMonitoring) {
      try {
        await window.gaugeForgeAPI.liveData.stopMonitoring();
      } catch (error) {
        console.error('Error stopping live monitoring on window close:', error);
      }
    }
  }
});