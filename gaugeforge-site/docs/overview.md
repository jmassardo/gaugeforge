---
layout: docs
title: Overview
permalink: /docs/overview/
---

**GaugeForge** is an OBD‑II based electronic gauge system. It supports customizable gauge configurations and layouts, and can map manufacturer‑specific PIDs where available. The desktop GUI is the recommended path to author and validate configuration files.

> *Custom OBD‑II + Stepper Gauge Cluster — Your Dash, Your Way.*

GaugeForge lets you build a modern, flexible, mostly‑open instrument cluster around inexpensive X27 style automotive stepper motors, an Arduino (or similar MCU), and a simple YAML configuration. A companion desktop GUI helps you author and validate configs with zero coding.

### Core Capabilities
- Multi‑gauge layouts (single / dual (top|bottom|left|right) / quad positional variants)
- Standard SAE Mode 01 PID support out of the box
- Enhanced / manufacturer (Mode 22) PID mapping (GM examples included)
- **🧮 Calculated/Virtual PIDs** - Create custom derived values using mathematical formulas
- **🔧 Formula Builder** - Interactive tool for building complex PID calculations
- YAML driven configuration (versioned schema) + GUI editor with validation
- **🔴 Live Data & Testing** - Real-time OBD-II monitoring, gauge simulation, hardware testing
- **📊 Data Logging & Recording** - Professional data capture, CSV export, min/max tracking
- Per‑gauge: PID, unit, min/max, position, stepper pin bundle, enable/disable
- Global dashboard + UI theming (dark theme, color scheme, automotive gauge style)
- RGB illumination & auto‑dimming hook (A0 analog sense + configurable RGB pins)
- Self‑test sweep on startup (optional)
- PID database file + calculated PID system
- Offline operation after initial deployment
- Safe validation: pin conflict detection, PID range & formula checks (in GUI)

### Recent Highlights (v1.1 config)
- **🧮 Calculated/Virtual PIDs** - Create custom derived values using mathematical formulas combining existing PID data
- **🔧 Formula Builder** - Interactive tool for building and testing calculated PID expressions with real-time validation
- **🔴 Live Data & Testing Suite** - Real-time OBD-II monitoring, gauge simulation, and hardware testing with calculated PID support
- **📊 Data Logging & Recording** - Professional data capture with CSV export, session timing, and min/max value tracking (includes calculated values)
- Added X27 stepper motor profile & microstepping parameter
- Expanded gauge layout types (all dual/quad positional SVG assets)
- Added illumination section (auto brightness & RGB color overrides)
- Added `pidDatabase.enabled` toggle and calculated PID system
- Theme & color scheme keys consolidated under `ui:`
- Enhanced GM boost & charge temp (IAT2) example PIDs bundled

### File Overview

| File | Purpose |
| ---- | ------- |
| `config.yaml` | Active device configuration consumed by firmware |
| `pids.yaml` | PID database (standard + enhanced examples) |
| `gaugeforge.ino` | Arduino sketch implementing runtime & stepper control |
| `gui/` | Electron configuration editor (author / validate YAML) |
| `docs/` | Site documentation (you are here) |

### High Level Architecture
1. GUI produces / edits `config.yaml` & manages calculated PID definitions.
2. **Formula Builder** creates calculated PIDs using mathematical expressions.
3. **Live Data Monitor** evaluates calculated PIDs in real-time using OBD data.
4. Firmware parses configuration (current prototype expects compile‑time inclusion; future dynamic load roadmap).
3. Runtime loop requests OBD‑II PIDs, applies formulas, normalizes to gauge angle, maps to logical steps (0..`stepsPerRevolution`) then to coil sequencing.
4. Illumination task modulates RGB / brightness based on sensed input (A0).

### Data Flow (Simplified)
OBD Adapter → UART → MCU PID Decode → Normalization (min/max) → Logical Step Mapping (0..945) → Coil Sequencing → Mechanical Needle.

### Next Planned Items (Roadmap Glimpse)
- Optional SPI/I2C expander abstraction (MCP23017) auto‑pin allocation
- ESP32 native Wi‑Fi configuration push
- On‑device configuration checksum & version negotiation
- Logging mode (capture PID time series to serial)
