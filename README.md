> [!WARNING]
> This project was (mostly) produced by LLM.

# code-oss-slim

[Code - OSS](https://github.com/microsoft/vscode) distribution without AI features.

![Code - OSS Slim on KDE Plasma](https://github.com/user-attachments/assets/b70b2233-d936-41a1-8a89-35db24627f76)

## What's removed

- Bundled Copilot, the Microsoft authentication extension, the Agent Host
  subsystem, the Agents Window/session UI, chat/MCP, inline chat, and related AI
  workbench entrypoints.
- The `vscode.chat`/`vscode.lm` extension API and AI-specific parts of bundled
  extensions.
- Product telemetry and experiment infrastructure, along with AI-only packaged
  dependencies.

The distribution uses Open VSX as its extension gallery and includes a small
`vsda` compatibility package for Microsoft extensions that only check VS Code
authenticity. See [Current State](docs/current-state.md) for the complete removal
surface and retained framework code.

## Documentation

- [Current State](docs/current-state.md): removal summary and retained areas.
- [Maintenance Workflow](docs/maintenance-workflow.md): local development and
  maintenance guide, including repository layout, overrides, and rebase handling.
- [Patch Categories](docs/patch-categories.md): feature-category layout and
  ownership rules.
- [Goals and Guidelines](docs/goals-and-guidelines.md): project scope and
  removal criteria.
- [Failure Modes](docs/failure-modes.md): known packaging and runtime issues.
