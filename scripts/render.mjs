#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import {
  findBrowserExecutable,
  loadTheme,
  parseCliArgs,
  PRESETS,
  readJsonFile,
  themeToCssVars,
} from './lib/config.mjs';
import { lintHtmlFile } from './lint-html.mjs';

const KNOWN_FLAGS = new Set([
  'in',
  'out',
  'preset',
  'width',
  'height',
  'scale',
  'format',
  'quality',
  'transparent',
  'force-transparent',
  'theme',
  'wait',
  'timeout',
  'full-page',
  'offline',
  'lint',
  'lint-strict',
  'browser-path',
  'batch',
  'check',
  'list-presets',
  'help',
]);

function printHelp() {
  console.log(`
deterministic-image-gen renderer (HTML/CSS/SVG -> PNG/JPEG/WebP)

Usage:
  node scripts/render.mjs --in <file.html> --out <file.png> [options]
  node scripts/render.mjs --batch <manifest.json>
  node scripts/render.mjs --check
  node scripts/render.mjs --list-presets

Options:
  --in <path>            Input HTML file
  --out <path>           Output image path (.png, .jpg, .jpeg, .webp)
  --preset <name>        Canvas preset (see --list-presets)
  --width <px>           Viewport width in CSS pixels (16..8192, default: 1920 or preset)
  --height <px>          Viewport height in CSS pixels (16..8192, default: 1080 or preset)
  --scale <number>       Device scale factor (0.25..4, default: preset or 1.5)
  --theme <name>         Inject CSS custom properties from a saved or built-in theme
  --format <type>        png | jpeg | webp (auto-detected from --out extension)
  --quality <1-100>      JPEG quality (default: 92)
  --transparent          Omit default background for transparent PNG/WebP overlays (Remotion-ready)
  --force-transparent    Force html/body background transparent when using --transparent
  --offline              Block external http(s) requests so offline renders never stall
  --lint                 Run anti-slop linter on input HTML and include findings in output
  --lint-strict          Abort render with exit code 1 if anti-slop linter finds any issues
  --wait <ms>            Extra settle delay after fonts load (0..30000, default: 150)
  --timeout <ms>         Page load timeout in ms (1000..120000, default: 15000)
  --full-page            Capture full scrollable page instead of fixed viewport
  --browser-path <path>  Explicit Chrome/Edge/Chromium executable path
  --batch <manifest>     Render multiple items from JSON array in one browser launch
  --check                Verify Node, playwright-core, and local Chromium browser detection
  --list-presets         Print available dimension presets
`);
}

function assertPositiveInt(value, name, min, max) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw new Error(`Invalid --${name} "${value}". Expected an integer between ${min} and ${max}.`);
  }
  return num;
}

function assertFiniteRange(value, name, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new Error(`Invalid --${name} "${value}". Expected a number between ${min} and ${max}.`);
  }
  return num;
}

function resolvePathAgainst(targetPath, baseDir) {
  if (path.isAbsolute(targetPath)) return targetPath;
  return path.resolve(baseDir, targetPath);
}

