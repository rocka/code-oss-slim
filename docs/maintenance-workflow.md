# Maintenance Workflow

This repository prepares a pinned upstream VS Code tree through zx scripts, patches,
source overrides, and product overlays.

Related: [Current State](current-state.md), [Patch Categories](patch-categories.md),
[Goals and Guidelines](goals-and-guidelines.md), [Failure Modes](failure-modes.md),
and the [project README](../README.md).

## Repository Layout

```text
vscode/                # shallow submodule pinned by gitlink
patches/               # slim/removal patches, always git-apply'd
  agent-host/          # removed feature categories
  agents-window/
  chat/
  copilot/
  shared-entrypoints/  # shared files spanning multiple feature domains
  ...                  # see docs/patch-categories.md
features/              # product feature patches, applied by default
  0001-*.patch         # distribution default settings
  0002-*.patch         # control corner-radius size customizations
  0003-*.patch         # Open VSX signature verification
  0004-*.patch         # VSDA compatibility package for selected Microsoft extensions
product-overlay.json   # product.json key overlay
overrides/             # whole-file source replacements copied during prepare
scripts/*.mjs          # zx scripts: source:sync, source:prepare, build, postpack, audit
```

## Local Prepare Flow

```bash
npm ci
npm run source:sync
npm run source:prepare
```

Product feature patches are applied after the slim patch set by default. To
prepare only the slim/removal baseline:

```bash
npm run source:prepare -- --no-features
```

Useful environment variables:

- `VSCODE_UPSTREAM_TAG`: upstream tag passed to `npm run source:sync`.
- `VSCODE_SOURCE`: alternate prepared source directory passed to
  `npm run source:prepare`; defaults to `vscode`.

## Local Build Notes

After `source:prepare`, a local `darwin-arm64` package build needs the normal
install lifecycle so native modules are compiled (do not pass
`--ignore-scripts`), then `node build/azure-pipelines/distro/mixin-npm.ts`,
`node build/npm/electronTypes.ts`, `pnpm run gulp core-ci`, and finally
`CI=1 pnpm run gulp vscode-darwin-arm64-min-ci`. `CI=1` strips source maps so
local sizes match CI artifacts. The slim patches also remove the agent-host
readiness kind from Node compile-cache generation and accept the Node 24.22.3
cache-tag suffix.

The current baseline has been validated with `source:prepare`, the client
TypeScript check, `build/next/index.ts transpile --out out-build --exclude-tests`,
and a local `darwin-arm64` `vscode-darwin-arm64-min-ci` package build.

Local server packages for Dev Containers can be built with:

```sh
npm run build:reh -- linux arm64
```

Optional local product verification, matching the GitHub Actions packaging
pipeline for the current host platform:

```bash
CI=1 SKIP_NPM_INSTALL=1 npm run build:product -- darwin arm64
npm run postpack -- "VSCode-darwin-arm64/Code - OSS Slim.app"
VSCODE_ARCH=arm64 npm run audit -- "VSCode-darwin-arm64/Code - OSS Slim.app"
```

`CI=1` is important. VS Code's packaging task uses CI-like environment variables
(`CI`, `BUILD_ARTIFACTSTAGINGDIRECTORY`, or `GITHUB_WORKSPACE`) to strip packaged
`*.js.map` and `*.css.map` files from `out`, extensions, and production
dependencies. Without it, a local macOS `.app` can be much larger than the GitHub
Actions artifact even when the source and patches are identical.

Use `SKIP_NPM_INSTALL=1` only when `vscode/node_modules` already exists and matches
the prepared `pnpm-lock.yaml`. Omit it when refreshing dependencies.

`postpack` is still required after build to match the workflow artifact. It removes
post-package payloads that only exist inside the final product, currently Chromium
locale packs except `en*` and `code-tunnel` when present.

Runtime launch check for a local artifact:

