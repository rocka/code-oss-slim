# Maintenance Workflow

This repository prepares a pinned upstream VS Code tree through zx scripts, patches,
source overrides, and product overlays.

## Repository Layout

```text
vscode/                # shallow submodule pinned by gitlink
patches/               # slim/removal patches, always git-apply'd
  A000-*.patch         # patch-stack typecheck relaxation
  A001-*.patch         # build/package graph
  B001-*.patch         # platform/runtime subsystem changes
  C001-*.patch         # chat framework core entrypoints
  D001-*.patch         # Copilot chat UX/onboarding affordances
  E001-*.patch         # other workbench integrations
features/              # product feature patches, applied by default
  0001-*.patch         # distribution default settings
  0002-*.patch         # workbench size customizations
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
the prepared `package-lock.json`. Omit it when refreshing dependencies.

`postpack` is still required after build to match the workflow artifact. It removes
post-package payloads that only exist inside the final product, currently Chromium
locale packs except `en*` and `code-tunnel` when present.

Runtime launch check for a local artifact:

```bash
ELECTRON_ENABLE_LOGGING=1 "<app>/Contents/MacOS/Code - OSS Slim" --user-data-dir=/tmp/x --no-sandbox
```

Expected signal: `<user-data>/logs/*/window1/renderer.log` exists and includes
`Render performance baseline`.

## Slim Patch Layers

Patches under `patches/` are applied by `scripts/prepare.mjs` in filename order.
This patch set is the core slim/removal baseline.

- **A — build/package graph**: `build/**`, gulpfiles, `buildfile.ts`,
  `build/next`, `lib/extensions`, and `npm/dirs`. This layer decides what is
  compiled or packaged. It should not contain `src/` runtime changes.

  `A000` is the deliberate exception in this layer. It relaxes unused
  local/parameter diagnostics for the prepared upstream tree so slim deletions do
  not force broad mechanical import and argument churn. Keep it limited to
  patch-stack typecheck maintenance, such as obsolete `@ts-expect-error` cleanup;
  do not use it as a home for runtime behavior changes.

- **B — platform/runtime subsystems**: `src/vs/platform/**`, `src/vs/code/**`,
  and `src/vs/workbench/*.main.ts`. Use this layer for main process, window,
  bootstrap, server, and broad runtime subsystem wiring.

- **C — chat framework core**: high-fanout chat/session registrations and shared
  chat framework entrypoints. Keep this layer small because upstream chat wiring
  changes frequently.

- **D — Copilot chat UX**: Copilot chat affordances, onboarding, quota/setup
  prompts, and welcome surfaces. This layer should not contain platform runtime
  changes.

- **E — other workbench integrations**: AI affordances surfaced through existing
  non-chat workbench features such as SCM, terminal, command center, debug, and
  browser integrations.

For a new change, name it by the deepest layer it touches. Keep each modified
upstream file in one patch where practical; this keeps patches mostly
order-independent and avoids hidden dependencies between patch files.

Patch files are stored as minimal unified diffs. Keep only file paths
(`---`/`+++`), hunk headers (`@@`), and hunk lines. Do not keep Git extended
headers such as `diff --git`, `index <blob>..<blob>`, or ordinary
`new file mode 100644`; those blob IDs churn whenever the upstream baseline or
patch context changes, and `scripts/prepare.mjs` applies patches with plain
`git apply` rather than `--index`.

Generate or refresh patches through the repository scripts instead of redirecting
raw `git diff` output:

```bash
npm run patch:export -- --output patches/A001-build-config-remove-ai.patch -- build/buildfile.ts build/gulpfile.reh.ts
npm run patch:normalize
npm run patch:check
```

`patch:export` reads from `VSCODE_SOURCE` or `vscode`, supports `--cached` for
staged changes, and writes the clean format directly. `patch:normalize` rewrites
existing `patches/*.patch` and `features/*.patch` into the same format. The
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
features/0002-add-size-customizations.patch
features/0003-add-open-vsx-signature-verification.patch
features/0004-add-vsda-mock-distro-npm.patch
```

Use this area for intentional product behavior additions such as distribution
default settings or theme/UX capabilities. If a change is required to remove or
neutralize built-in AI code, keep it in `patches/` instead.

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

`features/0004-add-vsda-mock-distro-npm.patch` injects a small local `vsda`
package through upstream's `.build/distro/npm` mechanism. This avoids changing the
upstream root `package.json` or `package-lock.json` while still letting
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

- Use `overrides/**` only for whole-file replacements of large, high-churn upstream
  files where a line patch would mostly be a large deletion. Current examples are
  `defaultAccount.ts`, `chatEntitlementService.ts`, the workbench telemetry
  services, and the workbench assignment service.

- Use `scripts/postpack.mjs` for files that exist only after packaging, such as
  Chromium locale packs or optional bundled binaries.

## Rebase Workflow

Update the `vscode` submodule gitlink to the target upstream commit. To fetch a
single upstream tag into the local submodule checkout with shallow history:

```bash
git -C vscode fetch --depth=1 origin tag <tag_name>
git -C vscode switch --detach <tag_name>
git add vscode
```

The `origin tag <tag_name>` form fetches the remote tag into a same-named local tag
without spelling out `refs/tag/<tag_name>:refs/tag/<tag_name>`.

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
regenerate the affected patch. `A001`, `B001`, `C001`, and `D001` are currently the
most churn-prone layers.

Patchset maintainability is measured by rebase cost against the pinned release and
nearby patch releases, not by supporting arbitrary historical or future upstream
revisions.

- Current pinned release and same-minor patch releases should usually apply with
  low rebase cost.
- Previous minor releases and upstream `main` are probes, not compatibility targets.
- Failures in A/C/core-chat patches are expected when the upstream subsystem is
  actively changing.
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
- `push` to `master`: full platform matrix.
- `pull_request` to `master`: full platform matrix.
- Daily cron: check current upstream release behavior.

Artifact names follow:

```text
Code-OSS-Slim-<distributionVersion>-<platform>-<arch>
```

`distributionVersion` is derived by `scripts/sync-source.mjs`: tagged releases use
the root `package.json` version, while untagged development builds append
`.dev.g<shortSlimCommit>`. Packaged `product.json` is stamped with the
`code-oss-slim` commit through `BUILD_SOURCEVERSION`; the pinned upstream VS Code
commit remains available as the `source:sync` `commit` output.
