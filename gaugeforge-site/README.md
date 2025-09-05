# GaugeForge Website (Jekyll)

Documentation + marketing site for GaugeForge. Content aligns with the Electron GUI (configuration editor) and firmware schema v1.1. Keep color tokens and terminology synchronized with `gui/`.

## Quick start

If you have a modern user‑space Ruby (recommended):

```bash
bundle install
bundle exec jekyll serve
# visit http://localhost:4000
```

### Using Homebrew Ruby (macOS, avoids system Ruby permissions)

```bash
brew install ruby
echo 'export PATH="/opt/homebrew/opt/ruby/bin:$PATH"' >> ~/.zshrc
exec zsh
gem install bundler
bundle install
bundle exec jekyll serve --livereload
```

### Fresh lockfile
If upgrading Ruby or hitting native gem issues:

```bash
mv Gemfile.lock Gemfile.lock.bak
bundle install
```

### Build (no server)
```bash
bundle exec jekyll build
```

### Development conventions
* Do not commit `_site/` (output). Ensure it stays in `.gitignore`.
* Keep color tokens in `assets/css/gaugeforge.css` aligned with GUI (`renderer/styles.css`). Consider generating both from a future shared JSON.
* Prefer utility classes (`.surface`, `.muted`, `.divider`) over ad‑hoc inline styles.
* Use semantic headings and keep hero copy concise (<160 chars primary sentence for SEO snippet).
* When schema changes: update docs (`/docs/*`), root `README.md`, GUI form labels, and examples together.

### Common issues
| Symptom | Fix |
| ------- | --- |
| `cannot load such file -- bigdecimal` | Add `gem 'bigdecimal'` (already in Gemfile) + `bundle install` |
| Permissions writing to system gems | Use Homebrew Ruby or `bundle install --path vendor/bundle` |
| Very slow first build | Sass + cold cache; subsequent builds are faster |

### Releasing site
Typically built/deployed by GitHub Pages or a CI step:
1. `bundle exec jekyll build`
2. Upload `_site/` contents to hosting (Pages / static bucket). Do not commit `_site/`.

---

## Color palette (tokens)
- `--gf-bg`: `#0B0B0D`
- `--gf-surface`: `#16171A`
- `--gf-surface-alt`: `#1E1F23`
- `--gf-text`: `#F2F2F2`
- `--gf-muted`: `#B6B8BB`
- `--gf-accent`: `#FF4D23`
- `--gf-link`: `#2EC4FF`
- `--gf-highlight`: `#a4a4a4`
- `--gf-success`: `#39D98A`
- `--gf-border`: `#23252A`

GUI parity: any palette drift should be intentional; update both site + app together when changing core brand colors. The GUI is source of truth for interactive schema behavior; the site is canonical narrative reference.

## Licensing intention
You indicated: source open, but **no third-party selling**. This is *not* OSI “open source.”
This repo ships with placeholders:
- `LICENSE_CODE`: PolyForm Noncommercial 1.0.0 (link).
- `LICENSE_HARDWARE`: CC BY-NC 4.0 (link).
- `TRADEMARK_POLICY.md`: protect the GaugeForge name/marks.

Replace placeholders with full texts before publishing. Not legal advice.
