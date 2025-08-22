# Goblin Gauge Configuration GUI

Cross-platform desktop application for configuring Goblin Gauge pin-to-PID associations.

## Features

- **Visual Configuration**: Easy-to-use graphical interface for editing gauge settings
- **Pin Assignment**: Visual pin assignment editor with conflict detection
- **PID Management**: Select and configure OBD-II PIDs for each gauge
- **Real-time Validation**: Instant validation of configuration settings
- **Cross-platform**: Works on Windows, macOS, and Linux
- **YAML Export**: Export configurations to YAML files for Arduino use

## Installation

### Pre-built Releases

Download the appropriate package for your operating system from the [releases page](../../releases):

- **Windows**: `goblin-gauge-config-*-win-setup.exe` (installer) or `goblin-gauge-config-*-win-portable.exe` (portable)
- **macOS**: `goblin-gauge-config-*-mac.dmg` or `goblin-gauge-config-*-mac.zip`
- **Linux**: `goblin-gauge-config-*-linux.AppImage` or `goblin-gauge-config-*-linux.deb`

### Building from Source

1. **Prerequisites**:
   - Node.js 18.x or newer
   - npm (included with Node.js)

2. **Install Dependencies**:
   ```bash
   cd gui/
   npm install
   ```

3. **Development**:
   ```bash
   npm start  # Run in development mode
   ```

4. **Build for Production**:
   ```bash
   npm run build        # Build for current platform
   npm run build:win    # Build for Windows
   npm run build:mac    # Build for macOS  
   npm run build:linux  # Build for Linux
   ```

## Usage

### Getting Started

1. **Launch the Application**: Run the installed application or use `npm start` for development
2. **Load Configuration**: Use File > Open to load an existing config.yaml file, or start with the default
3. **Edit Settings**: Navigate through the sections using the sidebar
4. **Save Configuration**: Use File > Save to export your configuration

### Configuration Sections

#### General Settings
- Vehicle information (make, model, years)
- Configuration description and metadata

#### Gauge Configuration
- **Add/Remove Gauges**: Manage the number of gauges in your setup
- **Pin Assignment**: Configure STEP and DIR pins for each gauge's stepper motor driver
- **PID Selection**: Choose which OBD-II PID each gauge should display
- **Value Ranges**: Set minimum and maximum values for gauge displays
- **Position**: Set gauge position (left, center, right) for display organization

#### OBD-II Settings
- Communication pins (RX/TX)
- Baud rate and timeout settings
- Protocol configuration

#### Stepper Motor Settings
- Motor specifications (steps per revolution, microstepping)
- Driver type and parameters
- Movement settings (speed, smoothness)
- Update intervals and behavior

#### Validation
- **Real-time Validation**: Automatic checking for configuration errors
- **Pin Conflict Detection**: Ensures no pin assignments conflict
- **PID Validation**: Verifies PID assignments and ranges
- **Export Preview**: View the generated YAML configuration

### File Management

- **File > Open Configuration**: Load existing YAML configuration files
- **File > Save Configuration**: Save changes to the current file
- **File > Save As**: Save configuration with a new name
- **File > Load Example**: Load built-in example configurations

### Tips

1. **Pin Conflicts**: The application will warn you if you assign the same pin to multiple functions
2. **PID Information**: Select a PID to see its description and units automatically
3. **Validation**: Always validate your configuration before using it with Arduino
4. **Examples**: Start with example configurations and modify them for your setup

## Configuration File Format

The GUI works with YAML configuration files that are compatible with the Arduino code:

```yaml
version: '1.0'
description: 'Your configuration description'

vehicle:
  make: 'Chevrolet'
  model: 'Cobalt'
  years: '2006-2010'
  protocol: 'GM'

gauges:
  speedometer:
    name: 'Speedometer'
    pid: '010D'
    unit: 'mph'
    minValue: 0
    maxValue: 150
    pins:
      step: 4
      dir: 5
    position: 'left'

obd:
  rxPin: 2
  txPin: 3
  baudRate: 9600
  timeout: 3000

stepper:
  stepsPerRevolution: 200
  maxAngle: 270
  speed: 60
  microstepping: 4
  driver: 'A4988'

display:
  updateInterval: 100
  smoothMovement: true
  selfTestOnStartup: true
```

## Development

### Architecture

The application is built with Electron and consists of:

- **Main Process** (`main.js`): Handles file operations, window management, and system integration
- **Renderer Process** (`renderer/`): The user interface (HTML, CSS, JavaScript)
- **Configuration Management** (`src/`): YAML handling and validation logic

### Key Files

- `main.js`: Electron main process, handles file I/O and system integration
- `renderer/index.html`: Main application interface
- `renderer/script.js`: UI logic and configuration management  
- `renderer/styles.css`: Application styling
- `package.json`: Dependencies and build configuration

### Adding Features

1. **New Configuration Options**: Add form fields to `index.html`, styling to `styles.css`, and logic to `script.js`
2. **Validation Rules**: Extend the validation logic in both `main.js` and `script.js`
3. **File Formats**: Modify the save/load handlers in `main.js`

## Troubleshooting

### Common Issues

**Application won't start**:
- Ensure you have the correct Node.js version installed
- Try clearing `node_modules/` and running `npm install` again
- Check for antivirus software blocking the executable

**Configuration not saving**:
- Verify you have write permissions to the target directory
- Ensure the filename has a `.yaml` or `.yml` extension

**Pin conflicts not detected**:
- Make sure you've selected valid pins from the dropdown
- Check that both STEP and DIR pins are assigned for each gauge

**Built application is large**:
- This is normal for Electron applications as they include the entire Chromium runtime
- Consider the portable versions for distribution

### Getting Help

- Check the [main project documentation](../../README.md)
- Review [hardware setup guide](../../HARDWARE.md) for pin assignment questions
- Open an issue on the [project repository](../../issues)

## Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes in the `gui/` directory
4. Test with `npm start`
5. Submit a pull request

### Code Style

- Use consistent indentation (2 spaces)
- Add comments for complex logic
- Follow JavaScript best practices
- Test cross-platform compatibility when possible

## License

This GUI application is part of the Goblin Gauge project and follows the same license terms.