# GaugeForge Configuration GUI

Cross‑platform Electron desktop application for authoring and validating GaugeForge YAML configurations (schema v1.1). This GUI is the *recommended* way to maintain `config.yaml` — manual edits are still possible, but the app enforces validation in real time.

## Feature Highlights

- Visual gauge list (enable/disable & positional ordering)
- Pin assignment editor (a1,a2,b1,b2) with instant duplicate conflict highlighting
- PID search & selection (standard + enhanced GM examples from `pids.yaml`)
- Real‑time validation (pin conflicts, min/max sanity, unknown PID, missing fields, color format)
- Illumination & RGB editor (A0 dim sense + RGB channels + default color)
- Theme tokens (background / primary / secondary / danger) under `ui.colorScheme` with live preview
- Global section forms: `stepper`, `illumination`, `ui`, `obd`
- Export / Save / Save As YAML (atomic writes)
- Example configuration loader (`examples/` directory)
- Unsaved changes indicator & dirty state protection on exit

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

1. File → Open (existing) or File → New (blank) / Load Example
2. Add / edit gauges (PID, unit, min/max, pins, gaugeType, position)
3. Adjust global sections: `stepper`, `illumination`, `ui`, `obd`
4. Watch validation panel; resolve warnings until "All checks passed"
5. Save / Export YAML → commit → flash firmware

## Configuration Notes (v1.1)

- Use `stepsPerRevolution: 945` for X27 (315° * 3 logical steps/°). Adjust only if firmware mapping changes.
- `illumination` supersedes legacy root `rgb` key (migrate old configs automatically if possible).
- `pidDatabase.enabled` flag chosen for future inline overlays (`customPIDs`).
- `gaugeType` must match an available layout asset (single, dual-* variants, quad-* variants).
- `microstepping` is a logical smoothing parameter; physical driver microstepping not yet abstracted.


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

- All four coil pins required per gauge (`a1,a2,b1,b2`).
- No duplicate pin usage across different gauges.
- PID must exist in loaded `pids.yaml` (or match enhanced pattern `^22[0-9A-Fa-f]{4}$`).
- `minValue < maxValue` and ranges should be plausible (warn on extreme spans).
- Color values: hex `#RRGGBB` or RGB integer channels 0‑255.
- Steps per revolution must be a positive integer.
- Reserved pins (future expansion) will raise warnings when implemented.

## Troubleshooting

| Issue | Cause | Resolution |
| ----- | ----- | ---------- |
| Pins highlighted / flagged | Duplicate usage | Reassign one gauge's pins |
| PID warning badge | Unknown code | Add to `pids.yaml` or fix typo |
| Save fails | Permission / readonly path | Save As to user-writable directory |
| Window blank | Node modules missing | Delete `node_modules` & re-run `npm install` |
| Validation never clears | Hidden field invalid | Expand all panels, check for red inputs |
| Colors not applied | Cached style theme | Toggle theme or restart GUI |

## Development

Key files:

- `main.js`: App lifecycle, IPC, file dialogs, persistence
- `renderer/index.html`: Structural markup & components
- `renderer/script.js`: State management, rendering, validation logic
- `renderer/styles.css`: Dark theme, color tokens, layout

Add new schema fields by:
1. Extending the HTML form (group under appropriate section)
2. Updating load/save serialization logic
3. Adding validation rule (central validator in `script.js`)
4. Mapping color tokens / UI preview if visual
5. Adding example usage in `examples/`

Planned internal refactors:
- Modular validation registry
- PID cache invalidation on file change watchers
- Theme token synchronization with website via shared JSON manifest

## Contributing

1. Fork & branch
2. Implement feature
3. Validate on at least one additional OS if possible
4. Submit PR

## License

See main project licensing and trademark documents under `gaugeforge-site/`.