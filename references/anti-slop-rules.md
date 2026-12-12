# Anti-Slop Rules for Visual Copy & Components

Great layout cannot save generic AI copy or cliché UI widgets. Follow these rules whenever writing headlines, decks, diagram labels, metric tiles, or HTML components for `deterministic-image-gen`.

*(Optional: If the user has installed the [`antislop-ai`](https://github.com/miqdadbadjuber/anti-slop) companion skills—such as `antislop` and `antislop-copywriting`—apply their full rulebook alongside this visual-asset guide.)*

---

## 1. Copywriting & Microcopy Rules

### Cut Empty AI Buzzwords
Never pad headlines, subtitles, or UI badges with hollow marketing adjectives that add zero factual meaning:
- **Avoid:** *seamless, seamlessly, revolutionary, revolutionize, game-changer, cutting-edge, robust, empower, supercharge, delve, unlock, paradigm shift, next-gen, unleash, tapestry, elevate your, embark on.*
- **Use instead:** Concrete nouns, verbs, and real behavior (e.g., *"One signature across 30+ chains"* instead of *"Seamless next-gen cross-chain revolution"*).

### Zero Fabricated Metrics or Social Proof
- **Never invent numbers, percentages, or claims** to fill a bento tile or status pill (e.g., do not make up *"99.9% faster"*, *"Trusted by 10,000+ teams"*, or *"Boost productivity by 43%"*).
- Only place stats, dates, quotes, or benchmarks supplied by the user or directly verified from project files.

### No Conversational Filler or Dramatic CTAs
- Cut throat-clearing openers (*"In today's fast-paced world..."*, *"Look no further"*, *"Let's dive in"*).
- Buttons, status bars, and labels should state the exact action or outcome (*"Intent Fulfilled"*, *"Export PNG"*, *"Read Below"*) rather than theatrical slogans (*"Embark on Your Journey Today"*).

### Clean Punctuation & Authentic Voice
- Avoid em-dash (`—`) overuse in visible banner copy; prefer periods, commas, colons, or middle dots (`·`) for metadata separators.
- **Do not over-sterilize:** Removing AI tropes should sharpen the author's real voice, not flatten it into robotic corporate text. Preserve opinionated phrasing, domain terminology, and personality provided by the user.

---

## 2. Visual Component Rules

### No Generic AI UI Tropes
- Avoid cheesy neon cyberpunk outer glows, rainbow/purple-cyan gradients, generic glowing brain/circuit backgrounds, and cluttered floating coin/sparkle stickers.
- Avoid noisy floating promo pills (*"AI-POWERED 2.0 BETA"*) unless the user explicitly requested a version badge.
- Every UI element in a banner or diagram must earn its space by illustrating the actual thesis, architecture, or comparison.

### Zero Leftover Placeholders
- Before final render, verify that starter template tokens (`@your_handle`, `Lorem ipsum`, `TBD`, `TODO`, `example.com`) have all been replaced with real content or intentionally omitted.

---

## 3. Automated Enforcement

Run the deterministic linter before or during rendering:

```bash
# Standalone lint check
node scripts/lint-html.mjs --in banner.html

# Render with non-blocking lint warnings
node scripts/render.mjs --in banner.html --out banner.png --preset x-post --lint

# Strict mode: block render if any slop or placeholder is detected
node scripts/render.mjs --in banner.html --out banner.png --preset x-post --lint-strict
```
