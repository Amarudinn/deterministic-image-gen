#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  ensureWritableStoreDir,
  listAllThemes,
  loadTheme,
  parseCliArgs,
  PRESETS,
  readJsonFile,
  resolveUserStoreDir,
  sanitizeThemeName,
  SKILL_ROOT,
  themeToCssVars,
} from './lib/config.mjs';

const PREFS_FILENAME = 'preferences.json';

function readPreferences() {
  const candidates = [
    path.join(process.cwd(), '.deterministic-image-gen', PREFS_FILENAME),
    path.join(resolveUserStoreDir(false), PREFS_FILENAME),
    path.join(SKILL_ROOT, '.user-store', PREFS_FILENAME),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      try {
        return { data: readJsonFile(file), path: file };
      } catch {
        // Ignore malformed preference file.
      }
    }
  }
  return {
    data: {
      defaultTheme: 'aurora-editorial',
      defaultPreset: 'x-post',
      defaultDesignType: 'editorial-split',
      authorHandle: '',
      updatedAt: null,
    },
    path: null,
  };
}

function writePreferences(updates, preferLocal = false) {
  const storeDir = ensureWritableStoreDir(preferLocal);
  const prefsPath = path.join(storeDir, PREFS_FILENAME);
  const current = readPreferences().data;
  const merged = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(prefsPath, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  return { data: merged, path: prefsPath };
}

function cmdList() {
  const themes = listAllThemes();
  const prefs = readPreferences().data;
  console.log(
    JSON.stringify(
      {
        defaultTheme: prefs.defaultTheme,
        preferences: prefs,
        themes,
      },
      null,
      2,
    ),
  );
}

function cmdGet(name, flags) {
  if (!name) {
    console.error('Usage: node scripts/themes.mjs get <theme-name> [--css]');
    process.exit(1);
  }
  const theme = loadTheme(name);
  if (!theme) {
    console.error(`Theme not found: ${name}`);
    process.exit(1);
  }
  if (flags.css) {
    console.log(themeToCssVars(theme));
    return;
  }
  console.log(JSON.stringify(theme, null, 2));
}

function cmdSave(name, flags) {
  const cleanName = sanitizeThemeName(name);
  if (!cleanName) {
    console.error('Usage: node scripts/themes.mjs save <theme-name> [options]');
    process.exit(1);
  }

  let base = loadTheme(cleanName) || {
    name: cleanName,
    label: flags.label || cleanName,
    description: flags.description || 'Custom saved theme',
    tokens: {
      bg: '#0A0C0B',
      surface: '#131815',
      'surface-alt': '#0D100E',
      text: '#F5F7F5',
      muted: '#9AA69E',
      accent: '#CBEB90',
      'accent-ink': '#0B0F0C',
      border: 'rgba(255, 255, 255, 0.1)',
      'font-display': "'Segoe UI Variable Display', 'Inter', system-ui, sans-serif",
      'font-serif': "'Georgia', 'Sitka Text', serif",
      'font-mono': "'JetBrains Mono', 'Consolas', ui-monospace, monospace",
    },
  };

  if (flags.from) {
    const fromPath = path.resolve(flags.from);
    if (!fs.existsSync(fromPath)) {
      console.error(`Source theme file not found: ${fromPath}`);
      process.exit(1);
    }
    const imported = readJsonFile(fromPath);
    base = { ...base, ...imported, name: cleanName };
  }

  const tokenKeys = [
    'bg',
    'surface',
    'surface-alt',
    'text',
    'muted',
    'accent',
    'accent-ink',
    'border',
    'font-display',
    'font-serif',
    'font-mono',
  ];

  const updatedTokens = { ...(base.tokens || {}) };
  for (const key of tokenKeys) {
    if (typeof flags[key] === 'string') {
      updatedTokens[key] = flags[key];
    }
  }

  const themePayload = {
    name: cleanName,
    label: typeof flags.label === 'string' ? flags.label : base.label,
    description: typeof flags.description === 'string' ? flags.description : base.description,
    updatedAt: new Date().toISOString(),
    tokens: updatedTokens,
  };

  const storeDir = ensureWritableStoreDir(Boolean(flags.local));
  const outPath = path.join(storeDir, 'themes', `${cleanName}.json`);
  fs.writeFileSync(outPath, `${JSON.stringify(themePayload, null, 2)}\n`, 'utf8');

  let prefsResult = null;
  if (flags['set-default']) {
    prefsResult = writePreferences({ defaultTheme: cleanName }, Boolean(flags.local));
  }

  console.log(
    JSON.stringify(
      {
        saved: true,
        path: outPath,
        theme: themePayload,
        defaultUpdated: Boolean(prefsResult),
      },
      null,
      2,
    ),
  );
}

function cmdUse(name, flags) {
  const cleanName = sanitizeThemeName(name);
  const theme = loadTheme(cleanName);
  if (!theme) {
    console.error(`Cannot set default: theme "${name}" does not exist.`);
    process.exit(1);
  }
  const saved = writePreferences({ defaultTheme: theme.name }, Boolean(flags.local));
  console.log(JSON.stringify({ defaultTheme: saved.data.defaultTheme, path: saved.path }, null, 2));
}

function cmdDelete(name) {
  const cleanName = sanitizeThemeName(name);
  if (!cleanName) {
    console.error('Usage: node scripts/themes.mjs delete <theme-name>');
    process.exit(1);
  }
  const theme = loadTheme(cleanName);
  if (!theme) {
    console.error(`Theme not found: ${name}`);
    process.exit(1);
  }
  if (theme.isBuiltin) {
    console.error(`Cannot delete built-in theme "${cleanName}".`);
    process.exit(1);
  }
  fs.unlinkSync(theme.sourcePath);

  const prefs = readPreferences();
  let resetDefault = false;
  if (prefs.data.defaultTheme === cleanName) {
    writePreferences({ defaultTheme: 'aurora-editorial' });
    resetDefault = true;
  }

  console.log(
    JSON.stringify(
      {
        deleted: true,
        name: cleanName,
        path: theme.sourcePath,
        defaultResetTo: resetDefault ? 'aurora-editorial' : null,
      },
      null,
      2,
    ),
  );
}

function cmdSavePrefs(flags) {
  const updates = {};
  if (typeof flags.theme === 'string') {
    const found = loadTheme(flags.theme);
    if (!found) {
      console.error(`Theme not found: ${flags.theme}`);
      process.exit(1);
    }
    updates.defaultTheme = found.name;
  }
  if (typeof flags.preset === 'string') {
    if (!PRESETS[flags.preset]) {
      console.error(
        `Unknown preset "${flags.preset}". Valid presets: ${Object.keys(PRESETS).join(', ')}.`,
      );
      process.exit(1);
    }
    updates.defaultPreset = flags.preset;
  }
  if (typeof flags['design-type'] === 'string') updates.defaultDesignType = flags['design-type'];
  if (typeof flags.author === 'string') updates.authorHandle = flags.author;
  if (typeof flags.scale === 'string') {
    const scaleNum = Number(flags.scale);
    if (!Number.isFinite(scaleNum) || scaleNum < 0.25 || scaleNum > 4) {
      console.error(`Invalid --scale "${flags.scale}". Expected a number between 0.25 and 4.`);
      process.exit(1);
    }
    updates.defaultScale = scaleNum;
  }

  const saved = writePreferences(updates, Boolean(flags.local));
  console.log(JSON.stringify(saved, null, 2));
}

function printHelp() {
  console.log(`
deterministic-image-gen theme & preference manager

Commands:
  list                                 List built-in and saved themes + active preferences
  get <name> [--css]                   Inspect a theme JSON or print CSS custom properties
  save <name> [tokens] [--set-default] Save a custom theme (--bg, --surface, --text, --muted, --accent, etc.)
  use <name>                           Set <name> as the default theme for future generations
  delete <name>                        Delete a user-saved custom theme (built-in themes are protected)
  prefs                                Show saved user preferences
  save-prefs [--theme --preset --design-type --author --scale --local]
                                       Save reusable defaults for future sessions
`);
}

const { positional, flags } = parseCliArgs(process.argv.slice(2));
const [command, arg1] = positional;

switch (command) {
  case 'list':
    cmdList();
    break;
  case 'get':
    cmdGet(arg1, flags);
    break;
  case 'save':
    cmdSave(arg1, flags);
    break;
  case 'use':
    cmdUse(arg1, flags);
    break;
  case 'delete':
    cmdDelete(arg1);
    break;
  case 'prefs':
    console.log(JSON.stringify(readPreferences(), null, 2));
    break;
  case 'save-prefs':
    cmdSavePrefs(flags);
    break;
  default:
    printHelp();
    if (command && command !== 'help') process.exit(1);
}
