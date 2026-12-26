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
  && await fs.pathExists(path.join(sourceDir, 'node_modules/.modules.yaml'))) {
  console.log('== pnpm install skipped (SKIP_NPM_INSTALL=1; node_modules present) ==');
} else {
  console.log('== pnpm install (this pulls several GB; needs network) ==');
  await $`pnpm install --no-frozen-lockfile`;
}

console.log('== mixin distro npm dependencies ==');
await $`node build/azure-pipelines/distro/mixin-npm.ts`;

console.log('== compile core-ci ==');
await $`pnpm run gulp core-ci`;

console.log(`== package vscode-${platform}-${arch}-min-ci ==`);
await $`pnpm run gulp ${`vscode-${platform}-${arch}-min-ci`}`;

console.log(`Product at: ${path.join(root, `VSCode-${platform}-${arch}`)}/`);
