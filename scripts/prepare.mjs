#!/usr/bin/env zx
import { $, argv, cd, fs, glob, path } from 'zx';
import { toPosixPath } from './lib/files.mjs';

$.verbose = true;

const root = path.resolve(import.meta.dirname, '..');
const sourceArg = process.env.VSCODE_SOURCE ?? 'vscode';
const src = path.isAbsolute(sourceArg) ? sourceArg : path.join(root, sourceArg);
const srcForGit = toPosixPath(src);
const options = parseOptions(argv);

// Source-tree removals are intentionally path-only: add full relative file or
// directory paths here. Do not delete by content regex; broad matching makes
// prepare hard to audit and can silently expand the removal surface upstream.
const removedPaths = [
  // Bundled extensions and extension-adjacent source trees.
  'extensions/copilot',
  'extensions/mermaid-markdown-features',
  'extensions/microsoft-authentication',

  // Agents Window.
  'src/vs/sessions',
  'src/vs/workbench/test/browser/componentFixtures/sessions',

  // Copilot setup, status, quota notification, and onboarding surfaces.
  'src/vs/workbench/contrib/chat/browser/chatStatus/chatStatusEntry.ts',
  'src/vs/workbench/contrib/chat/browser/chatStatus/chatStatusDashboard.ts',
  'src/vs/workbench/contrib/chat/browser/chatStatus/media',
  'src/vs/workbench/contrib/chat/browser/chatQuotaNotification.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatStatusEntry.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatStatusDashboard.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatQuotaNotification.integrationTest.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatQuotaNotification.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatQuotaExceededPart.test.ts',
  'src/vs/workbench/contrib/chat/browser/chatSetup',
  'src/vs/workbench/contrib/chat/test/browser/chatSetup',
  'src/vs/workbench/contrib/chat/test/common/constants.test.ts',
  'src/vs/workbench/contrib/welcomeOnboarding',
  'src/vs/workbench/contrib/agentsVoice/browser',
  'src/vs/workbench/contrib/agentsVoice/electron-browser',

  // Agent-host UI glue that depends on removed built-in providers.
  'src/vs/workbench/contrib/chat/browser/agentSessions/agentHost/agentHostByokLmHandler.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/agentHost/agentHostCopilotCliSettingsContribution.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/agentHost/agentHostModeSynchronizer.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/agentHost/agentHostPermissionUiContribution.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/agentHost/agentHostSettings.contribution.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/agentHost/agentHostSettingsFileSystemProvider.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/agentHost/agentSessionSettings.contribution.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/agentHost/agentSessionSettingsFileSystemProvider.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostByokLmHandler.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostChatInputPicker.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostCopilotCliSettingsContribution.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostModeSynchronizer.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostPermissionUiContribution.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostSettingsFileSystemProvider.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentSessionSettingsFileSystemProvider.test.ts',

  // Agent-session experiments and command-center variants.
  'src/vs/workbench/contrib/chat/browser/agentSessions/experiments/agentSessionProjection.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/experiments/agentSessionProjectionActions.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/experiments/agentSessionProjectionService.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/experiments/agentSessionsExperiments.contribution.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/experiments/agentTitleBarStatusWidget.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/experiments/unifiedQuickAccess.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/experiments/unifiedQuickAccessActions.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/experiments/media',

  // Agent-host runtime and tests.
  'src/vs/platform/agentHost/node',
  'src/vs/platform/agentHost/test',

  // Terminal AI runtime and inline onboarding hint.
  'src/vs/workbench/contrib/terminalContrib/chatAgentTools/browser',
  'src/vs/workbench/contrib/terminalContrib/chatAgentTools/test',
  'src/vs/workbench/contrib/terminalContrib/chatAgentTools/common/terminalSandboxService.ts',
  'src/vs/workbench/contrib/terminalContrib/chatAgentTools/common/sandboxSettingsReader.ts',
  'src/vs/workbench/contrib/terminalContrib/chatAgentTools/common/terminal.chatAgentTools.ts',
  'src/vs/workbench/contrib/terminalContrib/inlineHint/browser/terminal.initialHint.contribution.ts',
  'src/vs/workbench/contrib/terminalContrib/inlineHint/browser/media',
  'src/vs/workbench/contrib/terminalContrib/inlineHint/test/browser/terminalInitialHint.test.ts',

  // Browser View agent tools.
  'src/vs/workbench/contrib/browserView/electron-browser/tools',
  'src/vs/workbench/contrib/browserView/electron-browser/features/browserEditorChatFeatures.ts',

  // Electron-only chat tools, tunnel sharing, and tests.
  'src/vs/workbench/contrib/chat/electron-browser/chat.contribution.ts',
  'src/vs/workbench/contrib/chat/electron-browser/chatLifecycle.ts',
  'src/vs/workbench/contrib/chat/electron-browser/pluginGitCommandService.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/chatLifecycle.test.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/pluginGitCommandService.test.ts',
  'src/vs/workbench/contrib/chat/electron-browser/tunnelHost.contribution.ts',
  'src/vs/workbench/contrib/chat/electron-browser/tunnelHostService.ts',
  'src/vs/workbench/contrib/chat/electron-browser/toggleRemoteConnectionsActionViewItem.ts',
  'src/vs/workbench/contrib/chat/common/tunnelHost.ts',
  'src/vs/workbench/contrib/chat/electron-browser/actions/voiceChatActions.ts',
  'src/vs/workbench/contrib/chat/electron-browser/actions/media',
  'src/vs/workbench/contrib/chat/electron-browser/actions/chatDeveloperActions.ts',
  'src/vs/workbench/contrib/chat/electron-browser/actions/chatExportZip.ts',
  'src/vs/workbench/contrib/chat/electron-browser/actions/exportAgentTracesDb.ts',
  'src/vs/workbench/contrib/chat/electron-browser/actions/debugAgentHostAction.ts',
  'src/vs/workbench/contrib/chat/electron-browser/actions/profileAgentHostAction.ts',
  'src/vs/workbench/contrib/chat/electron-browser/actions/exportAgentHostDebugLogsService.ts',
  'src/vs/workbench/contrib/chat/electron-browser/builtInTools',
  'src/vs/workbench/contrib/chat/test/electron-browser/actions/voiceChatActions.test.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/tools/builtinTools/fetchPageTool.test.ts',

  // On-device chat dictation / local speech-to-text runtime.
  'build/dictation-runtime',
  'build/npm/stubs/sharp',
  'src/vs/platform/localTranscription',
  'src/vs/workbench/services/localTranscription',
  'src/vs/workbench/contrib/codeEditor/browser/dictation',
  'src/vs/workbench/contrib/terminalContrib/voice',
  'src/vs/workbench/contrib/chat/browser/actions/chatSpeechToTextActions.ts',
  'src/vs/workbench/contrib/chat/browser/speechToText',
  'src/vs/workbench/contrib/chat/browser/voiceClient',
  'src/vs/workbench/contrib/chat/browser/voiceInputMode',
  'src/vs/workbench/contrib/chat/test/browser/actions/chatSpeechToTextActions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatSpeechToTextService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/dictationSession.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/voiceClient',
  'src/vs/workbench/contrib/chat/test/browser/voiceInputMode.test.ts',

  // Chat pet UI and bundled sprite assets.
  'src/vs/workbench/contrib/chat/browser/chatPetService.ts',
  'src/vs/workbench/contrib/chat/browser/widget/chatPetWidget.ts',
  'src/vs/workbench/contrib/chat/browser/widget/media/chatPet.css',
  'src/vs/workbench/contrib/chat/browser/widget/media/chatPet',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatPetWidget.test.ts',

  // Microsoft telemetry collection and TAS experiment runtime.
  'src/vs/platform/telemetry/common/1dsAppender.ts',
  'src/vs/platform/telemetry/browser/1dsAppender.ts',
  'src/vs/platform/telemetry/node/1dsAppender.ts',
  'src/vs/platform/telemetry/node/customEndpointTelemetryService.ts',
  'src/vs/platform/telemetry/test/browser/1dsAppender.test.ts',
  'src/vs/workbench/contrib/debug/node/telemetryApp.ts',
  'src/vs/workbench/services/assignment/common/assignmentContextFilter.ts',
  'src/vs/workbench/services/assignment/common/assignmentFilters.ts',
  'src/vs/workbench/services/assignment/test/common/assignmentContextFilter.test.ts',
  'src/vs/workbench/services/telemetry/common/workbenchTelemetryUtils.ts',
];

