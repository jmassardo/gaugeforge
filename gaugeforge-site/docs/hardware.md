---
layout: docs
title: Hardware
permalink: /docs/hardware/
---

This section describes physical components, wiring, and electrical considerations for GaugeForge.

### Power & Protection
- Input: 12–14.4V automotive supply
- Regulation: Use a buck converter (≥2A) down to 5V for MCU + logic
- Protection Recommended: Reverse polarity diode / MOSFET, TVS diode, input fuse (1–3A), filtering (LC or at least bulk + ceramic capacitors)

### Microcontroller Options

| Platform | Pros | Constraints |
| -------- | ---- | ----------- |
| Mega 2560 | Many GPIO pins (great for many steppers) | 8‑bit, limited RAM/Flash |
| Nano | Small, cheap | Limited pins: ~4 gauges practical w/o expanders |
| ESP32 | High performance, Wi‑Fi | Different voltage (3.3V) & pin mapping, experimental |

Future: I2C GPIO expanders (MCP23017) for >12 gauges.

### Stepper Gauges (X27)
Automotive X27 steppers require 4 coil drive lines. In the current prototype they're driven directly (one pin per coil) defined under each `gauges.<id>.pins` as `a1,a2,b1,b2` — no external driver required at typical current levels.

Key Parameters:
- `maxAngle`: 315° typical usable sweep
- `stepsPerRevolution`: 945 (logical mapping: 315° * 3 steps/°) used for value→angle→step conversion
- `stepDelay`: microseconds delay between steps (tune smoothness vs speed)

Wiring Tips:
- Keep coil pairs twisted to reduce EMI
- Common ground between all modules
- If current draw or heat noticeable, shift to dedicated stepper driver or ULN2003 / transistor array (planned shield design)

### OBD‑II Interface
- ELM327‑style UART adapter or dedicated OBD interface board
- Connect adapter TX -> MCU RX (`obd.rxPin`), adapter RX -> MCU TX (`obd.txPin`)
- Ensure matching `baudRate` (default 9600)
- Shield noisy supply lines away from signal wires

### Illumination & RGB
`illumination.enabled: true` activates brightness & RGB control. Pin A0 reads an illumination / dimming reference (e.g., vehicle lighting 12V via voltage divider). RGB pins (default 44/45/46) drive LED channels (consider MOSFETs for high-current strips).

### Mechanical & Enclosure
- Provide hard stops for each needle at zero
- Avoid direct sunlight heating on diffusers (warping risk)
- Leave service access to USB port for firmware updates

### EMI / Noise Considerations
- Add 0.1µF decoupling near each stepper coil cluster if noise observed
- Separate high current lines from signal harnesses
- Optionally add ferrite bead on main 5V line

### Future Hardware Enhancements
- Integrated PCB with grouped stepper / driver abstraction (optional offload)
- On‑board buck + transient protection
- Dedicated connectorization (AMP/Tyco automotive mini‑fit)
- Ambient + internal temp sensing for derating logic
- MCP23017 / SPI expander integration for >12 gauge scalability
