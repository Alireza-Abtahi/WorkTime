// Reports (a) user-facing strings in .tsx files that are not wrapped in t(),
// and (b) t() keys with no Farsi entry in src/lib/fa/*.ts.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

// --- collect dictionary keys ---
const dictKeys = new Set();
for (const f of readdirSync(join(root, 'src/lib/fa'))) {
  const src = readFileSync(join(root, 'src/lib/fa', f), 'utf8');
  // quoted keys: '...' : or "..." :
  for (const m of src.matchAll(/(?:^|\n)\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")\s*:/g)) {
    dictKeys.add(JSON.parse(`"${(m[1] ?? m[2]).replace(/"/g, '\\"')}"`));
  }
  // bare identifier keys:  hrs: '...'
  for (const m of src.matchAll(/(?:^|\n)\s*([A-Za-z_$][\w$]*)\s*:/g)) {
    if (!['export', 'const', 'Record', 'string', 'return', 'if', 'else', 'function'].includes(m[1])) {
      dictKeys.add(m[1]);
    }
  }
}

const files = walk(join(root, 'src'));
const missingTranslations = new Map(); // key -> [files]
const plainStrings = new Map(); // string -> [file:line]

for (const file of files) {
  const rel = file.slice(root.length + 1).replace(/\\/g, '/');
  if (rel.startsWith('src/lib/fa/')) continue;
  const src = readFileSync(file, 'utf8');
  const lines = src.split('\n');

  // t() keys
  for (const m of src.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) {
    const key = m[1].replace(/\\'/g, "'");
    if (!dictKeys.has(key)) {
      if (!missingTranslations.has(key)) missingTranslations.set(key, []);
      missingTranslations.get(key).push(rel);
    }
  }

  // Keys inside t( ... ) that are not the first token, e.g.
  //   t(cond ? '{count} working day' : '{count} working days', { count })
  // The regex above misses those, so walk each t( call and collect its strings.
  for (let start = src.indexOf('t('); start !== -1; start = src.indexOf('t(', start + 2)) {
    const before = src[start - 1];
    if (before && /[\w$.]/.test(before)) continue;
    let i = start + 2;
    let depth = 1;
    let quote = null;
    let literalStart = 0;
    const literals = [];
    for (; i < src.length && depth > 0 && i - start < 500; i++) {
      const ch = src[i];
      if (quote) {
        if (ch === '\\') i++;
        else if (ch === quote) {
          // Skip value literals in comparisons like `=== 'jalali'`; they are
          // data, not translation keys.
          const lead = src
            .slice(Math.max(0, literalStart - 10), literalStart - 1)
            .replace(/\s+$/, '');
          const isComparison = /(===|!==|==|!=)$/.test(lead);
          literals.push(isComparison ? null : src.slice(literalStart, i));
          quote = null;
        }
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch;
        literalStart = i + 1;
      } else if (ch === '(') depth++;
      else if (ch === ')') depth--;
    }
    for (const raw of literals) {
      if (!raw || raw.length < 2) continue;
      if (!/[A-Za-z]/.test(raw)) continue;
      if (/\$\{/.test(raw)) continue;
      if (!dictKeys.has(raw)) {
        if (!missingTranslations.has(raw)) missingTranslations.set(raw, []);
        missingTranslations.get(raw).push(rel);
      }
    }
  }

  // plain JSX text: >Some words<
  lines.forEach((line, i) => {
    if (/\bt\(/.test(line)) return;
    for (const m of line.matchAll(/>([A-Za-z][A-Za-z0-9 ,.'’!?/:%&()+\-]{3,})</g)) {
      const s = m[1].trim();
      if (!s || /^\d/.test(s)) continue;
      if (!plainStrings.has(s)) plainStrings.set(s, []);
      plainStrings.get(s).push(`${rel}:${i + 1}`);
    }
    // aria-label="..." / placeholder="..."
    for (const m of line.matchAll(/(?:aria-label|placeholder|title|alt)="([^"]{3,})"/g)) {
      const s = m[1];
      if (!plainStrings.has(s)) plainStrings.set(s, []);
      plainStrings.get(s).push(`${rel}:${i + 1}`);
    }
  });
}

console.log('=== t() keys with NO Farsi entry ===');
for (const [key, where] of [...missingTranslations].sort()) {
  console.log(`  "${key}"  <- ${[...new Set(where)].join(', ')}`);
}
console.log(`\nTotal missing: ${missingTranslations.size}`);

console.log('\n=== plain English strings not wrapped in t() ===');
for (const [s, where] of [...plainStrings].sort()) {
  console.log(`  "${s}"  <- ${where.slice(0, 3).join(', ')}`);
}
console.log(`\nTotal plain: ${plainStrings.size}`);
