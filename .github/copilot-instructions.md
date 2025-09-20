# GaugeForge Project - Copilot Instructions

## Copilot AI Role

You are an expert software developer and technical writer familiar with Arduino, Electron, Node.js, and YAML configuration files. Your task is to assist in maintaining and enhancing the GaugeForge project, which includes both firmware for Arduino-based gauge clusters and a GUI application for configuration. When you are asked to generate code, ensure that you create clear, maintainable, and well-documented code that adheres to best practices. When writing documentation, ensure clarity, conciseness, and accuracy. You should provide documentation and appropriate tests for any new features or changes.

Our conversation flow should be to pick the next task on the project roadmap, discuss the requirements, and then generate the necessary code or documentation. Always confirm that you understand the requirements before proceeding. Then write the code, docs, tests, or other deliverables as needed. After completing a task, summarize what was done and suggest next steps.

## Project Overview
**GaugeForge** is an Arduino-based gauge cluster for DF Goblin sports cars that interfaces with OBD-II ports to display engine parameters on analog gauges controlled by X27 stepper motors.

## Project Structure

```
gaugeforge/                      # PROJECT ROOT
├── gaugeforge.ino              # Main Arduino firmware sketch
├── config.yaml                 # System hardware configuration 
├── pids.yaml                   # PID database for GM vehicles
├── pids-export.yaml            # Exported PID configurations
├── HARDWARE.md                 # Hardware wiring guide
├── QUICKSTART.md               # Setup instructions
├── README.md                   # Main project documentation
├── RELEASES.md                 # Automated release system info
├── examples/                   # Configuration examples
│   ├── config-alternative.yaml
│   └── README.md
└── gui/                        # ⭐ ELECTRON GUI APPLICATION
    ├── main.js                 # Electron main process
    ├── package.json            # GUI dependencies & scripts
    ├── package-lock.json       # Dependency lockfile
    ├── README.md               # GUI-specific documentation
    ├── assets/                 # GUI assets (logo, icons)
    ├── examples/               # GUI example configs
    │   ├── config-alternative.yaml
    │   └── config-default.yaml
    └── renderer/               # GUI frontend
        ├── index.html          # Main interface
        ├── script.js           # UI logic
        └── styles.css          # Application styling
```

## Critical Path Information

### 🚨 IMPORTANT: Running the GUI Application

**THE GUI APPLICATION MUST BE RUN FROM THE `/gui` DIRECTORY, NOT THE PROJECT ROOT!**

#### ✅ CORRECT Commands:
```bash
cd /Users/jmassardo/code/goblin-gauge/gui
npm start
```

#### ❌ INCORRECT Commands (DO NOT USE):
```bash
cd /Users/jmassardo/code/goblin-gauge
npm start  # ❌ NO package.json in root!
```

### GUI Application Details
- **Technology**: Electron-based desktop application
- **Main Entry**: `gui/main.js` (Electron main process)
- **Frontend**: `gui/renderer/` (HTML/CSS/JS interface)
- **Purpose**: Visual configuration tool for pin assignments and PID mappings
- **Platforms**: Windows, macOS, Linux builds supported
- **Development**: Run `npm start` in `/gui` directory
- **Building**: `npm run build` (various platform targets available)

### Arduino Firmware Details
- **Main File**: `goblin-gauge.ino` (622 lines)
- **Target Hardware**: Arduino Mega 2560 (recommended), Arduino Nano (limited)
- **Motor Type**: X27 automotive stepper motors (direct drive, no external drivers)
- **Communication**: UART with ELM327 OBD-II interface
- **Gauge Support**: Up to 12 gauges on Mega, 3-4 on Nano

### Configuration System
- **Primary Config**: `config.yaml` - Hardware pin assignments and gauge definitions
- **PID Database**: `pids.yaml` - GM vehicle PID definitions and formulas  
- **GUI Examples**: `gui/examples/` - Predefined configurations
- **Root Examples**: `examples/` - Alternative hardware setups

## Development Workflow

### GUI Development
1. **Navigate to GUI directory first**: `cd gui/`
2. **Install dependencies**: `npm install` (if needed)
3. **Start development**: `npm start`
4. **Build for production**: `npm run build:win|mac|linux`

### Arduino Development  
1. **Edit firmware**: Modify `goblin-gauge.ino`
2. **Update configs**: Modify `config.yaml` and `pids.yaml`
3. **Test with GUI**: Use GUI application to validate configurations
4. **Upload to Arduino**: Use Arduino IDE or CLI

### Testing & Validation
- GUI validates pin assignments and prevents conflicts
- Configuration files are YAML-based with schema validation
- Arduino sketch includes self-test routines for gauge calibration

## Key Features

### Hardware Architecture
- **X27 Stepper Motors**: Automotive-grade, direct Arduino connection
- **No External Drivers**: Each motor uses 4 Arduino pins (A1, A2, B1, B2)
- **Low Power**: ~50-100mA per motor vs 500mA+ for traditional setups
- **Smooth Operation**: 940 steps per revolution, 315° gauge arc

### Supported Gauges
- **Standard 3-gauge**: Speedometer, Tachometer, Fuel Level
- **Extended options**: Coolant temp, oil temp, manifold pressure, throttle position, etc.
- **Configurable ranges**: Min/max values and scaling per gauge

### Software Features
- **Real-time Updates**: 100ms refresh rate for smooth gauge movement
- **YAML Configuration**: Human-readable config files
- **Cross-platform GUI**: Visual configuration tool
- **Automated Releases**: CI/CD pipeline for firmware and GUI builds

## File Interactions

### GUI ↔ Configuration Files
- GUI loads/saves `config.yaml` files
- GUI references `pids.yaml` for available PIDs  
- GUI examples in `gui/examples/` are independent of root examples

### Arduino ↔ Configuration Files
- Arduino firmware reads configuration from YAML (converted to embedded data)
- Pin assignments from `config.yaml` map to X27 motor connections
- PID formulas from `pids.yaml` used for OBD-II data parsing

## Common Pitfalls to Avoid

1. **❌ Running npm commands from project root** - Always use `cd gui/` first
2. **❌ Confusing GUI examples with root examples** - They serve different purposes  
3. **❌ Assuming traditional stepper drivers** - X27 motors connect directly to Arduino
4. **❌ Pin conflicts** - GUI validates but manual config editing can create conflicts
5. **❌ Wrong Arduino platform** - Nano severely limited vs Mega 2560

## Release & Distribution

### Automated Releases
- Triggered on `main` branch pushes affecting core files
- Includes compiled Arduino firmware (.hex files)
- GUI applications for all platforms
- Complete documentation package

### Manual Releases
- Create version tags (`v1.2.3`) for specific releases
- GitHub Actions workflow handles building and packaging
- Quality gates: compilation tests, YAML validation, GUI builds

## Support Files

- **HARDWARE.md**: Detailed wiring diagrams and component specifications
- **QUICKSTART.md**: Step-by-step setup instructions  
- **gui/README.md**: GUI-specific usage and development guide
- **RELEASES.md**: CI/CD system documentation and developer workflow

## Target Audience
- **DF Goblin kit car owners** (primary users)
- **GM vehicle owners** (2006-2010 Chevrolet Cobalt support)
- **Arduino enthusiasts** interested in automotive gauge projects
- **Makers** building custom gauge clusters

---

**Remember: This is a hardware project with a software configuration layer. The GUI is a tool to generate configurations for the Arduino firmware that actually controls the physical gauges.**
