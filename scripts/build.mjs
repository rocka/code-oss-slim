#!/usr/bin/env zx
import { $, cd, fs, path } from 'zx';
import { scriptArgs } from './lib/args.mjs';

const root = path.resolve(import.meta.dirname, '..');
const sourceDir = path.join(root, 'vscode');
const [platform = 'darwin', arch = 'arm64'] = scriptArgs(import.meta.url);

cd(sourceDir);

if (!process.env.BUILD_SOURCEVERSION) {
  process.env.BUILD_SOURCEVERSION = (await $`git rev-parse HEAD`).stdout.trim();
  console.log(`== BUILD_SOURCEVERSION ${process.env.BUILD_SOURCEVERSION} ==`);
}

if (process.env.SKIP_NPM_INSTALL === '1'
  && await fs.pathExists(path.join(sourceDir, 'node_modules'))
  && await fs.pathExists(path.join(sourceDir, 'node_modules/.package-lock.json'))) {
  console.log('== npm install skipped (SKIP_NPM_INSTALL=1; node_modules present) ==');
} else {
  console.log('== npm install (this pulls several GB; needs network) ==');
  try {
    await $`npm ci`;
  } catch {
    await $`npm install`;
  }
}

console.log(`== gulp vscode-${platform}-${arch}-min ==`);
await $`npx gulp ${`vscode-${platform}-${arch}-min`}`;

console.log('build complete.');
console.log(`Product at: ${path.join(root, `VSCode-${platform}-${arch}`)}/`);
console.log('gulp writes to buildRoot = parent of the vscode/ clone = the code-oss-slim/ dir');
