# Patch Categories

`patches/` is organized by the removed feature domain. The top-level directory is
the classification: there is no manifest or feature-tag file. A patch is
identified by its relative path without the `.patch` suffix, for example
`agent-host/006-remove-workbench`.

See [Maintenance Workflow](maintenance-workflow.md) for the local flow and
[Current State](current-state.md) for the current removal surface.

## Categories

| Directory | Scope |
|---|---|
| `build/` | Shared build, package, and patch-stack typecheck maintenance. Feature-specific build changes stay in the owning feature directory. |
| `agent-host/` | Agent Host runtime, remote hosts, platform/workbench wiring, Agent Host browser-view integration, sandbox and network filtering, and the related terminal remote tunnel. |
| `agents-window/` | Agents Window and editor-window session UI, runtime wiring, and their leftover surfaces. |
| `chat/` | Chat/MCP core and UI entrypoints, chat view/settings/context registrations, onboarding welcome, chat test services, and chat UI leftovers. |
| `copilot/` | Copilot-specific product surfaces and cleanup: account, entitlement, policy, managed settings, survey, about/product configuration, GitHub connectors, Copilot metadata, and residual Copilot mentions. |
| `inline-completions/` | Inline-completion Copilot integration, telemetry, entitlement SKU, and completion-enablement special cases. |
| `voice-dictation/` | Chat speech-to-text, code-editor dictation, terminal voice, and related dictation surfaces. |
| `terminal-ai/` | Terminal AI entrypoints, terminal chat service/UI wiring, terminal agent-CLI shell types, and terminal AI telemetry types. |
| `extension-api/` | The `vscode` extension API surface and its TypeScript declarations. |
| `bundled-extensions/` | AI-specific code, manifests, and entrypoints removed from retained built-in extensions. |
| `workbench-ai/` | AI entrypoints and feature guards in existing non-chat workbench features, including SCM, command center, quick access, settings, notebook, and welcome surfaces. |
| `telemetry/` | Product telemetry and assignment runtime removal. |
| `shared-entrypoints/` | Shared registration, assembly, or protocol files whose removals in the same file span multiple feature domains. |

## Ownership Rules

1. Classify by the feature being removed, not by whether the file is build,
   platform, or workbench code. Use `build/` only for changes that are shared
   build infrastructure or patch-stack maintenance.
2. Every upstream file is owned by exactly one patch across the whole `patches/`
   tree. This keeps patches free of file-level ordering dependencies.
3. If a patch mixes shared-entrypoint files and feature-owned files, split it by
   file ownership. Do not create a second patch for a file that is already
   owned.
4. `shared-entrypoints/` is not a catch-all. A file belongs there only when it is
   a shared registration, assembly, or protocol entrypoint and the same patch's
   changes to it serve more than one feature domain. A shared file touched for
   only one feature stays in that feature's directory.
5. Tests, fixtures, and documentation follow the feature they cover. Do not add
   `misc/`, `cleanup/`, or `leftovers/` categories.
6. New patches use a three-digit sequence within their category. Patches are
   applied in relative-path order; because file ownership is unique, that order
   does not create semantic dependencies.

## Shared Entrypoints

Current examples include:

- `workbench.common.main.ts`, which registers contributions from several
  features;
- `workbench.web.main.ts`, `workbench.desktop.main.ts`, and `desktop.main.ts`,
  which assemble different feature services for their workbench targets;
- `extHost.protocol.ts`, `extHost.api.impl.ts`, and
  `extensionHost.contribution.ts`, which expose or register multiple extension
  API areas;
- `extensionsApiProposals.ts` and `configurationExtensionPoint.ts`, shared
  proposal and configuration registries.

These files are split from their original feature patch only at file
boundaries. The feature-owned remainder of each original patch stays in the
corresponding feature directory.

## Overrides

`overrides/` is not part of the feature-category patch tree. It holds whole-file
replacements, mirrors upstream relative paths because `prepare.mjs` copies each
file directly into the source tree, and is selected by mechanism rather than by
removed feature. The current overrides are the no-op telemetry and assignment
service implementations; do not create feature subdirectories under
`overrides/`.

## Adding Or Moving A Patch

Choose the primary category first, then create the patch there with the next
sequence number. When an existing patch is split, move each complete file diff
unchanged into its new patch and verify that every `---`/`+++` file pair occurs in
exactly one patch. Do not rename a file to a different category without moving
its complete diff and updating the documentation references that use the old
patch ID.
