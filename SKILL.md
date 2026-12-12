---
name: deterministic-image-gen
description: >-
  Generate pixel-perfect, deterministic visual assets (editorial covers, X/Twitter
  banners, architecture diagrams, comparison cards, Open Graph images, and
  transparent Remotion video overlays) from HTML/CSS/SVG rendered via Playwright
  and headless Chromium. Use whenever the user wants crisp typography, exact
  brand colors, diagrams, or code-editable visuals without AI image-generation
  artifacts. Supports interactive onboarding, persistent saved themes, and batch
  rendering for Remotion video projects.
---

# Deterministic Image Generator

Create sharp, reproducible graphics by writing clean HTML/CSS/SVG layouts and rendering them through headless Chromium (`scripts/render.mjs`). Unlike diffusion image generators, text never warps, hex colors stay exact, and every asset remains editable and reusable.

## Step 1: Check Saved Preferences & Ask Before Designing

Before generating HTML, check what themes and preferences are already saved:

```bash
node ./scripts/themes.mjs list
```

1. **If this is the user's first run (or preferences are unspecified in the prompt)**, ask concisely before drafting:
   - **Canvas size / aspect ratio**: Offer presets from [presets.md](./references/presets.md) (`x-post` 16:9, `x-article` 5:2, `og-image`, `square`, `portrait`, `vertical` 9:16, `video-hd` / `video-4k` for Remotion) or custom `WxH`.
   - **Theme & palette**: Show available saved/built-in themes (`aurora-editorial`, `swiss-light`, `cobalt-research`, `monochrome-ink`, `amber-terminal`, `emerald-fintech`, `crimson-press`, `violet-studio`, `nordic-frost`, `terracotta-warm`, plus any saved user themes) or let the user define new brand colors/fonts.
   - **Design type**: e.g., editorial split cover (`editorial-split.html`), layered architecture diagram (`architecture-stack.html`), before/after comparison (`comparison-card.html`), metrics bento (`metrics-bento.html`), release changelog (`changelog-release.html`), thread cover roadmap (`thread-cover-checklist.html`), quote card (`quote-card.html`), or transparent Remotion overlay (`remotion-overlay-card.html`).
   - **Attribution / watermark**: Optional handle, publication name, or tag.
2. **Offer to save their chosen theme/preferences** for future reuse (while reminding them they can always override or pick another design anytime):
   ```bash
   node ./scripts/themes.mjs save <theme-name> --bg "#..." --surface "#..." --text "#..." --muted "#..." --accent "#..." --set-default
   node ./scripts/themes.mjs save-prefs --theme <theme-name> --preset <preset> --design-type <type> --author "@handle"
   ```
3. **If the user already has a saved default theme**, confirm whether they want to reuse it or switch to a different theme/layout for this image.

## Step 2: Design the HTML/CSS/SVG Source

Read [design-principles.md](./references/design-principles.md) and [anti-slop-rules.md](./references/anti-slop-rules.md) before authoring new layouts so both typography and copy look like intentional human craft rather than generic AI templates.

- **Companion Skill Pairing (`antislop-ai`):** If the user has installed [`antislop-ai`](https://github.com/miqdadbadjuber/anti-slop) (`antislop` / `antislop-copywriting`) in their agent environment, apply its filters alongside `anti-slop-rules.md` when drafting headlines, decks, CTA buttons, and UI components.
- Start from the closest file in `./templates/` (`editorial-split.html`, `architecture-stack.html`, `comparison-card.html`, `metrics-bento.html`, `changelog-release.html`, `thread-cover-checklist.html`, `quote-card.html`, `remotion-overlay-card.html`) or write a bespoke HTML file that consumes CSS variables (`--bg`, `--surface`, `--surface-alt`, `--text`, `--muted`, `--accent`, `--accent-ink`, `--border`, `--font-display`, `--font-serif`, `--font-mono`).
- Using those CSS variable names allows `--theme <name>` in `render.mjs` to re-theme any layout automatically.
- Keep `html, body` fixed to `100vw` × `100vh` with `overflow: hidden` so the output matches the target aspect ratio cleanly.
- Never invent fake stats/metrics and always replace starter placeholders (`@your_handle`, `Lorem ipsum`, `TBD`).

## Step 3: Lint & Render via `scripts/render.mjs`

Run a quick environment check on first use in a new machine:

```bash
node ./scripts/render.mjs --check
```

Render with built-in anti-slop linting enabled (catches AI buzzwords, em-dash overuse, neon clichés, and forgotten placeholders before delivery):

```bash
node ./scripts/render.mjs \
  --in ./banner.html \
  --out ./banner.png \
  --preset x-post \
  --theme aurora-editorial \
  --lint
```

Key flags:
- `--preset <name>` or `--width <px> --height <px> --scale <n>`
- `--theme <name>` to inject saved/built-in CSS tokens
- `--lint` (warn on slop/placeholders) or `--lint-strict` (abort render on any finding)
- `--transparent` (plus `--force-transparent` if needed) for alpha-channel PNG/WebP overlays
- `--batch <manifest.json>` to render many assets in a single Chromium launch
- `--offline` to block external network requests when working offline

## Step 4: Verify Output Visually

Always inspect the rendered PNG/JPG/WebP using your image-reading tool before delivering it to the user:
- Confirm zero clipped text, no card overflow, clean contrast, and accurate spelling of handles/terms.
- If anything looks cramped, adjust CSS spacing or font sizes and re-render.

## Pairing with Remotion Video Projects

When invoked inside or alongside a Remotion repository, read [remotion-integration.md](./references/remotion-integration.md) for:
- Rendering transparent UI cards/diagrams directly into the Remotion project's `public/assets/` using `--preset video-hd` (or `vertical`) + `--transparent` + `--batch`.
- Exporting the active theme (`node ./scripts/themes.mjs get <name> --css`) so Remotion scenes and static X/social banners share identical colors and typography.
