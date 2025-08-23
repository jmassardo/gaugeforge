# SG90 Micro Servo Migration Analysis

## Overview

This document analyzes the feasibility of migrating from stepper motors with A4988 drivers to SG90 micro servos for the Goblin Gauge project, with support for up to 12 gauges.

## SG90 Micro Servo Specifications

### Technical Specifications
- **Operating Voltage**: 4.8V - 6.0V (compatible with Arduino 5V)
- **Control Signal**: PWM (50Hz, 1-2ms pulse width)
- **Rotation Range**: ~180° (sufficient for 270° gauge faces with mechanical scaling)
- **Torque**: 1.8kg⋅cm at 4.8V, 2.2kg⋅cm at 6V
- **Speed**: 0.1s/60° at 4.8V, 0.08s/60° at 6V
- **Current Consumption**:
  - Idle: 10-15mA
  - Operating: 100-200mA
  - Stall: 300-650mA
- **Weight**: 9g
- **Dimensions**: 22.2 × 11.8 × 31mm

### Advantages over Stepper Motors
- **Simplified Wiring**: 1 control pin per servo vs 2 pins per stepper + driver
- **No External Drivers**: Direct Arduino control vs A4988 driver boards
- **Lower Cost**: ~$2 per servo vs ~$8 per stepper + driver
- **Integrated Position Feedback**: Built-in potentiometer for position sensing
- **Lighter Weight**: 9g vs ~100g for stepper + driver
- **Quieter Operation**: No stepping noise

### Disadvantages
- **Lower Precision**: ~1° resolution vs 0.45° for steppers with microstepping
- **Limited Rotation**: 180° vs continuous rotation capability of steppers
- **Position Drift**: May drift over time without active correction

## Arduino Nano Capability Analysis

### GPIO Pin Requirements
- **Total Digital Pins**: 20 (D2-D13 + A0-A7)
- **Reserved for OBD-II**: 2 pins (D2, D3)
- **Available for Servos**: 18 pins
- **Required for 12 Servos**: 12 pins
- **Remaining Pins**: 6 pins available for future expansion

### Processing Power
- **MCU**: ATmega328P at 16MHz
- **Servo Refresh Rate**: 50Hz (20ms period)
- **CPU Usage**: Servo library uses Timer1, minimal CPU overhead
- **Verdict**: **Sufficient** - Much lower CPU load than stepper control

### Memory Requirements
- **Flash**: 32KB available
- **Current Usage**: ~8KB with AccelStepper library
- **Servo Library**: ~2KB (75% reduction)
- **Estimated with 12 Servos**: ~6KB
- **Verdict**: **Sufficient** - Significant memory savings

### Power Analysis
- **Arduino 5V Output**: 500mA maximum
- **12 Servos at Idle**: 12 × 15mA = 180mA ✅
- **12 Servos Operating**: 12 × 200mA = 2.4A ❌
- **12 Servos Stall Current**: 12 × 500mA = 6A ❌
- **Verdict**: **External 5V power supply required**

## Recommended Hardware Configuration

### Arduino Nano (Sufficient)
The Arduino Nano can handle 12 SG90 servos with the following configuration:
- **Control**: Direct PWM control via Servo library
- **Processing**: Adequate for 12 servos at 50Hz refresh
- **Memory**: Sufficient with significant overhead
- **GPIO**: 18 pins available, need 12

### Power Supply Requirements
- **5V Power Supply**: 5A minimum (4A for servos + 1A margin)
- **Recommendation**: Mean Well RS-25-5 (5V 5A switching supply)
- **Connection**: Common 5V bus for all servos, Arduino powered separately via USB/Vin

### Alternative Hardware (If Expansion Needed)
If more than 12 gauges or additional features are required:
- **Arduino Mega 2560**: 54 digital pins, more memory
- **ESP32**: WiFi capability, more processing power, 16 PWM channels

## Pin Assignment Strategy

### Proposed 12-Gauge Pin Mapping
```
Pin  | Servo/Gauge Type     | PID    | Description
-----|---------------------|--------|------------------
D4   | Speedometer         | 010D   | Vehicle Speed
D5   | Tachometer          | 010C   | Engine RPM
D6   | Fuel Level          | 012F   | Fuel Tank Level
D7   | Coolant Temp        | 0105   | Engine Coolant Temperature
D8   | Oil Pressure        | N/A    | Oil Pressure (aftermarket sensor)
D9   | Intake Air Temp     | 010F   | Intake Air Temperature
D10  | Throttle Position   | 0111   | Throttle Position Sensor
D11  | Battery Voltage     | N/A    | Electrical System Voltage
D12  | Boost Pressure      | N/A    | Turbo Boost (if equipped)
D13  | EGT                 | N/A    | Exhaust Gas Temperature
A0   | Oil Temperature     | N/A    | Engine Oil Temperature
A1   | Transmission Temp   | N/A    | Transmission Temperature
```

Reserved:
- D2, D3: OBD-II Communication
- A2-A7: Available for expansion/sensors

## Implementation Considerations

### Servo Control
- Use Arduino Servo library (supports up to 12 servos on Uno/Nano)
- 50Hz refresh rate (standard for hobby servos)
- 1000-2000μs pulse width for 0-180° rotation
- Software timing, works on any digital pin

### Gauge Face Mechanical Considerations
- **180° Servo Range**: Use mechanical gearing/linkage for 270° gauge faces
- **Gear Ratio**: 1.5:1 (servo 180° = gauge 270°)
- **Alternative**: Redesign gauge faces for 180° sweep

### Position Accuracy
- **Servo Resolution**: ~1° (adequate for most gauge applications)
- **Calibration**: Software calibration for each servo's mechanical tolerances
- **Deadband**: Implement small deadband to prevent servo jitter

## Power Supply Design

### Recommended Circuit
```
Vehicle 12V → Buck Converter → 5V 5A → Servo Power Bus
                             ↓
Arduino Nano ←──────────── 5V (for reference/logic)
```

### Components
- **Buck Converter**: LM2596 module (12V to 5V, 5A capability)
- **Filtering**: 1000μF capacitor on 5V rail
- **Protection**: 5A fuse on 12V input
- **Regulation**: Connect Arduino 5V pin to servo 5V (for common reference)

## Migration Benefits

### Cost Reduction
- **Per Gauge**: $8 (stepper+driver) → $2 (servo) = 75% savings
- **12 Gauges**: $96 → $24 = $72 savings
- **Additional**: No driver board wiring complexity

### Wiring Simplification
- **Stepper Setup**: 24 control wires (12 × 2 pins) + 36 power wires
- **Servo Setup**: 12 control wires + common power bus
- **Reduction**: 80% fewer wires

### Reliability Improvements
- **Fewer Components**: No driver boards to fail
- **Integrated Control**: Position feedback built into servo
- **Simpler Troubleshooting**: One component per gauge

## Conclusion

**The Arduino Nano CAN successfully drive 12 SG90 servos** with the following requirements:

✅ **Processing Power**: Sufficient
✅ **Memory**: Adequate with room to spare  
✅ **GPIO Pins**: 18 available, 12 needed
✅ **Control Capability**: Direct PWM control
❗ **Power Supply**: External 5V 5A supply required
❗ **Mechanical**: May need gear reduction for 270° gauges

**Recommendation**: Proceed with SG90 servo migration using Arduino Nano + external 5V power supply.