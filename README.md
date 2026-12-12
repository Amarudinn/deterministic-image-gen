# deterministic-image-gen

> Pixel-perfect, code-rendered editorial banners, architecture diagrams, social cards, and transparent Remotion video assets via HTML/CSS/SVG + Playwright.

![Showcase Banner](./examples/when-the-chain-stops-being-the-product.png)

## Why Deterministic Instead of Diffusion AI?

AI image generators excel at illustration, not graphic design. When you need **crisp typography**, **exact hex brand colors**, **accurate diagrams**, and **repeatable layouts**, generating code and rendering it through headless Chromium gives you:

- **Zero typo / warped-lettering artifacts** — every character, handle, and technical term is rendered natively.
- **100% brand & layout consistency** — save your favorite color/font theme once and reuse it across essays, threads, and videos.
- **Instant edits** — change one headline or resize from `16:9` to `5:2` in seconds without regenerating from scratch.
- **Remotion-ready** — export `--transparent` PNG overlays or batch-render scene cards straight into a Remotion project's `public/` directory.

---

## Features

- **Cross-platform auto-detection** (`playwright-core` + local Chrome, Edge, Brave, or Chromium on Windows, macOS, and Linux — no 300 MB browser download needed if you already have a browser installed).
- **Interactive agent onboarding (`SKILL.md`)** — asks for your canvas size, theme, and design style on first run, saves your preferences for future sessions, and still lets you switch designs anytime.
- **Persistent Theme Store (`scripts/themes.mjs`)** — comes with **10 curated built-in themes** (dark, light, press, fintech, research, terminal, and studio palettes) plus CLI commands to save/override/delete your own brand tokens.
- **8 Responsive Starter Templates** — editorial covers, system architecture stacks, before/after comparisons, KPI bento dashboards, changelog announcements, thread covers, quote cards, and alpha-transparent Remotion overlays.
- **Ready-to-use Presets** — `x-post` (`1920×1080 @1.5x`), `x-article` (`1500×600 @2x`), `og-image` (`1200×630 @2x`), `square`, `portrait`, `vertical` (`1080×1920`), `video-hd`, and `video-4k`.
- **Batch & Alpha Transparency** — `--batch manifest.json` renders multiple assets in a single browser launch; `--transparent` preserves alpha channels for video overlays.
- **Built-in Anti-Slop Guardrails** — includes `references/anti-slop-rules.md`, a zero-dependency deterministic HTML linter (`scripts/lint-html.mjs` + `--lint` / `--lint-strict`), and native pairing guidance for [`antislop-ai`](https://github.com/miqdadbadjuber/anti-slop).

---

## Installation

### 1. Clone into your AI agent's skills directory

**Global (available across all projects):**
```bash
git clone https://github.com/Amarudinn/deterministic-image-gen.git ~/.agents/skills/deterministic-image-gen
cd ~/.agents/skills/deterministic-image-gen
npm install
```

**Or project-local (inside a single repository, e.g. a Remotion project):**
```bash
git clone https://github.com/Amarudinn/deterministic-image-gen.git .agents/skills/deterministic-image-gen
cd .agents/skills/deterministic-image-gen
npm install
```

### 2. Verify environment
```bash
node scripts/render.mjs --check
```
If you use a non-standard browser install path, set `DIG_BROWSER_PATH` or pass `--browser-path`.

---

## CLI Quick Reference

### Render an HTML layout to PNG / JPEG / WebP
```bash
node scripts/render.mjs \
  --in templates/editorial-split.html \
  --out out/banner.png \
  --preset x-post \
  --theme aurora-editorial
```

### Render a transparent overlay for Remotion
```bash
node scripts/render.mjs \
  --in templates/remotion-overlay-card.html \
  --out ../my-remotion-video/public/assets/card.png \
  --preset video-hd \
  --transparent
```

### Manage & Save Reusable Themes
```bash
# List built-in & saved themes + active defaults
node scripts/themes.mjs list

# Save a custom brand theme and make it the default
node scripts/themes.mjs save my-brand \
  --bg "#0B0E14" \
  --surface "#141923" \
  --text "#F8FAFC" \
  --muted "#94A3B8" \
  --accent "#38BDF8" \
  --set-default

# Export theme tokens as CSS custom properties
node scripts/themes.mjs get my-brand --css

# Delete a user-saved custom theme (built-in themes are protected)
node scripts/themes.mjs delete my-brand
```

### Anti-Slop Linting (Built-in + Optional `npx antislop-ai`)

Catch generic AI buzzwords, forgotten placeholders (`@your_handle`, `Lorem ipsum`), em-dash overuse, and neon UI clichés before rendering:

```bash
# Standalone check
node scripts/lint-html.mjs --in banner.html --strict

# Render with non-blocking warnings
node scripts/render.mjs --in banner.html --out banner.png --preset x-post --lint

# Strict mode: block render if any anti-slop issue is found
node scripts/render.mjs --in banner.html --out banner.png --preset x-post --lint-strict
```

**Optional Companion Skill — Pair with `antislop-ai`:**  
For even stricter copywriting and UI filtering across your entire agent workspace, pair `deterministic-image-gen` with [`miqdadbadjuber/anti-slop`](https://github.com/miqdadbadjuber/anti-slop):

```bash
npx antislop-ai
# or via skills.sh
npx skills add miqdadbadjuber/anti-slop
```

When installed alongside `deterministic-image-gen`, `SKILL.md` automatically instructs your agent to apply `antislop` / `antislop-copywriting` rules to all headlines, microcopy, and UI components before rendering.

### Run automated smoke tests
```bash
npm test
```

### List available dimension presets
```bash
node scripts/render.mjs --list-presets
```

---

## Built-in Templates (8)

All templates adapt cleanly across widescreen (`16:9`, `5:2`, `1200×630`), square (`1:1`), and vertical (`4:5`, `9:16`) presets and re-theme automatically via `--theme <name>`.

| Template | Best For |
|---|---|
| `templates/editorial-split.html` | Long-form essay covers, X posts, blog hero banners |
| `templates/architecture-stack.html` | 3-layer system, protocol, or AI agent architecture diagrams |
| `templates/comparison-card.html` | Before / After workflow or legacy vs. modern comparisons |
| `templates/metrics-bento.html` | KPI milestones, quarterly snapshots, performance benchmarks |
| `templates/changelog-release.html` | Product launches, open-source releases (`v1.0.0`), GitHub social cards |
| `templates/thread-cover-checklist.html` | High-retention X/LinkedIn thread covers with 3-point roadmap |
| `templates/quote-card.html` | Pull-quotes, thesis statements, announcements |
| `templates/remotion-overlay-card.html` | Alpha-transparent UI cards for Remotion video compositions |

## Built-in Themes (10)

| Theme Name | Style | Palette |
|---|---|---|
| `aurora-editorial` | Dark Editorial | Obsidian `#0A0C0B` + Aurora Lime `#CBEB90` |
| `swiss-light` | Light Editorial | Warm Paper `#F6F5F1` + International Orange `#E84C22` |
| `cobalt-research` | Dark Technical | Slate Navy `#090E1A` + Sky Cobalt `#38BDF8` |
| `monochrome-ink` | Gallery Minimal | Stark Black `#080808` + Pure White `#FFFFFF` |
| `amber-terminal` | Market / Data | Carbon `#0C0B09` + Terminal Amber `#F59E0B` |
| `emerald-fintech` | DeFi / Infra | Forest Obsidian `#07110D` + Mint Emerald `#34D399` |
| `crimson-press` | Editorial Print | Newsprint `#FAF8F5` + Press Crimson `#B91C1C` |
| `violet-studio` | AI / Creative Tech | Obsidian Indigo `#0B0914` + Soft Violet `#A78BFA` |
| `nordic-frost` | Light SaaS / Docs | Cool Frost `#F1F5F9` + Royal Blue `#2563EB` |
| `terracotta-warm` | Warm Studio | Espresso `#14110F` + Terracotta `#E07A5F` |

---

## Repository Structure

```text
deterministic-image-gen/
├── SKILL.md                        # Agent instructions & interactive discovery workflow
├── package.json                    # Minimal dependency (playwright-core) + npm test
├── scripts/
│   ├── render.mjs                  # Cross-platform HTML/CSS/SVG -> PNG/JPG/WebP renderer
│   ├── lint-html.mjs               # Deterministic anti-slop & placeholder HTML linter
│   ├── themes.mjs                  # Theme & preference persistence CLI
│   └── lib/config.mjs              # Shared presets, browser detection, and store helpers
├── references/
│   ├── design-principles.md        # Swiss grid & typography guidelines
│   ├── anti-slop-rules.md          # Visual copywriting & component anti-slop rules
│   ├── presets.md                  # Social, web, and video dimension specs
│   └── remotion-integration.md     # Guide for pairing with Remotion video projects
├── templates/                      # 8 responsive, token-driven HTML/CSS/SVG templates
├── themes/                         # 10 built-in dark & light JSON themes
├── tests/
│   └── smoke.test.mjs              # Automated CLI, theme, and render test suite
└── examples/
    ├── when-the-chain-stops-being-the-product.html
    └── when-the-chain-stops-being-the-product.png
```

---

## License

MIT © [Amarudinn](https://github.com/Amarudinn)
