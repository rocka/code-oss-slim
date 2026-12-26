# Current State

> 1.151.1 baseline: this table describes the current slim surface. All
> source-level removals, source overrides, and dependency trimming are active.
> The Agents Window and the Agent Host subsystem (protocol/types, UI, server
> channel, remote hosts, build bundle, and dependencies) are removed.
> Chat setup/onboarding/status/quota, chat view title control, agent-session
> experiment, terminal AI/voice, codeEditor dictation, chat
> speech-to-text actions, browserView AI tool, chat electron-browser tool,
> telemetry appender, and assignment filter removals are active; the telemetry
> and assignment service no-op overrides are applied from `overrides/`. The
> localTranscription common type shell stays in tree, Agents Voice onboarding
> is removed outright, and the remaining core voice/dictation modules are
> handled through the `voice-dictation/001` patch.
> Control corner-radius customization (`cornerRadius.small`,
> `cornerRadius.editorSelection`, `cornerRadius.listRow`) is restored through
> `features/0002` using the native `workbench.sizeCustomizations` mechanism.

See [Maintenance Workflow](maintenance-workflow.md) for the local prepare flow and
[Patch Categories](patch-categories.md) for patch ownership rules.

## Removal Summary

| Area | Current change | Mechanism |
|---|---|---|
| Bundled Copilot extension | `extensions/copilot` is not compiled or packaged. | `build/002` + `rm -rf` in `scripts/prepare.mjs` |
| Microsoft auth extension | `extensions/microsoft-authentication` is removed. In this OSS product configuration, no core product key currently requests the Microsoft auth provider. | `build/002` + `rm -rf` in `scripts/prepare.mjs` |
| Mermaid markdown features | `extensions/mermaid-markdown-features` is not compiled or packaged. | `build/002` + `rm -rf` in `scripts/prepare.mjs` |
| Patch-stack typecheck maintenance | Unused local/parameter diagnostics are relaxed for the prepared upstream tree so slim removals do not create broad mechanical cleanup patches; this is a rebase-maintenance tradeoff, not a runtime behavior change. | `build/001` |
| Packaged Node compile cache | Disabled; packaging no longer launches Electron to generate `node-compile-cache`. | `build/003` |
| Core agent runtime | `@github/copilot`, `@vscode/sandbox-runtime`, `@vscode/copilot-api`, `@anthropic-ai/*`, and transitive-only runtime deps are stripped from the product. | `build/002` packaging filter + dependency trim |
| `@microsoft/mxc-sdk` | Removed from `package.json` and regenerated lockfile data, so it is not installed. | structured dependency trim in `scripts/prepare.mjs` |
| Product telemetry and TAS experiments | Product telemetry is disabled at the product/config layer, Microsoft 1DS/TAS runtime files are removed, and `@microsoft/1ds-*` plus `tas-client` are stripped from root, remote, and web package roots. Shared telemetry service interfaces remain because core workbench, remote, debug, and extension API paths still depend on them. | `product-overlay.json` + `telemetry/001` + overrides + `rm -rf` + dependency trim |
| Dependency trimming | `scripts/prepare.mjs` removes the AI/telemetry/experiment packages from the root, remote, and remote/web manifests and from the matching pnpm importer entries. Test/build-only root dependencies (`playwright-core`, `zod`) move to devDependencies; `@devcontainers/cli`, `@novnc/novnc`, `@microsoft/dev-tunnels-*`, `@microsoft/copilot-sdk` (and its `copilotRuntimeVersion` fields), `@vscode/sandbox-runtime`, `@openai/codex`, and `@modelcontextprotocol/sdk` are removed. The SDK and the last two were already excluded from the asar but still installed; their install-time cost is gone now. | structured pnpm dependency trim |
| Extension marketplace | `extensionsGallery` and `linkProtectionTrustedDomains` point at Open VSX. Signature verification chooses the verifier by signature archive shape: `.signature.sig` uses the Open VSX verifier, while `.signature.p7s` stays on the Microsoft/vsce-sign path. Open VSX sigzip archives can also carry an empty `.signature.p7s` compatibility marker, so `.signature.sig` must take precedence when both entries exist. The Open VSX verifier derives the registry base URL from an OpenVSX-compatible `extensionsGallery.serviceUrl` and does not add `node-ovsx-sign`, `@vscode/vsce`, or `@vscode/vsce-sign` dependencies for that path. The extension gallery manifest honors `extensionsGallery.latestUrlTemplate` so self-hosted OpenVSX-compatible registries do not need to mimic the official `open-vsx.org` compatibility rewrite for latest-version queries. | `product-overlay.json` + `features/0003` + `features/0005` |
| GitHub vscode.dev entries | The built-in GitHub extension keeps GitHub repo integration, publishing, branch protection, PR helpers, and Open on GitHub actions, but no longer contributes vscode.dev share commands, Continue Working in vscode.dev, the vscode.dev share provider, or the remote-source "Checkout on vscode.dev" action. The now-unreferenced vscode.dev share provider implementation is removed during prepare. | `bundled-extensions/001` + `rm -f` in `scripts/prepare.mjs` |
| Agents Window / session UI | `src/vs/sessions` and related build targets are removed. The editor-window session UI (`contrib/sessions/browser`, `electron-browser`, `providers`, `test`, `contrib/sessionChanges`, `browser/parts/sessions`, and `services/sessions/browser`/`test`) is removed, along with the Dev Tunnels browser bundle that was built for the sessions tree; the `contrib/sessions/common` and `services/sessions/common` type/service shells stay because remaining chat/titlebar code imports them. | `agents-window/` + `shared-entrypoints/` + `workbench-ai/002` + `build/002` + `rm -rf` |
| No-AI chat/MCP removal | The remaining chat product surface is removed: `contrib/chat` (incl. `aiCustomization`), `contrib/mcp`, `contrib/sessions`, `contrib/inlineChat`, `contrib/editTelemetry`, `contrib/aiToolUsage`, `contrib/canvases`, `contrib/chatWindow`, `contrib/remoteCodingAgents`, terminal chat, chat/MCP services, agent plugins, the `vscode.chat`/`vscode.lm` extension API (incl. proposed API files), the chat-related workbench API layer and AI telemetry/preferences bits. | `chat/` + `workbench-ai/` + `extension-api/` + `bundled-extensions/` + `inline-completions/` + `shared-entrypoints/` + `rm -rf` |
| Agent Host subsystem | All remaining Agent Host code is removed: `src/vs/platform/agentHost`, `src/vs/workbench/services/agentHost`, the Agent Host chat UI (`agentSessions/agentHost`, `remoteAgentHost`), server `agentHostChannel`/`serverAgentHostManager`/`serverAgentHostEnvironment`, the Agent Host protocol/types, the `remoteAgentHost` proposed API, `chat.agentHost.*` settings/commands/menus/context keys, Agent Host tests/fixtures, the Agent Host crypto build bundle, and the `@hpke/core`/`libsodium-wrappers`/`ws`/`ssh2` dependencies. | `agent-host/` + `shared-entrypoints/` + `terminal-ai/001` + `rm -rf` + dependency trim |
| Chat core entries | Chat/session registrations and electron contribution entrypoints are removed or replaced. | `chat/` + `shared-entrypoints/` + `rm -rf` |
| Chat view pane | The built-in Chat view pane and its pane-only title/CSS files are removed with `contrib/chat`; related empty-editor watermark entries, view keybindings/menus, pane settings, and stale Settings TOC entries are removed. | `chat/004` + `chat/005` + `rm -rf` |
| Copilot chat UX | Copilot settings, quota/setup actions, account/product links, and setup buttons are removed. | `copilot/` + `chat/` + `rm -rf` |
| Copilot onboarding | `chatSetup/`, Copilot walkthrough, AI-focused welcome onboarding, and setup command runtime are removed. | `chat/002` + `rm -rf` |
| Chat status UI | Legacy chat status, the Codex status bar entry/dashboard, and the chat status promo UI are removed with their media, tests, and fixtures. | `chat/` + `rm -rf` |
| Command-center AI controls | Agent-status, unified-agents-bar, projection command-center control, settings, and Agents Voice UI/native surface are removed. Agent-session experiment implementation is deleted as a whole directory during prepare rather than represented as large deletion hunks. | `workbench-ai/002` + `chat/003` + `chat/004` + `shared-entrypoints/005` + `rm -rf` |
| Browser View AI automation | The Playwright automation channel/service used only by the removed browser tools is removed; the Browser View / Simple Browser feature itself stays. | `chat/003` + `shared-entrypoints/005` + `agent-host/003` + `rm -rf` + devDependency |
| Chat pet UI | The `/vscode-pet` slash command, chat widget integration, accessibility help text, tests, and bundled sprite assets are removed. | `chat/` + `rm -rf` |
| SCM Copilot entries | "Generate Commit Message" and "Resolve Conflicts with AI" entries are removed. | `workbench-ai/001` |
| Terminal AI entries | Terminal chat-agent tools, the terminal chat service and hidden chat terminal tab entry, and the initial hint runtime are removed; exported terminal setting shells remain where core terminal still references them. | `terminal-ai/002` + `terminal-ai/005` + `rm -rf` |
| Chat entitlement service | The Copilot entitlement/account/quota network service is removed with the `src/vs/workbench/services/chat` tree; no no-op override remains. | `rm -rf` in `scripts/prepare.mjs` |
| Default account service | Built-in default account provider implementation is removed; no no-op override remains. | `rm -rf` in `scripts/prepare.mjs` |
| Workbench telemetry services | Browser/electron workbench telemetry service implementations are whole-file no-ops backed by `NullTelemetryService`, keeping service registration and API contracts intact without 1DS appenders. | `overrides/**/telemetryService.ts` |
| Workbench assignment service | The TAS-backed assignment service is replaced with a no-op service that returns no treatments or experiment context while preserving the `IWorkbenchAssignmentService` contract used by configuration defaults, issue reporting, onboarding, and extension host init data. | `overrides/**/assignmentService.ts` |
| Slim default settings | Theme/UX defaults are registered; no `chat.*` defaults are set. | `features/0001` |
| Post-package removals | Chromium locale packs are pruned to `en*`; `code-tunnel` is removed if present. | `scripts/postpack.mjs` |

