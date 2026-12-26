# Failure Modes

This file records failure modes seen while maintaining the patch set. Treat entries
as version-sensitive; re-check them against the current upstream tag and runner image
when they affect a change.

See [Maintenance Workflow](maintenance-workflow.md) for the local workflow and
[Current State](current-state.md) for the current removal surface.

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

### Re-enabling the Node compile cache needs a display and sandbox on Linux

The slim distribution disables the packaged Node compile cache in `build/003`.
If it is re-enabled, the Linux x64 `vscode-linux-x64-min-ci` packaging task
launches the packaged Electron app and GitHub-hosted runners abort with
`The SUID sandbox helper binary was found, but is not configured correctly` and
SIGTRAP because `chrome-sandbox` is not root-owned. With the sandbox disabled,
the launch fails with `Missing X server or $DISPLAY`. In that case set
`ELECTRON_DISABLE_SANDBOX=1` for the build step and run it under `xvfb-run -a`,
or configure `chrome-sandbox` as root-owned mode 4755 and provide a display.

### macOS `.app` artifacts must be archived before upload

macOS app bundles contain framework symlinks and executable bits that must be
preserved in CI artifacts.

Package the platform output as an archive before upload. Do not upload a raw
`.app` directory.

### REH archives built on macOS can contain macOS native modules

`vscode-reh-<platform>-<arch>-min-ci` packages production dependencies from
`remote/node_modules`. If `remote/node_modules` was installed on macOS, a
`vscode-server-linux-arm64.tar.gz` archive can still contain Mach-O `.node` files
for modules such as `node-pty`, `@vscode/spdlog`, `@parcel/watcher`, or
`@vscode/sqlite3`.

Observed symptoms in Dev Containers:

- `invalid ELF header` for `@vscode/spdlog` or `@parcel/watcher`.
- `node-pty` cannot load or the remote terminal panel is blank.
- `server-main` starts, but pty/file-watcher behavior is broken.

Reinstall `vscode/remote/node_modules` in a Linux container for the target
architecture before running `build:reh`, then verify key `.node` files with
`file`. They should report `ELF ... ARM aarch64` for Linux arm64.

### Dev Containers requires matching client and server commits

The remote agent handshake compares the desktop app's `product.json` `commit`
with the REH server's `product.json` `commit`. A local REH package built with a
different `BUILD_SOURCEVERSION` can be placed in the correct directory and still
fail during connection.

Observed symptom:

```text
Connection error: Client refused: version mismatch
```

For local injection tests, read the commit from the exact desktop app under test
and pass it as `BUILD_SOURCEVERSION` when running `npm run build:reh`.

### OSS Dev Containers uses `.vscode-server-oss`

Code - OSS products use `product.serverDataFolderName`, currently
`.vscode-server-oss`, for remote server discovery. Injecting a local server into
`.vscode-server/bin/<commit>` only satisfies Microsoft VS Code's default path and
does not satisfy Code - OSS Slim.

Observed symptoms:

- Dev Containers logs show `test -d '/home/node/.vscode-server-oss/bin/<commit>'`
  returning exit code 1.
- The extension then tries
  `https://update.code.visualstudio.com/commit:<commit>/server-linux-arm64/stable`
  and receives 404 for a slim-only commit.

Inject local test servers under
`/home/<remote-user>/.vscode-server-oss/bin/<product.commit>`, or publish the
archive behind the configured server download base URL.

## Upstream And Patch Drift

### Generate patches against the pinned checkout

A patch generated against a different checkout failed to apply on the pinned upstream
tag. The `vscode` submodule gitlink is the authoritative checkout.

Regenerate patches against the exact submodule checkout used by CI.

### Do not infer a git tag from `package.json` alone

`package.json` can contain an unreleased development version. Verify that a requested
tag exists on the remote before using it as the upstream source.

### Removing a feature service requires removing its injection sites

Deleting a feature directory and its `registerSingleton` call does not make the
service optional. Any remaining constructor parameter using that service fails at
runtime with `[createInstance] ... depends on UNKNOWN service ...`, which
typechecking does not catch. Search for the decorator name and all injection sites
after removing a feature service. Observed with `ITerminalChatService` after
`terminalContrib/chat` was removed while `TerminalTabbedView` still injected it.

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
