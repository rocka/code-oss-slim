# Current State

## Build-Order Summary

| Area | Current change | Mechanism |
|---|---|---|
| Bundled Copilot extension | `extensions/copilot` is not compiled or packaged. | `A001` + `rm -rf` in `scripts/prepare.mjs` |
| Microsoft auth extension | `extensions/microsoft-authentication` is removed. In this OSS product configuration, no core product key currently requests the Microsoft auth provider. | `A001` + `rm -rf` in `scripts/prepare.mjs` |
| Mermaid markdown features | `extensions/mermaid-markdown-features` is not compiled or packaged. | `A001` + `rm -rf` in `scripts/prepare.mjs` |
| Patch-stack typecheck maintenance | Unused local/parameter diagnostics are relaxed for the prepared upstream tree so slim removals do not create broad mechanical cleanup patches; this is a rebase-maintenance tradeoff, not a runtime behavior change. | `A000` |
| Core agent runtime | `@github/copilot`, `@vscode/sandbox-runtime`, `@vscode/copilot-api`, `@anthropic-ai/*`, and transitive-only runtime deps are stripped from the product. | `A001` packaging filter + dependency trim |
| `@microsoft/mxc-sdk` | Removed from `package.json` and regenerated lockfile data, so it is not installed. | structured dependency trim in `scripts/prepare.mjs` |
| Product telemetry and TAS experiments | Product telemetry is disabled at the product/config layer, Microsoft 1DS/TAS runtime files are removed, and `@microsoft/1ds-*` plus `tas-client` are stripped from root, remote, and web package roots. Shared telemetry service interfaces remain because core workbench, remote, debug, and extension API paths still depend on them. | `product-overlay.json` + `B004` + overrides + `rm -rf` + dependency trim |
| Extension marketplace | `extensionsGallery` and `linkProtectionTrustedDomains` point at Open VSX. Signature verification chooses the verifier by signature archive shape: `.signature.sig` uses the Open VSX verifier, while `.signature.p7s` stays on the Microsoft/vsce-sign path. Open VSX sigzip archives can also carry an empty `.signature.p7s` compatibility marker, so `.signature.sig` must take precedence when both entries exist. The Open VSX verifier derives the registry base URL from an OpenVSX-compatible `extensionsGallery.serviceUrl` and does not add `node-ovsx-sign`, `@vscode/vsce`, or `@vscode/vsce-sign` dependencies for that path. | `product-overlay.json` + `features/0003` |
| Agents Window | `src/vs/sessions` and related build targets are removed. | `A001` + `B001` + `rm -rf` |
| Agent host process | `ElectronAgentHostStarter` is not instantiated. | `B001` |
| Agent host node runtime | `src/vs/platform/agentHost/node` is removed after its build/runtime entrypoints are disabled. | `B002` + `rm -rf` |
| Remote agent hosts | SSH/WSL/tunnel shared-process agent-host services and node implementations are removed. | `B003` + `rm -rf` |
| Chat core entries | Chat/session/agent-host registrations, entitlement shell, and electron contribution entrypoints are removed or replaced. | `C001` + overrides + `rm -rf` |
| Chat view pane | The built-in Chat panel/view pane remains hidden by `C001`, and the real pane implementation is replaced with a no-op override that preserves internal contracts for remaining imports. Empty-editor "Open Chat" watermark entries, global Chat view keybindings/menus, pane-only settings, and stale Settings TOC entries are removed; the compatibility command id remains registered and opens a Chat editor if invoked internally. Pane-only CSS/title-control files are removed. Generic chat editor, quick chat, and public chat/language-model API bridge code remain. | `C001` + `E007` + overrides + `rm -rf` |
| Copilot chat UX | Copilot settings, quota/setup actions, account/product links, and setup buttons are removed. | `D001` |
| Copilot onboarding | `chatSetup/`, Copilot walkthrough, AI-focused welcome onboarding, and setup command runtime are removed. | `C001` + `D002` + `rm -rf` |
| Command-center AI controls | Agent-status, unified-agents-bar, projection command-center control, settings, and Agents Voice UI/native surface are removed. Agent-session experiment implementation is deleted as a whole directory during prepare rather than represented as large deletion hunks. | `C001` + `E003` + `E004` + `E007` + `rm -rf` |
| Chat pet UI | The `/vscode-pet` slash command, chat widget integration, accessibility help text, tests, and bundled sprite assets are removed. | `C001` + `E006` + `rm -rf` |
| SCM Copilot entries | "Generate Commit Message" and "Resolve Conflicts with AI" entries are removed. | `E001` |
| Terminal AI entries | Terminal chat-agent tools and initial hint runtime are removed; exported terminal setting shells remain where core terminal still references them. | `E002` + `rm -rf` |
| Theme size customizations | `workbench.sizeCustomizations` extends the color-customization model for registered size tokens. Current packaged UI wiring covers common corner-radius hardcodes for buttons, inputs, SCM editor, suggest input, extension install labels, editor selections, and quick input rows; finite custom sizes are `px` values and `cornerRadius.circle` defaults to `9999px`. | `features/0002` |
| Chat entitlement service | Copilot entitlement/account/quota network logic is replaced with a no-op implementation that preserves the internal service contract. | `overrides/**/chatEntitlementService.ts` |
| Default account service | Built-in default account provider behavior is replaced with an inert implementation. | `overrides/**/defaultAccount.ts` |
| Workbench telemetry services | Browser/electron workbench telemetry service implementations are whole-file no-ops backed by `NullTelemetryService`, keeping service registration and API contracts intact without 1DS appenders. | `overrides/**/telemetryService.ts` |
| Workbench assignment service | The TAS-backed assignment service is replaced with a no-op service that returns no treatments or experiment context while preserving the `IWorkbenchAssignmentService` contract used by configuration defaults, issue reporting, onboarding, and extension host init data. | `overrides/**/assignmentService.ts` |
| Slim default settings | Theme/UX defaults are registered; no `chat.*` defaults are set. | `features/0001` |
| Post-package removals | Chromium locale packs are pruned to `en*`; `code-tunnel` is removed if present. | `scripts/postpack.mjs` |

