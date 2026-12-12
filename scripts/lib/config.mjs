import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SKILL_ROOT = path.resolve(__dirname, '..', '..');
export const BUILTIN_THEMES_DIR = path.join(SKILL_ROOT, 'themes');

/**
 * Standard canvas presets covering social covers, articles, and Remotion video layers.
 */
export const PRESETS = {
  'x-post': {
    width: 1920,
    height: 1080,
    scale: 1.5,
    description: '16:9 widescreen X/Twitter post image (renders at 2880x1620)',
  },
  'x-article': {
    width: 1500,
    height: 600,
    scale: 2,
    description: '5:2 X/Twitter Article cover banner (renders at 3000x1200)',
  },
  'og-image': {
    width: 1200,
    height: 630,
    scale: 2,
    description: 'Open Graph / link preview card (renders at 2400x1260)',
  },
  square: {
    width: 1080,
    height: 1080,
    scale: 2,
    description: '1:1 square social card (renders at 2160x2160)',
  },
  portrait: {
    width: 1080,
    height: 1350,
    scale: 2,
    description: '4:5 vertical feed card (renders at 2160x2700)',
  },
  vertical: {
    width: 1080,
    height: 1920,
    scale: 1,
    description: '9:16 Reels / Shorts / TikTok / vertical Remotion frame (1080x1920)',
  },
  'video-hd': {
    width: 1920,
    height: 1080,
    scale: 1,
    description: 'Exact 1080p HD frame/overlay for Remotion compositions (1920x1080)',
  },
  'video-4k': {
    width: 3840,
    height: 2160,
    scale: 1,
    description: 'Exact 4K UHD frame/overlay for Remotion compositions (3840x2160)',
  },
};

/**
 * Resolve the user preferences / custom themes directory.
 * Checks DIG_HOME, project-local .deterministic-image-gen, or ~/.deterministic-image-gen.
 */
export function resolveUserStoreDir(preferLocal = false) {
  if (process.env.DIG_HOME) {
    return path.resolve(process.env.DIG_HOME);
  }
  const localDir = path.join(process.cwd(), '.deterministic-image-gen');
  if (preferLocal || fs.existsSync(localDir)) {
    return localDir;
  }
  return path.join(os.homedir(), '.deterministic-image-gen');
}

/**
 * Ensure a directory exists, returning a writable fallback inside SKILL_ROOT or cwd if needed.
 */
export function ensureWritableStoreDir(preferLocal = false) {
  const candidates = [
    resolveUserStoreDir(preferLocal),
    path.join(process.cwd(), '.deterministic-image-gen'),
    path.join(SKILL_ROOT, '.user-store'),
  ];

  for (const dir of candidates) {
    try {
      fs.mkdirSync(path.join(dir, 'themes'), { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try next candidate if current path is blocked by permissions or sandbox.
    }
  }
  throw new Error('Could not find a writable directory for saving themes and preferences.');
}

/**
 * Read and parse a JSON file safely, stripping UTF-8 BOM if present (common on Windows).
 */
export function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

/**
 * Load a named theme from user store directories or built-in themes.
 */
export function loadTheme(themeName) {
  const cleanName = sanitizeThemeName(themeName);
  const searchDirs = [
    path.join(process.cwd(), '.deterministic-image-gen', 'themes'),
    path.join(resolveUserStoreDir(false), 'themes'),
    path.join(SKILL_ROOT, '.user-store', 'themes'),
    BUILTIN_THEMES_DIR,
  ];

  for (const dir of searchDirs) {
    const filePath = path.join(dir, `${cleanName}.json`);
    if (fs.existsSync(filePath)) {
      const raw = readJsonFile(filePath);
      return {
        ...raw,
        name: raw.name || cleanName,
        sourcePath: filePath,
        isBuiltin: dir === BUILTIN_THEMES_DIR,
      };
    }
  }
  return null;
}

/**
 * List all available themes across built-in and user stores (higher priority wins).
 */
export function listAllThemes() {
  const dirs = [
    { dir: BUILTIN_THEMES_DIR, scope: 'builtin' },
    { dir: path.join(SKILL_ROOT, '.user-store', 'themes'), scope: 'local-skill' },
    { dir: path.join(resolveUserStoreDir(false), 'themes'), scope: 'global' },
    { dir: path.join(process.cwd(), '.deterministic-image-gen', 'themes'), scope: 'project' },
  ];

  const byName = new Map();
  for (const entry of dirs) {
    if (!fs.existsSync(entry.dir)) continue;
    for (const file of fs.readdirSync(entry.dir)) {
      if (!file.endsWith('.json')) continue;
      const name = file.slice(0, -5);
      try {
        const data = readJsonFile(path.join(entry.dir, file));
        byName.set(name, {
          name,
          label: data.label || name,
          description: data.description || '',
          scope: entry.scope,
          path: path.join(entry.dir, file),
          tokens: data.tokens || {},
        });
      } catch {
        // Skip malformed theme JSON files.
      }
    }
  }
  return Array.from(byName.values());
}

/**
 * Convert a theme's token object into CSS custom properties.
 */
export function themeToCssVars(theme) {
  const tokens = theme?.tokens || {};
  const lines = Object.entries(tokens).map(([key, value]) => `  --${key}: ${value};`);
  return `:root {\n${lines.join('\n')}\n}`;
}

export function sanitizeThemeName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Locate an installed Chromium-based browser across Windows, macOS, and Linux.
 */
export function findBrowserExecutable(explicitPath) {
  if (explicitPath) {
    if (fs.existsSync(explicitPath)) return explicitPath;
    throw new Error(`Browser executable not found at --browser-path: ${explicitPath}`);
  }

  const envPath = process.env.DIG_BROWSER_PATH || process.env.CHROME_PATH;
  if (envPath && fs.existsSync(envPath)) {
    return envPath;
  }

  const platform = process.platform;
  const candidates = [];

  if (platform === 'win32') {
    const programFiles = [
      process.env['PROGRAMFILES'],
      process.env['PROGRAMFILES(X86)'],
      process.env.LOCALAPPDATA,
    ].filter(Boolean);

    const suffixes = [
      'Google\\Chrome\\Application\\chrome.exe',
      'Microsoft\\Edge\\Application\\msedge.exe',
      'BraveSoftware\\Brave-Browser\\Application\\brave.exe',
      'Chromium\\Application\\chrome.exe',
    ];
    for (const root of programFiles) {
      for (const suffix of suffixes) {
        candidates.push(path.join(root, suffix));
      }
    }
  } else if (platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge',
      '/snap/bin/chromium',
    );
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  const binaryNames = platform === 'win32'
    ? ['chrome.exe', 'msedge.exe']
    : ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge'];

  for (const bin of binaryNames) {
    try {
      const cmd = platform === 'win32' ? 'where' : 'which';
      const out = execFileSync(cmd, [bin], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const firstLine = out.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
      if (firstLine && fs.existsSync(firstLine)) {
        return firstLine;
      }
    } catch {
      // Binary not on PATH.
    }
  }

  return null;
}

/**
 * Simple CLI argument parser supporting --flag value and boolean --flag forms.
 */
export function parseCliArgs(argv) {
  const positional = [];
  const flags = {};

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const eqIndex = arg.indexOf('=');
    if (eqIndex !== -1) {
      const key = arg.slice(2, eqIndex);
      flags[key] = arg.slice(eqIndex + 1);
      continue;
    }
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags[key] = next;
      i += 1;
    } else {
      flags[key] = true;
    }
  }

  return { positional, flags };
}
