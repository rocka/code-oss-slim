#!/usr/bin/env zx
import { argv, fs, path } from 'zx';
import { pathHumanSize } from './lib/files.mjs';

const [app] = argv._;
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

if (electronLocales && await fs.pathExists(electronLocales)) {
  console.log('== strip Chromium locale packs (keep en*) ==');
  const before = await pathHumanSize(electronLocales);
  for (const entry of await fs.readdir(electronLocales)) {
    if (entry.endsWith('.lproj') && !entry.startsWith('en')) {
      await fs.remove(path.join(electronLocales, entry));
    }
  }
  const after = await pathHumanSize(electronLocales);
  console.log(`   locale: ${before} -> ${after}`);
}

await removeIfExists('code-tunnel', path.join(appRoot, 'bin/code-tunnel'));
await removeIfExists('code-tunnel.exe', path.join(appRoot, 'bin/code-tunnel.exe'));

console.log('postpack complete.');

async function removeIfExists(label, target) {
  if (!await fs.pathExists(target)) {
    return;
  }

  console.log('== remove code-tunnel CLI ==');
  const before = await pathHumanSize(target);
  await fs.remove(target);
  console.log(`   ${label}: removed ${before}`);
}