## Kept Framework Code

Some shared framework code remains because it is tied to public extension APIs or
non-AI workbench services:

- Generic chat and language-model API bridge code.
- `contrib/mcp`, including `vscode.lm.registerMcpServerDefinitionProvider`.
- Service shells required by non-AI core features.
- Low-coupling generic chat context integrations when removal would mainly increase
  patch churn without removing a built-in provider implementation.

## Sandbox Runtime Status

`@vscode/sandbox-runtime` is the AI agent command sandbox. The workbench can spawn it
as a standalone `node` subprocess (`cli.js`) for agent/MCP shell commands in a
restricted environment.

The product package is removed from `package.json` and the root lock package by
`scripts/prepare.mjs`, then guarded again by the `A001` packaging filter. Its
production-only transitive deps, including `@pondwader/socks5-server`, fall out of
the production dependency graph with it. `zod` is also removed as a root dependency:
after the slim removals, remaining non-dev source imports are limited to test MCP
automation code, while dev-only tooling keeps its own lockfile references.
`shell-quote` remains in the lockfile for dev tooling but is no longer pulled into
the packaged production graph by the sandbox runtime.

The source layer that used to reach it is partially retained only where it is shared
framework code:

- There are no static imports of `@vscode/sandbox-runtime` in `src`; remaining
  references are runtime path strings.
- Agent-host node runtime, remote host services, terminal chat-agent tools, setup
  runtime, onboarding, command-center AI controls, and electron-side chat
  contribution entrypoints are removed.
- `contrib/mcp` remains as framework/API code.

## Deferred Or Retained Areas

- Product overlay simplification for `defaultChatAgent` was deferred. Current overlay
  content is explicit to avoid masking runtime assumptions about required fields.
- Generic chat framework files are not removed solely for size reduction when their
  public API or non-AI service coupling remains.
- Debug and SCM generic "Add to Chat" context integrations are left close to upstream
  unless a concrete built-in Copilot/agent-host path is reachable.
