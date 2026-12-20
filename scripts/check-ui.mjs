// npm run check:ui — counts the styling rules of docs/design/integration-plan.md §5.1 in app/ and compares the counts
// with docs/design/ui-baseline.json. The counts may only go down: a file whose count rises fails, a new file must be 0.
//
//   U1  colour literal (#hex, rgb(), hsl()) outside app/styles/tokens.css
//   U2  inline style={{…}} that sets a colour, font, size, spacing, radius or shadow
//   U3  var(--x) whose --x is not declared in app/styles/tokens.css (or in the same file)
//   U4  font-family / fontFamily outside app/styles/tokens.css whose value is not var(--font-sans) or
//       var(--font-serif) (the print page is exempt)
//   U5  raw <button>, <input>, <select> or <textarea> outside app/components/ui/
//
// node scripts/check-ui.mjs            check against the baseline
// node scripts/check-ui.mjs --update   rewrite the baseline (refused when a count has risen)
// node scripts/check-ui.mjs --json     print the current counts as JSON
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

// Babel's parser ships with Next.js (no new dependency), as in tests/unit/i18n-no-hardcoded.test.js
const require = createRequire(import.meta.url);
const { parse } = require('next/dist/compiled/babel/parser');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const APP = path.join(ROOT, 'app');
const TOKENS = 'app/styles/tokens.css';
const BASELINE = path.join(ROOT, 'docs/design/ui-baseline.json');
const RULES = ['U1', 'U2', 'U3', 'U4', 'U5'];
const PRINT_PAGES = new Set(['app/projects/[id]/provinces/[noticeId]/print/page.js']);
const UI_DIR = 'app/components/ui/';

const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');

function listFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return rel(full) === 'app/api' ? [] : listFiles(full);
    return /\.(m?js|css)$/.test(entry.name) ? [full] : [];
  });
}

