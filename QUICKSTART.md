# Quick Start Guide: X27 Motor Upgrade

## Hardware Shopping List

### Option 1: Arduino Mega Setup (12 Gauges Max)
- **Arduino Mega 2560** - $10-25
- **12x X27 stepper motors** - $60-120 (~$5-10 each)
- **ELM327 OBD-II adapter** - $10-20
- **5V power supply** (2A+) - $10-15
- **Breadboard/PCB + wires** - $10-20
- **Total**: ~$100-200

### Option 2: Arduino Nano Setup (4 Gauges Max) 
- **Arduino Nano** - $5-10
- **4x X27 stepper motors** - $20-40
- **ELM327 OBD-II adapter** - $10-20
- **Breadboard + wires** - $10-20
- **Total**: ~$45-90

## Pin Wiring Quick Reference

### Arduino Mega (Recommended for 12 gauges)
```
Gauge 0 (Speedometer): Pins 4,5,6,7
Gauge 1 (Tachometer):  Pins 8,9,10,11  
Gauge 2 (Fuel):        Pins 12,13,22,23
Gauge 3 (Coolant):     Pins 24,25,26,27
... continue pattern through Pin 53
OBD-II: Pins 2 (RX), 3 (TX)
```

### Arduino Nano (Max 4 gauges)
```
Gauge 0: Pins 4,5,6,7
Gauge 1: Pins 8,9,10,11
Gauge 2: Pins A0,A1,A2,A3 (used as digital)
Gauge 3: Pins A6,A7,12,13 (if needed)
OBD-II: Pins 2 (RX), 3 (TX)
```

## X27 Motor Wire Connection
Each X27 has 4 wires - connect to 4 consecutive Arduino pins:
```
X27 Wire 1 (A1) → Arduino Pin N
X27 Wire 2 (A2) → Arduino Pin N+1  
X27 Wire 3 (B1) → Arduino Pin N+2
X27 Wire 4 (B2) → Arduino Pin N+3
```

## Software Setup
1. **Upload Arduino code**: `goblin-gauge.ino`
2. **Install libraries**: Only built-in libraries needed (no AccelStepper)
3. **Configure gauges**: Edit `config.yaml` or use GUI tool
4. **Test**: Use serial commands `STATUS`, `TEST`

## Serial Commands
- `STATUS` - Show current gauge positions and pins
- `TEST` - Run full gauge sweep test
- `CONFIG SET GAUGES 6` - Enable 6 gauges
- `CONFIG LIST` - Show available commands

## Configuration Notes
- **Default**: 3 gauges enabled (Speedometer, Tachometer, Fuel)
- **Expansion**: Set active gauge count up to 12
- **PID mapping**: Automatic for common OBD-II parameters
- **GUI tool**: Use for easy visual configuration

## Troubleshooting
- **No movement**: Check 4-wire connections, power supply
- **Erratic movement**: Verify pin assignments, no conflicts
- **Can't read OBD**: Check ELM327 connection, vehicle compatibility
- **Not enough pins**: Consider Arduino Mega upgrade

## Cost Savings vs External Drivers
- **3 gauges**: Save ~$9-24 (no driver boards)
- **12 gauges**: Save ~$36-96 (no 12x drivers)
- **Simplified wiring**: 4 wires vs 6+ per gauge