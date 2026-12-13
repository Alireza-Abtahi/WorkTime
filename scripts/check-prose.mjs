// Finds JSX text nodes that look like English prose but are NOT inside t('...').
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx$/.test(name)) out.push(p);
  }
  return out;
}

const KEYWORDS =
  /^(import|export|from|interface|type|const|let|var|return|await|async|if|else|function|class|extends|default|new|throw|typeof|case|break|continue|do|for|while|try|catch|finally|switch|in|of|void|delete|instanceof|yield|as|is|keyof|readonly|public|private|protected|static|get|set|declare|namespace|module|abstract|implements|enum)\b/;

let hits = 0;
for (const file of walk('src')) {
  if (file.replace(/\\/g, '/').startsWith('src/lib/fa/')) continue;
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
    // a line of pure prose: starts with a letter, no code punctuation
    if (!/^[A-Za-z][A-Za-z0-9 ,.'’!?:%()+\-/]{14,}$/.test(trimmed)) return;
    if (KEYWORDS.test(trimmed)) return;
    // skip if the previous line ends with t( (the text is an argument)
    const prev = (lines[i - 1] ?? '').trim();
    if (/\bt\($/.test(prev) || /\bt\(['"`][^'"]*$/.test(prev)) return;
    console.log(`${file.replace(/\\/g, '/')}:${i + 1}: ${trimmed}`);
    hits++;
  });
}
console.log(`\nPossible plain English lines: ${hits}`);
