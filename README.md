# git-pulse

[![npm version](https://img.shields.io/npm/v/git-pulse?logo=npm&color=cb3837)](https://www.npmjs.com/package/git-pulse)
[![License](https://img.shields.io/github/license/Markgatcha/git-pulse?color=informational)](./LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/Markgatcha/git-pulse/ci.yml?branch=main&label=ci&logo=githubactions)](https://github.com/Markgatcha/git-pulse/actions/workflows/ci.yml)
[![Contributors](https://img.shields.io/github/contributors/Markgatcha/git-pulse?color=success)](https://github.com/Markgatcha/git-pulse/graphs/contributors)

> Real-time AI-powered GitHub activity intelligence for developers who juggle multiple repositories, review queues, failing CI, and notification overload from the terminal.

![git-pulse terminal preview](docs/assets/git-pulse-terminal-demo.svg)

## Why git-pulse?

GitHub gives you notifications. `git-pulse` gives you **clarity**.

It pulls the signal you actually need into a terminal-native mission control:

- live repository health across your active repos
- urgent pull requests sorted by review pressure
- stale issues before they quietly rot
- failing workflows before they derail the next hour
- daily AI summaries that tell you what matters most
- burnout heuristics so you can spot overload early

If you manage multiple orgs, contribute to open source, or live in your shell all day, `git-pulse` is built for you.

## Highlights

- **Terminal mission control** — launch a rich Ink dashboard with repo cards, PR urgency, activity feed, and burnout scoring.
- **Action-first pulse view** — surface review requests, stale backlog, CI risk, stars, forks, and contributor motion in one command.
- **AI daily digest** — generate a concise GitHub briefing with OpenAI `gpt-4o`, with a deterministic fallback when no API key is configured.
- **Polling-first watch mode** — keep a lightweight watcher running locally and receive desktop notifications for critical events.
- **Cross-platform config** — store GitHub and OpenAI credentials safely in `~/.git-pulse/config.json` using `conf`.
- **Contributor-friendly foundation** — strict TypeScript, Jest + msw, GitHub Actions CI, semantic-release, and clear docs out of the box.

## Quick install

### Global install

```bash
npm install -g git-pulse
```

### Local run with npx

```bash
npx git-pulse pulse
```

### Authenticate

Device flow with a GitHub OAuth app client ID:

```bash
git-pulse auth login --client-id "$GIT_PULSE_GITHUB_CLIENT_ID"
```

Personal access token fallback:

```bash
git-pulse auth login --with-token "$GITHUB_TOKEN"
```

### Configure watched repositories

```bash
git-pulse config add-repo Markgatcha/git-pulse
git-pulse config add-repo github/docs
git-pulse config show
```

## First look

### Launch the live dashboard

```bash
git-pulse pulse --dashboard
```

### Generate a daily digest

```bash
git-pulse digest --days 1
```

### Keep a watcher running

```bash
git-pulse watch --interval 180
```

### Emit JSON for scripts

```bash
git-pulse pulse --json > pulse.json
```

## Example workflows

### 1. Morning triage

```bash
git-pulse digest --days 1
git-pulse pulse
```

### 2. Review sprint

```bash
git-pulse config add-repo your-org/platform-api
git-pulse config add-repo your-org/platform-web
git-pulse pulse --dashboard
```

### 3. Passive monitoring during focused work

```bash
git-pulse watch --interval 300
```

## Command surface

| Command            | What it does                                                                            |
| ------------------ | --------------------------------------------------------------------------------------- |
| `git-pulse pulse`  | Live operational overview across the selected repositories                              |
| `git-pulse digest` | AI-assisted daily summary of reviews, stale work, CI failures, growth, and contributors |
| `git-pulse watch`  | Long-running polling watcher with desktop notifications                                 |
| `git-pulse config` | View and manage tokens, watched repos, and preferences                                  |
| `git-pulse auth`   | GitHub device-flow auth with PAT fallback                                               |

See the full command reference in [docs/api-reference.md](docs/api-reference.md).

## Configuration

`git-pulse` stores settings in:

```text
~/.git-pulse/config.json
```

Key settings include:

- `githubToken`
- `githubClientId`
- `openaiApiKey`
- `watchedRepos`
- `pollingIntervalMs`
- `activityLookbackDays`
- `staleIssueDays`
- `notifications.*`
- `dashboard.*`

Read the full guide in [docs/configuration.md](docs/configuration.md).

## Architecture at a glance

```text
GitHub GraphQL + REST
          |
          v
   src/api/github.ts  ---> normalized domain models
          |                           |
          |                           +--> pulse / digest / watch commands
          |                           +--> Ink dashboard components
          v
   src/api/openai.ts ---> markdown digest generation
```

More detail: [docs/architecture.md](docs/architecture.md)

## Documentation

- [Getting started](docs/getting-started.md)
- [Configuration reference](docs/configuration.md)
- [CLI API reference](docs/api-reference.md)
- [Architecture overview](docs/architecture.md)
- [Extended contributing guide](docs/contributing-guide.md)

## Roadmap

- [x] Terminal-first GitHub pulse view
- [x] AI digest with graceful fallback
- [x] Polling-based desktop notifications
- [x] Ink mission-control dashboard
- [x] Semantic-release automation
- [ ] Slack / Teams digest sinks
- [ ] Shared team dashboards
- [ ] Webhook ingestion service
- [ ] Historical trend storage and weekly reporting

## Contributing

Contributions are welcome — especially from first-time open-source contributors who want to work on a serious CLI codebase with clear guardrails.

Start here:

1. Read [CONTRIBUTING.md](CONTRIBUTING.md)
2. Review [docs/contributing-guide.md](docs/contributing-guide.md)
3. Pick a good first issue or propose a new idea

We use Conventional Commits, Jest + msw for tests, strict TypeScript, and GitHub Actions CI.

## Security and secrets

- Never commit personal access tokens or OpenAI API keys.
- Prefer `git-pulse auth login` over hardcoding tokens into scripts.
- Use repository or org secrets for CI publishing and release automation.

## License

Released under the [MIT License](LICENSE).
