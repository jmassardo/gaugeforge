# Quick Start Guide

Fast path from clone → moving needles using X27 steppers.

## Hardware Shopping List (Examples)
| Option | Components | Gauges Practical |
| ------ | ---------- | ---------------- |
| Mega 2560 | Mega + X27 motors + ELM327 UART + 5V buck | 8–12 |
| Nano | Nano + up to 4 X27 + ELM327 | 3–4 |
| ESP32 (exp) | ESP32 DevKit + X27 + level shifting as needed | 4–8 |

Add: wiring, breadboard/PCB, optional RGB LEDs, illumination sense (voltage divider to A0).

## Pin Wiring Quick Reference (Mega)
```
Gauge 0: 4,5,6,7
Gauge 1: 8,9,10,11
Gauge 2: 12,13,22,23
Gauge 3: 24,25,26,27
... continue sequential blocks (4 pins per gauge)
OBD: RX=2, TX=3
Illumination sense: A0
RGB: 44 (R), 45 (G), 46 (B)
```

## Minimal Steps
1. Clone repo & open in Arduino IDE
2. Launch GUI (recommended): `cd gui && npm install && npm start`
3. Load an example config (File → Load Example) or open existing `config.yaml`
4. Adjust gauges (PIDs, ranges, pins) & set `stepsPerRevolution: 945` under `stepper`
5. **Optional:** Create calculated PIDs using Tools → Formula Builder for custom metrics
6. **Optional:** Test live data using Tools → Live Data Monitor to verify OBD and calculated values
7. Resolve any validation warnings (sidebar must show "All checks passed")
8. Save / Export YAML to project root
9. Upload `gaugeforge.ino` (select correct board)
10. Wire X27 motors (a1,a2,b1,b2) per config
11. Power device – observe self‑test (if enabled)
12. Connect OBD adapter – verify gauge movement

## Serial Quick Commands (if implemented)
```
TEST        # self‑test sweep
STATUS      # diagnostic state
```
(See future firmware updates for extended command set.)

## Configuration Reminders
- Each gauge consumes 4 I/O lines
- Keep coil pairs in order for correct direction (swap a1/a2 or b1/b2 to reverse)
- Use `stepsPerRevolution: 945` for X27 (315° * 3 steps/°)
- Set realistic `minValue` / `maxValue` for smooth scaling
- `illumination.enabled` controls RGB + dimming logic (A0 sense)
- **Calculated PIDs:** Use `calc:` prefix for calculated PID references (e.g., `pid: calc:boost_psi`)
- **Formula Builder:** Access via Tools menu to create custom calculated PIDs without coding

## Troubleshooting Table
| Symptom | Cause | Fix |
| ------- | ----- | --- |
| No movement | Wrong pins / disabled gauge | Verify `enabled: true` & wiring |
| Reversed sweep | Coil order inverted | Swap a1/a2 or b1/b2 |
| Vibrates / buzz | Step timing too aggressive | Increase `stepper.stepDelay` |
| All freeze | Blocking OBD read | Check `timeout` / adapter connection |
| Colors wrong | Pin mismatch | Update `illumination.rgbPins` |

## Next Docs
See full guides under `gaugeforge-site/docs/` (Hardware, Configuration, PIDs, Getting Started).