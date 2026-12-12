# Size & Aspect Ratio Presets

Pass `--preset <name>` to `scripts/render.mjs`, or override with `--width`, `--height`, and `--scale`.

| Preset | CSS Canvas | Default Scale | Output Pixels | Best For |
|---|---|---|---|---|
| `x-post` | `1920 × 1080` | `1.5` | `2880 × 1620` | X/Twitter widescreen posts, thread covers, YouTube thumbnails |
| `x-article` | `1500 × 600` | `2` | `3000 × 1200` | X Articles 5:2 header banner (safe-zone centered) |
| `og-image` | `1200 × 630` | `2` | `2400 × 1260` | Website Open Graph / link preview cards |
| `square` | `1080 × 1080` | `2` | `2160 × 2160` | Instagram carousel slides, square announcements |
| `portrait` | `1080 × 1350` | `2` | `2160 × 2700` | Instagram 4:5 feed cards, LinkedIn vertical posts |
| `vertical` | `1080 × 1920` | `1` | `1080 × 1920` | Reels / TikTok / Shorts covers & vertical Remotion frames |
| `video-hd` | `1920 × 1080` | `1` | `1920 × 1080` | Remotion 1080p full-frame plates or transparent overlays |
| `video-4k` | `3840 × 2160` | `1` | `3840 × 2160` | Remotion 4K plates or high-detail overlays |

## Safe-Zone Tips
- For `x-article` (5:2), keep headlines and key visual anchors inside the center `85%` horizontal and `80%` vertical area so feed previews never clip edges.
- For `vertical` (9:16), leave `180px` at the top and `280px` at the bottom clear of critical text to avoid platform UI overlays.
