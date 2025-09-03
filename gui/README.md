# GaugeForge Configuration GUI

Cross-platform Electron desktop application for authoring and validating GaugeForge YAML configurations (schema v1.1).

## Feature Highlights

- Visual gauge list with enable/disable & ordering
- Pin assignment (a1,a2,b1,b2) per X27 gauge + conflict detection
- PID selection from `pids.yaml` (standard + enhanced examples)
- Real-time validation (pin conflicts, range sanity, unknown PID, missing fields)
- Illumination & RGB editor (A0 sense + RGB pins & default color)
- Theme tokens (background, primary, secondary, danger) under `ui.colorScheme`
- Export / Save / Save As YAML
- Example configuration loader

## Installation

### Pre-built Releases

Download packages from the main project releases page (see root README).

### From Source

```bash
cd gui
npm install
npm start
```

### Build Distributables

```bash
npm run build        # current platform
npm run build:win
npm run build:mac
npm run build:linux
```

## Usage Flow

1. Load existing `config.yaml` or start blank
2. Add / edit gauges (set PID, min/max, pins, gaugeType, position)
3. Adjust global sections: `stepper`, `illumination`, `ui`, `obd`
4. Resolve validation warnings (sidebar)
5. Export YAML and flash firmware

## Configuration Notes (v1.1)

- `stepsPerRevolution` placeholder must be set to actual X27 value you adopt
- `illumination` supersedes legacy root `rgb` key
- `pidDatabase.enabled` flag allows future override layering
- `gaugeType` must match an available layout asset (single, dual-*, quad-*)


## YAML Gauge Example

```yaml
tachometer:
  name: Tachometer
  gaugeType: dual-top
  pid: 010C
  unit: rpm
  minValue: 0
  maxValue: 8000
  pins: { a1: 6, a2: 7, b1: 8, b2: 9 }
  position: 2
  enabled: true
```

## Validation Rules

- All four coil pins required per gauge
- No duplicate pin usage across gauges
- PID must exist in loaded `pids.yaml` (or accepted custom pattern)
- Min < Max; ranges should be realistic
- Color values must be valid hex or integer channel values where applicable

## Troubleshooting

| Issue | Cause | Resolution |
| ----- | ----- | ---------- |
| Pins flagged red | Duplicate usage | Reassign conflicting pins |
| PID warning | Unknown code | Add to `pids.yaml` or correct typo |
| No save output | Write permission issue | Choose different location / run with access |
| GUI blank window | Corrupt install / missing deps | Re-run `npm install` |

## Development

Key files:

- `main.js`: IPC + file operations
- `renderer/index.html`: Layout & forms
- `renderer/script.js`: State, validation, events
- `renderer/styles.css`: Styling

Add fields by extending HTML + script handling; update validation where needed.

## Contributing

1. Fork & branch
2. Implement feature
3. Validate on at least one additional OS if possible
4. Submit PR

## License

See main project licensing and trademark documents under `gaugeforge-site/`.