```bash
ELECTRON_ENABLE_LOGGING=1 "<app>/Contents/MacOS/Code - OSS Slim" --user-data-dir=/tmp/x --no-sandbox
```

Expected signal: `<user-data>/logs/*/window1/renderer.log` exists and includes
`Render performance baseline`.

## Slim Patch Categories

Patches under `patches/` are collected recursively by `scripts/prepare.mjs` and
applied in relative-path order. This patch set is the core slim/removal baseline.
Top-level directories identify the removed feature domain; the directory path is
the classification and there is no separate manifest.

The feature categories are `agent-host`, `agents-window`, `chat`, `copilot`,
`inline-completions`, `voice-dictation`, `terminal-ai`, `extension-api`,
`bundled-extensions`, and `workbench-ai`. `build` holds shared build/package and
typecheck maintenance; feature-specific build changes stay with their feature
(for example `agent-host/001-remove-build`). `telemetry` holds the removed
product-telemetry runtime. See
[Patch Categories](patch-categories.md) for the category scopes.

`shared-entrypoints` is the one intentional cross-feature category. It is limited
to shared registration, assembly, or protocol files whose removals in the same
file span multiple feature domains, such as `workbench.common.main.ts` or
`extHost.protocol.ts`. It is not a catch-all: tests, fixtures, docs, and
feature-owned files stay with their owning feature, and a shared file whose patch
only removes one feature belongs in that feature category. Do not add `misc`,
`cleanup`, or `leftovers` categories.

For a new change, choose the category by the feature being removed. Keep each
modified upstream file in exactly one patch across the whole `patches/` tree. If
one patch mixes shared-entrypoint files and feature-owned files, split it by file
ownership. Since no file is owned by two patches, application order is not a
semantic dependency; the numeric filename prefix only keeps the directory
deterministic and readable.

Two cleanup rules follow from the same ownership model. Do not keep patch hunks
for a file that `overrides/` replaces wholesale: those hunks have no effect
after prepare. Also remove both sides of a hunk pair that cancels itself out
(for example a removal that a later patch adds back) instead of preserving the
rollback in the series.

Patch files are stored as minimal unified diffs. Keep only file paths
(`---`/`+++`), hunk headers (`@@`), and hunk lines. Do not keep Git extended
headers such as `diff --git`, `index <blob>..<blob>`, or ordinary
`new file mode 100644`; those blob IDs churn whenever the upstream baseline or
patch context changes, and `scripts/prepare.mjs` applies patches with plain
`git apply` rather than `--index`.

Generate or refresh patches through the repository scripts instead of redirecting
raw `git diff` output:

```bash
npm run patch:export -- --output patches/build/002-build-config-remove-ai.patch -- build/gulpfile.vscode.ts build/lib/extensions.ts
npm run patch:normalize
npm run patch:check
```

`patch:export` reads from `VSCODE_SOURCE` or `vscode`, supports `--cached` for
staged changes, and writes the clean format directly. `patch:normalize` rewrites
existing `patches/**/*.patch` and `features/*.patch` into the same format. The
normalizer refuses binary patches, renames/copies, or non-`100644` mode metadata,
because those cases carry semantics that cannot be represented by the minimal
format without a different maintenance mechanism.

## Feature Patch Set

Patches under `features/` are product features, not part of the core slim/removal
baseline. They are applied after all `patches/` entries by default. Use
`npm run source:prepare -- --no-features` when you need to validate only the
slim/removal baseline.

Name feature patches with four-digit patchset numbers, similar to `git
format-patch` output:

```text
features/0001-add-slim-defaults-contribution.patch
features/0002-add-control-size-customizations.patch
features/0003-add-open-vsx-signature-verification.patch
features/0004-add-vsda-mock-distro-npm.patch
features/0005-add-gallery-latest-url-template.patch
```

Use this area for intentional product behavior additions such as distribution
default settings or theme/UX capabilities. If a change is required to remove or
neutralize built-in AI code, keep it in `patches/` instead.