function resolveRenderJob(item, baseDir = process.cwd()) {
  if (!item || typeof item !== 'object') {
    throw new Error('Render job must be an object with "in" and "out" paths.');
  }
  if (typeof item.in !== 'string' || !item.in.trim()) {
    throw new Error('Render job is missing a valid "in" HTML path.');
  }
  if (typeof item.out !== 'string' || !item.out.trim()) {
    throw new Error('Render job is missing a valid "out" image path.');
  }

  const preset = item.preset ? PRESETS[item.preset] : null;
  if (item.preset && !preset) {
    throw new Error(
      `Unknown preset "${item.preset}". Valid presets: ${Object.keys(PRESETS).join(', ')}.`,
    );
  }

  const width = assertPositiveInt(item.width ?? preset?.width ?? 1920, 'width', 16, 8192);
  const height = assertPositiveInt(item.height ?? preset?.height ?? 1080, 'height', 16, 8192);
  const scale = assertFiniteRange(item.scale ?? preset?.scale ?? 1.5, 'scale', 0.25, 4);
  const quality = assertPositiveInt(item.quality ?? 92, 'quality', 1, 100);
  const waitMs = assertPositiveInt(item.wait ?? 150, 'wait', 0, 30000);
  const timeoutMs = assertPositiveInt(item.timeout ?? 15000, 'timeout', 1000, 120000);

  const inPath = resolvePathAgainst(item.in, baseDir);
  const outPath = resolvePathAgainst(item.out, baseDir);

  if (!fs.existsSync(inPath)) {
    throw new Error(`Input HTML file not found: ${inPath}`);
  }

  const ext = path.extname(outPath).toLowerCase().replace('.', '');
  const rawFormat = item.format || (ext === 'jpg' ? 'jpeg' : ext) || 'png';
  const format = rawFormat === 'jpg' ? 'jpeg' : String(rawFormat).toLowerCase();
  if (!['png', 'jpeg', 'webp'].includes(format)) {
    throw new Error(`Unsupported format "${rawFormat}". Expected one of: png, jpeg, webp.`);
  }

  const transparent = Boolean(item.transparent);
  if (transparent && format === 'jpeg') {
    throw new Error('JPEG does not support transparency. Use .png or .webp with --transparent.');
  }

  let themeCss = null;
  if (item.theme) {
    const loaded = loadTheme(item.theme);
    if (!loaded) {
      throw new Error(
        `Theme "${item.theme}" not found. Run "node scripts/themes.mjs list" to view available themes.`,
      );
    }
    themeCss = themeToCssVars(loaded);
  }

  return {
    inPath,
    outPath,
    width,
    height,
    scale,
    format,
    quality,
    transparent,
    forceTransparent: Boolean(item.forceTransparent),
    offline: Boolean(item.offline),
    waitMs,
    timeoutMs,
    fullPage: Boolean(item.fullPage),
    themeName: item.theme || null,
    themeCss,
  };
}

async function renderJob(browser, job) {
  fs.mkdirSync(path.dirname(job.outPath), { recursive: true });

  const context = await browser.newContext({
    viewport: { width: job.width, height: job.height },
    deviceScaleFactor: job.scale,
  });

  try {
    const page = await context.newPage();
    page.setDefaultTimeout(job.timeoutMs);

    if (job.offline) {
      await page.route(/^https?:\/\//i, (route) => route.abort());
    }

    const fileUrl = pathToFileURL(job.inPath).href;
    await page.goto(fileUrl, { waitUntil: 'domcontentloaded', timeout: job.timeoutMs });

    if (job.themeCss) {
      await page.addStyleTag({ content: job.themeCss });
    }

    if (job.forceTransparent) {
      await page.addStyleTag({
        content: 'html, body { background: transparent !important; }',
      });
    }

    // Wait for fonts and local/remote images with a bounded cap so offline fonts never hang.
    await page.evaluate(async (maxWaitMs) => {
      const cap = new Promise((resolve) => setTimeout(resolve, maxWaitMs));
      const waitFonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      const waitImages = Promise.all(
        Array.from(document.images || []).map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((resolve) => {
                img.addEventListener('load', resolve, { once: true });
                img.addEventListener('error', resolve, { once: true });
              }),
        ),
      );
      await Promise.race([Promise.all([waitFonts, waitImages]), cap]);
    }, Math.min(job.timeoutMs, 5000));

    if (job.waitMs > 0) {
      await page.waitForTimeout(job.waitMs);
    }

    const screenshotOpts = {
      path: job.outPath,
      type: job.format,
      fullPage: job.fullPage,
      omitBackground: job.transparent,
    };
    if (job.format === 'jpeg') {
      screenshotOpts.quality = job.quality;
    }

    await page.screenshot(screenshotOpts);

    const stats = fs.statSync(job.outPath);
    return {
      out: job.outPath,
      width: Math.round(job.width * job.scale),
      height: Math.round(job.height * job.scale),
      cssWidth: job.width,
      cssHeight: job.height,
      scale: job.scale,
      format: job.format,
      transparent: job.transparent,
      theme: job.themeName,
      bytes: stats.size,
    };
  } finally {
    await context.close();
  }
}

