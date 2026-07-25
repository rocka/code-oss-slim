#!/usr/bin/env zx
import { $, argv, fs, path } from 'zx';
import { normalizePatchContent } from './lib/patches.mjs';
import { toPosixPath } from './lib/files.mjs';

const root = path.resolve(import.meta.dirname, '..');
const sourceArg = process.env.VSCODE_SOURCE ?? 'vscode';
const sourceDir = path.isAbsolute(sourceArg) ? sourceArg : path.join(root, sourceArg);
const output = argv.output ?? argv.o;
const cached = argv.cached === true || argv.staged === true;
const paths = argv._;

const unknown = Object.keys(argv).filter(key => !['_', 'output', 'o', 'cached', 'staged'].includes(key));
if (unknown.length > 0) {
  throw new Error(`unknown option(s): ${unknown.map(key => `--${key}`).join(', ')}`);
}
if (!output || typeof output !== 'string') {
  throw new Error('missing required --output <patch-file>');
}
if (!await fs.pathExists(sourceDir)) {
  throw new Error(`source tree does not exist: ${sourceDir}`);
}

const diffArgs = ['diff', '--no-ext-diff', '--no-renames'];
if (cached) {
  diffArgs.push('--cached');
}
diffArgs.push('--');
diffArgs.push(...paths.map(String));

const raw = (await $({ cwd: sourceDir, nothrow: true })`git ${diffArgs}`).stdout;
const normalized = normalizePatchContent(raw, {
  sourceName: path.relative(root, output),
  minimal: true,
});

if (!normalized.trim()) {
  throw new Error('no patch content generated');
}

const outputPath = path.isAbsolute(output) ? output : path.join(root, output);
await fs.ensureDir(path.dirname(outputPath));
await fs.writeFile(outputPath, normalized);

console.log(`wrote ${toPosixPath(path.relative(root, outputPath))}`);
