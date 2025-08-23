# Goblin Gauge - Available Gauges Overview

This document provides a comprehensive overview of all 12 available SG90 servo-driven gauges in the Goblin Gauge system.

## Visual Overview

![Goblin Gauge Available Gauges](./goblin-gauge-overview.png)

## Gauge Specifications

All gauges use the **SG90 micro servo** with the following common specifications:
- **Arc Range**: 180° (0° to 180° - half circle)
- **Control**: Single PWM pin per gauge
- **Power**: 5V (external power supply required)
- **Update Rate**: Configurable (default 50Hz)
- **Smooth Movement**: Gradual position changes with deadband filtering

## Individual Gauge Details

### 1. Speedometer 🚗
- **Range**: 0 - 150 mph
- **Unit**: mph  
- **Pin**: D4
- **PID**: 010D (Vehicle Speed)
- **Status**: ✅ Enabled by default
- **Description**: Primary speed gauge from OBD-II vehicle speed sensor

### 2. Tachometer 🔄
- **Range**: 0 - 6000 rpm
- **Unit**: rpm
- **Pin**: D5  
- **PID**: 010C (Engine RPM)
- **Status**: ✅ Enabled by default
- **Description**: Engine RPM from OBD-II crankshaft position sensor

### 3. Fuel Level ⛽
- **Range**: 0 - 100%
- **Unit**: %
- **Pin**: D6
- **PID**: 012F (Fuel Tank Level)
- **Status**: ✅ Enabled by default
- **Description**: Fuel tank level percentage from OBD-II

### 4. Coolant Temperature 🌡️
- **Range**: 40 - 120°C
- **Unit**: °C
- **Pin**: D7
- **PID**: 0105 (Engine Coolant Temperature)
- **Status**: ⚪ Disabled by default
- **Description**: Engine coolant temperature monitoring

### 5. Oil Pressure 🛢️
- **Range**: 0 - 100 psi
- **Unit**: psi
- **Pin**: D8
- **PID**: custom (aftermarket sensor required)
- **Status**: ⚪ Disabled by default
- **Description**: Engine oil pressure monitoring (requires aftermarket sensor)

### 6. Intake Air Temperature 🌬️
- **Range**: -20 - 80°C
- **Unit**: °C
- **Pin**: D9
- **PID**: 010F (Intake Air Temperature)
- **Status**: ⚪ Disabled by default
- **Description**: Air intake temperature from OBD-II

### 7. Throttle Position 🦵
- **Range**: 0 - 100%
- **Unit**: %
- **Pin**: D10
- **PID**: 0111 (Throttle Position)
- **Status**: ⚪ Disabled by default
- **Description**: Accelerator pedal position from OBD-II

### 8. Battery Voltage 🔋
- **Range**: 10 - 16V
- **Unit**: V
- **Pin**: D11
- **PID**: 0142 (Control Module Voltage)
- **Status**: ⚪ Disabled by default
- **Description**: Vehicle electrical system voltage

### 9. Boost Pressure 💨
- **Range**: -5 - 20 psi
- **Unit**: psi
- **Pin**: D12
- **PID**: custom (turbo/supercharger only)
- **Status**: ⚪ Disabled by default
- **Description**: Manifold boost pressure (turbocharged vehicles)

### 10. Exhaust Gas Temperature 🔥
- **Range**: 200 - 900°C
- **Unit**: °C
- **Pin**: D13
- **PID**: custom (aftermarket EGT sensor required)
- **Status**: ⚪ Disabled by default
- **Description**: Exhaust gas temperature monitoring

### 11. Oil Temperature 🛢️🌡️
- **Range**: 50 - 150°C
- **Unit**: °C
- **Pin**: A0 (digital mode)
- **PID**: custom (aftermarket sensor required)
- **Status**: ⚪ Disabled by default
- **Description**: Engine oil temperature monitoring

### 12. Transmission Temperature ⚙️🌡️
- **Range**: 60 - 120°C
- **Unit**: °C
- **Pin**: A1 (digital mode)
- **PID**: custom (aftermarket sensor required)
- **Status**: ⚪ Disabled by default
- **Description**: Transmission fluid temperature monitoring

## Configuration Commands

Use these serial commands to control individual gauges:

```
CONFIG LIST        - List all servo configurations  
CONFIG ENABLE <n>  - Enable servo n (0-11)
CONFIG DISABLE <n> - Disable servo n (0-11)
CONFIG TEST <n>    - Test individual servo n
STATUS            - Show all servo positions
```

## Power Requirements ⚠️

**CRITICAL**: External 5V 5A power supply required
- Arduino Nano's 500mA output insufficient for 12 servos
- Total servo load: ~2.4A (12 × 200mA average)
- Recommended: Buck converter from 12V vehicle power
- Filter capacitor: 1000μF for stable operation

## Pin Mapping

| Gauge # | Name | Arduino Pin | Type |
|---------|------|-------------|------|
| 0 | Speedometer | D4 | Digital PWM |
| 1 | Tachometer | D5 | Digital PWM |
| 2 | Fuel Level | D6 | Digital PWM |
| 3 | Coolant Temp | D7 | Digital PWM |
| 4 | Oil Pressure | D8 | Digital PWM |
| 5 | Intake Air Temp | D9 | Digital PWM |
| 6 | Throttle Position | D10 | Digital PWM |
| 7 | Battery Voltage | D11 | Digital PWM |
| 8 | Boost Pressure | D12 | Digital PWM |
| 9 | Exhaust Gas Temp | D13 | Digital PWM |
| 10 | Oil Temperature | A0 | Analog as Digital PWM |
| 11 | Trans Temperature | A1 | Analog as Digital PWM |

## System Benefits

- **75% Cost Reduction**: $8 → $2 per gauge (no driver boards)
- **4x Capacity Expansion**: 3 → 12 gauges
- **80% Wiring Reduction**: 1 pin vs 2 pins per gauge
- **Improved Reliability**: No external driver boards to fail
- **Enhanced Configurability**: Runtime enable/disable control

## Technical Specifications

- **Servo Type**: SG90 Micro Servo
- **Operating Voltage**: 4.8V - 6V
- **Operating Speed**: 0.1s/60° at 4.8V
- **Stall Torque**: 1.8kg/cm at 4.8V
- **Control Signal**: PWM (20ms period)
- **Pulse Width**: 1000-2000μs (0°-180°)
- **Connector**: Standard 3-pin servo connector

This system provides comprehensive vehicle monitoring with significant cost savings and improved reliability over the previous stepper motor implementation.