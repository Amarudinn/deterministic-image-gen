import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const RENDER_SCRIPT = path.join(REPO_ROOT, 'scripts', 'render.mjs');
const THEMES_SCRIPT = path.join(REPO_ROOT, 'scripts', 'themes.mjs');
const LINT_SCRIPT = path.join(REPO_ROOT, 'scripts', 'lint-html.mjs');

function runNode(script, args, opts = {}) {
  return spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8',
    cwd: opts.cwd || REPO_ROOT,
    env: { ...process.env, ...(opts.env || {}) },
  });
}

test('render.mjs --check detects a local browser and reports ok:true', () => {
  const res = runNode(RENDER_SCRIPT, ['--check']);
  assert.equal(res.status, 0, res.stderr);
  const data = JSON.parse(res.stdout);
  assert.equal(data.ok, true);
  assert.ok(data.browserExecutable);
  assert.ok(data.presetsCount >= 8);
});

test('render.mjs rejects invalid dimensions, unknown flags, unknown presets, and JPEG+transparent', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dig-val-'));
  try {
    const sampleHtml = path.join(REPO_ROOT, 'templates', 'quote-card.html');

    const badWidth = runNode(RENDER_SCRIPT, [
      '--in', sampleHtml,
      '--out', path.join(tmpDir, 'a.png'),
      '--width', 'abc',
    ]);
    assert.notEqual(badWidth.status, 0);
    assert.match(badWidth.stderr, /Invalid --width/i);

    const badScale = runNode(RENDER_SCRIPT, [
      '--in', sampleHtml,
      '--out', path.join(tmpDir, 'b.png'),
      '--scale', '-1',
    ]);
    assert.notEqual(badScale.status, 0);
    assert.match(badScale.stderr, /Invalid --scale/i);

    const badFlag = runNode(RENDER_SCRIPT, ['--perset', 'x-post']);
    assert.notEqual(badFlag.status, 0);
    assert.match(badFlag.stderr, /Unknown option "--perset"/i);

    const badPreset = runNode(RENDER_SCRIPT, [
      '--in', sampleHtml,
      '--out', path.join(tmpDir, 'c.png'),
      '--preset', 'nonexistent',
    ]);
    assert.notEqual(badPreset.status, 0);
    assert.match(badPreset.stderr, /Unknown preset/i);

    const badTransparentJpg = runNode(RENDER_SCRIPT, [
      '--in', sampleHtml,
      '--out', path.join(tmpDir, 'd.jpg'),
      '--transparent',
    ]);
    assert.notEqual(badTransparentJpg.status, 0);
    assert.match(badTransparentJpg.stderr, /JPEG does not support transparency/i);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('themes.mjs supports full lifecycle (list, save, get --css, save-prefs, delete) and protects built-ins', () => {
  const tmpStore = fs.mkdtempSync(path.join(os.tmpdir(), 'dig-themes-'));
  const env = { DIG_HOME: tmpStore };
  try {
    const list1 = runNode(THEMES_SCRIPT, ['list'], { env });
    assert.equal(list1.status, 0, list1.stderr);
    const parsed1 = JSON.parse(list1.stdout);
    assert.ok(parsed1.themes.some((t) => t.name === 'aurora-editorial'));

    const saved = runNode(
      THEMES_SCRIPT,
      [
        'save', 'test-ocean',
        '--bg', '#06131F',
        '--accent', '#38BDF8',
        '--set-default',
      ],
      { env },
    );
    assert.equal(saved.status, 0, saved.stderr);
    assert.equal(JSON.parse(saved.stdout).defaultUpdated, true);

    const css = runNode(THEMES_SCRIPT, ['get', 'test-ocean', '--css'], { env });
    assert.equal(css.status, 0, css.stderr);
    assert.match(css.stdout, /--accent:\s*#38BDF8;/);

    const badPresetPref = runNode(THEMES_SCRIPT, ['save-prefs', '--preset', 'invalid-preset'], { env });
    assert.notEqual(badPresetPref.status, 0);

    const delBuiltin = runNode(THEMES_SCRIPT, ['delete', 'aurora-editorial'], { env });
    assert.notEqual(delBuiltin.status, 0);
    assert.match(delBuiltin.stderr, /Cannot delete built-in theme/i);

    const delCustom = runNode(THEMES_SCRIPT, ['delete', 'test-ocean'], { env });
    assert.equal(delCustom.status, 0, delCustom.stderr);
    assert.equal(JSON.parse(delCustom.stdout).defaultResetTo, 'aurora-editorial');
  } finally {
    fs.rmSync(tmpStore, { recursive: true, force: true });
  }
});

test('render.mjs renders PNG, JPEG, WebP, spaces in paths, transparent PNG, and relative batch manifests', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dig-render-'));
  try {
    const batchDir = path.join(tmpDir, 'nested batch (dir)');
    fs.mkdirSync(batchDir, { recursive: true });
    fs.copyFileSync(
      path.join(REPO_ROOT, 'templates', 'editorial-split.html'),
      path.join(batchDir, 'editorial.html'),
    );
    fs.copyFileSync(
      path.join(REPO_ROOT, 'templates', 'remotion-overlay-card.html'),
      path.join(batchDir, 'overlay.html'),
    );

    const manifest = [
      { in: './editorial.html', out: './out/editorial (1).png', preset: 'x-article', theme: 'swiss-light' },
      { in: './editorial.html', out: './out/editorial.jpg', preset: 'og-image', quality: 85, theme: 'cobalt-research' },
      { in: './editorial.html', out: './out/editorial.webp', preset: 'square', theme: 'aurora-editorial' },
      { in: './overlay.html', out: './out/overlay.png', preset: 'video-hd', transparent: true },
    ];
    // Include UTF-8 BOM to verify Windows BOM tolerance.
    const manifestPath = path.join(batchDir, 'manifest.json');
    fs.writeFileSync(manifestPath, `\uFEFF${JSON.stringify(manifest, null, 2)}`, 'utf8');

    // Run from a different CWD (os.tmpdir()) to prove relative paths resolve against manifestDir.
    const res = runNode(RENDER_SCRIPT, ['--batch', manifestPath, '--offline'], { cwd: os.tmpdir() });
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.rendered.length, 4);

    // Check magic bytes for PNG, JPEG, WebP
    const pngBytes = fs.readFileSync(path.join(batchDir, 'out', 'editorial (1).png'));
    assert.equal(pngBytes.subarray(0, 4).toString('hex'), '89504e47');

    const jpgBytes = fs.readFileSync(path.join(batchDir, 'out', 'editorial.jpg'));
    assert.equal(jpgBytes.subarray(0, 3).toString('hex'), 'ffd8ff');

    const webpBytes = fs.readFileSync(path.join(batchDir, 'out', 'editorial.webp'));
    assert.equal(webpBytes.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(webpBytes.subarray(8, 12).toString('ascii'), 'WEBP');

    const overlayBytes = fs.readFileSync(path.join(batchDir, 'out', 'overlay.png'));
    assert.equal(overlayBytes.subarray(0, 4).toString('hex'), '89504e47');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('all built-in themes have valid token schemas and all 8 starter templates exist', () => {
  const res = runNode(THEMES_SCRIPT, ['list']);
  assert.equal(res.status, 0, res.stderr);
  const { themes } = JSON.parse(res.stdout);
  const builtins = themes.filter((t) => t.scope === 'builtin');
  assert.equal(builtins.length, 10, `Expected 10 built-in themes, got ${builtins.length}`);

  const requiredTokens = ['bg', 'surface', 'surface-alt', 'text', 'muted', 'accent', 'accent-ink', 'border', 'font-display', 'font-serif', 'font-mono'];
  for (const theme of builtins) {
    for (const key of requiredTokens) {
      assert.ok(theme.tokens[key], `Theme "${theme.name}" is missing required token "${key}"`);
    }
  }

  const templateFiles = fs.readdirSync(path.join(REPO_ROOT, 'templates')).filter((f) => f.endsWith('.html'));
  assert.equal(templateFiles.length, 8, `Expected 8 starter templates, got ${templateFiles.length}`);
});

test('lint-html.mjs and render.mjs --lint/--lint-strict catch slop and pass clean showcase HTML', () => {
  const showcasePath = path.join(REPO_ROOT, 'examples', 'when-the-chain-stops-being-the-product.html');
  const cleanRes = runNode(LINT_SCRIPT, ['--in', showcasePath, '--strict']);
  assert.equal(cleanRes.status, 0, cleanRes.stderr || cleanRes.stdout);
  const cleanReport = JSON.parse(cleanRes.stdout);
  assert.equal(cleanReport.ok, true);
  assert.equal(cleanReport.totalFindings, 0);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dig-lint-'));
  try {
    const dirtyHtml = path.join(tmpDir, 'slop.html');
    fs.writeFileSync(
      dirtyHtml,
      `<!DOCTYPE html><html><head><title>Ignored — Title</title><style>body{background:linear-gradient(#a855f7,#06b6d4);}</style></head><body><h1>Seamless Revolutionary Product — Next-Gen</h1><footer>@your_handle</footer></body></html>`,
      'utf8',
    );

    const lintRes = runNode(LINT_SCRIPT, ['--in', dirtyHtml, '--strict']);
    assert.notEqual(lintRes.status, 0);
    const report = JSON.parse(lintRes.stdout);
    const rules = new Set(report.findings.map((f) => f.rule));
    assert.ok(rules.has('no-placeholder'));
    assert.ok(rules.has('no-ai-buzzword'));
    assert.ok(rules.has('no-em-dash'));
    assert.ok(rules.has('no-cyberpunk-cliche'));

    // --lint-strict should abort before creating output file
    const blockedOut = path.join(tmpDir, 'blocked.png');
    const strictRender = runNode(RENDER_SCRIPT, [
      '--in', dirtyHtml,
      '--out', blockedOut,
      '--preset', 'square',
      '--lint-strict',
    ]);
    assert.notEqual(strictRender.status, 0);
    assert.equal(fs.existsSync(blockedOut), false);

    // --lint (non-strict) should still render and embed lint report
    const warnOut = path.join(tmpDir, 'warn.png');
    const warnRender = runNode(RENDER_SCRIPT, [
      '--in', dirtyHtml,
      '--out', warnOut,
      '--preset', 'square',
      '--lint',
      '--offline',
    ]);
    assert.equal(warnRender.status, 0, warnRender.stderr);
    assert.equal(fs.existsSync(warnOut), true);
    const parsedWarn = JSON.parse(warnRender.stdout);
    assert.ok(parsedWarn.lint.totalFindings >= 4);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
