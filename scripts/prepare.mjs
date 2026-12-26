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
  'extensions/github/src/shareProviders.ts',

  // Editor-window sessions UI. The session window/runtime is removed; the
  // common type/service shells stay because remaining chat/titlebar code still
  // imports them.
  'src/vs/workbench/contrib/sessions/browser',
  'src/vs/workbench/contrib/sessions/electron-browser',
  'src/vs/workbench/contrib/sessions/providers',
  'src/vs/workbench/contrib/sessions/test',
  'src/vs/workbench/services/sessions/browser',
  'src/vs/workbench/services/sessions/test',
  'src/vs/workbench/contrib/sessionChanges',
  'src/vs/workbench/test/browser/parts/sessions',
  'src/vs/workbench/browser/parts/sessions/agentsPartCard.ts',
  'src/vs/workbench/browser/parts/sessions/editorPartSizing.ts',
  'src/vs/workbench/browser/parts/sessions/emptyEditorGroupAddTab.ts',
  'src/vs/workbench/browser/parts/sessions/media/sessionsEmptyState.css',
  'src/vs/workbench/browser/parts/sessions/media/sessionsPart.css',
  'src/vs/workbench/browser/parts/sessions/sessionActivityBarHost.ts',
  'src/vs/workbench/browser/parts/sessions/sessionGridLayout.ts',
  'src/vs/workbench/browser/parts/sessions/sessionGridState.ts',
  'src/vs/workbench/browser/parts/sessions/sessionsEmptyState.ts',
  'src/vs/workbench/browser/parts/sessions/sessionsEmptyStateActions.ts',
  'src/vs/workbench/browser/parts/sessions/sessionsEmptyStateLayout.ts',
  'src/vs/workbench/browser/parts/sessions/sessionsPart.ts',
  'src/vs/workbench/browser/parts/sessions/sessionsPartContent.ts',
  'src/vs/workbench/browser/parts/sessions/submenuFlyout.ts',

  // Browser Dev Tunnels bundle built for the removed sessions tree.
  'build/next/devTunnelsWeb.ts',
  'build/next/devTunnelsWebEntry.js',
  'build/next/devTunnelsShims',
  'build/next/test/devTunnelsWeb.test.ts',

  // Agents Window.
  'src/vs/sessions',
  'src/vs/workbench/test/browser/componentFixtures/sessions',

  // Copilot setup, status, quota notification, and onboarding surfaces.
  'src/vs/workbench/contrib/chat/browser/chatStatus/chatStatus.ts',
  'src/vs/workbench/contrib/chat/browser/chatStatus/chatStatusEntry.ts',
  'src/vs/workbench/contrib/chat/browser/chatStatus/chatStatusDashboard.ts',
  'src/vs/workbench/contrib/chat/browser/chatStatus/media',
  'src/vs/workbench/contrib/chat/browser/chatStatus/chatStatusPromo.ts',
  'src/vs/workbench/contrib/chat/browser/chatStatus/codexStatusDashboard.ts',
  'src/vs/workbench/contrib/chat/browser/chatStatus/codexStatusEntry.ts',
  'src/vs/workbench/contrib/chat/browser/chatQuotaNotification.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatStatusEntry.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatStatusDashboard.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatStatusPromo.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/codexStatusEntry.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatQuotaNotification.integrationTest.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatQuotaNotification.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatQuotaExceededPart.test.ts',
  'src/vs/workbench/contrib/chat/browser/chatSetup/chatEntitlementSimulation.ts',
  'src/vs/workbench/contrib/chat/browser/chatSetup/chatSetupContributions.ts',
  'src/vs/workbench/contrib/chat/browser/chatSetup/chatSetupController.ts',
  'src/vs/workbench/contrib/chat/browser/chatSetup/chatSetupGrowthSession.ts',
  'src/vs/workbench/contrib/chat/browser/chatSetup/chatSetupMicrosoftProbe.ts',
  'src/vs/workbench/contrib/chat/browser/chatSetup/chatSetupProviders.ts',
  'src/vs/workbench/contrib/chat/browser/chatSetup/chatSetupRunner.ts',
  'src/vs/workbench/contrib/chat/browser/chatSetup/media',
  'src/vs/workbench/contrib/chat/test/browser/chatSetup',
  'src/vs/workbench/contrib/chat/test/browser/chatSetupController.test.ts',
  'src/vs/workbench/contrib/chat/test/common/constants.test.ts',
  'src/vs/workbench/contrib/welcomeOnboarding',
  'src/vs/workbench/contrib/welcomeGettingStarted/test/browser/startupPage.test.ts',
  'src/vs/workbench/contrib/agentsVoice',
  'src/vs/workbench/test/browser/componentFixtures/agentsVoice/voiceModeOnboarding.fixture.ts',

  // Chat/session UI test fixtures. The session window is removed and the
  // remaining chat/session test coverage is intentionally dropped.
  'src/vs/workbench/test/browser/componentFixtures/chat',
  'src/vs/workbench/test/browser/componentFixtures/editor/inlineChatZoneWidget.fixture.ts',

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
  'src/vs/workbench/contrib/chat/browser/agentSessions/experiments',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentSessionReadyContribution.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentTitleBarStatusWidget.test.ts',

  // Agent-host runtime and tests.
  'src/vs/platform/agentHost/node',
  'src/vs/platform/agentHost/test/node',
  // The OTel contract and its unused recording helper are left over from the
  // removed agent-host node runtime.
  'src/vs/platform/agentHost/common/otel/agentHostOTelService.ts',
  'src/vs/platform/agentHost/test/common/recordingOTelService.ts',

  // Terminal AI runtime and inline onboarding hint.
  'src/vs/workbench/contrib/terminal/browser/terminalTabsChatEntry.ts',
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
  'src/vs/workbench/contrib/browserView/test/electron-browser/tools/browserToolHelpers.test.ts',
  'src/vs/workbench/contrib/browserView/test/electron-browser/tools/handleDialogBrowserTool.test.ts',
  'src/vs/workbench/contrib/browserView/test/electron-browser/tools/openBrowserTool.test.ts',
  'src/vs/workbench/contrib/browserView/test/electron-browser/tools/navigateBrowserTool.test.ts',
  'src/vs/workbench/contrib/browserView/test/electron-browser/tools/screenshotBrowserTool.test.ts',
  'src/vs/workbench/contrib/browserView/test/electron-browser/browserEditorInput.test.ts',
  'src/vs/workbench/contrib/browserView/test/electron-browser/features/browserEditorChatFeatures.test.ts',

  // Browser View Playwright automation. Its only consumers were the agent
  // tools above; the service has no callers after those are removed.
  'src/vs/platform/browserView/common/playwrightService.ts',
  'src/vs/platform/browserView/node/playwrightService.ts',
  'src/vs/platform/browserView/node/playwrightTab.ts',
  'src/vs/platform/browserView/node/playwrightChannel.ts',
  'src/vs/platform/browserView/test/node/playwrightService.test.ts',
  'src/vs/platform/browserView/test/node/playwrightTab.test.ts',
  'src/vs/workbench/services/browserView/electron-browser/playwrightWorkbenchService.ts',

  // Electron-only chat tools, tunnel sharing, and tests.
  'src/vs/workbench/contrib/chat/electron-browser/chat.contribution.ts',
  'src/vs/workbench/contrib/chat/electron-browser/chatLifecycle.ts',
  'src/vs/workbench/contrib/chat/electron-browser/pluginGitCommandService.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/chatLifecycle.test.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/pluginGitCommandService.test.ts',
  'src/vs/workbench/contrib/chat/electron-browser/tunnelHost.contribution.ts',
  'src/vs/workbench/contrib/chat/electron-browser/toggleRemoteConnectionsActionViewItem.ts',
  'src/vs/workbench/contrib/chat/electron-browser/actions/voiceChatActions.ts',
  'src/vs/workbench/contrib/chat/electron-browser/actions/installDictationModelAction.ts',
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
  'src/vs/workbench/contrib/chat/test/electron-browser/actions/chatExportZip.test.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/actions/exportAgentHostDebugLogs.test.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/toggleRemoteConnectionsActionViewItem.test.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/tools/builtinTools/fetchPageToolPaths.test.ts',
  'src/vs/workbench/contrib/remoteTunnel/test/electron-browser/remoteTunnel.contribution.test.ts',

  // Voice onboarding host wiring is voice-only; the chat input no longer
  // needs it once the voice mode onboarding service is gone.
  'src/vs/workbench/contrib/chat/browser/widget/input/chatInputOnboardingHosts.ts',
  'src/vs/workbench/contrib/chat/browser/widget/input/chatInputOnboarding.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatInputOnboarding.test.ts',

  // On-device chat dictation / local speech-to-text runtime.
  'build/dictation-runtime',
  // common/localTranscription.ts stays in tree; it is the type shell that
  // remaining chat input code still imports.
  'src/vs/platform/localTranscription/node',
  'src/vs/platform/localTranscription/test',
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
  'src/vs/workbench/contrib/chat/test/browser/dictationDownloadRing.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/dictationMicGlow.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/dictationOnboarding.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/micButtonHovers.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/micButtonMenuActions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/speechToText/voiceCodeTranscriptionClient.test.ts',

  // Disabled Chat view pane CSS and pane-only title controls.
  'src/vs/workbench/contrib/chat/browser/widgetHosts/viewPane/media/chatViewPane.css',
  'src/vs/workbench/contrib/chat/browser/widgetHosts/viewPane/chatViewTitleControl.ts',
  'src/vs/workbench/contrib/chat/browser/widgetHosts/viewPane/media/chatViewTitleControl.css',
  'src/vs/workbench/contrib/chat/test/browser/widgetHosts/viewPane/chatViewTitleControl.test.ts',

  // Chat pet UI and bundled sprite assets.
  'src/vs/workbench/contrib/chat/browser/widget/media/chatPet.css',
  'src/vs/workbench/contrib/chat/browser/widget/media/chatPet',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatPetWidget.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatPetColors.test.ts',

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
  'src/vs/workbench/services/assignment/test/common/assignmentFilters.test.ts',
  'src/vs/workbench/services/assignment/test/browser/assignmentService.test.ts',
  'src/vs/workbench/services/assignment/test/common/assignmentService.test.ts',
  'src/vs/workbench/services/accounts/test/browser/defaultAccount.test.ts',
  'src/vs/workbench/contrib/chat/test/common/chatEntitlementService.test.ts',
  'src/vs/workbench/services/telemetry/common/workbenchTelemetryUtils.ts',
  // Remaining Agent Host protocol/UI/build code.
  'build/agentHost',
  'build/azure-pipelines/common/smokeTestAgentHost.ts',
  'build/lib/test/agentHostDependencies.test.ts',
  'build/lib/test/agentHostTestSelection.test.ts',
  'build/lib/testAgentHostE2EStartup.test.ts',
  'build/next/agentHostCrypto.ts',
  'build/next/agentHostCryptoEntry.ts',
  'build/next/mobileSmoke.ts',
  'build/next/test/agentHostCrypto.test.ts',
  'src/vs/platform/agentHost',
  'src/vs/server/node/agentHostChannel.ts',
  'src/vs/server/node/serverAgentHostEnvironment.ts',
  'src/vs/server/node/serverAgentHostManager.ts',
  'src/vs/server/test/node/agentHostChannel.test.ts',
  'src/vs/server/test/node/serverAgentHostEnvironment.test.ts',
  'src/vs/server/test/node/serverAgentHostManager.test.ts',
  'src/vs/workbench/api/browser/mainThreadRemoteAgentHosts.ts',
  'src/vs/workbench/api/common/extHostRemoteAgentHosts.ts',
  'src/vs/workbench/api/test/browser/mainThreadRemoteAgentHosts.test.ts',
  'src/vs/workbench/api/test/common/extHostRemoteAgentHosts.test.ts',
  'src/vs/workbench/contrib/canvases/common/agentHostCanvas.ts',
  'src/vs/workbench/contrib/canvases/common/agentHostCanvasConsent.ts',
  'src/vs/workbench/contrib/canvases/test/common/agentHostCanvas.test.ts',
  'src/vs/workbench/contrib/canvases/test/common/agentHostCanvasConsent.test.ts',
  'src/vs/workbench/contrib/chat/browser/actions/exportAgentHostDebugLogsAction.ts',
  'src/vs/workbench/contrib/chat/browser/actions/openAgentHostStateFileAction.ts',
  'src/vs/workbench/contrib/chat/browser/agentHostCompletionAction.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessions/agentHost',
  'src/vs/workbench/contrib/chat/browser/chatDebug/agentHostChatDebugProvider.ts',
  'src/vs/workbench/contrib/chat/browser/chatDebug/agentHostLogSources.ts',
  'src/vs/workbench/contrib/chat/browser/chatDebug/agentHostUsageSidecar.ts',
  'src/vs/workbench/contrib/chat/browser/remoteAgentHost',
  'src/vs/workbench/contrib/chat/browser/widget/input/editor/agentHostInputCompletions.ts',
  'src/vs/workbench/contrib/chat/browser/widget/input/editor/agentHostInputCompletionsBase.ts',
  'src/vs/workbench/contrib/chat/browser/widget/input/editor/agentHostQuestionAnswerCompletions.ts',
  'src/vs/workbench/contrib/chat/common/agentHostConfigPolicy.ts',
  'src/vs/workbench/contrib/chat/common/agentHostSessionCustomizations.ts',
  'src/vs/workbench/contrib/chat/common/chatErrorMessages.ts',
  'src/vs/workbench/contrib/chat/electron-browser/actions/restartAgentHostAction.ts',
  'src/vs/workbench/contrib/chat/electron-browser/agentSessions/agentHostEditorActivity.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentHost',
  'src/vs/workbench/contrib/chat/test/browser/agentHostChatDebugProvider.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentHostCompletionAction.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentHostCustomizationSidecar.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentHostLogSources.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentHostUsageSidecar.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHost',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostAuth.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostAutoTierScope.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostChatContribution.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostChatInputState.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostCheckoutBranchPicker.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostClientTools.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostCustomizationService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostDownloadProgress.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostExistingSessionHarnessPickerEnablement.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostFirstResponseTelemetry.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostFolderPickerDecision.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostFolderPickerTip.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostImportConversationStore.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostLanguageModelProvider.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostLegacyMigration.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostLocalModelSupport.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostManagedPluginRetry.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostMcpAppToolsLifetime.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostMcpAppToolsService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostMcpServerCustomizations.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostMcpServerSupport.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostModePickerPresentation.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostModelCatalogErrorNotification.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostModelSourceRegistrar.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostNewSessionFolderService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostPermissionMirror.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostPolicyContinuation.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostPolicyContinuationEditor.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostPolicyUnavailableSession.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostPromptCacheNotification.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostProtectedResourcesService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostRemoteByokNotification.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostSandboxNotification.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostSandboxNotifications.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostSandboxPathGrant.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostSdkSetupNotification.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostSessionUri.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostSessionWorkingDirectorySynchronizer.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostShellInitSynchronizer.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostSignedOutCompatibilityContribution.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostSignedOutModelsNotification.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostSkillDiscoveryTestUtils.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostSteeringMessageHandoff.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostSubagentProgress.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostTerminalContribution.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostToolApprovals.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostToolResultImages.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostToolSetEnablementService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentHostUntitledProvisionalSessionService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/workbenchAgentHostCustomizationService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/exportAgentHostDebugLogs.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/remoteAgentHost',
  'src/vs/workbench/contrib/chat/test/common/chatErrorMessages.test.ts',
  'src/vs/workbench/contrib/editTelemetry/browser/telemetry/agentHostEditMarkerService.ts',
  'src/vs/workbench/contrib/editTelemetry/test/browser/agentHostEditMarkerService.test.ts',
  'src/vs/workbench/contrib/sessions/common/agentHostFilter.ts',
  'src/vs/workbench/contrib/sessions/common/agentHostSessionWorkspace.ts',
  'src/vs/workbench/contrib/sessions/common/agentHostSessionsProvider.ts',
  'src/vs/workbench/contrib/sessions/common/createPullRequestPreferences.ts',
  'src/vs/workbench/contrib/sessions/common/devContainerAgentHostService.ts',
  'src/vs/workbench/contrib/sessions/common/pullRequestCreation.ts',
  'src/vs/workbench/contrib/sessions/common/savedSessionDrafts.ts',
  'src/vs/workbench/contrib/sessions/common/scheduledChatRequest.ts',
  'src/vs/workbench/contrib/sessions/common/sessionInbox.ts',
  'src/vs/workbench/contrib/sessions/common/sessionInboxDecisions.ts',
  'src/vs/workbench/contrib/sessions/common/sessionsManagement.ts',
  'src/vs/workbench/contrib/sessions/common/sessionsProvider.ts',
  'src/vs/workbench/contrib/sessions/common/sessionsTelemetry.ts',
  'src/vs/workbench/contrib/terminal/browser/agentHostOutputChannel.ts',
  'src/vs/workbench/contrib/terminal/browser/agentHostPty.ts',
  'src/vs/workbench/contrib/terminal/browser/agentHostTerminalService.ts',
  'src/vs/workbench/contrib/terminal/test/browser/agentHostPty.test.ts',
  'src/vs/workbench/contrib/terminal/test/browser/agentHostTerminalService.test.ts',
  'src/vs/workbench/services/agentHost',
  'src/vscode-dts/vscode.proposed.remoteAgentHost.d.ts',

  // Agent Host-bound chat/integration files removed with the Agent Host subsystem.
  'src/vs/workbench/contrib/chat/browser/actions/chatContinueInAction.ts',
  'src/vs/workbench/contrib/chat/browser/agentSessionsConfiguration.ts',
  'src/vs/workbench/contrib/chat/browser/aiCustomization/agentGlobalConfigurationSettingsWidget.ts',
  'src/vs/workbench/contrib/chat/browser/aiCustomization/copilotCanvases.contribution.ts',
  'src/vs/workbench/contrib/chat/browser/aiCustomization/copilotCustomizationsWidget.ts',
  'src/vs/workbench/contrib/chat/browser/aiCustomization/copilotExtensionsService.ts',
  'src/vs/workbench/contrib/chat/browser/aiCustomization/customizationMigrationResultTool.ts',
  'src/vs/workbench/contrib/chat/browser/aiCustomization/customizationMigrationServiceImpl.ts',
  'src/vs/workbench/contrib/chat/browser/aiCustomization/customizationsTelemetryService.ts',
  'src/vs/workbench/contrib/chat/browser/aiCustomization/mcpListWidget.ts',
  'src/vs/workbench/contrib/chat/browser/aiCustomization/mcpServerCount.ts',
  'src/vs/workbench/contrib/chat/browser/aiCustomization/mcpServerCustomizationMigration.ts',
  'src/vs/workbench/contrib/chat/browser/aiCustomization/toolsListWidget.ts',
  'src/vs/workbench/contrib/chat/browser/attachments/chatReferenceAttachmentWidget.contribution.ts',
  'src/vs/workbench/contrib/chat/browser/chatDebug/chatDebugWireLogView.ts',
  'src/vs/workbench/contrib/chat/browser/chatManagement/modelRouterDecisionActions.ts',
  'src/vs/workbench/contrib/chat/browser/chatManagement/modelRouterForm.ts',
  'src/vs/workbench/contrib/chat/browser/chatManagement/modelRouterLanguageFeatures.ts',
  'src/vs/workbench/contrib/chat/browser/chatManagement/modelRouters.contribution.ts',
  'src/vs/workbench/contrib/chat/browser/chatManagement/modelRoutersEditor.ts',
  'src/vs/workbench/contrib/chat/browser/chatManagement/modelRoutersEditorInput.ts',
  'src/vs/workbench/contrib/chat/browser/chatManagement/modelRoutersViewModel.ts',
  'src/vs/workbench/contrib/chat/browser/chatManagement/modelRoutersWidget.ts',
  'src/vs/workbench/contrib/chat/browser/chatResources/chatResourceContent.ts',
  'src/vs/workbench/contrib/chat/browser/chatResources/chatResourceContributions.ts',
  'src/vs/workbench/contrib/chat/browser/chatResources/chatResourceExistence.ts',
  'src/vs/workbench/contrib/chat/browser/chatResources/chatResourceSizing.ts',
  'src/vs/workbench/contrib/chat/browser/chatResources/chatResources.ts',
  'src/vs/workbench/contrib/chat/browser/chatResources/chatResourcesControl.ts',
  'src/vs/workbench/contrib/chat/browser/chatResources/media/chatResources.css',
  'src/vs/workbench/contrib/chat/browser/copilotCliSessionLink.ts',
  'src/vs/workbench/contrib/chat/browser/copilotPolicyHelperConfiguration.ts',
  'src/vs/workbench/contrib/chat/browser/feedbackSurvey/chatHarnessSwitchFeedbackSurveyService.ts',
  'src/vs/workbench/contrib/chat/browser/onboarding/chatInputSpotlightTour.ts',
  'src/vs/workbench/contrib/chat/browser/onboarding/chatOnboardingEligibility.ts',
  'src/vs/workbench/contrib/chat/browser/sessionObserver/sessionObserver.contribution.ts',
  'src/vs/workbench/contrib/chat/browser/widget/chatContentParts/chatAgentMergeContentPart.ts',
  'src/vs/workbench/contrib/chat/browser/widget/chatContentParts/chatMcpAuthenticationContentPart.ts',
  'src/vs/workbench/contrib/chat/browser/widget/chatContentParts/toolInvocationParts/chatToolAuthenticationSubPart.ts',
  'src/vs/workbench/contrib/chat/browser/widget/chatContentParts/workPresentation/chatWorkPresentationAnnotator.ts',
  'src/vs/workbench/contrib/chat/browser/widget/chatContentParts/workPresentation/chatWorkPresentationMedia.ts',
  'src/vs/workbench/contrib/chat/browser/widget/chatContentParts/workPresentation/chatWorkPresentationPart.ts',
  'src/vs/workbench/contrib/chat/browser/widget/chatContentParts/workPresentation/media/chatWorkPresentation.css',
  'src/vs/workbench/contrib/chat/browser/widget/chatReferenceDrop.ts',
  'src/vs/workbench/contrib/chat/browser/widget/input/editor/chatInputSessionLinkProvider.ts',
  'src/vs/workbench/contrib/chat/browser/widget/input/modelPicker/modelPickerLocalModelCard.ts',
  'src/vs/workbench/contrib/chat/browser/widget/input/modelPicker/modelPickerLocalModelItems.ts',
  'src/vs/workbench/contrib/chat/browser/widget/input/modelPicker/modelPickerRouterDetails.ts',
  'src/vs/workbench/contrib/chat/common/automations/automation.ts',
  'src/vs/workbench/contrib/chat/common/automations/automationBlueprint.ts',
  'src/vs/workbench/contrib/chat/common/automations/automationDialogService.ts',
  'src/vs/workbench/contrib/chat/common/automations/automationRunner.ts',
  'src/vs/workbench/contrib/chat/common/automations/automationService.ts',
  'src/vs/workbench/contrib/chat/common/automations/automationTriggers.ts',
  'src/vs/workbench/contrib/chat/common/automations/automationViewState.ts',
  'src/vs/workbench/contrib/chat/common/automations/automationsEnabled.ts',
  'src/vs/workbench/contrib/chat/common/automations/schedule.ts',
  'src/vs/workbench/contrib/chat/electron-browser/actions/networkDiagnosticsAction.ts',
  'src/vs/workbench/contrib/chat/electron-browser/actions/openModelRoutersFolderAction.ts',
  'src/vs/workbench/contrib/chat/electron-browser/agentSessions/agentSessionsActions.ts',
  'src/vs/workbench/contrib/chat/electron-browser/agentSessions/agentsWindowInvitation.ts',
  'src/vs/workbench/contrib/chat/electron-browser/agentSessions/computerUseHelperApp.contribution.ts',
  'src/vs/workbench/contrib/chat/electron-browser/codexCustomizationSettings.contribution.ts',
  'src/vs/workbench/contrib/chat/electron-browser/gitHubEnvironmentDevTunnel.ts',
  'src/vs/workbench/contrib/chat/electron-browser/remoteConnectionsSharing.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/chatCustomizationsHover.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/connectorPresentation.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/copilotConnectorTools.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/copilotConnectorsMarketplaceProvider.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/copilotConnectorsService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/copilotCustomizationsWidget.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/copilotExtensionsService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/customizationHarnessService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/customizationMigrationResultTool.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/customizationMigrationServiceImpl.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/customizationsTelemetryService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/mcpListWidget.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/mcpServerCustomizationMigration.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/toolsListWidget.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/attachments/chatReferenceAttachment.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatManagement/modelRouterLanguageFeatures.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatManagement/modelRoutersWidget.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/feedbackSurvey/chatHarnessSwitchFeedbackSurveyService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/onboarding/chatInputSpotlightTour.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/onboarding/chatOnboardingEligibility.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/plugins/pluginUrlHandler.test.ts',
  'src/vs/workbench/contrib/chat/test/common/automations/automationBlueprint.test.ts',
  'src/vs/workbench/contrib/chat/test/common/automations/schedule.test.ts',
  'src/vs/workbench/contrib/chat/test/common/plugins/copilotCliAgentPluginDiscovery.test.ts',
  'src/vs/workbench/contrib/inlineChat/browser/inlineChatEditReviewSession.ts',
  'src/vs/workbench/contrib/inlineChat/browser/inlineChatSessionResolver.ts',
  'src/vs/workbench/contrib/inlineChat/test/browser/inlineChatController.test.ts',
  'src/vs/workbench/contrib/inlineChat/test/browser/inlineChatEditReviewSession.test.ts',
  'src/vs/workbench/contrib/inlineChat/test/browser/inlineChatSessionResolver.test.ts',
  'src/vs/workbench/contrib/mcp/common/mcpEditorAffordanceState.ts',
  'src/vs/workbench/contrib/mcp/test/common/mcpEditorAffordanceState.test.ts',
  'src/vs/workbench/contrib/terminal/browser/ahpTerminalCommandSource.ts',
  'src/vs/workbench/contrib/terminal/test/browser/ahpTerminalCommandSource.test.ts',
  'src/vs/workbench/contrib/terminalContrib/chat/browser/terminalChatSessionResolver.ts',
  'src/vs/workbench/contrib/terminalContrib/chat/test/browser/terminalChatSessionResolver.test.ts',
  'src/vs/workbench/contrib/chat/test/common/chatSessionsService.test.ts',
  'src/vs/workbench/contrib/chat/test/common/testCustomizationJobScheduler.ts',

  // Remaining Agent Host-bound chat tests and helpers removed with the Agent Host subsystem.
  'src/vs/workbench/contrib/chat/browser/copilotCliEventsUri.ts',
  'src/vs/workbench/contrib/chat/browser/widget/input/delegationSessionPickerActionItem.ts',
  'src/vs/workbench/contrib/chat/test/browser/actions/chatCopyActions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/actions/chatExecuteActions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/actions/chatForkActions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/actions/chatMoveActions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/actions/chatOpenActions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentPluginActions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentCustomizationItemProvider.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentSessionViewModel.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentSessionsOpener.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/chatTerminalOutputTextModelContentProvider.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/codexContinuationGuide.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/codexContinuationPresenter.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/computerUseSetupDialog.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/convertCarouselAnswers.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/copilotAgentSlashSubmitHandler.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/copilotConfigSlashSubmitHandler.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/copilotEntraAuthentication.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/draftSyncState.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/enumerateLocalCustomizationsForHarness.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/importLocalConversationToAgentSession.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/localChatMigrationTelemetry.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/localCustomizationSourcesTestUtils.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/localModelActions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/localModelErrorActions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/localModelReadyNotification.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/localModelSetupFlow.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/localModelSetupProgress.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/localModelTestUtils.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/resolveCustomizationRefs.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/stateToProgressAdapter.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/syncedCustomizationBundler.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/unwrapSessionLoadErrorMessage.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/btwSlashCommand.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatConfiguration.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatContinueInAction.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatContinueInCopilotAction.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatDailyUsage.contribution.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatImageActions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatQuick.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatRequestText.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatResources.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatSessions/chatSessionsService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatTipService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatUserInteractionOTel.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatUserInteractionTelemetry.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/copilotCliEventsUri.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/copilotCliSessionLink.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/imageGenerationSettingMigration.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/promptSyntax/languageProviders/promptValidator.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/promptTimeline/promptTimelineModel.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/sessionBackgroundShellsControl.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatAgentMergeContentPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatInlineAnchorWidget.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatMarkdownContentPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatMcpAppModel.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatMcpAuthenticationContentPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatModifiedFilesConfirmationSubPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatPlanReviewPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatQuestionCarouselPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatSystemNotificationContentPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatTerminalToolProgressPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatToolAuthenticationSubPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatToolInputOutputContentPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatToolProgressPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatWorkPresentationPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatListRenderer.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatListWidget.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatMarkdownRenderer.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatReferenceDrop.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatWidget.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/chatInputNotificationWidget.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/chatModelConfigurationLogic.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/chatModelConfigurationStore.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/delegationSessionPickerActionItem.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/editor/chatInlineAttachments.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/editor/chatInputCompletions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/editor/chatInputEditorContrib.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/editor/chatInputSessionLinkProvider.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/modelPicker/modelPickerLocalModelCard.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/modelPicker/modelPickerLocalModelItems.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/modelPicker/modelPickerPresentation.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/modelPicker/modelPickerRouterDetails.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/modelPicker/modelPickerTabbedWidget.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/modelPicker/modelPickerTelemetry.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/permissionPickerActionItem.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/sessionTargetPickerActionItem.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widgetHosts/editor/chatEditorInput.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widgetHosts/viewPane/chatContextUsageWidget.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widgetHosts/viewPane/chatViewPane.test.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/actions/openModelRoutersFolderAction.test.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/agentSessionsActions.test.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/agentSessionsDraftHandoff.test.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/agentsWindowInvitation.test.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/agentsWindowTitleBar.test.ts',
  'src/vs/workbench/contrib/chat/test/electron-browser/gitHubEnvironmentDevTunnel.test.ts',

  // Agent Host-bound chat/integration tests removed rather than patched.
  'src/vs/workbench/contrib/editTelemetry/test/browser/aiContributionFeature.test.ts',
  'src/vs/platform/agentPlugins/test/common/pluginParsers.test.ts',
  'src/vs/platform/browserView/test/common/browserView.test.ts',
  'src/vs/platform/browserView/test/electron-main/browserSessionFiles.test.ts',
  'src/vs/platform/configuration/test/common/configurationRegistry.test.ts',
  'src/vs/platform/remote/test/electron-browser/electronRemoteResourceLoader.test.ts',
  'src/vs/workbench/services/configuration/test/browser/configurationService.test.ts',
  'src/vs/workbench/services/dialogs/test/browser/simpleFileDialog.test.ts',
  'src/vs/workbench/services/policies/test/browser/accountPolicyService.test.ts',
  'src/vs/workbench/services/remote/test/browser/browserRemoteResourceHandler.test.ts',
  'src/vs/workbench/services/search/test/common/fileSystemFileSearchProvider.test.ts',
  'src/vs/workbench/services/workspaces/test/common/workspaceTrust.test.ts',
  'src/vs/workbench/test/browser/actions/policyDiagnosticsMarkdown.test.ts',
  'src/vs/workbench/test/common/notificationTelemetry.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/accessibility/chatAccessibilityProvider.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/actions/chatCodeblockActions.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentSessionApprovalModel.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/agentSessionsRenderer.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/agentSessions/sessionTypeAvailability.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/aiCustomizationItemsModel.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/aiCustomizationManagement.contribution.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/aiCustomizationManagementEditor.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/embeddedAgentPluginDetail.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/localCustomizationHarness.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/aiCustomization/pluginListWidget.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/attachments/chatVariables.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/chatEditing/chatEditingService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/expNotification/chatExpNotification.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/feedbackSurvey/chatModelFeedbackSurveyService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/plugins/agentPluginCommands.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/plugins/agentPluginItems.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/promptsDebugContribution.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/tools/languageModelToolsService.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/tools/toolSetsContribution.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatAttachmentsContentPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/chatContentParts/chatSubagentContentPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/chatInputPart.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/chatInputTipPresenter.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widget/input/modelPicker/modelPickerActionItem.test.ts',
  'src/vs/workbench/contrib/chat/test/browser/widgetHosts/viewPane/chatViewHostService.test.ts',
  'src/vs/workbench/contrib/chat/test/common/chatDebugServiceImpl.test.ts',
  'src/vs/workbench/contrib/chat/test/common/chatService/chatRequestTelemetry.test.ts',
  'src/vs/workbench/contrib/chat/test/common/chatService/chatService.test.ts',
  'src/vs/workbench/contrib/chat/test/common/customizationHarnessService.test.ts',
  'src/vs/workbench/contrib/chat/test/common/editorChatUsage.test.ts',
  'src/vs/workbench/contrib/chat/test/common/model/chatModel.test.ts',
  'src/vs/workbench/contrib/chat/test/common/plugins/agentPluginEnablement.test.ts',
  'src/vs/workbench/contrib/chat/test/common/plugins/agentPluginFormatDetection.test.ts',
  'src/vs/workbench/contrib/chat/test/common/plugins/convertBareEnvVarsToVsCodeSyntax.test.ts',
  'src/vs/workbench/contrib/chat/test/common/promptSyntax/service/promptsService.test.ts',
  'src/vs/workbench/contrib/chat/test/common/requestParser/chatRequestParser.test.ts',
  'src/vs/workbench/contrib/browserView/test/electron-browser/browserViewWorkbenchService.test.ts',
  'src/vs/workbench/contrib/browserView/test/electron-browser/features/browserAutoReloadFeatures.test.ts',
  'src/vs/workbench/contrib/canvases/test/browser/canvasesPillControl.test.ts',
  'src/vs/workbench/contrib/canvases/test/electron-browser/canvasEditor.test.ts',
  'src/vs/workbench/contrib/canvases/test/electron-browser/canvasService.test.ts',
  'src/vs/workbench/contrib/editTelemetry/test/browser/editSourceTrackingImpl.test.ts',
  'src/vs/workbench/contrib/editTelemetry/test/browser/editTelemetry.test.ts',
  'src/vs/workbench/contrib/editTelemetry/test/browser/editTracker.test.ts',
  'src/vs/workbench/contrib/files/test/electron-browser/fileActions.contribution.test.ts',
  'src/vs/workbench/contrib/inlineChat/test/browser/inlineChatSessionService.test.ts',
  'src/vs/workbench/contrib/mcp/test/browser/mcpCommands.test.ts',
  'src/vs/workbench/contrib/mcp/test/browser/mcpConfigurationEntryPoints.test.ts',
  'src/vs/workbench/contrib/mcp/test/browser/mcpLanguageFeatures.test.ts',
  'src/vs/workbench/contrib/mcp/test/browser/mcpToolCallUI.test.ts',
  'src/vs/workbench/contrib/mcp/test/common/mcpCopilotGlobalConfigurationService.test.ts',
  'src/vs/workbench/contrib/relauncher/test/browser/relauncher.test.ts',
  'src/vs/workbench/contrib/terminalContrib/chat/test/browser/terminalChatActions.test.ts',
  'src/vs/workbench/contrib/terminalContrib/chat/test/browser/terminalChatService.test.ts',
  'src/vs/workbench/contrib/testing/test/browser/testingChatIntegration.test.ts',
  'src/vs/workbench/contrib/workspace/test/browser/workspaceTrustRequestHandler.test.ts',

  // Whole AI/chat surfaces removed for the no-AI target.
  'src/vs/workbench/contrib/chat',
  'src/vs/workbench/contrib/mcp',
  'src/vs/workbench/contrib/sessions',
  'src/vs/workbench/contrib/inlineChat',
  'src/vs/workbench/contrib/editTelemetry',
  'src/vs/workbench/contrib/aiToolUsage',
  'src/vs/workbench/contrib/canvases',
  'src/vs/workbench/contrib/chatWindow',
  'src/vs/workbench/contrib/remoteCodingAgents',
  'src/vs/workbench/contrib/terminalContrib/chat',
  'src/vs/workbench/contrib/terminalContrib/chatAgentTools',
  'src/vs/workbench/services/chat',
  'src/vs/workbench/services/aiEmbeddingVector',
  'src/vs/workbench/services/aiRelatedInformation',
  'src/vs/workbench/services/aiSettingsSearch',
  'src/vs/platform/chat',
  'src/vs/platform/mcp',
  'src/vs/platform/agentPlugins',

  // Remaining AI service/UI directories for the no-AI target.
  'src/vs/workbench/browser/parts/chat',
  'src/vs/workbench/services/agentsMode',
  'src/vs/workbench/services/configuration/browser/agents',
  'src/vs/workbench/services/mcp',
  'src/vs/workbench/services/agentEditorComments',
  'src/vs/workbench/contrib/notebook/browser/contrib/chat',
  'src/vs/workbench/contrib/notebook/browser/controller/chat',
  'src/vs/workbench/contrib/notebook/browser/view/cellParts/chat',
  'src/vs/workbench/test/browser/parts/chat',
  'src/vs/platform/customizationMarketplace',

  // Files deleted by the no-AI cleanup (API layer, contrib leftovers, tests).
  'src/vs/workbench/api/browser/mainThreadAgentEditorComments.ts',
  'src/vs/workbench/api/browser/mainThreadAiEmbeddingVector.ts',
  'src/vs/workbench/api/browser/mainThreadAiRelatedInformation.ts',
  'src/vs/workbench/api/browser/mainThreadAiSettingsSearch.ts',
  'src/vs/workbench/api/browser/mainThreadChatAgents2.ts',
  'src/vs/workbench/api/browser/mainThreadChatArtifactIntegrations.ts',
  'src/vs/workbench/api/browser/mainThreadChatCodeMapper.ts',
  'src/vs/workbench/api/browser/mainThreadChatContext.ts',
  'src/vs/workbench/api/browser/mainThreadChatDebug.ts',
  'src/vs/workbench/api/browser/mainThreadChatInputNotification.ts',
  'src/vs/workbench/api/browser/mainThreadChatOutputRenderer.ts',
  'src/vs/workbench/api/browser/mainThreadChatQuota.ts',
  'src/vs/workbench/api/browser/mainThreadChatSessions.ts',
  'src/vs/workbench/api/browser/mainThreadChatStatus.ts',
  'src/vs/workbench/api/browser/mainThreadEmbeddings.ts',
  'src/vs/workbench/api/browser/mainThreadLanguageModelTools.ts',
  'src/vs/workbench/api/browser/mainThreadLanguageModels.ts',
  'src/vs/workbench/api/browser/mainThreadMcp.ts',
  'src/vs/workbench/api/common/extHostAgentEditorComments.ts',
  'src/vs/workbench/api/common/extHostAiRelatedInformation.ts',
  'src/vs/workbench/api/common/extHostAiSettingsSearch.ts',
  'src/vs/workbench/api/common/extHostChatAgents2.ts',
  'src/vs/workbench/api/common/extHostChatArtifactIntegrations.ts',
  'src/vs/workbench/api/common/extHostChatContext.ts',
  'src/vs/workbench/api/common/extHostChatDebug.ts',
  'src/vs/workbench/api/common/extHostChatInputNotification.ts',
  'src/vs/workbench/api/common/extHostChatOutputRenderer.ts',
  'src/vs/workbench/api/common/extHostChatQuota.ts',
  'src/vs/workbench/api/common/extHostChatSessions.ts',
  'src/vs/workbench/api/common/extHostChatStatus.ts',
  'src/vs/workbench/api/common/extHostCodeMapper.ts',
  'src/vs/workbench/api/common/extHostEmbeddingVector.ts',
  'src/vs/workbench/api/common/extHostLanguageModelTools.ts',
  'src/vs/workbench/api/common/extHostLanguageModels.ts',
  'src/vs/workbench/api/common/extHostMcp.ts',
  'src/vs/workbench/api/node/extHostMcpNode.ts',
  'src/vs/workbench/api/test/browser/extHostCodeMapper.test.ts',
  'src/vs/workbench/api/test/browser/extHostExtensionService.test.ts',
  'src/vs/workbench/api/test/browser/extHostTypeConverter.test.ts',
  'src/vs/workbench/api/test/browser/mainThreadChatAgents2.test.ts',
  'src/vs/workbench/api/test/browser/mainThreadChatArtifactIntegrations.test.ts',
  'src/vs/workbench/api/test/browser/mainThreadChatInputNotification.test.ts',
  'src/vs/workbench/api/test/browser/mainThreadChatSessions.test.ts',
  'src/vs/workbench/api/test/browser/mainThreadCommands.test.ts',
  'src/vs/workbench/api/test/browser/mainThreadEditors.test.ts',
  'src/vs/workbench/api/test/browser/mainThreadLanguageModels.test.ts',
  'src/vs/workbench/api/test/browser/mainThreadMcp.test.ts',
  'src/vs/workbench/api/test/browser/mainThreadQuickDiff.test.ts',
  'src/vs/workbench/api/test/common/extHostChatAgents2.test.ts',
  'src/vs/workbench/api/test/common/extHostLanguageModelTools.test.ts',
  'src/vs/workbench/api/test/common/extHostLanguageModels.test.ts',
  'src/vs/workbench/api/test/common/extHostMcp.test.ts',
  'src/vs/workbench/api/test/common/extHostTypeConverters.test.ts',
  'src/vs/workbench/api/test/node/extHostMcpNode.test.ts',
  'src/vs/workbench/contrib/authentication/browser/actions/manageAccountPreferencesForMcpServerAction.ts',
  'src/vs/workbench/contrib/authentication/browser/actions/manageTrustedMcpServersForAccountAction.ts',
  'src/vs/workbench/contrib/codeEditor/test/browser/emptyEditorHintActions.test.ts',
  'src/vs/workbench/contrib/codeEditor/test/browser/gotoSymbolQuickAccess.test.ts',
  'src/vs/workbench/contrib/debug/browser/debugChatIntegration.ts',
  'src/vs/workbench/contrib/debug/test/browser/debugChatIntegration.test.ts',
  'src/vs/workbench/contrib/extensions/common/installExtensionsTool.ts',
  'src/vs/workbench/contrib/extensions/common/searchExtensionsTool.ts',
  'src/vs/workbench/contrib/extensions/test/common/searchExtensionsTool.test.ts',
  'src/vs/workbench/contrib/extensions/test/electron-browser/extensionRecommendationsService.test.ts',
  'src/vs/workbench/contrib/extensions/test/electron-browser/extensionsActions.test.ts',
  'src/vs/workbench/contrib/extensions/test/electron-browser/extensionsViews.test.ts',
  'src/vs/workbench/contrib/extensions/test/electron-browser/extensionsWorkbenchService.test.ts',
  'src/vs/workbench/contrib/files/test/browser/explorerView.test.ts',
  'src/vs/workbench/contrib/markers/browser/markersChatContext.ts',
  'src/vs/workbench/contrib/notebook/test/browser/cellEditorOverflowWidgets.test.ts',
  'src/vs/workbench/contrib/notebook/test/browser/contrib/notebookCellDiagnostics.test.ts',
  'src/vs/workbench/contrib/onboarding/test/browser/onboardingTryoutActions.test.ts',
  'src/vs/workbench/contrib/onboarding/test/browser/onboardingTryoutService.test.ts',
  'src/vs/workbench/contrib/onboarding/test/electron-browser/onboardingTryoutWindow.test.ts',
  'src/vs/workbench/contrib/preferences/test/browser/preferencesRenderers.test.ts',
  'src/vs/workbench/contrib/preferences/test/browser/settingsTree.test.ts',
  'src/vs/workbench/contrib/preferences/test/browser/settingsTreeModels.test.ts',
  'src/vs/workbench/contrib/search/browser/searchChatContext.ts',
  'src/vs/workbench/contrib/search/test/browser/anythingQuickAccess.test.ts',
  'src/vs/workbench/contrib/search/test/browser/searchChatContext.test.ts',
  'src/vs/workbench/contrib/terminal/browser/chatTerminalCommandMirror.ts',
  'src/vs/workbench/contrib/terminal/terminalContribChatExports.ts',
  'src/vs/workbench/contrib/terminal/test/browser/chatTerminalCommandMirror.test.ts',
  'src/vs/workbench/contrib/terminal/test/electron-browser/terminalInstallActions.test.ts',
  'src/vs/workbench/contrib/terminalContrib/telemetry/test/browser/terminalProfileConfigurationTelemetry.test.ts',
  'src/vs/workbench/contrib/testing/browser/testingChatIntegration.ts',
  'src/vs/workbench/contrib/testing/common/testingChatAgentTool.ts',
  'src/vs/workbench/contrib/testing/test/common/testingChatAgentTool.test.ts',
  'src/vs/workbench/contrib/workspace/test/browser/agentsModeTrustPrompt.test.ts',
  'src/vs/workbench/contrib/workspaces/test/electron-browser/folderLocationPersistence.test.ts',
  'src/vs/workbench/services/configuration/electron-browser/agentsModeConfiguration.ts',
  'src/vs/workbench/services/configuration/test/browser/agents/agentsConfigurationService.test.ts',
  'src/vs/workbench/services/extensionManagement/test/browser/extensionEnablementService.test.ts',
  'src/vs/workbench/services/policies/test/browser/accountPolicyGateContribution.test.ts',
  'src/vs/workbench/services/policies/test/browser/managedSettingsUpdate.test.ts',
  'src/vs/workbench/services/preferences/test/browser/preferencesService.test.ts',
  'src/vs/workbench/services/userDataProfile/test/browser/userDataProfileManagement.test.ts',
  'src/vs/workbench/services/workspaces/test/electron-browser/workspaceEditingService.test.ts',
  'src/vs/workbench/test/browser/aiCustomizationManagementSectionRegistry.test.ts',
  'src/vs/workbench/test/browser/componentFixtures/editor/inlineChatAffordance.fixture.ts',
  'src/vs/workbench/test/browser/componentFixtures/migrationProgressNotification.fixture.ts',
  'src/vs/workbench/test/browser/componentFixtures/welcome/welcomePageAgentsWindowGraphic.fixture.ts',
  'src/vs/workbench/test/browser/parts/titlebar/windowTitle.test.ts',
  'src/vscode-dts/vscode.proposed.agentEditorComments.d.ts',
  'src/vscode-dts/vscode.proposed.agentsWindowConfiguration.d.ts',
  'src/vscode-dts/vscode.proposed.aiRelatedInformation.d.ts',
  'src/vscode-dts/vscode.proposed.aiSettingsSearch.d.ts',
  'src/vscode-dts/vscode.proposed.aiTextSearchProvider.d.ts',
  'src/vscode-dts/vscode.proposed.chatArtifactIntegrations.d.ts',
  'src/vscode-dts/vscode.proposed.chatContextProvider.d.ts',
  'src/vscode-dts/vscode.proposed.chatDebug.d.ts',
  'src/vscode-dts/vscode.proposed.chatHooks.d.ts',
  'src/vscode-dts/vscode.proposed.chatInputNotification.d.ts',
  'src/vscode-dts/vscode.proposed.chatOutputRenderer.d.ts',
  'src/vscode-dts/vscode.proposed.chatParticipantAdditions.d.ts',
  'src/vscode-dts/vscode.proposed.chatParticipantPrivate.d.ts',
  'src/vscode-dts/vscode.proposed.chatPromptFiles.d.ts',
  'src/vscode-dts/vscode.proposed.chatProvider.d.ts',
  'src/vscode-dts/vscode.proposed.chatReferenceBinaryData.d.ts',
  'src/vscode-dts/vscode.proposed.chatReferenceDiagnostic.d.ts',
  'src/vscode-dts/vscode.proposed.chatSessionCustomizationProvider.d.ts',
  'src/vscode-dts/vscode.proposed.chatSessionsProvider.d.ts',
  'src/vscode-dts/vscode.proposed.chatStatusItem.d.ts',
  'src/vscode-dts/vscode.proposed.chatTab.d.ts',
  'src/vscode-dts/vscode.proposed.codeActionAI.d.ts',
  'src/vscode-dts/vscode.proposed.languageModelCapabilities.d.ts',
  'src/vscode-dts/vscode.proposed.languageModelPricing.d.ts',
  'src/vscode-dts/vscode.proposed.languageModelProxy.d.ts',
  'src/vscode-dts/vscode.proposed.languageModelRateLimit.d.ts',
  'src/vscode-dts/vscode.proposed.languageModelSystem.d.ts',
  'src/vscode-dts/vscode.proposed.languageModelThinkingPart.d.ts',
  'src/vscode-dts/vscode.proposed.languageModelToolResultAudience.d.ts',
  'src/vscode-dts/vscode.proposed.languageModelToolSupportsModel.d.ts',
  'src/vscode-dts/vscode.proposed.mcpServerDefinitions.d.ts',
  'src/vscode-dts/vscode.proposed.mcpToolDefinitions.d.ts',
  'src/vscode-dts/vscode.proposed.remoteCodingAgents.d.ts',

  // Chat API tests removed with the no-AI extension API.
  'extensions/vscode-api-tests/src/singlefolder-tests/browser.tools.test.ts',
  'extensions/vscode-api-tests/src/singlefolder-tests/chat.runInTerminal.test.ts',
  'extensions/vscode-api-tests/src/singlefolder-tests/chat.test.ts',
  'extensions/vscode-api-tests/src/singlefolder-tests/lm.test.ts',

  // Embeddings API remnants removed with the no-AI cleanup.
  'src/vs/workbench/api/common/extHostEmbedding.ts',
  'src/vscode-dts/vscode.proposed.embeddings.d.ts',

  // Copilot version display test removed with the about dialog cleanup.
  'src/vs/platform/dialogs/test/electron-browser/dialog.test.ts',

  // Remaining Copilot platform surfaces removed in goal round 2.
  'src/vs/platform/artifactIntegrations/browser/artifactDetailsList.ts',
  'src/vs/platform/artifactIntegrations/browser/localArtifactIntegrationHost.ts',
  'src/vs/platform/artifactIntegrations/browser/media/artifactDetailsList.css',
  'src/vs/platform/artifactIntegrations/common/artifactAutomationConfiguration.ts',
  'src/vs/platform/artifactIntegrations/common/artifactAutomationConsent.ts',
  'src/vs/platform/artifactIntegrations/common/artifactExecutionService.ts',
  'src/vs/platform/artifactIntegrations/common/artifactIntegration.ts',
  'src/vs/platform/artifactIntegrations/common/artifactIntegrationNotices.ts',
  'src/vs/platform/artifactIntegrations/common/artifactIntegrationProtocol.ts',
  'src/vs/platform/artifactIntegrations/common/artifactIntegrationRegistry.ts',
  'src/vs/platform/artifactIntegrations/common/artifactIntegrationService.ts',
  'src/vs/platform/artifactIntegrations/common/artifactIntegrationStore.ts',
  'src/vs/platform/artifactIntegrations/common/artifactIntegrationValidation.ts',
  'src/vs/platform/artifactIntegrations/common/artifactPresentationValidation.ts',
  'src/vs/platform/artifactIntegrations/common/artifactRun.ts',
  'src/vs/platform/artifactIntegrations/common/artifactRuntime.ts',
  'src/vs/platform/artifactIntegrations/common/compositeArtifactModel.ts',
  'src/vs/platform/artifactIntegrations/node/artifactIntegrationStorage.ts',
  'src/vs/platform/artifactIntegrations/test/browser/localArtifactIntegrationHost.test.ts',
  'src/vs/platform/artifactIntegrations/test/common/artifactIntegrationProtocol.test.ts',
  'src/vs/platform/artifactIntegrations/test/common/artifactIntegrationTestUtils.ts',
  'src/vs/platform/artifactIntegrations/test/common/artifactIntegrations.test.ts',
  'src/vs/platform/artifactIntegrations/test/common/compositeArtifactModel.test.ts',
  'src/vs/platform/artifactIntegrations/test/node/artifactIntegrationStorage.test.ts',
  'src/vs/platform/environment/common/copilotHome.ts',
  'src/vs/platform/environment/node/copilotHomeService.ts',
  'src/vs/platform/environment/test/common/copilotHome.test.ts',
  'src/vs/platform/environment/test/common/testCopilotHomeService.ts',
  'src/vs/platform/environment/test/node/copilotHomeService.test.ts',
  'src/vs/platform/otel/common/chatUserInteraction.ts',
  'src/vs/platform/otel/common/genAiAttributes.ts',
  'src/vs/platform/otel/common/spanData.ts',
  'src/vs/platform/otel/node/otlp/localOtlpReceiver.ts',
  'src/vs/platform/otel/node/otlp/otlpJsonDecode.ts',
  'src/vs/platform/otel/node/otlp/otlpJsonTypes.ts',
  'src/vs/platform/otel/node/otlp/outboundForwarder.ts',
  'src/vs/platform/otel/node/sqlite/otelSqliteStore.ts',
  'src/vs/platform/otel/test/node/otlp/localOtlpReceiver.test.ts',
  'src/vs/platform/otel/test/node/otlp/otlpJsonDecode.test.ts',
  'src/vs/platform/otel/test/node/otlp/outboundForwarder.test.ts',
  'src/vs/workbench/services/environment/common/copilotHomeService.ts',
  'src/vs/workbench/services/environment/test/browser/copilotHomeService.test.ts',

  // Dead AI-related files left after the chat/session removal.
  'src/typings/copilot-api.d.ts',
  'src/vs/platform/browserView/common/browserChatToolReferenceNames.ts',
  'src/vs/platform/localTranscription/common/localTranscription.ts',
  'src/vs/platform/telemetry/common/editArcTelemetry.ts',
  'src/vs/platform/telemetry/common/languageModelToolTelemetry.ts',
  'src/vs/platform/terminal/common/autoApprove/defaultAutoApproveRules.ts',
  'src/vs/workbench/browser/chatChangesPill.ts',
  'src/vs/workbench/browser/feedbackInputWidget.ts',
  'src/vs/workbench/browser/parts/editor/dockedEditorInput.ts',
  'src/vs/workbench/common/chatSessionCommands.ts',
  'src/vs/workbench/common/sessionArtifactOpenTelemetry.ts',
  'src/vs/workbench/services/sessions/common/sessionApplication.ts',
  'src/vs/workbench/services/sessions/common/sessionChangesService.ts',
  'src/vs/workbench/services/sessions/common/sessionChangesStatsCache.ts',
  'src/vs/workbench/services/sessions/common/sessionPane.ts',
  'src/vs/workbench/services/sessions/common/sessionWorkspaceAppearance.ts',
  'src/vs/workbench/services/sessions/common/sessionWorkspaceDisplay.ts',
  'src/vs/workbench/services/sessions/common/sessionsListStorage.ts',
  'src/vs/workbench/services/sessions/common/workspaceSelection.ts',
  'src/vs/workbench/services/sessions/common/sessionWorkspaces.ts',

  // AI extension leftovers removed in goal round 3.
  'extensions/terminal-suggest/src/completions/copilot.ts',
  'extensions/typescript-language-features/src/languageFeatures/util/copilot.ts',

  // Dead chat session leftovers removed in goal round 4.
  'src/vs/workbench/browser/parts/sessions/mobileLayout.ts',
  'src/vs/workbench/common/canvasReference.ts',
  'src/vs/workbench/common/chatBackgroundShell.ts',
  'src/vs/workbench/common/chatSessionFileChange.ts',
  'src/vs/workbench/common/sessionChatCustomizations.ts',
  'src/vs/workbench/common/sessionComparisonConstants.ts',
  'src/vs/workbench/services/sessions/common/session.ts',
  'src/vs/workbench/services/sessions/common/sessionPorts.ts',

  // Leftover chat proposed API files removed in goal round 4.
  'src/vscode-dts/vscode.proposed.contribChatEditorInlineGutterMenu.d.ts',
  'src/vscode-dts/vscode.proposed.contribChatResources.d.ts',
  'src/vscode-dts/vscode.proposed.defaultChatParticipant.d.ts',

  // Chat UI leftovers (notebook CSS, accessibility signal sounds) removed in goal round 5.
  'src/vs/platform/accessibilitySignal/browser/media/chatEditModifiedFile.mp3',
  'src/vs/platform/accessibilitySignal/browser/media/chatUserActionRequired.mp3',
  'src/vs/platform/accessibilitySignal/browser/media/requestSent.mp3',
  'src/vs/platform/accessibilitySignal/browser/media/responseReceived1.mp3',
  'src/vs/platform/accessibilitySignal/browser/media/responseReceived2.mp3',
  'src/vs/platform/accessibilitySignal/browser/media/responseReceived3.mp3',
  'src/vs/platform/accessibilitySignal/browser/media/responseReceived4.mp3',
  'src/vs/workbench/contrib/notebook/browser/media/notebookCellChat.css',
  'src/vs/workbench/contrib/notebook/browser/media/notebookChatEditController.css',
  'src/vs/workbench/contrib/notebook/browser/media/notebookChatEditorOverlay.css',

  // Chat-pill UI and github resource hover leftovers removed in goal round 6.
  'src/vs/workbench/browser/chatDropdownPill.ts',
  'src/vs/workbench/browser/chatImagePreview.ts',
  'src/vs/workbench/browser/chatPillHover.ts',
  'src/vs/workbench/browser/chatPills.ts',
  'src/vs/workbench/browser/chatResourcePill.ts',
  'src/vs/workbench/browser/media/chatImagePreview.css',
  'src/vs/workbench/browser/media/chatPills.css',
  'src/vs/workbench/common/chatIssue.ts',
  'src/vs/workbench/common/chatPullRequest.ts',
  'src/vs/workbench/contrib/github/browser/githubCommitResolver.ts',
  'src/vs/workbench/contrib/github/browser/githubResourceDetails.ts',
  'src/vs/workbench/contrib/github/browser/githubResourceHover.ts',
  'src/vs/workbench/contrib/github/browser/media/githubResourceHover.css',
  'src/vs/workbench/contrib/github/test/browser/githubCommitResolver.test.ts',
  'src/vs/workbench/contrib/github/test/browser/githubResourceDetails.test.ts',
  'src/vs/workbench/test/browser/chatPillHover.test.ts',
  'src/vs/workbench/test/browser/chatPills.test.ts',
  'src/vs/workbench/test/common/chatIssue.test.ts',

  // Dead AI edit/telemetry/terminal-auto-approve leftovers removed in goal round 8.
  'src/vs/base/common/editArcTracker.ts',
  'src/vs/platform/telemetry/common/editTelemetry.ts',
  'src/vs/platform/terminal/common/autoApprove/autoApproveEntryToRegex.ts',
  'src/vs/platform/terminal/common/autoApprove/autoApproveParseSafety.ts',
  'src/vs/platform/terminal/common/autoApprove/autoApproveRuleKeyForm.ts',
  'src/vs/platform/terminal/common/autoApprove/cmdDelayedExpansion.ts',
  'src/vs/platform/terminal/common/autoApprove/gitAutoApproveRules.ts',
  'src/vs/platform/terminal/common/autoApprove/powershellAutoApproveRules.ts',
  'src/vs/platform/terminal/common/autoApprove/sedFileWriteParser.ts',
  'src/vs/platform/terminal/common/autoApprove/sortAutoApproveRules.ts',
  'src/vs/platform/terminal/common/autoApprove/suggestAutoApproveRules.ts',
  'src/vs/platform/terminal/test/common/autoApprove/autoApproveParseSafety.test.ts',
  'src/vs/platform/terminal/test/common/autoApprove/autoApproveRuleKeyForm.test.ts',
  'src/vs/platform/terminal/test/common/autoApprove/cmdDelayedExpansion.test.ts',
  'src/vs/platform/terminal/test/common/autoApprove/sedFileWriteParser.test.ts',
  'src/vs/platform/terminal/test/common/autoApprove/suggestAutoApproveRules.test.ts',
  'src/vs/workbench/browser/animatedCounterWidget.ts',
  'src/vs/workbench/browser/changesStatsWidget.ts',
  'src/vs/workbench/browser/media/animatedCounterWidget.css',
  'src/vs/workbench/browser/media/changesStatsWidget.css',
  'src/vs/workbench/services/policies/browser/organizationSupportLink.ts',
  'src/vs/platform/browserView/node/browserViewGroupRemoteService.ts',

  // Terminal/agent sandbox module removed in goal round 10.
  'src/vs/platform/sandbox/browser/sandboxHelperService.ts',
  'src/vs/platform/sandbox/common/sandboxHelperIpc.ts',
  'src/vs/platform/sandbox/common/sandboxHelperService.ts',
  'src/vs/platform/sandbox/common/sandboxProfiles.ts',
  'src/vs/platform/sandbox/common/sandboxSettingsResolutionHelper.ts',
  'src/vs/platform/sandbox/common/settings.ts',
  'src/vs/platform/sandbox/common/terminalSandbox.ts',
  'src/vs/platform/sandbox/common/terminalSandboxCommandRules.ts',
  'src/vs/platform/sandbox/common/terminalSandboxEngine.ts',
  'src/vs/platform/sandbox/common/terminalSandboxReadAllowList.ts',
  'src/vs/platform/sandbox/common/terminalSandboxRuntimeConfigurationPerOperation.ts',
  'src/vs/platform/sandbox/common/terminalSandboxService.ts',
  'src/vs/platform/sandbox/electron-browser/sandboxHelperService.ts',
  'src/vs/platform/sandbox/electron-main/sandboxHelperService.ts',
  'src/vs/platform/sandbox/node/sandboxHelper.ts',
  'src/vs/platform/sandbox/test/common/sandboxSettingsResolutionHelper.test.ts',
  'src/vs/platform/sandbox/test/common/terminalSandboxEngine.test.ts',
  'src/vs/platform/sandbox/test/node/sandboxHelper.test.ts',

  // Copilot inline-completion telemetry forwarding removed in goal round 11.
  'src/vs/editor/contrib/inlineCompletions/browser/telemetry.ts',
  'src/vs/platform/dataChannel/browser/forwardingTelemetryService.ts',
  // Chat-pill PR-preview action list placement fixture removed in goal round 12 follow-up.
  'src/vs/workbench/test/browser/componentFixtures/editor/actionListPlacement.fixture.ts',

  // Agent network filter removed in follow-up (chat.agent.networkFilter).
  'src/vs/platform/networkFilter/common/domainMatcher.ts',
  'src/vs/platform/networkFilter/common/networkFilterService.ts',
  'src/vs/platform/networkFilter/common/settings.ts',
  'src/vs/platform/networkFilter/test/common/domainMatcher.test.ts',
  'src/vs/platform/networkFilter/test/common/networkFilterService.test.ts',

  // Copilot policy telemetry / managed-settings update / account policy gate removed.
  'src/vs/workbench/services/policies/browser/accountPolicyGate.contribution.ts',
  'src/vs/workbench/services/policies/browser/accountPolicyGateContribution.ts',
  'src/vs/workbench/services/policies/browser/managedSettingsUpdate.contribution.ts',
  'src/vs/workbench/services/policies/browser/managedSettingsUpdateService.ts',
  'src/vs/workbench/services/policies/browser/policyTelemetry.contribution.ts',
  'src/vs/workbench/services/policies/common/managedSettingsUpdate.ts',
  'src/vs/workbench/services/policies/common/organizationSupport.ts',
  'src/vs/workbench/services/policies/test/browser/policyTelemetryContribution.test.ts',

  // Account policy service, its diagnostics and accounts/module remnants removed.
  'src/vs/workbench/browser/actions/policyDiagnosticsMarkdown.ts',
  'src/vs/workbench/services/accounts/browser/managedSettings.ts',
  'src/vs/workbench/services/accounts/test/browser/managedSettings.test.ts',
  'src/vs/workbench/services/policies/common/accountPolicyService.ts',
  'src/vs/workbench/services/policies/test/browser/multiplexPolicyService.test.ts',

  // Copilot managed settings services and presentation layer removed.
  'src/vs/platform/policy/common/copilotManagedSettings.ts',
  'src/vs/platform/policy/common/fileManagedSettingsIpc.ts',
  'src/vs/platform/policy/common/fileManagedSettingsService.ts',
  'src/vs/platform/policy/common/managedSettingsFreshness.ts',
  'src/vs/platform/policy/common/nativeManagedSettingsIpc.ts',
  'src/vs/platform/policy/node/nativeManagedSettingsService.ts',
  'src/vs/platform/policy/test/common/copilotManagedSettings.test.ts',
  'src/vs/platform/policy/test/common/fileManagedSettingsService.test.ts',
  'src/vs/platform/policy/test/common/managedSettingsFreshness.test.ts',
  'src/vs/platform/policy/test/node/nativeManagedSettingsService.test.ts',
  'src/vs/workbench/services/configuration/common/managedSettingsPresentation.ts',
  'src/vs/workbench/services/configuration/test/common/managedSettingsPresentation.test.ts',

  // Copilot-backed inline-completion sku plumbing and rename-symbol processor removed.
  'src/vs/editor/contrib/inlineCompletions/browser/model/renameSymbolProcessor.ts',
  'src/vs/editor/contrib/inlineCompletions/test/browser/renameSymbolProcessor.test.ts',

  // GitHub Mission Control / Copilot Connectors API clients removed.
  'src/vs/base/common/managedSettings.ts',
  'src/vs/platform/github/common/client/localConnectorsRequestProvider.ts',
  'src/vs/platform/github/common/client/localMissionControlRequestProvider.ts',
  'src/vs/platform/github/common/connectors/connectors.ts',
  'src/vs/platform/github/common/connectors/connectorsClient.ts',
  'src/vs/platform/github/common/missionControl/automations.ts',
  'src/vs/platform/github/common/missionControl/automationsClient.ts',
  'src/vs/platform/github/common/missionControl/environments.ts',
  'src/vs/platform/github/common/missionControl/environmentsClient.ts',
  'src/vs/platform/github/common/missionControl/missionControl.ts',
  'src/vs/platform/github/common/missionControl/missionControlClient.ts',
  'src/vs/platform/github/common/missionControl/missionControlError.ts',
  'src/vs/platform/github/common/missionControl/models.ts',
  'src/vs/platform/github/common/missionControl/modelsClient.ts',
  'src/vs/platform/github/common/missionControl/tasks.ts',
  'src/vs/platform/github/common/missionControl/tasksClient.ts',
  'src/vs/platform/github/test/common/connectorsClient.test.ts',
  'src/vs/platform/github/test/common/connectorsFixtures.ts',
  'src/vs/platform/github/test/common/missionControlError.test.ts',
  'src/vs/platform/github/test/node/missionControlClient.test.ts',

  // Copilot license-agreement constants removed.
  'src/vs/platform/endpoint/common/licenseAgreement.ts',

  // GitHub Copilot default-account service and its consumers removed.
  'src/vs/base/common/defaultAccount.ts',
  'src/vs/base/test/common/defaultAccount.test.ts',
  'src/vs/platform/defaultAccount/common/defaultAccount.ts',
  'src/vs/workbench/contrib/github/browser/githubLinkPresentation.contribution.ts',
  'src/vs/workbench/contrib/github/test/browser/githubLinkPresentation.test.ts',
  'src/vs/workbench/services/accounts/browser/defaultAccount.ts',
  'src/vs/workbench/services/extensionManagement/test/electron-browser/extensionGalleryManifestService.test.ts',
  'src/vs/workbench/services/github/browser/githubApiClient.ts',
  'src/vs/workbench/services/github/test/browser/githubApiClient.test.ts',
  'src/vs/workbench/services/github/test/browser/githubService.test.ts',
  'src/vs/workbench/services/github/test/electron-browser/githubService.test.ts',

  // Copilot completions-enablement helper removed.
  'src/vs/editor/common/services/completionsEnablement.ts',

  // Inline completions extension-unification experiment service removed.
  'src/vs/workbench/services/inlineCompletions/common/inlineCompletionsUnification.ts',

  // Copilot-named shell script install wrapper removed; the base action is registered directly.
  'src/vs/workbench/contrib/terminal/electron-browser/terminalInstallActions.ts',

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

  const patches = (await glob('**/*.patch', { cwd: patchDir, onlyFiles: true }))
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
    { root: '', lockfile: 'pnpm-lock.yaml', importers: ['.'] },
    { root: 'remote', lockfile: 'remote/pnpm-lock.yaml', importers: ['.'] },
    { root: 'remote/web', lockfile: 'remote/pnpm-lock.yaml', importers: ['web'] },
  ];
  // Dependencies that only served the removed AI/telemetry/experiment paths.
  // The sandbox-runtime package is removed here and guarded again by the
  // packaging filters in build/002; remaining source references are path strings.
  const removeDeps = new Set([
    '@anthropic-ai/claude-agent-sdk',
    '@anthropic-ai/sdk',
    '@github/copilot',
    '@github/copilot-sdk',
    '@devcontainers/cli',
    '@huggingface/transformers',
    '@microsoft/1ds-core-js',
    '@microsoft/1ds-post-js',
    '@modelcontextprotocol/sdk',
    '@microsoft/dev-tunnels-connections',
    '@microsoft/dev-tunnels-contracts',
    '@microsoft/dev-tunnels-management',
    '@microsoft/dev-tunnels-ssh',
    '@microsoft/dev-tunnels-ssh-tcp',
    '@microsoft/copilot-sdk',
    '@microsoft/mxc-sdk',
    '@openai/codex',
    '@novnc/novnc',
    '@vscode/copilot-api',
    '@vscode/sandbox-runtime',
    'foundry-local-sdk',
    'onnxruntime-node',
    'tas-client',
    '@hpke/core',
    'libsodium-wrappers',
    'ws',
    'ssh2',
  ]);
  // Root dependencies used only by tests or build tooling. They stay available
  // to the source tree but are not part of the packaged production node_modules.
  const moveToDevDependencies = new Set(['playwright-core', 'zod']);
  const lockfileImporters = new Map();
  for (const entry of packageRoots) {
    const packagePath = path.join(src, entry.root, 'package.json');
    if (!await fs.pathExists(packagePath)) {
      continue;
    }
    const packageJson = await fs.readJson(packagePath);
    let changed = false;
    for (const section of ['dependencies', 'devDependencies', 'optionalDependencies']) {
      for (const dep of removeDeps) {
        if (packageJson[section]?.[dep] !== undefined) {
          delete packageJson[section][dep];
          changed = true;
        }
      }
    }
    if (entry.root === '') {
      for (const dep of moveToDevDependencies) {
        if (packageJson.dependencies?.[dep] !== undefined) {
          packageJson.devDependencies ??= {};
          packageJson.devDependencies[dep] = packageJson.dependencies[dep];
          delete packageJson.dependencies[dep];
          changed = true;
        }
      }
    }
    if (entry.root === 'remote' && packageJson.dependencies?.zod !== undefined) {
      // No remote source imports zod; only the root test fixtures did.
      delete packageJson.dependencies.zod;
      changed = true;
    }
    if (packageJson.copilotRuntimeVersion !== undefined) {
      delete packageJson.copilotRuntimeVersion;
      changed = true;
    }
    if (entry.root === '' && packageJson.scripts?.['bundle-dev-tunnels-web'] !== undefined) {
      delete packageJson.scripts['bundle-dev-tunnels-web'];
      changed = true;
    }
    if (entry.root === '' && packageJson.scripts?.['smoketest-mobile'] !== undefined) {
      delete packageJson.scripts['smoketest-mobile'];
      changed = true;
    }
    if (changed) {
      await fs.writeJson(packagePath, packageJson, { spaces: 2 });
      console.log(`  trimmed ${toPosixPath(path.relative(src, packagePath))}`);
    }
    const lockPath = path.join(src, entry.lockfile);
    if (!lockfileImporters.has(lockPath)) {
      lockfileImporters.set(lockPath, new Set());
    }
    for (const importer of entry.importers) {
      lockfileImporters.get(lockPath).add(importer);
    }
  }

  for (const [lockPath, importers] of lockfileImporters) {
    if (!await fs.pathExists(lockPath)) {
      continue;
    }
    // Git can check the upstream lockfile out with CRLF on Windows. Normalize
    // before the line-based importer trimming below looks for section headers.
    const lockText = (await fs.readFile(lockPath, 'utf8')).replace(/\r\n/g, '\n');
    let updated = removePnpmImporterDependencies(lockText, importers, removeDeps);
    if (lockPath === path.join(src, 'pnpm-lock.yaml')) {
      for (const dep of moveToDevDependencies) {
        updated = movePnpmImporterDependencyToDevDependencies(updated, '.', dep);
      }
    }
    if (lockPath === path.join(src, 'remote', 'pnpm-lock.yaml')) {
      updated = removePnpmImporterDependencies(updated, new Set(['.']), new Set(['zod']));
    }
    if (updated !== lockText) {
      await fs.writeFile(lockPath, updated);
      console.log(`  trimmed ${toPosixPath(path.relative(src, lockPath))}`);
    }
  }
}