async function main() {
  if (!await fs.pathExists(src)) {
    throw new Error(`run npm run source:sync first; missing source tree: ${src}`);
  }

  cd(root);

  console.log('== [1/5] remove slimmed source trees ==');
  await removePaths(removedPaths);

  console.log(`== [2/5] apply patches${options.applyFeatures ? ' + features' : ''} ==`);
  await applyPatches();

  console.log('== [3/5] apply source overrides ==');
  await applySourceOverrides();

  console.log('== [4/5] trim package dependencies ==');
  await trimPackageDependencies();

  console.log('== [5/5] merge product overlay ==');
  await mergeProductOverlay();

  console.log('== done ==');
  console.log('prepare complete.');
}

async function removePaths(paths) {
  for (const relativePath of paths) {
    await fs.remove(path.join(src, relativePath));
  }
}

async function applyPatches() {
  await applyPatchDir('patches', 'slim removal patches');
  if (options.applyFeatures) {
    await applyPatchDir('features', 'feature patches');
  }
}

async function applyPatchDir(relativeDir, label) {
  const patchDir = path.join(root, relativeDir);
  if (!await fs.pathExists(patchDir)) {
    console.log(`  ${relativeDir}/ not found; skipping ${label}`);
    return;
  }

  const patches = (await fs.readdir(patchDir))
    .filter(name => name.endsWith('.patch'))
    .sort();

  if (patches.length === 0) {
    console.log(`  no ${label}`);
    return;
  }

  console.log(`  ${label}:`);
  for (const patch of patches) {
    console.log(`    applying ${relativeDir}/${patch}`);
    await $({ cwd: srcForGit })`git apply ${toPosixPath(path.join(patchDir, patch))}`;
  }
}

