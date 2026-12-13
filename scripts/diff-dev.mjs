// Compares local files against the GitHub dev tree and prints what to push.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

// PowerShell `>` writes UTF-16 with a BOM — decode accordingly.
const raw = readFileSync(process.argv[2]);
let text;
if (raw[0] === 0xff && raw[1] === 0xfe) text = raw.subarray(2).toString('utf16le');
else if (raw[0] === 0xef && raw[1] === 0xbb) text = raw.subarray(3).toString('utf8');
else text = raw.toString('utf8');
const tree = JSON.parse(text);
const remote = new Map(tree.tree.filter((e) => e.type === 'blob').map((e) => [e.path, e.sha]));

const SKIP = new Set(['node_modules', 'dist', '.git', '.github', 'android', 'release', 'scripts']);
const changed = [];
const untracked = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else {
      const rel = relative(process.cwd(), p).replace(/\\/g, '/');
      const buf = readFileSync(p);
      const sha = createHash('sha1')
        .update(`blob ${buf.length}\0`)
        .update(buf)
        .digest('hex');
      const r = remote.get(rel);
      if (r === undefined) untracked.push(rel);
      else if (r !== sha) changed.push(rel);
      remote.delete(rel);
    }
  }
}
walk(process.cwd());

console.log('MODIFIED:');
changed.forEach((f) => console.log('  ' + f));
console.log('NEW:');
untracked.forEach((f) => console.log('  ' + f));
console.log('DELETED remotely (present on dev, missing locally):');
for (const p of remote.keys()) console.log('  ' + p);
