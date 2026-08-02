# Failure Modes

This file records failure modes seen while maintaining the patch set. Treat entries
as version-sensitive; re-check them against the current upstream tag and runner image
when they affect a change.

## Build And Packaging

### TypeScript checks do not cover every packaged asset

`tsc --noEmit` does not validate CSS `url()` references, asset paths, or
`FileAccess.asBrowserUri` string paths. The gulp/esbuild packaging step catches those.

Observed case: deleting `sessions-icon.svg` passed typechecking but failed during
esbuild packaging.

Complete source removals with a CI build or an equivalent local packaging run.

### A successful package does not imply a working renderer

Some `product.json` key removals compiled and packaged but produced renderer startup
exceptions. Examples observed during cleanup:

- `defaultChatAgent`
- `builtInExtensionsEnabledWithAutoUpdates`

For runtime checks, launch with `ELECTRON_ENABLE_LOGGING=1` and confirm that
`renderer.log` exists and includes `Render performance baseline`.

## Upstream And Patch Drift

### Generate patches against the pinned checkout

A patch generated against a different checkout failed to apply on the pinned upstream
tag. The `vscode` submodule gitlink is the authoritative checkout.

Regenerate patches against the exact submodule checkout used by CI.

### Do not infer a git tag from `package.json` alone

`package.json` can contain an unreleased development version. Verify that a requested
tag exists on the remote before using it as the upstream source.

## CI Environment

### Pin runner images intentionally

The build matrix currently uses explicit runner labels:

- macOS: `macos-26` / `macos-26-intel`
- Linux: `ubuntu-24.04` / `ubuntu-24.04-arm`
- Windows: `windows-2022`

Windows target architecture is selected by `VSCODE_ARCH`. The compiler setup follows
the pinned VS Code source; current upstream preinstall accepts `vs2022_install` and
`vs2019_install`.

### Cache corruption can outlive workflow edits

A stale native-module cache once restored an x64 `@parcel/watcher` into a Windows
arm64 build. The resolution was manual cache deletion and rerun, not repeated cache-key
bumping in the workflow.

## Product Assumptions

### Prefer explicit product defaults when runtime code assumes a shape

Some product keys are read as structured objects rather than optional values. Removing
the key can expose startup exceptions. Keep explicit overlay values when upstream code
does not consistently handle missing keys.

### Optional post-package files should be logged as optional

`code-tunnel` may not exist in the GitHub Actions build output. `postpack` logs whether
it was present instead of treating the removal as guaranteed.
