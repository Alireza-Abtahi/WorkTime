// Pushes all local changes to the dev branch as a SINGLE commit
// (one CI run instead of one per file) using the GitHub Git Data API.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const REPO = 'repos/Alireza-Abtahi/WorkTime';
const BRANCH = 'dev';
const MESSAGE = process.argv[2] ?? 'Wave 4: Farsi switch fix, widget layout + today total, in-app update checker';

// Only the generated top-level android/ project is skipped — native/android
// holds the widgets and must be pushed.
const SKIP_ANY = new Set(['node_modules', 'dist', 'dev-dist', '.git']);
const SKIP_TOP = new Set(['android', 'release', 'package-lock.json']);

function gh(args, input, attempt = 1) {
  const opts = ['api', ...args];
  if (input !== undefined) {
    const f = join(tmpBodyDir, 'body.json');
    writeFileSync(f, JSON.stringify(input), 'utf8');
    opts.push('--input', f);
  }
  try {
    const out = execFileSync('gh', opts, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    return out ? JSON.parse(out) : null;
  } catch (err) {
    if (attempt >= 5) throw err;
    // Proxies drop connections occasionally — back off and retry.
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500 * attempt);
    return gh(args, input, attempt + 1);
  }
}

// --- decode the dev tree (PowerShell may have written UTF-16) ---
const raw = readFileSync(process.argv[3] ?? join(tmpdir(), 'devtree.json'));
let text;
if (raw[0] === 0xff && raw[1] === 0xfe) text = raw.subarray(2).toString('utf16le');
else if (raw[0] === 0xef && raw[1] === 0xbb) text = raw.subarray(3).toString('utf8');
else text = raw.toString('utf8');
const remoteTree = JSON.parse(text);
const remote = new Map(remoteTree.tree.filter((e) => e.type === 'blob').map((e) => [e.path, e.sha]));
const baseTreeSha = remoteTree.sha;

const tmpBodyDir = mkdtempSync(join(tmpdir(), 'ghbody-'));

// --- find changed / new files ---
const changed = [];
function walk(dir, top = false) {
  for (const name of readdirSync(dir)) {
    if (SKIP_ANY.has(name)) continue;
    if (top && SKIP_TOP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, false);
    else {
      const rel = relative(process.cwd(), p).replace(/\\/g, '/');
      const buf = readFileSync(p);
      const sha = createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
      if (remote.get(rel) !== sha) changed.push({ rel, buf });
      remote.delete(rel);
    }
  }
}
walk(process.cwd(), true);

if (changed.length === 0) {
  console.log('Nothing to push.');
  process.exit(0);
}
console.log(`Pushing ${changed.length} files as one commit...`);

// --- create blobs ---
const treeEntries = [];
for (const { rel, buf } of changed) {
  const blob = gh([`${REPO}/git/blobs`], {
    content: buf.toString('base64'),
    encoding: 'base64',
  });
  treeEntries.push({ path: rel, mode: '100644', type: 'blob', sha: blob.sha });
  console.log(`  blob ${rel}`);
}

// --- tree, commit, ref update ---
const ref = gh([`${REPO}/git/ref/heads/${BRANCH}`]);
const parentSha = ref.object.sha;

const newTree = gh([`${REPO}/git/trees`], {
  base_tree: baseTreeSha,
  tree: treeEntries,
});

const commit = gh([`${REPO}/git/commits`], {
  message: MESSAGE,
  tree: newTree.sha,
  parents: [parentSha],
});

gh([`${REPO}/git/refs/heads/${BRANCH}`, '--method', 'PATCH'], { sha: commit.sha });

console.log(`DONE commit=${commit.sha}`);
