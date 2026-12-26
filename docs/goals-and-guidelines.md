# Goals and Guidelines

`code-oss-slim` maintains a Code - OSS build from a pinned `microsoft/vscode`
submodule. The repository carries local changes as patches, source overrides,
product overlays, and zx scripts rather than as a long-lived fork.

The product goal is to remove bundled Copilot and adjacent built-in AI
implementations while keeping only the framework shape that non-AI core services
still require.

## Scope

Remove bundled implementations and binaries where practical:

- GitHub Copilot extension and injected Copilot runtime packages.
- Agent-host provider runtimes and local/server/web agent-host entrypoints.
- Copilot setup, quota, entitlement, onboarding, and command-center affordances.
- Product dependencies that exist only for removed providers.
- Post-package files that are not part of the source tree, such as Chromium locale
  packs and optional `code-tunnel`.

Keep only framework shape still required by non-AI core services:

- Service shells and types required by non-AI workbench features.
- MCP authentication and profile/sync plumbing still referenced by account and
  profile services.
- Low-coupling generic context integrations that would add churn to remove without
  removing a built-in provider.

Remove the `vscode.chat`/`vscode.lm` extension API and AI-specific built-in
extension contributions with the rest of the built-in AI surface.

## Removal Criteria

Use the target's reference surface and runtime role to choose the removal mechanism.

1. **Delete the import or registration** for AI entries that are not load-bearing.
   Example: terminal chat-agent tool contributions and browser/electron chat
   integrations.

2. **Gate with `when` or `precondition = false`** when a UI entry is also a command
   or contract used elsewhere. Example: keep a compatibility command id resolvable
   while hiding its menu entry.

3. **Register a no-op command handler** when a command id must continue resolving
   but the behavior should be disabled. Example: retain a command id after its
   runtime is removed.

4. **Delete the registration, imports, and files** for self-contained UI
   contributions with no external runtime dependents. Example: status-bar and SCM
   Copilot actions.

5. **Delete a whole source tree** when the subsystem has its own build entry or
   all remaining static imports have already been removed. Example:
   `src/vs/sessions` after external references were removed, or pane-only chat
   experiment files after `agentSessions.contribution.ts` stops importing them.

Before choosing a mechanism, check:

- `rg -n` for the symbol, command id, service id, and file path.
- Whether the code is part of public extension API or an internal built-in provider.
- Whether DI, context keys, or non-AI workbench features still require a service shell.
- Whether whole files or trees can move to `scripts/prepare.mjs` `removedPaths`
  instead of being represented as large deletion hunks.
- Whether the remaining line patch is deleting load-bearing references or just
  satisfying unused-code diagnostics. `build/001` relaxes unused local/parameter checks
  for the prepared upstream tree to avoid broad mechanical cleanup, but patches
  should still remove touched imports and references when that keeps the owning
  file coherent.

## Local Boundary

Local work focuses on preparing and validating the patch set. See
[Maintenance Workflow](maintenance-workflow.md) for the commands and
[Current State](current-state.md) for the current removal surface.

```bash
npm ci
npm run source:sync
npm run source:prepare
```

Full platform builds run in GitHub Actions. Local builds are optional for targeted
debugging, but CI remains the build verification path for release artifacts.
