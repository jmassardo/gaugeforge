# Automated Release System

(Updated for config schema v1.1 — documentation packaged from `gaugeforge-site/`.)

The Goblin Gauge (GaugeForge) project now includes a fully automated release system that creates releases when all tests pass.

## Version 1.1 - Live Data & Testing (September 2025)

**Major Features:**
- 🔴 **Live Data & Testing Suite** - Complete real-time testing environment
- **Real-time OBD-II monitoring** with connection status indicators
- **Hardware-in-the-loop testing** for stepper motors and pin outputs  
- **Live gauge simulation** with visual needle preview
- **Comprehensive testing tools** for development and troubleshooting

**New Capabilities:**
- **Connection Management**: Serial port discovery, OBD-II adapter testing, connection status monitoring
- **PID Monitoring**: Real-time data streaming from configured gauges with timestamped logging
- **Gauge Simulation**: Test value injection, sweep testing, calibration routines, visual gauge animation
- **Hardware Testing**: Stepper motor movement testing, pin output verification (HIGH/LOW/PWM), full system validation

**Documentation:**
- **New `/docs/live-data/` documentation page** with comprehensive testing procedures
- **Updated getting-started guide** with Live Data testing workflow
- **Enhanced features page** highlighting new v1.1 capabilities
- **Improved troubleshooting** with Live Data debugging tools

**Technical Improvements:**
- **Complete IPC handler system** for all Live Data features in main.js
- **SerialPort integration** for OBD-II communication
- **Asynchronous testing operations** with proper error handling
- **Configuration synchronization** between Live Data and main config
- **Professional UI/UX** with consistent GaugeForge theming

This release transforms GaugeForge from a configuration-only tool into a complete development and testing environment, enabling users to validate every aspect of their gauge cluster before hardware deployment.

## How It Works

### Automatic Releases
- **Trigger**: Pushes to `main` branch that include changes to core files (`.ino`, `config.yaml`, `pids.yaml`, `gui/`)  
- **Process**: All tests run → New version tag created → Complete release package built
- **Contents**: Arduino firmware + GUI applications for all platforms + documentation

### Manual Releases  
- **Trigger**: Create a tag like `v1.2.3` or use the "Auto Release" workflow dispatch
- **Control**: Choose version bump type (patch/minor/major)
- **Flexibility**: Can force a release even without significant changes

## What's Included in Releases

### Arduino Firmware
- `goblin-gauge-mega.hex` - Production-optimized compiled for Arduino Mega 2560 (recommended)  
- `goblin-gauge-uno.hex` - Production-optimized compiled for Arduino Uno (compatibility)
- `goblin-gauge.ino` - Source code for custom builds

### GUI Applications
- **Windows**: Size-optimized `.exe` installer and portable versions
- **macOS**: Compressed `.dmg` disk image and `.app` bundles  
- **Linux**: Optimized `.AppImage` (universal) and `.deb` packages

### Configuration & Documentation
- `config.yaml` and `pids.yaml` - Configuration files
- `examples/` - Alternative configurations
- Complete documentation (installation, hardware, GUI usage)

### Production Optimizations
- **Arduino**: Compiled with `-Os -flto -ffunction-sections -fdata-sections` for minimum size
- **GUI**: Built with maximum compression, ASAR packaging, and debug symbol stripping
- **Size Reduction**: Up to 30% smaller binaries compared to development builds

### Security
- SHA256 checksums for all binaries
- Source code included for transparency

## Release Workflows

### `.github/workflows/release.yml`
- **Triggers**: Git tags (v*) or workflow dispatch
- **Tests**: Arduino compilation + configuration validation + GUI build test
- **Builds**: Multi-platform GUI applications + Arduino firmware with production optimizations
- **Packages**: Complete zip with firmware, GUI apps, config, and docs
- **Publishes**: GitHub release with comprehensive release notes
- **Optimizations**: Size-optimized binaries with compression and debug symbol stripping

### `.github/workflows/auto-release.yml`  
- **Triggers**: Pushes to main (with core file changes) or manual dispatch
- **Logic**: Detects if release is needed based on changed files
- **Versioning**: Auto-increments version (patch/minor/major)
- **Safety**: Only creates releases after all tests pass

## For Developers

### Testing Before Release
All releases require these tests to pass:
- Arduino sketch compilation (Mega + Uno targets)
- YAML configuration validation  
- GUI build test on Linux
- Multi-platform GUI builds (Windows, macOS, Linux)

### Triggering Releases

**Automatic** (when you push to main):
```bash
git push origin main  # Auto-release if core files changed
```

**Manual** (create a specific version):
```bash  
git tag v1.2.3
git push origin v1.2.3  # Triggers release workflow
```

**Manual** (via GitHub Actions):
- Go to "Actions" → "Auto Release" → "Run workflow"
- Choose version bump and options

### Version Numbering
- **Patch** (v1.0.0 → v1.0.1): Bug fixes, minor config changes
- **Minor** (v1.0.0 → v1.1.0): New features, GUI improvements  
- **Major** (v1.0.0 → v2.0.0): Breaking changes, major rewrites

## For Users

### Downloading Releases
1. Go to [Releases page](https://github.com/jmassardo/goblin-gauge/releases)
2. Download `goblin-gauge-vX.X.X.zip`
3. Follow instructions in `INSTALL.md`

### What's Changed from Manual Process
- **Complete packages**: No more missing GUI apps in releases
- **Automatic**: Releases happen when code is ready, not when remembered
- **Consistent**: Same build process every time
- **Verified**: All components tested before release
- **Documented**: Comprehensive release notes generated automatically

## Troubleshooting

### "No Release Created"
- Check that core files (*.ino, config.yaml, gui/*) were changed
- Verify all tests passed in GitHub Actions
- Look for failed workflows in the Actions tab

### "GUI Apps Missing"  
- This should not happen with the new system
- All platforms (Windows/Mac/Linux) build automatically
- Check the release artifacts if this occurs

### "Old Release Process"
The new system replaces the old manual process:
- ❌ Old: Manual tag → Arduino-only release  
- ✅ New: Auto-detect changes → Full test suite → Complete release package

For questions or issues, please open a GitHub issue.