#!/usr/bin/env zx
import { $, argv, cd, fs, path } from 'zx';

$.verbose = true;

const root = path.resolve(import.meta.dirname, '..');
const sourceDir = path.join(root, 'vscode');
const [platform = 'linux', arch = 'arm64'] = argv._;
const sourceServerName = `vscode-reh-${platform}-${arch}`;
const serverName = `vscode-server-${platform}-${arch}`;
const sourceServerPath = path.join(root, sourceServerName);
const serverPath = path.join(root, serverName);
const archiveDir = path.join(sourceDir, '.build', platform, 'server');
const archivePath = path.join(archiveDir, `${serverName}${platform === 'win32' ? '.zip' : '.tar.gz'}`);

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

console.log(`== package ${sourceServerName}-min-ci ==`);
await $`pnpm run gulp ${`${sourceServerName}-min-ci`}`;

await fs.remove(serverPath);
await fs.move(sourceServerPath, serverPath, { overwrite: true });

await fs.ensureDir(archiveDir);
await fs.remove(archivePath);

if (platform === 'win32') {
  await $({ cwd: root })`zip -X -r ${archivePath} ${serverName}`;
} else {
  await $`tar -czf ${archivePath} -C ${root} ${serverName}`;
}

console.log(`Server at: ${serverPath}/`);
console.log(`Archive at: ${archivePath}`);
