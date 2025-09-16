---
layout: docs
title: Getting Started
permalink: /docs/getting-started/
---

This guide walks you from a blank checkout to a moving needle cluster.

### 1. Install Prerequisites
Software:
- Arduino IDE (or arduino‑cli) for building `gaugeforge.ino`
- Node.js 18+ (for the GUI) if you want visual config editing

Hardware (minimum):
- Arduino Mega 2560 (recommended) OR Nano (limited pins) OR ESP32 (experimental)
- OBD‑II UART adapter (ELM327‑compatible or similar interface module)
- X27 stepper motors (one per gauge) + driver wiring (direct coil control uses 4 pins per gauge)
- 12V -> 5V regulated supply (automotive grade)
- Optional RGB LEDs (pins 44/45/46 default) + illumination sense line to A0

### 2. Clone & Explore
```
git clone <your fork or repo url>
cd goblin-gauge
```
Review `config.yaml` and `pids.yaml` for examples.

### 3. Use the GUI (Recommended)
```
cd gui
npm install
npm start
```
Load an example (File > Load Example) then adapt vehicle, gauges, and illumination.

Validation in the sidebar will indicate:
- Pin conflicts
- Missing min/max values
- Unknown PID codes (if not present in `pids.yaml`)

### 4. Test with Live Data 🔴
**New in v1.1** - Use the Live Data section to test your setup before building firmware:

1. **Connect OBD-II Adapter**: Use the Connection tab to establish OBD-II communication
2. **Monitor PIDs**: Watch real-time data from your configured gauges
3. **Test Hardware**: Verify stepper motor movement and pin outputs
4. **Simulate Gauges**: Preview gauge needle movement with test values

This comprehensive testing environment lets you validate every aspect of your configuration:
```
GUI > Live Data Tab > Connection > Connect to OBD-II
GUI > Live Data Tab > PID Monitor > Start Monitoring  
GUI > Live Data Tab > Gauge Sim > Test individual gauges
GUI > Live Data Tab > Hardware Test > Verify stepper movement
```

The Live Data system automatically uses your current configuration, so changes to gauges and PIDs are immediately reflected in the testing interface.

### 5. Edit / Author Configuration Manually (Optional)
Open `config.yaml` in a text editor. Key sections:
- `vehicle` – metadata & protocol
- `gauges` – each logical gauge (PID, unit, min/max, pins a1..b2, position)
- `stepper` – motor characteristics (`stepsPerRevolution: 945` for X27 logical mapping; do not use older 600 placeholder)
- `illumination` – brightness & RGB controls
- `ui` – theme + color scheme

### 6. Build Firmware
Open `gaugeforge.ino` in Arduino IDE, select board & port, then Upload.

If you bake config directly into code, ensure any parsing code is updated; otherwise plan a future step of dynamic loading (TBD in project roadmap).

### 7. Wire Hardware
For each gauge: map the four coil pins to `a1,a2,b1,b2` per `config.yaml`.
Ensure shared ground between OBD adapter, MCU, and supply.
Place current‑limiting or transistor drivers if stepper current > MCU pin spec (future shield design TBD).

### 8. First Power‑On
Expect optional self‑test sweep if `display.selfTestOnStartup: true`.
Watch for:
- Incorrect direction (swap a1/a2 or b1/b2)
- Stalling (increase stepDelay or reduce speed / microstepping value)
- Overcurrent / hot components (disconnect immediately)

### 9. PID Verification
Connect OBD interface, open Serial Monitor (matching `obd.baudRate`). Confirm PID polls are returning values. Adjust formulas in `pids.yaml` if scaling looks off.

**Pro Tip**: Use the Live Data > PID Monitor tab to watch real-time PID values and verify your configuration before deploying to hardware.

### 10. Calibrate Needle Zero
Physically set needle to mechanical zero stop while powered off. After self‑test, note alignment; if offset persists, add a future `zeroOffset` (feature on roadmap) or adjust minValue mapping.

**Pro Tip**: Use Live Data > Gauge Sim to test needle movement and calibration before final installation.

### 11. Iterate & Enhance
Add new gauges (e.g. Knock Retard, Injector Duty Cycle) by copying examples from `pids.yaml` into `config.yaml`.

### Troubleshooting Quick Hits

| Symptom | Likely Cause | Fix |
| ------- | ------------ | ---- |
| Needle vibrates | Step delay too low | Increase `stepper.stepDelay` |
| Needle reversed | Coil pair order swapped | Swap a1/a2 or b1/b2 |
| No movement | Wrong pins or disabled gauge | Verify `enabled: true` & wiring |
| All gauges stuck | OBD blocking loop | Check timeout / disconnect adapter |
| Colors wrong | RGB pin mismatch | Update `illumination.rgbPins` |
| **No OBD data** | **Connection or PID issue** | **Test with Live Data > Connection tab** |
| **Stepper not moving** | **Pin or wiring issue** | **Test with Live Data > Hardware Test** |
| **Wrong gauge values** | **PID formula issue** | **Monitor with Live Data > PID Monitor** |

### Live Data Troubleshooting
The Live Data section provides powerful debugging tools:

- **Connection Issues**: Use Connection tab to test OBD-II adapter communication
- **PID Problems**: Monitor tab shows real-time PID values and error messages  
- **Hardware Issues**: Hardware Test tab verifies stepper movement and pin outputs
- **Gauge Calibration**: Gauge Sim tab lets you test needle movement ranges

Always use Live Data testing before building and deploying firmware to avoid hardware issues.

### Next Steps
Once you have your gauges working, explore these advanced features:

- **[Live Data & Testing](/docs/live-data/)** - Real-time monitoring and hardware testing
- **[Data Logging & Recording](/docs/data-logging/)** - Professional data capture and CSV export
- **[Hardware](/docs/hardware/)** - Detailed wiring and component specifications
- **[Configuration](/docs/configuration/)** - Complete YAML schema reference
- **[PIDs](/docs/pids/)** - Understanding OBD-II parameters and custom PIDs

**Pro Tip:** Use the Live Data section to test everything thoroughly before deploying firmware to avoid hardware issues. The Data Logging feature is invaluable for troubleshooting, performance analysis, and sharing diagnostic data.
