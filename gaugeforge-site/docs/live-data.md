---
layout: docs
title: Live Data & Testing
permalink: /docs/live-data/
---

The **Live Data & Testing** section is the powerhouse feature introduced in GaugeForge v1.1, providing real-time OBD-II communication, hardware testing, and gauge simulation capabilities. This comprehensive toolkit lets you test every aspect of your GaugeForge setup before deploying to the vehicle.

> 🔴 **Live Data** - Access this feature from the red "Live Data" tab in the GUI for real-time testing and monitoring.

## Overview

The Live Data section is organized into four main tabs:

1. **Connection** - OBD-II adapter setup and connection testing
2. **PID Monitor** - Real-time data stream monitoring with data logging
3. **Gauge Sim** - Live gauge simulation and needle testing
4. **Hardware Test** - Stepper motor and pin output verification

> 📊 **New in v1.1:** The PID Monitor tab now includes comprehensive [Data Logging & Recording](/docs/data-logging/) capabilities for professional data capture and CSV export.

---

## Connection Tab

### Serial Port Management
The Connection tab handles all communication with your OBD-II adapter:

**Features:**
- **Automatic port discovery** - Scans and lists available serial ports
- **Port information** - Shows manufacturer and device details
- **Manual refresh** - Update port list when devices are connected/disconnected
- **Configurable baud rate** - Standard rates (9600, 38400, 115200)

### Connection Status Indicators
Visual status feedback shows your connection state:

| Status | Indicator | Meaning |
|--------|-----------|---------|
| Disconnected | ⚫ Gray | No active connection |
| Connecting | 🟠 Pulsing Orange | Attempting connection |
| Connected | 🟢 Green | Successfully connected |
| Error | 🔴 Red | Connection failed or lost |

### OBD-II Testing
Once connected, test your adapter functionality:

- **Connection Test** - Verifies adapter responds to commands
- **ELM327 Compatibility** - Tests standard adapter protocols
- **Real-time status updates** - Immediate feedback on connection health

**Supported Adapters:**
- ELM327 (USB, Bluetooth, WiFi)
- STN11xx series
- Custom OBD-II interfaces

---

## PID Monitor Tab

Real-time monitoring of **both OBD-II PIDs and Calculated PIDs** configured in your current setup with comprehensive data logging capabilities.

### Active PID Detection
The monitor automatically discovers all PIDs from your current configuration:
- **Auto-population** - Lists all PIDs used by configured gauges
- **OBD-II PIDs** - Shows standard and enhanced PIDs with codes and units
- **Calculated PIDs** - Displays virtual PIDs with their formulas and derived values
- **PID information** - Shows PID name, code/formula, and expected units
- **Dynamic updates** - Refreshes when configuration or calculated PIDs change

### Live Data Stream
Monitor PID values in real-time:
- **1-second update interval** - Configurable refresh rate
- **Dual data sources** - Displays both raw OBD data and calculated values
- **Real-time calculations** - Calculated PIDs are evaluated live using current OBD data
- **Timestamped logging** - Every data point includes precise timestamp
- **Error handling** - Graceful handling of unsupported PIDs or calculation errors
- **Scrollable log** - Auto-scrolling with 100-entry history

### Calculated PID Integration
**New in v1.1:** Full support for virtual/calculated PIDs in live monitoring:

- **Formula Evaluation** - Calculated PIDs are computed in real-time using live OBD values
- **Dependency Tracking** - Shows which OBD PIDs are required for each calculation
- **Error Reporting** - Clear indicators when calculations fail due to missing source data
- **Performance Monitoring** - Tracks calculation performance and accuracy
- **Mixed Display** - OBD and calculated values shown together seamlessly

**Example Live Data with Calculated PIDs:**
```
[OBD] 14:23:45 MAP: 101.3 kPa
[OBD] 14:23:45 RPM: 2540 rpm
[CALC] 14:23:45 Boost_PSI: 0.0 psi    # (MAP - 101.325) * 0.145038
[CALC] 14:23:45 Power_Est: 165.3 hp   # (TORQUE * RPM * 5252) / 63025
```

### Monitoring Controls
- **▶️ Start Monitoring** - Begin real-time data collection
- **⏹️ Stop Monitoring** - Pause data collection
- **🗑️ Clear Log** - Reset the data stream log

### Data Logging Features
**New in v1.1:** Professional data recording and analysis capabilities:

- **📊 Start Recording** - Begin session-based data capture
- **⏹️ Stop Recording** - End data capture session
- **📥 Export CSV** - Professional data export for analysis
- **🔄 Reset Min/Max** - Clear extreme value tracking

**Session Information:**
- **Recording Status** - Live recording state indicator
- **Session Timer** - Precise duration tracking (HH:MM:SS)
- **Data Point Counter** - Real-time count of captured samples (includes calculated values)
- **Min/Max Values** - Automatic extreme value detection per PID (both OBD and calculated)

> 📊 **Learn More:** See the complete [Data Logging & Recording](/docs/data-logging/) documentation for detailed usage instructions, CSV format specifications, and analysis workflows.

**Log Format with Calculated PIDs:**
```
[14:23:45] [OBD] 010C: 2540 RPM
[14:23:45] [OBD] 0105: 87 °C
[14:23:45] [CALC] Boost_PSI: 14.7 psi
[14:23:46] [CALC] Power_Est: 285.3 hp
[14:23:46] [OBD] 010D: 65 km/h
```