async function runCheck(explicitBrowserPath) {
  const executablePath = findBrowserExecutable(explicitBrowserPath);
  const result = {
    ok: Boolean(executablePath),
    nodeVersion: process.version,
    platform: process.platform,
    browserExecutable: executablePath,
    presetsCount: Object.keys(PRESETS).length,
  };
  console.log(JSON.stringify(result, null, 2));
  if (!executablePath) {
    console.error(
      'No Chrome, Edge, Brave, or Chromium executable was detected. Pass --browser-path or set DIG_BROWSER_PATH.',
    );
    process.exit(1);
  }
}

async function main() {
  const { flags } = parseCliArgs(process.argv.slice(2));

  for (const key of Object.keys(flags)) {
    if (!KNOWN_FLAGS.has(key)) {
      throw new Error(`Unknown option "--${key}". Run with --help to see supported flags.`);
    }
  }

  if (flags.help) {
    printHelp();
    return;
  }

  if (flags['list-presets']) {
    console.log(JSON.stringify(PRESETS, null, 2));
    return;
  }

  if (flags.check) {
    await runCheck(typeof flags['browser-path'] === 'string' ? flags['browser-path'] : undefined);
    return;
  }

  const jobsInput = [];
  if (typeof flags.batch === 'string') {
    const manifestPath = path.resolve(flags.batch);
    if (!fs.existsSync(manifestPath)) {
      throw new Error(`Batch manifest not found: ${manifestPath}`);
    }
    const manifestDir = path.dirname(manifestPath);
    const items = readJsonFile(manifestPath);
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Batch manifest must be a non-empty JSON array.');
    }
    for (const item of items) {
      jobsInput.push(
        resolveRenderJob(
          {
            ...item,
            offline: item.offline ?? Boolean(flags.offline),
          },
          manifestDir,
        ),
      );
    }
  } else {
    if (typeof flags.in !== 'string' || typeof flags.out !== 'string') {
      printHelp();
      process.exit(1);
    }
    jobsInput.push(
      resolveRenderJob({
        in: flags.in,
        out: flags.out,
        preset: typeof flags.preset === 'string' ? flags.preset : undefined,
        width: flags.width,
        height: flags.height,
        scale: flags.scale,
        format: typeof flags.format === 'string' ? flags.format : undefined,
        quality: flags.quality,
        transparent: Boolean(flags.transparent),
        forceTransparent: Boolean(flags['force-transparent']),
        offline: Boolean(flags.offline),
        wait: flags.wait,
        timeout: flags.timeout,
        fullPage: Boolean(flags['full-page']),
        theme: typeof flags.theme === 'string' ? flags.theme : undefined,
      }),
    );
  }

  const lintStrict = Boolean(flags['lint-strict']);
  const runLint = Boolean(flags.lint) || lintStrict;
  const lintReports = new Map();

  if (runLint) {
    let anyFindings = false;
    for (const job of jobsInput) {
      const report = lintHtmlFile(job.inPath);
      lintReports.set(job.inPath, report);
      if (report.totalFindings > 0) {
        anyFindings = true;
        console.error(
          `Anti-slop lint found ${report.totalFindings} issue(s) in ${path.basename(job.inPath)}:`,
        );
        for (const finding of report.findings) {
          console.error(`  [${finding.severity.toUpperCase()}] (${finding.rule}) ${finding.message}`);
        }
      }
    }
    if (lintStrict && anyFindings) {
      const summary = Array.from(lintReports.values());
      console.log(JSON.stringify(summary.length === 1 ? summary[0] : { lint: summary }, null, 2));
      throw new Error('Render aborted by --lint-strict due to anti-slop findings.');
    }
  }

  const browserPath = findBrowserExecutable(
    typeof flags['browser-path'] === 'string' ? flags['browser-path'] : undefined,
  );
  if (!browserPath) {
    throw new Error(
      'No local Chrome, Edge, Brave, or Chromium binary found. Install Chrome/Edge or pass --browser-path <path>.',
    );
  }

  const browser = await chromium.launch({
    executablePath: browserPath,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });

  try {
    const results = [];
    for (const job of jobsInput) {
      const rendered = await renderJob(browser, job);
      if (runLint) {
        rendered.lint = lintReports.get(job.inPath);
      }
      results.push(rendered);
    }
    console.log(JSON.stringify(results.length === 1 ? results[0] : { rendered: results }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(`Render error: ${err.message}`);
  process.exit(1);
});
