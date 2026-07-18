#!/usr/bin/env zx
import { fs, path } from 'zx';
import { scriptArgs } from './lib/args.mjs';

const [app] = scriptArgs(import.meta.url);
if (!app) {
  console.error('usage: audit-product <path-to-app-or-product-root>');
  process.exit(2);
}
if (!await fs.pathExists(app)) {
  console.error(`audit-product: path does not exist: ${app}`);
  process.exit(2);
}

const resolved = await resolveApp(app);
if (!resolved) {
  console.error(`audit-product: could not resolve app root from: ${app}`);
  process.exit(2);
}

const { layout, appRoot, frameworks } = resolved;
const rows = [];
let failed = false;
const unpackedNodeModules = path.join(appRoot, 'node_modules.asar.unpacked', 'node_modules');
const productJson = await readProductJson();
const aiDependencyBlocklist = [
  /(?:^|[/\\])@github[/\\]copilot[^/\\]*(?:$|[/\\])/,
  /(?:^|[/\\])@vscode[/\\]sandbox-runtime(?:$|[/\\])/,
  /(?:^|[/\\])@vscode[/\\]copilot-api(?:$|[/\\])/,
  /(?:^|[/\\])@anthropic-ai(?:$|[/\\])/,
  /(?:^|[/\\])@microsoft[/\\]mxc-sdk(?:$|[/\\])/,
];

function addCheck(name, status, detail = '') {
  rows.push({ name, status, detail });
  if (status !== 'PASS') {
    failed = true;
  }
}

await expectAbsent('No loose node_modules', path.join(appRoot, 'node_modules'));
expectProductCommit();
await expectUnpackedAiDepsAbsent();
await expectWindowsArm64NativeModules();

const report = await buildReport();
console.log(report);

if (process.env.GITHUB_STEP_SUMMARY) {
  await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, buildSummary(report));
}

if (failed) {
  console.error('audit-product: hard check failed');
  process.exit(1);
}

async function resolveApp(target) {
  const macRoot = path.join(target, 'Contents/Resources/app');
  if (await fs.pathExists(macRoot)) {
    return {
      layout: 'darwin',
      appRoot: macRoot,
      frameworks: path.join(target, 'Contents/Frameworks'),
    };
  }

  const genericRoot = path.join(target, 'resources/app');
  if (await fs.pathExists(genericRoot)) {
    return { layout: 'generic', appRoot: genericRoot, frameworks: '' };
  }

  if (await fs.pathExists(target) && (await fs.stat(target)).isDirectory()) {
    return { layout: 'generic', appRoot: target, frameworks: '' };
  }

  return undefined;
}

async function expectAbsent(name, target) {
  addCheck(name, await fs.pathExists(target) ? 'FAIL' : 'PASS', await fs.pathExists(target) ? `\`${target}\`` : '');
}

async function readProductJson() {
  const productPath = path.join(appRoot, 'product.json');
  if (!await fs.pathExists(productPath)) {
    return undefined;
  }
  return JSON.parse(await fs.readFile(productPath, 'utf8'));
}

function expectProductCommit() {
  addCheck(
    'Product commit is stamped',
    typeof productJson?.commit === 'string' && /^[0-9a-f]{40}$/i.test(productJson.commit) ? 'PASS' : 'FAIL',
    productJson?.commit ? `\`${productJson.commit}\`` : ''
  );
}

async function expectUnpackedAiDepsAbsent() {
  if (!await fs.pathExists(unpackedNodeModules)) {
    addCheck('No AI deps in node_modules.asar.unpacked', 'PASS', '');
    return;
  }

  for await (const item of walkEntries(unpackedNodeModules)) {
    if (aiDependencyBlocklist.some(pattern => pattern.test(item))) {
      addCheck('No AI deps in node_modules.asar.unpacked', 'FAIL', `\`${item}\``);
      return;
    }
  }

  addCheck('No AI deps in node_modules.asar.unpacked', 'PASS', '');
}

async function expectWindowsArm64NativeModules() {
  if (process.env['GITHUB_ACTIONS'] !== 'true' || process.env['RUNNER_OS'] !== 'Windows') {
    return;
  }
  if (process.env['VSCODE_ARCH'] !== 'arm64') {
    return;
  }
  const unpackedRoot = path.join(appRoot, 'node_modules.asar.unpacked');
  if (!await fs.pathExists(unpackedRoot)) {
    return;
  }

  const peFiles = [];
  for await (const file of walk(unpackedRoot)) {
    if (/\.(?:node|dll|exe)$/i.test(file)) {
      peFiles.push(file);
    }
  }

  for (const file of peFiles) {
    const machine = await peMachine(file);
    if (!machine) {
      addCheck(
        'Windows arm64 unpacked native modules',
        'FAIL',
        `could not inspect \`${path.relative(appRoot, file)}\``
      );
      return;
    }
    if (machine !== 'aarch64') {
      addCheck(
        'Windows arm64 unpacked native modules',
        'FAIL',
        `\`${path.relative(appRoot, file)}\` is \`${machine}\``
      );
      return;
    }
  }

  addCheck('Windows arm64 unpacked native modules', 'PASS', `${peFiles.length} PE files`);
}