## Kept Framework Code

The no-AI target removes the built-in chat, MCP, and AI extension API surfaces. A
small set of shared plumbing remains where non-AI workbench services still depend
on it:

- Service shells and types required by non-AI core features.
- MCP authentication and profile/sync plumbing still referenced by account and
  profile services (for example `authenticationMcp*Service`, `mcpProfileResource`,
  and `mcpSync`).
- Low-coupling generic chat context integrations left close to upstream when
  removing them would add churn without removing a built-in provider.

## Sandbox Runtime Status

`@vscode/sandbox-runtime` is the AI agent command sandbox. The workbench can spawn it
as a standalone `node` subprocess (`cli.js`) for agent/MCP shell commands in a
restricted environment.

The product package is removed from `package.json` and the root lock package by
`scripts/prepare.mjs`, then guarded again by the `build/002` packaging filter. Its
production-only transitive deps, including `@pondwader/socks5-server`, fall out of
the production dependency graph with it. `zod` remains a root dependency because
component-fixture helpers import it; it is not part of the sandbox runtime graph.
`shell-quote` remains in the lockfile for dev tooling but is no longer pulled into
the packaged production graph by the sandbox runtime.

The source layer that used to reach it is partially retained only where it is shared
framework code:

- There are no static imports of `@vscode/sandbox-runtime` in `src`; remaining
  references are runtime path strings.
- Agent-host node runtime, remote host services, terminal chat-agent tools, setup
  runtime, onboarding, command-center AI controls, and electron-side chat
  contribution entrypoints are removed.
- The remaining MCP authentication/profile plumbing is not the removed
  `contrib/mcp` chat surface.

## Deferred Or Retained Areas

- Debug and SCM generic "Add to Chat" context integrations are left close to upstream
  unless a concrete built-in Copilot path is reachable.
- Low-coupling MCP account/profile plumbing is retained only where non-AI services
  still reference it.

## Related Documentation

- [Goals and Guidelines](goals-and-guidelines.md)
- [Maintenance Workflow](maintenance-workflow.md)
- [Patch Categories](patch-categories.md)
- [Failure Modes](failure-modes.md)