const HEX = /(^|[\s'"`:(,])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
const FUNC_COLOUR = /\b(?:rgba?|hsla?)\(/g;
const VAR_USE = /var\(\s*--([\w-]+)/g;
const VAR_DECL = /(?:^|[\s;{'"])--([\w-]+)\s*['"]?\s*:/g;
const STYLE_PROP = /^(color|background|backgroundColor|backgroundImage|border|border[A-Z]\w*|outline|outline[A-Z]\w*|fill|stroke|font|font[A-Z]\w*|lineHeight|letterSpacing|textDecorationColor|padding|padding[A-Z]\w*|margin|margin[A-Z]\w*|gap|rowGap|columnGap|boxShadow|textShadow)$/;
const FONT_TOKEN = /^var\(--font-(sans|serif)\)\s*(!important)?$/;
const RAW_CONTROLS = new Set(['button', 'input', 'select', 'textarea']);

const count = (text, re) => (text.match(re) || []).length;
const stripCssComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

function declared(text) {
  const names = new Set();
  for (const m of text.matchAll(VAR_DECL)) names.add(m[1]);
  return names;
}

function walk(node, visit) {
  if (!node || typeof node.type !== 'string') return;
  visit(node);
  for (const [k, value] of Object.entries(node)) {
    if (k === 'loc' || k === 'start' || k === 'end' || k === 'extra' || k === 'leadingComments' || k === 'trailingComments') continue;
    if (Array.isArray(value)) value.forEach((child) => walk(child, visit));
    else if (value && typeof value.type === 'string') walk(value, visit);
  }
}

function jsCounts(file, source, tokenNames) {
  const name = rel(file);
  const counts = { U1: 0, U2: 0, U3: 0, U4: 0, U5: 0 };
  const ast = parse(source, { sourceType: 'module', plugins: ['jsx'] });
  const strings = [];
  const local = new Set();
  walk(ast.program, (node) => {
    if (node.type === 'StringLiteral') strings.push(node.value);
    if (node.type === 'TemplateElement') strings.push(node.value.cooked || '');
    // A custom property set from JS ({ '--gauge': value }) counts as declared in this file
    if (node.type === 'ObjectProperty' && node.key?.type === 'StringLiteral' && node.key.value.startsWith('--')) local.add(node.key.value.slice(2));
    if (node.type === 'ObjectProperty' && (node.key?.name === 'fontFamily' || node.key?.value === 'fontFamily') && !PRINT_PAGES.has(name)
      && !(node.value?.type === 'StringLiteral' && FONT_TOKEN.test(node.value.value.trim()))) counts.U4 += 1;
    if (node.type === 'JSXAttribute' && node.name?.name === 'style' && node.value?.type === 'JSXExpressionContainer'
      && node.value.expression?.type === 'ObjectExpression') {
      const props = node.value.expression.properties.filter((p) => p.type === 'ObjectProperty');
      if (props.some((p) => STYLE_PROP.test(p.key?.name ?? p.key?.value ?? ''))) counts.U2 += 1;
    }
    if (node.type === 'JSXOpeningElement' && node.name?.type === 'JSXIdentifier' && RAW_CONTROLS.has(node.name.name) && !name.startsWith(UI_DIR)) counts.U5 += 1;
  });
  for (const s of strings) {
    counts.U1 += count(` ${s}`, HEX) + count(s, FUNC_COLOUR);
    for (const m of s.matchAll(VAR_USE)) if (!tokenNames.has(m[1]) && !local.has(m[1])) counts.U3 += 1;
  }
  return counts;
}

function cssCounts(file, source, tokenNames) {
  const name = rel(file);
  const css = stripCssComments(source);
  const counts = { U1: 0, U2: 0, U3: 0, U4: 0, U5: 0 };
  if (name === TOKENS) return counts;
  const local = declared(css);
  counts.U1 = count(css, HEX) + count(css, FUNC_COLOUR);
  for (const m of css.matchAll(VAR_USE)) if (!tokenNames.has(m[1]) && !local.has(m[1])) counts.U3 += 1;
  for (const m of css.matchAll(/(?:^|[\s;{])font-family\s*:\s*([^;}]+)/g)) if (!FONT_TOKEN.test(m[1].trim())) counts.U4 += 1;
  return counts;
}

function measure() {
  const tokensPath = path.join(ROOT, TOKENS);
  const tokenNames = fs.existsSync(tokensPath) ? declared(stripCssComments(fs.readFileSync(tokensPath, 'utf8'))) : new Set();
  const result = {};
  for (const file of listFiles(APP)) {
    const source = fs.readFileSync(file, 'utf8');
    const counts = file.endsWith('.css') ? cssCounts(file, source, tokenNames) : jsCounts(file, source, tokenNames);
    const nonZero = Object.fromEntries(Object.entries(counts).filter(([, n]) => n > 0));
    if (Object.keys(nonZero).length) result[rel(file)] = nonZero;
  }
  return result;
}

const totals = (files) => Object.fromEntries(RULES.map((r) => [r, Object.values(files).reduce((s, c) => s + (c[r] || 0), 0)]));

function main() {
  const args = new Set(process.argv.slice(2));
  const current = measure();
  if (args.has('--json')) { console.log(JSON.stringify({ totals: totals(current), files: current }, null, 2)); return; }

  const hasBaseline = fs.existsSync(BASELINE);
  const baseline = hasBaseline ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')).files || {} : {};
  const rises = [];
  const drops = [];
  for (const file of new Set([...Object.keys(current), ...Object.keys(baseline)])) {
    for (const rule of RULES) {
      const now = current[file]?.[rule] || 0;
      const before = baseline[file]?.[rule] || 0;
      if (now > before) rises.push(`${file} ${rule}: ${before} → ${now}`);
      if (now < before) drops.push(`${file} ${rule}: ${before} → ${now}`);
    }
  }

  if (args.has('--update')) {
    if (hasBaseline && rises.length) {
      console.error(`check:ui — baseline not updated: ${rises.length} count(s) rose. Fix them first:\n  ${rises.join('\n  ')}`);
      process.exit(1);
    }
    const out = { note: 'Counts per file of the rules in scripts/check-ui.mjs. They may only go down; rewrite with `node scripts/check-ui.mjs --update`.', totals: totals(current), files: current };
    fs.writeFileSync(BASELINE, `${JSON.stringify(out, null, 2)}\n`);
    console.log(`check:ui — baseline written: ${Object.keys(current).length} file(s), totals ${JSON.stringify(out.totals)}`);
    return;
  }

  if (!hasBaseline) {
    console.error('check:ui — docs/design/ui-baseline.json is missing; create it with `node scripts/check-ui.mjs --update`.');
    process.exit(1);
  }
  console.log(`check:ui — now ${JSON.stringify(totals(current))}, baseline ${JSON.stringify(totals(baseline))}`);
  if (drops.length) console.log(`check:ui — ${drops.length} count(s) went down; run \`node scripts/check-ui.mjs --update\` to lock them in:\n  ${drops.join('\n  ')}`);
  if (rises.length) {
    console.error(`check:ui FAILED — ${rises.length} count(s) rose (new files must be 0):\n  ${rises.join('\n  ')}`);
    process.exit(1);
  }
  console.log('check:ui OK');
}

main();
