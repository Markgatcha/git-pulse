# Getting started with git-pulse

This guide gets you from zero to a working terminal mission-control setup.

## Prerequisites

- Node.js 18 or newer
- npm
- A GitHub account
- Optional: an OpenAI API key for AI-authored digests

## Install

### Global install

```bash
npm install -g git-pulse
```

### Local install in an existing workspace

```bash
npm install --save-dev git-pulse
npx git-pulse pulse
```

## Authenticate with GitHub

`git-pulse` supports two auth paths:

1. **GitHub device flow** — recommended for a polished developer experience
2. **Personal access token** — fastest fallback when you already have a token

### Option A: device flow

```bash
git-pulse auth login --client-id "$GIT_PULSE_GITHUB_CLIENT_ID"
```

The CLI will print:

- a verification URL
- a short user code

Open the URL, enter the code, approve access, and the CLI will store the resulting token in `~/.git-pulse/config.json`.

### Option B: personal access token

```bash
git-pulse auth login --with-token "$GITHUB_TOKEN"
```

Recommended PAT scopes:

- `repo`
- `read:org`
- `notifications`

## Configure watched repositories

If you want `git-pulse` to focus on a subset of repos, add them explicitly:

```bash
git-pulse config add-repo Markgatcha/git-pulse
git-pulse config add-repo github/docs
```

If no watched repos are configured, `git-pulse` will use the repositories it can discover through the authenticated account and filters.

## First run

### Generate a pulse summary

```bash
git-pulse pulse
```

### Launch the dashboard

```bash
git-pulse pulse --dashboard
```

Dashboard controls:

- `q` — quit
- `r` — refresh immediately
- `/` — filter repositories

### Generate a daily digest

```bash
git-pulse digest --days 1
```

If `openaiApiKey` is configured, `git-pulse` will request a summary from `gpt-4o`. If not, it will generate a deterministic markdown digest locally.

### Start watch mode

```bash
git-pulse watch --interval 300
```

This keeps a polling loop running and emits desktop notifications for:

- urgent review requests
- failing CI
- stale issues

## Check your config

```bash
git-pulse config show
git-pulse config path
```

## Next steps

- Review [configuration.md](configuration.md) for every supported option
- Explore the full [api-reference.md](api-reference.md)
- Read [architecture.md](architecture.md) if you plan to contribute