The new `0002` restores control corner-radius customization on top of the
1.151.1 `workbench.sizeCustomizations` / `ISizeService` mechanism. It exposes
`cornerRadius.small`, `cornerRadius.editorSelection`, and
`cornerRadius.listRow` as bounded integer customizations and wires the affected
button, input, editor-selection, list-row, and SCM rules to the generated size
variables. The old theme-scoped implementation remains retired.

`features/0003-add-open-vsx-signature-verification.patch` adds a small delegation
from the upstream extension signature service to a standalone Open VSX verifier.
The signature archive shape chooses the verifier: `.signature.sig` uses the Open
VSX verifier, while `.signature.p7s` continues to use the Microsoft/vsce-sign
path. Because real Open VSX sigzip archives can include an empty `.signature.p7s`
compatibility marker, `.signature.sig` must take precedence when both entries
exist. Open VSX public-key resolution still derives the registry base URL from an
OpenVSX-compatible `extensionsGallery.serviceUrl`, which keeps self-hosted
OpenVSX-compatible registries possible without hard-coding `open-vsx.org`. The
Open VSX path uses local Node crypto and existing VS Code request/zip helpers; it
intentionally does not add `node-ovsx-sign`, `@vscode/vsce`, or
`@vscode/vsce-sign` as dependencies.

`features/0005-add-gallery-latest-url-template.patch` teaches the extension
gallery manifest to honor `extensionsGallery.latestUrlTemplate` from product
configuration, falling back to the upstream
`{serviceUrl}/vscode/{publisher}/{name}/latest` template when the field is
absent. This keeps OpenVSX-compatible registries from having to provide the
official `open-vsx.org` compatibility rewrite for latest extension metadata.

`features/0004-add-vsda-mock-distro-npm.patch` injects a small local `vsda`
package through upstream's `.build/distro/npm` mechanism. This avoids changing the
upstream root `package.json` or `pnpm-lock.yaml` while still letting
`build/npm/dirs.ts`, `npm install`, `getProductionDependencies`, and
`mixin-npm.ts` treat the package as a normal distribution dependency. Product and
REH build scripts run `node build/azure-pipelines/distro/mixin-npm.ts` after
install so the package is copied into the target `node_modules` trees before gulp
computes production dependencies.

The mock is pure CommonJS and intentionally minimal. It is loaded through the
normal Electron/Node module resolver, so it can stay inside `node_modules.asar`.
Do not keep `node_modules/vsda/**` in the ASAR duplicate list for this product:
that upstream exception is useful for the real private package shape, but it adds
an unnecessary loose copy for this JS-only compatibility package.

## Patch, Script, Overlay, Or Override

Choose the mechanism by how the target behaves across upstream releases.

- Use a `.patch` for edits to existing source/build code or small new source files.
  Keep a small new source file in the same patch that imports or registers it.

- Use `product-overlay.json` for `product.json` keys. It is a structured merge:
  set a key to override it, or use `null` to delete it.

- Use `fs.remove` in `scripts/prepare.mjs` for whole files or trees. Pair it with a
  patch that removes references to those files. Keep the deletion list path-only.
  Do not encode large implementation removals as patch hunks when the same result
  can be expressed as a whole-file or whole-directory removal.

  If a file exists only to serve the removed feature, delete the whole file and
  remove its import/registration from the remaining owner instead of patching
  it line by line. This is preferred over an override because it removes the
  file from the maintenance surface entirely. Do the same for tests and
  component fixtures when the behavior they cover is out of scope (for example
  the removed session window); do not keep editing shared test files to preserve
  coverage for behavior the slim product no longer keeps.

