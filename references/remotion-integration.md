# Integrating `deterministic-image-gen` with Remotion

Use this workflow when pairing deterministic graphics with a Remotion video project (either inside the same workspace or by pointing to a Remotion project's `public/` directory).

## 1. Two Ways to Combine with Remotion

### Pattern A: Pre-Rendered High-DPI Plates & Transparent Overlays (Fastest)
Generate static visual plates, UI mockups, architecture diagrams, or lower-third cards into the Remotion project's `public/assets/` folder, then animate their transform/opacity/camera motion inside Remotion (`<Img src={staticFile('assets/card.png')} />`).

- **Use `--transparent`** so cards and diagrams sit cleanly over Remotion's animated backgrounds, gradients, or particle layers:
  ```bash
  node /path/to/deterministic-image-gen/scripts/render.mjs \
    --in scene-card.html \
    --out /path/to/remotion-app/public/assets/scene-card.png \
    --preset video-hd \
    --transparent \
    --theme aurora-editorial
  ```
- **Use `--batch manifest.json`** when generating multiple scene cards for one video in a single Chromium launch:
  ```json
  [
    {
      "in": "./scenes/01-hook.html",
      "out": "../remotion-project/public/assets/01-hook.png",
      "preset": "video-hd",
      "transparent": true,
      "theme": "aurora-editorial"
    },
    {
      "in": "./scenes/02-architecture.html",
      "out": "../remotion-project/public/assets/02-architecture.png",
      "preset": "video-hd",
      "transparent": true,
      "theme": "aurora-editorial"
    }
  ]
  ```
  Run once:
  ```bash
  node scripts/render.mjs --batch manifest.json
  ```

### Pattern B: Shared Theme Tokens Between Static Banners & Remotion Scenes
Keep your video and your X announcement banner visually identical by pulling the saved theme JSON (`node scripts/themes.mjs get <theme-name>`) directly into your Remotion theme module:

```ts
// Inside your Remotion project: src/theme.ts
import themeJson from '../.deterministic-image-gen/themes/my-brand.json';

export const THEME = themeJson.tokens;
```

Or export CSS custom properties into Remotion's stylesheet:
```bash
node scripts/themes.mjs get aurora-editorial --css > ../remotion-project/src/theme-tokens.css
```

## 2. Dimension Alignment Rules
- **16:9 Landscape Video (`1920x1080`):** Use `--preset video-hd` (`scale: 1`) for full-frame plates, or `--scale 2` for cards you plan to zoom/pan (`scale(1.3)`+) in Remotion without pixelation.
- **9:16 Vertical Video (`1080x1920`):** Use `--preset vertical` (`scale: 1`) for exact frame alignment, or `scale: 2` for zoomable overlays.
- **4K Video (`3840x2160`):** Use `--preset video-4k`.

## 3. Transparent Overlay HTML Pattern
When creating overlay cards for Remotion, keep `html, body` transparent and style only the card container:

```css
html, body {
  margin: 0;
  width: 1920px;
  height: 1080px;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
}
```
Render with `--transparent` (and `--force-transparent` if adapting an existing full-background template).
