#!/usr/bin/env zx
import { $, argv, fs, path, cd } from 'zx';

const root = path.resolve(import.meta.dirname, '..');
const sourceDir = path.join(root, 'vscode');
const [argTag = ''] = argv._;
const requestedTag = (process.env.VSCODE_UPSTREAM_TAG ?? argTag).trim();

cd(root);

console.log('[source:sync] Initializing vscode submodule ...');
await $`git submodule update --init --depth 1 vscode`;

const current = (await $({ cwd: sourceDir })`git rev-parse HEAD`).stdout.trim();
const gitlinkTag = await tagForSubmoduleHead();
const resolvedTag = requestedTag || gitlinkTag || current;

let target;
try {
  target = (await $({ cwd: sourceDir })`git rev-list -n 1 ${resolvedTag}`).stdout.trim();
} catch {
  console.log(`[source:sync] Tag ${resolvedTag} is not present in shallow submodule; fetching it ...`);
  await $({ cwd: sourceDir })`git fetch --depth 1 origin refs/tags/${resolvedTag}:refs/tags/${resolvedTag}`;
  target = (await $({ cwd: sourceDir })`git rev-list -n 1 ${resolvedTag}`).stdout.trim();
}

if (current !== target) {
  console.log(`[source:sync] Checking out ${resolvedTag} (${target}) ...`);
  await $({ cwd: sourceDir })`git checkout --detach ${target}`;
}

const commit = (await $({ cwd: sourceDir })`git rev-parse HEAD`).stdout.trim();
const exactTag = await tagForSubmoduleHead();
const sourceLabel = requestedTag || exactTag || commit;
const upstreamPackageVersion = (await fs.readJson(path.join(sourceDir, 'package.json'))).version;
const upstreamVersion = /^[0-9]+\.[0-9]+\.[0-9]+$/.test(sourceLabel) ? sourceLabel : upstreamPackageVersion;
const distributionBaseVersion = (await fs.readJson(path.join(root, 'package.json'))).version;
const workflowTag = process.env.GITHUB_REF_TYPE === 'tag' ? (process.env.GITHUB_REF_NAME ?? '') : '';
if (workflowTag && workflowTag !== distributionBaseVersion) {
  throw new Error(`Tag ${workflowTag} does not match package.json version ${distributionBaseVersion}`);
}
const slimTag = workflowTag || await slimTagForHead(distributionBaseVersion);
const slimFullCommit = (await $`git rev-parse HEAD`).stdout.trim();
const slimCommit = (await $`git rev-parse --short=12 HEAD`).stdout.trim();
const releaseVersion = slimTag ? distributionBaseVersion : `${distributionBaseVersion}.dev.g${slimCommit}`;

await writeGithubOutput({
  tag: sourceLabel,
  commit,
  slim_commit: slimFullCommit,
  upstream_version: upstreamVersion,
  release_version: releaseVersion,
});
await writeGithubEnv({
  BUILD_SOURCEVERSION: slimFullCommit,
  UPSTREAM_VERSION: upstreamVersion,
  RELEASE_VERSION: releaseVersion,
});

console.log(`[source:sync] Ready at ${sourceLabel} (${commit}).`);
console.log(`[source:sync] Release version: ${releaseVersion}`);

async function tagForSubmoduleHead() {
  try {
    return (await $({ cwd: sourceDir })`git describe --tags --exact-match HEAD`).stdout.trim();
  } catch {
    return '';
  }
}

async function slimTagForHead(distributionBaseVersion) {
  const expectedTag = distributionBaseVersion;
  const tags = (await $`git tag --points-at HEAD --list ${expectedTag}`).stdout.trim().split('\n').filter(Boolean);
  return tags.includes(expectedTag) ? expectedTag : '';
}

async function writeGithubOutput(values) {
  if (!process.env.GITHUB_OUTPUT) {
    return;
  }
  await fs.appendFile(process.env.GITHUB_OUTPUT, Object.entries(values).map(([key, value]) => `${key}=${value}\n`).join(''));
}

async function writeGithubEnv(values) {
  if (!process.env.GITHUB_ENV) {
    return;
  }
  await fs.appendFile(process.env.GITHUB_ENV, Object.entries(values).map(([key, value]) => `${key}=${value}\n`).join(''));
}