function movePnpmImporterDependencyToDevDependencies(text, importerName, dep) {
  const lines = text.split('\n');
  const importersStart = lines.lastIndexOf('importers:');
  if (importersStart === -1) {
    return text;
  }

  let importerStart = -1;
  for (let i = importersStart + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().length === 0) {
      continue;
    }
    if (!line.startsWith(' ')) {
      break;
    }
    if (line.length - line.trimStart().length === 2 && unquoteYamlKey(line.trim().slice(0, -1)) === importerName) {
      importerStart = i;
      break;
    }
  }
  if (importerStart === -1) {
    return text;
  }

  let importerEnd = lines.length;
  for (let i = importerStart + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().length === 0) {
      continue;
    }
    const indent = line.length - line.trimStart().length;
    if (indent === 0 || (indent === 2 && line.trim().endsWith(':'))) {
      importerEnd = i;
      break;
    }
  }

  let dependenciesStart = -1;
  let devDependenciesStart = -1;
  for (let i = importerStart + 1; i < importerEnd; i++) {
    const line = lines[i];
    const indent = line.length - line.trimStart().length;
    if (indent === 4 && line.trim() === 'dependencies:') {
      dependenciesStart = i;
    } else if (indent === 4 && line.trim() === 'devDependencies:') {
      devDependenciesStart = i;
    }
  }
  if (dependenciesStart === -1 || devDependenciesStart === -1) {
    return text;
  }

  let blockStart = -1;
  for (let i = dependenciesStart + 1; i < importerEnd; i++) {
    const line = lines[i];
    if (line.trim().length === 0) {
      continue;
    }
    const indent = line.length - line.trimStart().length;
    if (indent <= 4) {
      break;
    }
    if (indent === 6 && unquoteYamlKey(line.trim().slice(0, -1)) === dep) {
      blockStart = i;
      break;
    }
  }
  if (blockStart === -1) {
    return text;
  }

  let blockEnd = blockStart + 1;
  while (blockEnd < importerEnd) {
    const line = lines[blockEnd];
    if (line.trim().length > 0 && line.length - line.trimStart().length <= 6) {
      break;
    }
    blockEnd++;
  }
  const block = lines.slice(blockStart, blockEnd);

  let devEnd = importerEnd;
  for (let i = devDependenciesStart + 1; i < importerEnd; i++) {
    const line = lines[i];
    if (line.trim().length > 0 && line.length - line.trimStart().length <= 4) {
      devEnd = i;
      break;
    }
  }

  // Keep the lockfile entries sorted by inserting before the first larger key.
  let insertAt = devEnd;
  for (let i = devDependenciesStart + 1; i < devEnd; i++) {
    const line = lines[i];
    if (line.trim().length === 0 || line.length - line.trimStart().length !== 6 || !line.trim().endsWith(':')) {
      continue;
    }
    if (unquoteYamlKey(line.trim().slice(0, -1)) > dep) {
      insertAt = i;
      break;
    }
  }

  const result = [];
  for (let i = 0; i < lines.length; i++) {
    if (i === insertAt) {
      result.push(...block);
    }
    if (i >= blockStart && i < blockEnd) {
      continue;
    }
    result.push(lines[i]);
  }
  if (insertAt === lines.length) {
    result.push(...block);
  }
  return result.join('\n');
}