async function applySourceOverrides() {
  const overridesDir = path.join(root, 'overrides');
  if (!await fs.pathExists(overridesDir)) {
    console.log('  overrides/ not found; skipping');
    return;
  }

  const files = (await glob('**/*', { cwd: overridesDir, onlyFiles: true })).sort();
  if (files.length === 0) {
    console.log('  no source overrides');
    return;
  }

  for (const relativePath of files) {
    const sourcePath = path.join(overridesDir, relativePath);
    const targetPath = path.join(src, relativePath);
    if (!await fs.pathExists(targetPath)) {
      throw new Error(`source override target missing: ${relativePath}`);
    }
    console.log(`  overriding ${toPosixPath(relativePath)}`);
    await fs.copy(sourcePath, targetPath, { overwrite: true, errorOnExist: false });
  }
}

async function trimPackageDependencies() {
  const packageRoots = [
    '',
    'remote',
    'remote/web',
  ];
  const removeDeps = new Set([
    '@anthropic-ai/claude-agent-sdk',
    '@anthropic-ai/sdk',
    '@github/copilot',
    '@github/copilot-sdk',
    '@huggingface/transformers',
    '@microsoft/1ds-core-js',
    '@microsoft/1ds-post-js',
    '@microsoft/mxc-sdk',
    '@vscode/copilot-api',
    '@vscode/sandbox-runtime',
    'foundry-local-sdk',
    'onnxruntime-node',
    'tas-client',
    'zod',
  ]);
  const removeLockPackages = new Set([
    '@anthropic-ai/claude-agent-sdk',
    '@anthropic-ai/sdk',
    '@github/copilot',
    '@github/copilot-sdk',
    '@huggingface/jinja',
    '@huggingface/tokenizers',
    '@huggingface/transformers',
    '@microsoft/1ds-core-js',
    '@microsoft/1ds-post-js',
    '@microsoft/applicationinsights-core-js',
    '@microsoft/applicationinsights-shims',
    '@microsoft/dynamicproto-js',
    '@microsoft/mxc-sdk',
    '@vscode/copilot-api',
    '@vscode/sandbox-runtime',
    'adm-zip',
    'flatbuffers',
    'foundry-local-sdk',
    'onnxruntime-common',
    'onnxruntime-node',
    'onnxruntime-web',
    'protobufjs',
    'sharp',
    'tas-client',
  ]);
  const removeLockPackagePrefixes = [
    'node_modules/@anthropic-ai/claude-agent-sdk-',
    'node_modules/@github/copilot-',
    'node_modules/@huggingface/',
    'node_modules/@protobufjs/',
    'node_modules/@vscode/sandbox-runtime/',
    'node_modules/onnxruntime-web/',
  ];
  const removePackageOverrides = new Set([
    'sharp',
  ]);
  const removeAllowScripts = new Set([
    'foundry-local-sdk@1.2.3',
    'onnxruntime-node@1.24.3',
    'protobufjs@7.6.5',
  ]);

  for (const relativeRoot of packageRoots) {
    await trimPackageRoot(relativeRoot, {
      removeDeps,
      removeLockPackages,
      removeLockPackagePrefixes,
      removePackageOverrides,
      removeAllowScripts,
    });
  }
}