---

## Gauge Simulation Tab

Test individual gauges with simulated data and visual feedback.

### Gauge Selection & Testing
- **Dynamic gauge list** - Populated from current configuration
- **Test value input** - Send specific values to gauge
- **Live needle simulation** - Visual SVG gauge preview
- **Real-time updates** - Watch needle movement as values change

### Testing Functions

#### Manual Value Testing
Send specific test values:
```
1. Select target gauge from dropdown
2. Enter test value (within gauge range)
3. Click "Send Value" to update gauge
```

#### Automated Testing
- **🔄 Sweep Test** - Full range needle sweep
- **⚙️ Calibrate** - Automatic zero and full-scale calibration
- **Visual confirmation** - Animated gauge preview shows expected movement

### Gauge Preview
The built-in gauge simulator provides:
- **SVG-based visualization** - Smooth, scalable gauge rendering
- **Real-time needle animation** - Immediate visual feedback
- **Gauge information display** - Name, current value, units
- **Range validation** - Ensures test values are within configured limits

---

## Hardware Test Tab

Direct hardware testing for stepper motors and digital outputs.

### Stepper Motor Testing

#### Individual Stepper Control
Test any configured stepper motor:
- **Motor selection** - Choose from available gauge steppers
- **Custom step count** - Move specific number of steps (-600 to +600)
- **Direction control** - Positive/negative step values
- **Position feedback** - Track current stepper position

#### Stepper Test Functions
- **Move Stepper** - Execute custom step movement
- **Zero Position** - Return stepper to home position
- **Full Sweep** - Complete 0-360° rotation test

### Pin Output Testing

#### Digital Pin Control
Test any available digital output pin:
- **Pin selection** - Choose from configured output pins
- **State control** - Set HIGH or LOW output
- **PWM testing** - Variable duty cycle control (0-255)
- **Real-time slider** - Interactive PWM value adjustment

#### PWM Features
- **Visual slider control** - Smooth 0-255 value adjustment
- **Live value display** - Current PWM setting shown
- **Immediate output** - Real-time pin state changes

### Hardware Status Log
- **Timestamped entries** - Record of all hardware operations
- **Command history** - Track test sequences
- **Error reporting** - Hardware communication failures
- **50-entry buffer** - Scrollable log with automatic cleanup

---

## Best Practices

### Connection Setup
1. **Connect OBD-II adapter** before starting GaugeForge
2. **Check port permissions** on Linux/macOS systems
3. **Use quality cables** for reliable serial communication
4. **Test connection** before starting monitoring

### Testing Workflow
1. **Load your configuration** before accessing Live Data
2. **Connect to OBD-II** first to enable monitoring
3. **Test individual gauges** before full system deployment
4. **Verify stepper movement** matches expected ranges
5. **Validate pin outputs** for illumination/accessories

### Troubleshooting

| Issue | Solution |
|-------|----------|
| No ports listed | Check USB connections, refresh port list |
| Connection fails | Verify baud rate, try different adapter |
| No PID data | Ensure vehicle is running, check PID support |
| Stepper not moving | Verify wiring, check pin configuration |
| PWM not working | Confirm pin supports PWM output |

---

## Integration with Configuration

The Live Data system seamlessly integrates with your GaugeForge configuration:

- **Auto-sync dropdowns** - Available options update when config changes
- **PID validation** - Tests only configured PIDs
- **Pin safety** - Prevents conflicts with configured assignments
- **Real-time updates** - Changes reflect immediately in Live Data tabs

### Configuration Dependencies
Live Data features require:
- Valid `gauges` section with configured PIDs
- Proper `stepper` pin assignments
- Accessible `obd` communication settings
- Optional `illumination` pins for RGB testing

---

## Technical Details

### Communication Protocol
- **ELM327 command set** - Standard OBD-II adapter protocol
- **Mode 01 requests** - Current data PID queries
- **Asynchronous communication** - Non-blocking serial I/O
- **Error recovery** - Automatic retry and timeout handling

### Performance Characteristics
- **1Hz update rate** - Default PID monitoring frequency
- **<100ms response time** - Hardware test command execution
- **Minimal memory usage** - Efficient data streaming
- **Background processing** - Non-blocking GUI operations

### Safety Features
- **Pin conflict detection** - Prevents simultaneous pin usage
- **Range validation** - Ensures values within gauge limits
- **Connection monitoring** - Automatic detection of lost connections
- **Error isolation** - Individual component failures don't crash system

---

## Version History

### v1.1 (Current)
- ✅ Complete Live Data & Testing implementation
- ✅ Real-time PID monitoring
- ✅ Hardware-in-the-loop testing
- ✅ Visual gauge simulation
- ✅ Comprehensive status indicators

### Future Enhancements
- Data logging and recording (v1.2)
- Enhanced OBD communication (v1.3)
- Wireless testing capabilities
- Custom PID formula validation

The Live Data & Testing features provide a complete toolkit for validating your GaugeForge setup, from initial OBD-II connection through final gauge calibration. This comprehensive testing environment ensures your custom gauge cluster works perfectly before installation in the vehicle.