function removePnpmImporterDependencies(text, importerNames, removeDeps) {
  const lines = text.split('\n');
  const importersStart = lines.lastIndexOf('importers:');
  if (importersStart === -1) {
    return text;
  }

  const result = lines.slice(0, importersStart + 1);
  let importer;
  let section;
  let i = importersStart + 1;
  for (; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      result.push(line);
      continue;
    }
    const indent = line.length - line.trimStart().length;
    if (indent === 0) {
      break;
    }
    if (indent === 2 && trimmed.endsWith(':')) {
      importer = unquoteYamlKey(trimmed.slice(0, -1));
      section = undefined;
      result.push(line);
      continue;
    }
    if (indent === 4 && trimmed.endsWith(':')) {
      const name = unquoteYamlKey(trimmed.slice(0, -1));
      section = ['dependencies', 'devDependencies', 'optionalDependencies'].includes(name) ? name : undefined;
      result.push(line);
      continue;
    }
    if (indent === 6 && trimmed.endsWith(':') && importer && importerNames.has(importer) && section) {
      const dep = unquoteYamlKey(trimmed.slice(0, -1));
      if (removeDeps.has(dep)) {
        i++;
        while (i < lines.length) {
          const next = lines[i];
          const nextIndent = next.length - next.trimStart().length;
          if (next.trim().length === 0 || nextIndent <= 6) {
            break;
          }
          i++;
        }
        i--;
        continue;
      }
    }
    result.push(line);
  }
  result.push(...lines.slice(i));
  return result.join('\n');
}

function unquoteYamlKey(value) {
  const trimmed = value.trim();
  if ((trimmed.startsWith("'") && trimmed.endsWith("'")) || (trimmed.startsWith('"') && trimmed.endsWith('"'))) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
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
