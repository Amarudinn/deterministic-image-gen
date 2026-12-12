#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCliArgs } from './lib/config.mjs';

const AI_BUZZWORDS = [
  { term: 'seamless', pattern: /\bseamless(?:ly)?\b/gi },
  { term: 'revolutionary', pattern: /\brevolution(?:ary|ize|izing)?\b/gi },
  { term: 'game-changer', pattern: /\bgame[- ]chang(?:er|ing)\b/gi },
  { term: 'cutting-edge', pattern: /\bcutting[- ]edge\b/gi },
  { term: 'supercharge', pattern: /\bsupercharg(?:e|ed|ing)\b/gi },
  { term: 'paradigm shift', pattern: /\bparadigm\s+shift\b/gi },
  { term: 'delve', pattern: /\bdelv(?:e|es|ing)\b/gi },
  { term: 'unlock the power', pattern: /\bunlock(?:\s+the\s+power|\s+your\s+potential)\b/gi },
  { term: 'next-gen', pattern: /\bnext[- ]gen(?:eration)?\b/gi },
  { term: 'embark on', pattern: /\bembark\s+on\b/gi },
  { term: 'elevate your', pattern: /\belevate\s+your\b/gi },
  { term: 'unleash', pattern: /\bunleash(?:ed|ing)?\b/gi },
  { term: 'tapestry', pattern: /\btapestry\b/gi },
  { term: 'fast-paced world', pattern: /\bin\s+today['’]s\s+fast[- ]paced\b/gi },
];

const PLACEHOLDER_PATTERNS = [
  { label: '@your_handle', pattern: /@your_handle\b/gi },
  { label: 'Lorem ipsum', pattern: /\blorem\s+ipsum\b/gi },
  { label: 'TODO / FIXME / TBD', pattern: /\b(?:TODO|FIXME|TBD)\b/g },
  { label: 'example.com', pattern: /\bexample\.com\b/gi },
  { label: 'bracket placeholder', pattern: /\[\s*(?:insert|your|placeholder|add)\b[^\]]*\]/gi },
];

function decodeBasicEntities(text) {
  return text
    .replace(/&mdash;|&#8212;|&#x2014;/gi, '\u2014')
    .replace(/&ndash;|&#8211;|&#x2013;/gi, '\u2013')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

/**
 * Extract visible body copy (excluding <head>, <style>, <script>, and HTML comments).
 */
export function extractVisibleText(html) {
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const scope = bodyMatch ? bodyMatch[1] : html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, '');

  const cleaned = scope
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');

  return decodeBasicEntities(cleaned).replace(/\s+/g, ' ').trim();
}

/**
 * Extract CSS blocks and inline style attributes for visual-slop heuristics.
 */
function extractCssText(html) {
  const blocks = [];
  for (const match of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    blocks.push(match[1]);
  }
  for (const match of html.matchAll(/\bstyle\s*=\s*["']([^"']+)["']/gi)) {
    blocks.push(match[1]);
  }
  return blocks.join('\n');
}

/**
 * Deterministically lint an HTML asset source for AI copywriting slop, leftover
 * placeholders, em-dash overuse, and generic neon UI clichés.
 */
export function lintHtmlContent(html, filePath = '<inline>') {
  const findings = [];
  const visibleText = extractVisibleText(html);
  const cssText = extractCssText(html);

  // 1. Leftover placeholders (severity: error)
  for (const item of PLACEHOLDER_PATTERNS) {
    const matches = visibleText.match(item.pattern);
    if (matches && matches.length > 0) {
      findings.push({
        rule: 'no-placeholder',
        severity: 'error',
        match: matches[0],
        count: matches.length,
        message: `Leftover placeholder "${matches[0]}" found in visible text. Replace or remove it before publishing.`,
      });
    }
  }

  // 2. Empty AI buzzwords (severity: warning)
  for (const item of AI_BUZZWORDS) {
    const matches = visibleText.match(item.pattern);
    if (matches && matches.length > 0) {
      findings.push({
        rule: 'no-ai-buzzword',
        severity: 'warning',
        match: matches[0],
        count: matches.length,
        message: `Generic AI buzzword "${matches[0]}" detected. Replace with specific, concrete wording.`,
      });
    }
  }

  // 3. Em-dash in visible copy (severity: warning)
  const emDashes = visibleText.match(/\u2014/g);
  if (emDashes && emDashes.length > 0) {
    findings.push({
      rule: 'no-em-dash',
      severity: 'warning',
      match: '—',
      count: emDashes.length,
      message: `Found ${emDashes.length} em-dash character(s) in visible copy. Prefer commas, periods, colons, or middle dots (·).`,
    });
  }

  // 4. Generic neon / rainbow glow clichés in CSS (severity: warning)
  const heavyGlowMatches = cssText.match(/box-shadow\s*:[^;]*(?:rgba?\([^)]*\)\s*[^;,]*,){3,}/gi);
  if (heavyGlowMatches && heavyGlowMatches.length > 0) {
    findings.push({
      rule: 'no-excessive-glow',
      severity: 'warning',
      match: 'multi-layer box-shadow',
      count: heavyGlowMatches.length,
      message: 'Detected 4+ stacked box-shadow layers (common neon AI-slop bloom). Keep elevation subtle and crisp.',
    });
  }

  const hasPurpleNeon = /#(?:a855f7|9333ea|c026d3|ff00ff)/i.test(cssText);
  const hasCyanNeon = /#(?:06b6d4|22d3ee|00ffff|00f5ff)/i.test(cssText);
  if (hasPurpleNeon && hasCyanNeon) {
    findings.push({
      rule: 'no-cyberpunk-cliche',
      severity: 'warning',
      match: 'purple+cyan neon palette',
      count: 1,
      message: 'Detected generic purple + cyan neon gradient palette. Prefer deliberate, restrained editorial tokens.',
    });
  }

  const errorCount = findings.filter((f) => f.severity === 'error').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;

  return {
    file: filePath,
    ok: findings.length === 0,
    errorCount,
    warningCount,
    totalFindings: findings.length,
    findings,
  };
}

export function lintHtmlFile(filePath) {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Input HTML file not found: ${resolved}`);
  }
  const html = fs.readFileSync(resolved, 'utf8');
  return lintHtmlContent(html, resolved);
}

function printHelp() {
  console.log(`
deterministic-image-gen HTML anti-slop linter

Usage:
  node scripts/lint-html.mjs --in <file.html> [--strict]

Options:
  --in <path>   Input HTML file to inspect
  --strict      Exit with code 1 if any warning or error is found (default exits 1 only on errors)
  --help        Show this help
`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { flags } = parseCliArgs(process.argv.slice(2));
  if (flags.help || typeof flags.in !== 'string') {
    printHelp();
    process.exit(flags.help ? 0 : 1);
  }

  try {
    const report = lintHtmlFile(flags.in);
    console.log(JSON.stringify(report, null, 2));
    if (flags.strict && report.totalFindings > 0) {
      process.exit(1);
    }
    if (report.errorCount > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error(`Lint error: ${err.message}`);
    process.exit(1);
  }
}