- Use `overrides/**` for whole-file replacements of large, high-churn upstream
  files where a line patch would mostly be a large deletion. Current overrides
  are the no-op telemetry and assignment service implementations. `overrides/`
  mirrors the upstream relative paths because `prepare.mjs` copies each file
  directly into place; it is not organized by feature category.

  A removed upstream file that is replaced by a small no-op stub should be kept
  out of `removedPaths` and replaced from `overrides/`; the override target must
  still exist after removals. Narrow a directory removal to its remaining files
  when one file in that directory needs to survive as an override target. Do
  not add a patch hunk that recreates a whole stub file.

- Use `trimPackageDependencies` in `scripts/prepare.mjs` for dependency-only
  removals. It updates the root, remote, and remote/web manifests and the
  matching pnpm importer entries. Orphan package/snapshot records are left for
  the next `pnpm install --no-frozen-lockfile` to prune.
  Move test/build-only root dependencies to devDependencies instead of leaving
  them in the packaged dependency graph, and drop a dependency whose only
  consumer was deleted.

- Use `scripts/postpack.mjs` for files that exist only after packaging, such as
  Chromium locale packs or optional bundled binaries.

## Rebase Workflow

Update the `vscode` submodule gitlink to the target upstream commit. To fetch a
single upstream tag into the local submodule checkout with shallow history:

```bash
git -C vscode fetch --depth=1 origin tag 1.129.1
git -C vscode checkout --detach 1.129.1
git add vscode
```

The `origin tag <tag>` form fetches the remote tag into a same-named local tag
without spelling out `refs/tags/<tag>:refs/tags/<tag>`.
If you need to avoid tag auto-follow entirely, use the explicit refspec form:
`git -C vscode fetch --depth=1 --no-tags origin refs/tags/1.129.1:refs/tags/1.129.1`.

Then run:

```bash
npm run source:sync
npm run source:prepare
```

The upstream source is pinned by the `vscode` submodule gitlink. The upstream tag is
derived from that commit with `git describe --tags --exact-match` when available.
There is no separate upstream manifest file.

The root `package.json` version records the formal slim release line, normally using
`<upstreamVersion>-slim.<n>`. Temporary local or `workflow_dispatch` builds may point at
another upstream tag; those builds are development artifacts unless the current
`code-oss-slim` commit is tagged with the exact `package.json` version.

If a patch fails, fix the conflict against the pinned submodule checkout and
regenerate the affected patch. `agent-host`, `agents-window`, `workbench-ai`, and
`shared-entrypoints` are currently the most churn-prone categories.

Patchset maintainability is measured by rebase cost against the pinned release and
nearby patch releases, not by supporting arbitrary historical or future upstream
revisions.

- Current pinned release and same-minor patch releases should usually apply with
  low rebase cost.
- Previous minor releases and upstream `main` are probes, not compatibility targets.
- Failures in agent-host, agents-window, workbench-ai, and shared-entrypoints
  patches are expected when the upstream subsystem is actively changing.
- Shared high-churn framework files should stay close to upstream unless they are
  concrete Copilot or agent-host implementation.

## CI And Artifacts

`.github/workflows/build.yml` runs the prepare/build/postpack/audit pipeline on
GitHub-hosted runners for:

- `darwin-arm64`
- `darwin-x64`
- `linux-x64`
- `linux-arm64`
- `win32-x64`
- `win32-arm64`

Workflow triggers:

- `workflow_dispatch`: manual run with optional upstream tag input.
- `push` to `master` and `*-slim.*` tags: full platform matrix.
- `pull_request` to `master`: full platform matrix.

The workflow installs target dependencies with pnpm and does not use the old
`node_modules` cache steps. Artifact names follow:

```text
Code-OSS-Slim-<distributionVersion>-<platform>-<arch>
```

`distributionVersion` is derived by `scripts/sync-source.mjs`: tagged releases use
the root `package.json` version, while untagged development builds append
`.dev.g<shortSlimCommit>`. Packaged `product.json` is stamped with the
`code-oss-slim` commit through `BUILD_SOURCEVERSION`; the pinned upstream VS Code
commit remains available as the `source:sync` `commit` output.
