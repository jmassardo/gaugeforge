---
layout: docs
title: Contributing
permalink: /docs/contributing/
---

Thanks for your interest! By contributing you agree your changes are licensed under the project’s code + hardware + trademark policies (see Licensing doc & repository root files).

## Contribution Workflow
1. Fork the repository & create a feature branch (`feat/<short-topic>` or `fix/<issue-id>`)
2. If you modify schema keys (config or PID structure):
	- Update `gaugeforge-site/docs/` relevant page(s)
	- Update root `README.md` snapshot
	- Update GUI forms & validation logic
	- Provide or adjust an example in `gui/examples/`
3. Run GUI locally (`cd gui && npm install && npm start`) and ensure validation panel is clean with modified examples.
4. For firmware changes: build `gaugeforge.ino` for Mega (and optionally Uno) to confirm no compile regressions.
5. Keep commits atomic & descriptive (imperative mood: "Add", "Fix", "Refactor").
6. Open a Pull Request referencing any related issues; include a brief test description.

## Documentation Standards
- Use American English spelling (consistency)
- Wrap lines at ~120 chars where practical in Markdown
- Prefer present tense and active voice
- When adding a new advanced feature, include a brief rationale section

## GUI / Firmware Sync Checklist
- [ ] New config keys documented
- [ ] GUI form field + default added
- [ ] Validation rule implemented (if applicable)
- [ ] Example updated / added
- [ ] Root README updated (snapshot + features)

## Issue Labels (Suggested)
- `bug` – Incorrect behavior
- `enhancement` – New feature / improvement
- `schema` – Changes to configuration structure
- `docs` – Documentation-only updates
- `gui` – GUI-specific change
- `firmware` – Arduino sketch change

## Code Style (Firmware)
- Keep functions short; extract repeated logic
- Avoid dynamic allocation in hot loops
- Use explicit widths (`uint16_t`) for on-wire data mappings

## PID Additions
When adding PIDs in `pids.yaml`:
- Provide realistic `minValue` / `maxValue`
- Ensure formula uses uppercase A,B,C,D
- Include `responseBytes`
- Set appropriate `manufacturer` value (Universal for standard OBD-II, specific manufacturer for enhanced PIDs)
- Add a note in PR description if value range is vehicle-specific

## Security & Safety
- Avoid introducing blocking delays in the main OBD polling loop
- Validate all external inputs (future network features)

## Release Notes
If the change is user-visible, add a bullet to `RELEASES.md` under an "Unreleased" section (create if missing). The automation scripts will incorporate it during tagging.

---
Questions? Open an issue or start a discussion thread.