async function trimPackageRoot(relativeRoot, options) {
  const packageRoot = path.join(src, relativeRoot);
  const packagePath = path.join(packageRoot, 'package.json');
  const lockPath = path.join(packageRoot, 'package-lock.json');
  if (!await fs.pathExists(packagePath)) {
    return;
  }

  const packageJson = await fs.readJson(packagePath);
  for (const section of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    removeKeys(packageJson[section], options.removeDeps);
  }
  removeKeys(packageJson.overrides, options.removePackageOverrides);
  removeKeys(packageJson.allowScripts, options.removeAllowScripts);
  await fs.writeJson(packagePath, packageJson, { spaces: 2 });

  if (!await fs.pathExists(lockPath)) {
    console.log(`  ${toPosixPath(path.relative(src, packagePath))} updated`);
    return;
  }

  const lockJson = await fs.readJson(lockPath);
  const rootPackage = lockJson.packages?.[''];
  if (rootPackage) {
    for (const section of ['dependencies', 'devDependencies', 'optionalDependencies']) {
      removeKeys(rootPackage[section], options.removeDeps);
    }
  }
  removeKeys(lockJson.dependencies, options.removeLockPackages);
  if (lockJson.packages) {
    for (const dep of options.removeLockPackages) {
      delete lockJson.packages[`node_modules/${dep}`];
    }
    for (const packagePath of Object.keys(lockJson.packages)) {
      if (options.removeLockPackagePrefixes.some(prefix => packagePath.startsWith(prefix))) {
        delete lockJson.packages[packagePath];
      }
    }
  }
  await fs.writeJson(lockPath, lockJson, { spaces: 2 });

  const label = relativeRoot || '.';
  console.log(`  ${label}/package.json and package-lock.json updated`);
}

async function mergeProductOverlay() {
  const productPath = path.join(src, 'product.json');
  const overlayPath = path.join(root, 'product-overlay.json');
  const product = await fs.readJson(productPath);
  const overlay = await fs.readJson(overlayPath);
  delete overlay.comment;

  for (const [key, value] of Object.entries(overlay)) {
    if (value === null) {
      delete product[key];
    } else {
      product[key] = value;
    }
  }

  await fs.writeJson(productPath, product, { spaces: '\t' });
  console.log('  product.json updated');
}

function removeKeys(object, keys) {
  if (!object || typeof object !== 'object') {
    return;
  }
  for (const key of keys) {
    delete object[key];
  }
}

function parseOptions(args) {
  const unknown = Object.keys(args).filter(key => !['_', 'features'].includes(key));
  if (unknown.length > 0) {
    throw new Error(`unknown prepare option: ${unknown.map(key => `--${key}`).join(', ')}`);
  }
  if (args._.length > 0) {
    throw new Error(`unknown prepare argument: ${args._.join(' ')}`);
  }
  if (args.features !== undefined && args.features !== true && args.features !== false) {
    throw new Error('prepare option --features/--no-features does not accept a value');
  }

  return {
    applyFeatures: args.features !== false,
  };
}

await main();
