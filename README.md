# GaugeForge

Arduino-based gauge cluster for DF Goblin sports cars. This project interfaces with the vehicle's OBD-II port to read engine parameters and displays them on analog gauges controlled by X27 stepper motors.

## Features

- **OBD-II Integration**: Reads PIDs from GM vehicles (Chevrolet Cobalt 2006-2010)
- **X27 Stepper Motor Control**: Direct drive automotive gauge motors (no external drivers needed)
- **Scalable Design**: Supports 3-12 gauges depending on Arduino platform
- **Configurable Mappings**: YAML-based configuration for pin-to-PID associations  
- **Self-Test Routine**: Automatic gauge calibration on startup
- **Real-time Display**: Updates gauges every 100ms for smooth operation
- **Serial Interface**: Debug and configuration via serial commands
- **GUI Configuration Tool**: Visual gauge configuration and pin assignment

## Supported Gauges

**Standard (3-gauge setup)**:
- **Speedometer**: Vehicle speed (0-150 MPH)
- **Tachometer**: Engine RPM (0-6000 RPM) 
- **Fuel Gauge**: Fuel level percentage (0-100%)

**Expanded (up to 12 gauges)**:
- **Coolant Temperature, Intake Air Temp, Engine Oil Temp**
- **Manifold Pressure, Throttle Position, Engine Load**  
- **EGR Command, Accelerator Position, Battery Voltage**

## Hardware Requirements

### Recommended (12 Gauges)
- **Arduino Mega 2560** (54 pins - easily supports 12 gauges)
- **ELM327 OBD-II Interface** (UART version)
- **X27 Stepper Motors** (automotive gauge cluster motors)
- **5V Power Supply** (2A+ for multiple motors)
- **Wiring and connectors**

### Budget Option (4 Gauges Max)
- **Arduino Nano** (18 pins - supports up to 4 gauges)
- **ELM327 OBD-II Interface** 
- **X27 Stepper Motors** 
- **Basic wiring setup**

### Key Advantages of X27 Motors
- **No external drivers needed** (connects directly to Arduino pins)
- **Lower power consumption** (~50-100mA vs 500mA+ for external driver setups)
- **Automotive grade** (designed for gauge cluster environments)
- **Cost effective** (saves $2-3 per gauge eliminating driver boards)
- **Smooth operation** (940 steps per revolution)

See [HARDWARE.md](HARDWARE.md) for detailed wiring diagrams and [QUICKSTART.md](QUICKSTART.md) for setup instructions.

## Quick Start

1. **Hardware Setup**
   ```bash
   # Connect X27 motors directly to Arduino pins (no drivers needed)
   # See HARDWARE.md for pin assignments
   # Arduino Mega recommended for 12 gauges
   ```

2. **Software Installation**
   ```bash
   # Required Arduino Libraries:
   # - SoftwareSerial (built-in)
   # - EEPROM (built-in)
   # NOTE: AccelStepper no longer needed for X27 direct drive
   ```

3. **Configuration**
   ```bash
   # Edit config.yaml for your X27 4-pin setup
   # Use GUI configuration tool for visual setup
   # Example configurations available for 3, 6, and 12 gauges
   ```

4. **Testing**
   ```bash
   # Open Arduino Serial Monitor (9600 baud)
   # Send "TEST" command to run self-test sweep
   # Send "STATUS" to check current gauge positions and pins
   # Send "CONFIG SET GAUGES 6" to enable 6 gauges
   ```

## Configuration

The system uses YAML configuration files for easy customization:

### Configuration GUI (Recommended)

A cross-platform desktop application is available for easy configuration management:
- **Download**: Get the GUI from the [releases page](https://github.com/jmassardo/goblin-gauge/releases)
- **Features**: Visual pin assignment, PID selection, validation, and export
- **Platforms**: Windows, macOS, and Linux
- **Documentation**: See [gui/README.md](gui/README.md) for detailed usage instructions

### Automated Releases

Releases are automatically created when all tests pass and include:
- **Arduino Firmware**: Pre-compiled hex files for Nano and Uno
- **GUI Applications**: Cross-platform desktop apps for easy configuration
- **Complete Package**: Source code, documentation, and example configurations
- **Quality Assured**: Every release passes all automated tests

See [RELEASES.md](RELEASES.md) for details on the automated release system.

### Manual Configuration Files

### config.yaml
Main configuration file containing:
- Gauge assignments and 4-pin X27 motor mappings (A1/A2/B1/B2)
- OBD-II communication settings  
- Stepper motor parameters
- Display preferences

### pids.yaml
PID database with:
- GM-specific PID definitions
- Data parsing formulas
- Value ranges and units
- Update rate recommendations

### examples/config-alternative.yaml
Alternative pin layout configuration for different hardware setups.

## Usage

### Serial Commands

- `STATUS` - Display current gauge positions
- `TEST` - Perform gauge self-test routine
- `CONFIG` - Configuration commands (future feature)

### Gauge Operation

1. **Startup Sequence**
   - Initialize OBD-II connection
   - Perform gauge self-test
   - Begin reading PIDs

2. **Normal Operation**
   - Continuous PID reading every 100ms
   - Smooth gauge movement to target positions
   - Error handling for communication failures

## Vehicle Compatibility

**Primary Target**: Chevrolet Cobalt 2006-2010
- Uses GM-specific OBD-II protocol
- Tested PID compatibility
- Known working configurations

**Other GM Vehicles**: May work with other GM vehicles from similar era
- Verify PID support with `0100` command
- Test individual PIDs before deployment

## Development

Note: Internal debug and ad-hoc test scripts (e.g., dashboard-debug.js, debug-* helpers, temporary YAML duplicates test configs) have been removed to keep the repository clean. Use the validation feature in the GUI and formal examples under `gui/examples/` for reference.

### Project Structure
```
gaugeforge/
├── gaugeforge.ino           # Main Arduino sketch
├── config.yaml               # System configuration
├── pids.yaml                 # PID database
├── gui/                      # Cross-platform configuration GUI
│   ├── main.js               # Electron main process
│   ├── renderer/             # GUI interface files
│   ├── package.json          # GUI dependencies
│   └── README.md             # GUI documentation
├── examples/
│   └── config-alternative.yaml # Alternative configurations
├── HARDWARE.md               # Hardware setup guide
└── README.md                 # This file
```

### Adding New PIDs

1. Add PID definition to `pids.yaml`
2. Create gauge configuration in `config.yaml` 
3. Add parsing logic to `parseOBDResponse()`
4. Update pin assignments as needed

### Customizing Gauges

1. Modify gauge ranges in `config.yaml`
2. Adjust stepper motor parameters
3. Update X27 pin assignments for your hardware
4. Test with self-test routine

## Contributing

Contributions welcome! Please:
- Follow Arduino coding standards
- Test on actual hardware when possible
- Update documentation for any changes
- Verify compatibility with target vehicles

## License

This project is open source. See LICENSE file for details.

## Support

For issues and questions:
- Check HARDWARE.md for wiring problems
- Use serial monitor for debugging
- Verify vehicle compatibility
- Test individual components separately

## Future Enhancements

- [x] Cross-platform configuration UI
- [ ] Additional gauge types (oil pressure, temperature)
- [ ] CAN-BUS direct interface
- [ ] Data logging capabilities
- [ ] Wireless configuration
- [ ] Custom gauge faces
