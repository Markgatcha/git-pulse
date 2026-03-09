# Architecture overview

`git-pulse` is intentionally split into small layers so the CLI, UI, and integrations stay replaceable.

## High-level structure

```text
                         +----------------------+
                         |   src/index.ts       |
                         | commander entrypoint |
                         +----------+-----------+
                                    |
          +-------------------------+-------------------------+
          |                         |                         |
          v                         v                         v
 +----------------+      +--------------------+      +-------------------+
 | commands/*     |      | ui/dashboard.ts    |      | utils/*           |
 | pulse/digest   |      | Ink mission control|      | config/format/log |
 | watch/config   |      +---------+----------+      +-------------------+
 | auth           |                |
 +--------+-------+                |
          |                        |
          +------------+-----------+
                       |
                       v
              +------------------+
              | normalized types |
              | src/types/index  |
              +---------+--------+
                        |
            +-----------+------------+
            |                        |
            v                        v
 +----------------------+   +----------------------+
 | src/api/github.ts    |   | src/api/openai.ts    |
 | GraphQL + REST       |   | digest generation    |
 | pagination + retries |   | gpt-4o + fallback    |
 +----------------------+   +----------------------+
```

## Data flow

```text
GitHub REST/GraphQL
        |
        v
  GitHubClient
        |
        +--> repositories
        +--> pull request queue
        +--> stale issues
        +--> workflow failures
        +--> repo events
        |
        v
  normalized domain models
        |
        +--> pulse summary
        +--> watch notifications
        +--> digest input
        +--> Ink dashboard props
```

## Why GraphQL + REST together?

GitHub data is unevenly distributed across APIs:

- **GraphQL** is ideal for repository snapshots, PR metadata, issue metadata, and rate-limit inspection.
- **REST** is ideal for repository event streams and workflow runs.

`git-pulse` combines both and normalizes them into a stable internal model so the rest of the app does not care where the data came from.

## Command responsibilities

### `pulse`

- collect repository state
- assemble an activity feed
- print a concise report or launch the dashboard

### `digest`

- gather the same core signals
- package them into a digest payload
- ask OpenAI for a markdown summary when available
- fall back to deterministic summary generation otherwise

### `watch`

- poll repeatedly
- compute a watch snapshot
- compare against the previous snapshot
- emit notifications only for new critical items

### `config`

- manage local settings
- keep runtime behavior consistent and explicit

### `auth`

- handle GitHub device flow
- provide PAT fallback
- persist verified credentials

## Burnout heuristic

The burnout score is deliberately heuristic and explainable. It blends:

- review load
- after-hours activity
- stale queue pressure
- repo context switching

This is meant to be a helpful operational nudge, not a productivity score.

## Testing strategy

```text
tests/api/github.test.ts      -> API aggregation and watch dedupe
tests/commands/digest.test.ts -> digest report formatting
tests/utils/format.test.ts    -> formatting edge cases
```

API tests use `msw` so the client can be exercised without live GitHub requests.

## Future extension points

- webhook ingestion service for push-based watch mode
- persisted trend storage for weekly digests
- shared team views across multiple developers
- richer output sinks beyond the terminal
