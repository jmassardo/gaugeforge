# Goblin Gauge - SG90 Servo Edition

Arduino-based gauge cluster for DF Goblin sports cars. This project interfaces with the vehicle's OBD-II port to read engine parameters and displays them on analog gauges controlled by SG90 micro servos.

## Features

- **OBD-II Integration**: Reads PIDs from GM vehicles (Chevrolet Cobalt 2006-2010)
- **Servo Motor Control**: Direct PWM control of SG90 micro servos (no driver boards needed)
- **Scalable Design**: Support for up to 12 gauges with Arduino Nano
- **Configurable Mappings**: YAML-based configuration for pin-to-PID associations  
- **Self-Test Routine**: Automatic gauge calibration on startup
- **Real-time Display**: Updates gauges every 100ms for smooth operation
- **Serial Interface**: Debug and configuration via serial commands

## Supported Gauges

### Primary Gauges (Always Active)
- **Speedometer**: Vehicle speed (0-150 MPH)
- **Tachometer**: Engine RPM (0-6000 RPM) 
- **Fuel Gauge**: Fuel level percentage (0-100%)

### Extended Gauges (Configurable)
- **Coolant Temperature**: Engine temperature (40-120°C)
- **Oil Pressure**: Engine oil pressure (0-100 PSI) *
- **Intake Air Temperature**: Air intake temp (-20-80°C)
- **Throttle Position**: Throttle opening (0-100%)
- **Battery Voltage**: Electrical system voltage (10-16V)
- **Boost Pressure**: Turbo/supercharger pressure (-5-20 PSI) *
- **Exhaust Gas Temperature**: EGT sensor reading (200-900°C) *
- **Oil Temperature**: Engine oil temperature (50-150°C) *
- **Transmission Temperature**: Trans fluid temp (60-120°C) *

_* Requires aftermarket sensors_

## Hardware Requirements

- **Arduino Nano** (recommended controller) 
- **ELM327 OBD-II Interface** (UART version)
- **Up to 12x SG90 Micro Servos** (180° rotation, direct PWM control)
- **External 5V Power Supply** (5A minimum for 12 servos - **CRITICAL REQUIREMENT**)
- **Buck Converter Module** (12V vehicle power to 5V conversion)  
- **Wiring and connectors**

See [HARDWARE.md](HARDWARE.md) for detailed wiring diagrams and setup instructions.
See [SERVO-ANALYSIS.md](SERVO-ANALYSIS.md) for technical analysis of the servo migration.

## Quick Start

1. **Hardware Setup**
   ```bash
   # Connect components according to HARDWARE.md
   # Upload sketch to Arduino Nano
   ```

2. **Software Installation**
   ```bash
   # Required Arduino Libraries:
   # - SoftwareSerial (built-in)
   # - Servo (built-in)
   # - EEPROM (built-in)
   ```

3. **Configuration**
   ```bash
   # Edit config.yaml for your specific servo setup
   # Enable/disable servos as needed using CONFIG commands
   # Configure PID mappings in pids.yaml if needed
   # Legacy stepper configuration available in examples/
   ```

4. **Testing**
   ```bash
   # Open Arduino Serial Monitor (9600 baud)
   # Send "TEST" command to run self-test on all active servos
   # Send "STATUS" to check current servo positions
   # Send "CONFIG LIST" to see all servo configurations
   # Send "CONFIG ENABLE <n>" to enable servo n (0-11)
   # Send "CONFIG TEST <n>" to test individual servo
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
- Servo pin assignments and PID mappings
- OBD-II communication settings  
- SG90 servo parameters (pulse width, angles)
- Power supply requirements
- Display preferences

### pids.yaml
PID database with:
- GM-specific PID definitions
- Data parsing formulas
- Value ranges and units
- Update rate recommendations

### examples/config-stepper-legacy.yaml
Legacy stepper motor configuration for reference.

## Usage

### Serial Commands

- `STATUS` - Display current servo positions and configuration
- `TEST` - Perform full self-test on all active servos
- `CONFIG LIST` - List all servo configurations
- `CONFIG ENABLE <n>` - Enable servo n (0-11)
- `CONFIG DISABLE <n>` - Disable servo n (0-11)
- `CONFIG TEST <n>` - Test individual servo n

### Servo Operation

1. **Startup Sequence**
   - Initialize servo motors (enabled servos only)
   - Perform servo self-test (sweep to max, return to zero)
   - Initialize OBD-II connection
   - Begin reading PIDs

2. **Normal Operation**
   - Continuous PID reading every 100ms
   - Smooth servo movement to target positions (gradual stepping)
   - Individual servo control and monitoring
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

### Project Structure
```
goblin-gauge/
├── goblin-gauge.ino           # Main Arduino sketch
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
2. Adjust stepper motor and A4988 driver parameters
3. Update STEP/DIR pin assignments for your hardware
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
