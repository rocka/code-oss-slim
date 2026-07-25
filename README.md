> [!WARNING]
> This project was (mostly) produced by LLM.

# code-oss-slim

Code - OSS distribution maintained as patches, source overrides, product overlays, and
[`zx`](https://github.com/google/zx) scripts against a pinned upstream submodule.

The patch set removes bundled Copilot and adjacent built-in AI implementations while
keeping public extension API shape where core services depend on it.

Current baseline: `microsoft/vscode` `1.130.0`, pinned by the `vscode` submodule.

Measured size for the current linux-x64 artifact, tar-extracted: stock `915 MiB`,
slim `~450 MiB`. Treat this as a point-in-time measurement.

## Changes

- Removes bundled Copilot, Microsoft auth extension, agent-host provider runtimes,
  Copilot setup/onboarding, quota/entitlement network logic, and visible Copilot/AI
  workbench entrypoints.
- Removes selected packaged payloads and dependencies such as `@github/copilot`,
  `@vscode/sandbox-runtime`, `@vscode/copilot-api`, `@anthropic-ai/*`,
  `@microsoft/mxc-sdk`, and `extensions/mermaid-markdown-features`.
- Keeps generic chat/language-model/MCP framework shape where it is tied to public
  extension APIs or non-AI workbench services.
- Uses Open VSX as the extension gallery, with Open VSX signature verification
  derived from the configured product gallery endpoint.
- Provides a small `vsda` compatibility package so Microsoft extensions that only
  check VS Code authenticity can run in this OSS distribution.

## Local Flow

Local work focuses on preparing and validating the patch set:

```sh
npm ci
npm run source:sync
npm run source:prepare
```

Product feature patches under `features/` are applied by default. To prepare only
the slim/removal baseline, run `npm run source:prepare -- --no-features`.

Local work usually stops after `source:prepare`. Full platform builds run in GitHub
Actions.

## Documentation

- [Goals and Guidelines](docs/goals-and-guidelines.md): project scope, public API
  boundary, removal criteria, and local/CI boundary.
- [Current State](docs/current-state.md): current removals, retained framework code,
  sandbox runtime status, and deferred areas.
- [Maintenance Workflow](docs/maintenance-workflow.md): repository layout, prepare
  flow, patch layers, patch/script/overlay decisions, rebase workflow, and artifact
  handling.
- [Failure Modes](docs/failure-modes.md): packaging, runtime, upstream, CI, cache, and
  product-shape issues already observed.
