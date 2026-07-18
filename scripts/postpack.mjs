#!/usr/bin/env zx
import { fs, path } from 'zx';
import { scriptArgs } from './lib/args.mjs';

const [app] = scriptArgs(import.meta.url);
if (!app) {
  console.error('usage: postpack <path-to-.app-or-app-root>');
  process.exit(2);
}

const macAppRoot = path.join(app, 'Contents/Resources/app');
let appRoot;
let electronLocales = '';

if (await fs.pathExists(macAppRoot)) {
  appRoot = macAppRoot;
  electronLocales = path.join(app, 'Contents/Frameworks/Electron Framework.framework/Versions/A/Resources');
} else {
  const genericAppRoot = path.join(app, 'resources/app');
  appRoot = await fs.pathExists(genericAppRoot) ? genericAppRoot : app;
}

console.log('== F1: strip Chromium locale packs (keep en*) - ~45M, zero VS Code impact ==');
if (electronLocales && await fs.pathExists(electronLocales)) {
  const before = await sizeMiB(electronLocales);
  for (const entry of await fs.readdir(electronLocales)) {
    if (entry.endsWith('.lproj') && !entry.startsWith('en')) {
      await fs.remove(path.join(electronLocales, entry));
    }
  }
  const after = await sizeMiB(electronLocales);
  console.log(`   locale: ${before}M -> ${after}M`);
}

console.log('== F2: remove code-tunnel CLI if present (drop remote tunnels) ==');
await removeIfExists('code-tunnel', path.join(appRoot, 'bin/code-tunnel'));
await removeIfExists('code-tunnel.exe', path.join(appRoot, 'bin/code-tunnel.exe'));

console.log('postpack complete.');

async function removeIfExists(label, target) {
  if (!await fs.pathExists(target)) {
    console.log(`   ${label}: missing`);
    return;
  }

  const before = await sizeMiB(target);
  await fs.remove(target);
  console.log(`   ${label}: removed ${before}M`);
}

async function sizeMiB(target) {
  let total = 0;
  for await (const file of walk(target)) {
    total += (await fs.stat(file)).size;
  }
  return Math.ceil(total / 1024 / 1024);
}

async function* walk(target) {
  const stat = await fs.lstat(target);
  if (stat.isFile()) {
    yield target;
    return;
  }
  if (stat.isSymbolicLink()) {
    yield target;
    return;
  }
  for (const entry of await fs.readdir(target, { withFileTypes: true })) {
    const fullPath = path.join(target, entry.name);
    if (entry.isDirectory()) {
      yield* walk(fullPath);
    } else if (entry.isFile()) {
      yield fullPath;
    }
  }
}
