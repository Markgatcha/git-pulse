# Extended contributing guide

This document adds technical context to [CONTRIBUTING.md](../CONTRIBUTING.md).

## Design principles

When contributing to `git-pulse`, optimize for:

1. **Signal over noise** — the CLI should help developers decide what matters next
2. **Terminal-first usability** — short feedback loops and readable output win
3. **Explainable heuristics** — especially for urgency and burnout scoring
4. **Graceful degradation** — the tool should remain useful without OpenAI
5. **Operational honesty** — expose API failures clearly instead of hiding them

## Project layout

```text
src/
  api/         external integrations and normalization
  commands/    commander subcommands
  types/       shared domain models
  ui/          Ink dashboard and components
  utils/       config, formatting, logging
tests/         Jest + msw coverage
docs/          end-user and contributor docs
.github/       templates and automation
```

## Where to make changes

### Adding a new GitHub signal

Start in:

- `src/api/github.ts`
- `src/types/index.ts`

Then thread that signal through:

- `pulse`
- `digest`
- `watch`
- dashboard components if it deserves a live panel

### Changing digest output

Review:

- `src/api/openai.ts`
- `src/commands/digest.ts`
- `tests/commands/digest.test.ts`

### Changing dashboard behavior

Review:

- `src/ui/dashboard.ts`
- `src/ui/dashboard-runtime.tsx`
- `src/ui/components/*`

### Changing configuration behavior

Review:

- `src/utils/config.ts`
- `src/commands/config.ts`
- `docs/configuration.md`

## How to keep changes reviewable

- keep each PR focused on one logical concern
- prefer small refactors before large feature additions
- update types first when changing shared behavior
- add or update docs in the same PR
- include a clear testing story in the PR description

## Testing guidance

Use:

- unit-style tests for formatting and report rendering
- mocked integration tests for GitHub API aggregation

Avoid:

- brittle snapshot tests for large CLI output
- tests that rely on live GitHub data

## Documentation guidance

Good docs in this project are:

- task-oriented
- explicit about flags and defaults
- honest about current limitations
- written for busy developers, not framework experts

## Release model

The repository is set up for semantic-release. That means:

- commit messages matter
- release notes are generated from history
- changes merged to `main` can be published automatically

If you add user-visible behavior, make the commit message count.
