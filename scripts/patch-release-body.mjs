// PATCHes a GitHub release body from a UTF-8 markdown file.
// PowerShell here-strings mangle non-ASCII text, so the file is written by the
// editor and only JSON.stringify touches it here.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const [releaseId, bodyPath] = process.argv.slice(2);
const body = readFileSync(bodyPath, 'utf8');
const out = join(tmpdir(), 'release-body.json');
writeFileSync(out, JSON.stringify({ body }), 'utf8');

const res = execFileSync(
  'gh',
  ['api', '-X', 'PATCH', `repos/Alireza-Abtahi/WorkTime/releases/${releaseId}`, '--input', out],
  { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
);
const release = JSON.parse(res);
console.log('patched', release.tag_name, '| assets:', release.assets.map((a) => a.name).join(','));