async function peMachine(file) {
  try {
    const buffer = await fs.readFile(file);
    if (buffer.length < 0x40 || buffer.toString('ascii', 0, 2) !== 'MZ') {
      return undefined;
    }
    const peOffset = buffer.readUInt32LE(0x3c);
    if (buffer.length < peOffset + 6 || buffer.toString('ascii', peOffset, peOffset + 4) !== 'PE\0\0') {
      return undefined;
    }
    return peMachineName(buffer.readUInt16LE(peOffset + 4));
  } catch {
    return undefined;
  }
}

function buildSummary(report) {
  const lines = [
    '## Product Audit',
    '',
    `**Overall:** ${failed ? 'FAIL' : 'PASS'}`,
    '',
    '| Check | Result | Detail |',
    '|---|---|---|',
  ];

  for (const row of rows) {
    lines.push(`| ${row.name} | ${row.status} | ${row.detail} |`);
  }

  lines.push(
    '',
    '<details>',
    '<summary>Full audit report</summary>',
    '',
    report,
    '',
    '</details>',
    '',
  );

  return `${lines.join('\n')}\n`;
}

function peMachineName(machine) {
  switch (machine) {
    case 0x014c: return 'i386';
    case 0x8664: return 'x86_64';
    case 0xaa64: return 'aarch64';
    default: return `0x${machine.toString(16)}`;
  }
}

async function buildReport() {
  const lines = [
    '## Product Audit',
    '',
    `- Layout: \`${layout}\``,
    `- Product: \`${app}\``,
    '',
    '### Size',
    '',
    '| Path | Size |',
    '|---|---:|',
    `| Product | ${await sizeOf(app)} |`,
  ];

  if (frameworks) {
    lines.push(`| Frameworks | ${await sizeOf(frameworks)} |`);
  }
  lines.push(
    `| Resources/app | ${await sizeOf(appRoot)} |`,
    `| extensions | ${await sizeOf(path.join(appRoot, 'extensions'))} |`,
    `| out | ${await sizeOf(path.join(appRoot, 'out'))} |`,
    `| node_modules.asar | ${await sizeOf(path.join(appRoot, 'node_modules.asar'))} |`,
    `| node_modules.asar.unpacked | ${await sizeOf(path.join(appRoot, 'node_modules.asar.unpacked'))} |`,
    '',
    '### Hard Checks',
    '',
    '| Check | Result | Detail |',
    '|---|---|---|',
  );

  for (const row of rows) {
    lines.push(`| ${row.name} | ${row.status} | ${row.detail} |`);
  }

  lines.push(
    ...await topTable('Largest App Entries', appRoot, 12),
    ...await topTable('Largest Extensions', path.join(appRoot, 'extensions'), 20),
    ...await topTable('Largest Workbench Entries', path.join(appRoot, 'out/vs/workbench'), 20),
    ...await topTable('Unpacked Native Modules', path.join(appRoot, 'node_modules.asar.unpacked'), 20),
    '',
  );

  return `${lines.join('\n')}\n`;
}

async function topTable(title, target, limit) {
  const lines = ['', `### ${title}`, '', '| Size | Path |', '|---:|---|'];
  if (!await fs.pathExists(target) || !(await fs.stat(target)).isDirectory()) {
    lines.push('| - | missing |');
    return lines;
  }

  const entries = [];
  for (const entry of await fs.readdir(target)) {
    const fullPath = path.join(target, entry);
    entries.push({ fullPath, size: await sizeKiB(fullPath) });
  }
  entries.sort((a, b) => b.size - a.size);

  for (const entry of entries.slice(0, limit)) {
    lines.push(`| ${formatKiB(entry.size)} | \`${path.relative(appRoot, entry.fullPath) || entry.fullPath}\` |`);
  }
  return lines;
}

async function sizeOf(target) {
  return await fs.pathExists(target) ? formatKiB(await sizeKiB(target)) : '-';
}

async function sizeKiB(target) {
  let total = 0;
  for await (const file of walk(target)) {
    total += (await fs.lstat(file)).size;
  }
  return Math.ceil(total / 1024);
}

function formatKiB(kib) {
  if (kib >= 1048576) return `${(kib / 1048576).toFixed(1)} GiB`;
  if (kib >= 1024) return `${(kib / 1024).toFixed(1)} MiB`;
  return `${kib} KiB`;
}

async function* walk(target) {
  if (!await fs.pathExists(target)) {
    return;
  }
  const stat = await fs.lstat(target);
  if (stat.isFile()) {
    yield target;
    return;
  }
  if (stat.isSymbolicLink()) {
    yield target;
    return;
  }
  if (!stat.isDirectory()) {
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

async function* walkEntries(target) {
  if (!await fs.pathExists(target)) {
    return;
  }

  yield target;

  const stat = await fs.lstat(target);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    return;
  }

  for (const entry of await fs.readdir(target, { withFileTypes: true })) {
    yield* walkEntries(path.join(target, entry.name));
  }
}
