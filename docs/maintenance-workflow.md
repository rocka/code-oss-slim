# Maintenance Workflow

This repository prepares a pinned upstream VS Code tree through zx scripts, patches,
source overrides, and product overlays.

## Repository Layout

```text
vscode/                # shallow submodule pinned by gitlink
patches/               # slim/removal patches, always git-apply'd
  A001-*.patch         # build/package graph
  B001-*.patch         # platform/runtime subsystem changes
  C001-*.patch         # chat framework core entrypoints
  D001-*.patch         # Copilot chat UX/onboarding affordances
  E001-*.patch         # other workbench integrations
features/              # product feature patches, applied by default
  0001-*.patch         # distribution default settings
  0002-*.patch         # workbench size customizations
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

Optional local product build, matching GitHub Actions packaging behavior for the
current host platform:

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

`SKIP_NPM_INSTALL=1` is only safe when `vscode/node_modules` already exists and
matches the prepared `package-lock.json`. Omit it when refreshing dependencies.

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
```

Use this area for intentional product behavior additions such as distribution
default settings or theme/UX capabilities. If a change is required to remove or
neutralize built-in AI code, keep it in `patches/` instead.

## Patch, Script, Overlay, Or Override

Choose the mechanism by how the target behaves across upstream releases.

- Use a `.patch` for edits to existing source/build code or small new source files.
  Keep a small new source file in the same patch that imports or registers it.

- Use `product-overlay.json` for `product.json` keys. It is a structured merge:
  set a key to override it, or use `null` to delete it.

- Use `fs.remove` in `scripts/prepare.mjs` for whole files or trees. Pair it with a
  patch that removes references to those files. Keep the deletion list path-only.

- Use `overrides/**` only for whole-file replacements of large, high-churn upstream
  files where a line patch would mostly be a large deletion. Current examples are
  `defaultAccount.ts` and `chatEntitlementService.ts`.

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

`distributionVersion` is derived by `scripts/sync-source.mjs`:

- The root `package.json` version is the distribution base version. For a formal
  release, tag the same commit as `<package.json version>`. Example:
  `package.json` version `1.129.0-slim.1` plus tag `1.129.0-slim.1` produces
  distribution version `1.129.0-slim.1`.
- Otherwise, CI artifacts are development builds named
  `<package.json version>.dev.g<shortSlimCommit>`. Example:
  `1.129.0-slim.1.dev.g68955d5`.

Packaged `product.json` is stamped with the `code-oss-slim` commit through
`BUILD_SOURCEVERSION`; the pinned upstream VS Code commit remains available as
the `source:sync` `commit` output.
