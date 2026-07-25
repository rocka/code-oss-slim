#!/usr/bin/env zx
import { argv, fs, glob, path } from 'zx';
import { normalizePatchContent, relativePatchName } from './lib/patches.mjs';

const root = path.resolve(import.meta.dirname, '..');
const checkOnly = argv.check === true;
const minMode = argv.minimal !== false;
const targets = argv._.length > 0 ? argv._ : ['patches', 'features'];

const unknown = Object.keys(argv).filter(key => !['_', 'check', 'minimal'].includes(key));
if (unknown.length > 0) {
  throw new Error(`unknown option(s): ${unknown.map(key => `--${key}`).join(', ')}`);
}

const patchFiles = await collectPatchFiles(targets);
let changedCount = 0;

for (const file of patchFiles) {
  const content = await fs.readFile(file, 'utf8');
  const relative = relativePatchName(root, file);
  const normalized = normalizePatchContent(content, { sourceName: relative, minimal: minMode });
  if (normalized === content) {
    continue;
  }

  changedCount++;
  if (checkOnly) {
    console.log(`needs normalization: ${relative}`);
  } else {
    await fs.writeFile(file, normalized);
    console.log(`normalized: ${relative}`);
  }
}

if (checkOnly && changedCount > 0) {
  process.exitCode = 1;
} else {
  console.log(`${checkOnly ? 'checked' : 'normalized'} ${patchFiles.length} patch file(s), ${changedCount} changed.`);
}

async function collectPatchFiles(targets) {
  const files = new Set();

  for (const target of targets) {
    const absolute = path.isAbsolute(target) ? target : path.join(root, target);
    if (!await fs.pathExists(absolute)) {
      throw new Error(`patch target does not exist: ${target}`);
    }

    const stat = await fs.stat(absolute);
    if (stat.isDirectory()) {
      const matches = await glob('**/*.patch', { cwd: absolute, onlyFiles: true });
      for (const match of matches) {
        files.add(path.join(absolute, match));
      }
      continue;
    }

    if (!absolute.endsWith('.patch')) {
      throw new Error(`patch target is not a .patch file: ${target}`);
    }
    files.add(absolute);
  }

  return [...files].sort();
}
