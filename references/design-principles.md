# Design Principles (Anti-AI-Slop Checklist)

Why code-rendered graphics outperform diffusion image generators for covers, diagrams, and social cards: typography stays razor-sharp, brand hex values never drift, alignment obeys a mathematical grid, and every element is directly editable.

To ensure outputs look like deliberate graphic design rather than generic templates or AI slop, follow these rules:

## 1. Visual Hierarchy & Swiss Grid Discipline
- **Frame & Structure:** Anchor layouts with explicit 1px hairlines (`var(--border)`), top publication headers, and bottom attribution footers—or remove framing intentionally for full-bleed transparent overlays.
- **Breathing Room:** Keep at least 20–30% negative space. Never cram every corner with badges or stats.
- **One Focal Point:** Pair a single strong typographic statement (left or top) with one conceptual visual artifact (UI card, layered architecture stack, before/after table, or SVG diagram).

## 2. Typographic Contrast
- **Display Scale:** Headlines should dominate (`72px–108px` on a `1920x1080` canvas) with tight tracking (`-0.03em` to `-0.04em`) and compact leading (`0.96–1.05`).
- **Editorial Accent Pairing:** Highlight 1–2 key words in italic serif (`var(--font-serif)`) tinted with `var(--accent)` for human editorial warmth.
- **Technical Metadata:** Use uppercase `var(--font-mono)` at `12px–16px` with generous tracking (`0.12em–0.18em`) for eyebrows, labels, and chips.

## 3. Avoid "AI Generic" Clichés
- **Never** use cheesy neon cyberpunk blooms, glowing brain/network clichés, fake 3D spheres, or cluttered floating coin icons.
- **Instead** use:
  - Crisp hairline borders (`1px solid var(--border)`) and corner registration crosshairs (`+`).
  - Subtle dot-matrix grids (`radial-gradient`) masked with linear gradients.
  - Ultra-subtle analog film grain (`<feTurbulence>` SVG filter at `opacity: 0.04`).
  - Realistic UI cards or clean SVG flowcharts that directly illustrate the essay or video topic.

## 4. Contrast & Mobile Readability
- Remember that X/Twitter and LinkedIn thumbnails shrink heavily on mobile feeds.
- Body/deck copy on a `1920x1080` canvas should be at least `24px–28px`.
- Micro-labels and chips should stay at `>= 12px` with high-enough contrast (`>= 4.5:1` for primary copy, `>= 3:1` for recessed background layers).

## 5. Verification Before Delivery
After rendering any image with `scripts/render.mjs`, inspect the output image directly:
1. Check for clipped text, unexpected line wraps, or overflowing cards.
2. Confirm custom fonts loaded cleanly.
3. Verify handles, brand names, and numbers match the user's exact spelling.
