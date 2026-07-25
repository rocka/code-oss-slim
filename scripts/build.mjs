#!/usr/bin/env zx
import { $, argv, cd, fs, path } from 'zx';

$.verbose = true;

const root = path.resolve(import.meta.dirname, '..');
const sourceDir = path.join(root, 'vscode');
const [platform = 'linux', arch = 'x64'] = argv._;

cd(sourceDir);

if (!process.env.BUILD_SOURCEVERSION) {
  process.env.BUILD_SOURCEVERSION = (await $({ cwd: root })`git rev-parse HEAD`).stdout.trim();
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

console.log('== mixin distro npm dependencies ==');
await $`node build/azure-pipelines/distro/mixin-npm.ts`;

console.log('== compile core-ci ==');
await $`npm run gulp core-ci`;

console.log(`== package vscode-${platform}-${arch}-min-ci ==`);
await $`npm run gulp ${`vscode-${platform}-${arch}-min-ci`}`;

console.log(`Product at: ${path.join(root, `VSCode-${platform}-${arch}`)}/`);
