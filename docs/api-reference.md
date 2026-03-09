# CLI API reference

## `git-pulse pulse`

Fetch a real-time operational view across the selected repositories.

### Usage

```bash
git-pulse pulse [options]
```

### Options

| Flag                   | Description                                              |
| ---------------------- | -------------------------------------------------------- |
| `-r, --repo <repo...>` | Limit the pulse to one or more `owner/name` repositories |
| `-l, --limit <number>` | Limit the number of repositories included                |
| `--include-archived`   | Include archived repositories                            |
| `--dashboard`          | Launch the interactive Ink dashboard                     |
| `--interval <seconds>` | Dashboard refresh interval in seconds                    |
| `--json`               | Emit raw JSON                                            |

### Output

- summary mode: human-readable operational report
- dashboard mode: live TUI
- JSON mode: structured data for scripts and pipelines

## `git-pulse digest`

Generate an AI-assisted or deterministic daily GitHub summary.

### Usage

```bash
git-pulse digest [options]
```

### Options

| Flag                   | Description                                               |
| ---------------------- | --------------------------------------------------------- |
| `-r, --repo <repo...>` | Limit the digest to one or more `owner/name` repositories |
| `-d, --days <number>`  | Number of days to summarize                               |
| `--json`               | Emit JSON including raw digest data and rendered summary  |

### Output

Markdown that includes:

- generated metadata
- source marker (`OpenAI gpt-4o` or deterministic fallback)
- AI or deterministic summary content

## `git-pulse watch`

Run a polling loop that emits terminal updates and desktop notifications for critical events.

### Usage

```bash
git-pulse watch [options]
```

### Options

| Flag                       | Description                                   |
| -------------------------- | --------------------------------------------- |
| `-r, --repo <repo...>`     | Limit the watcher to one or more repositories |
| `-i, --interval <seconds>` | Polling interval in seconds                   |
| `--once`                   | Run a single polling cycle and exit           |

### Current implementation notes

- v0.1.0 is polling-first
- event processing is structured so webhook ingestion can be added later
- desktop notifications currently focus on:
  - urgent PR review events
  - failing workflow runs
  - stale issues

## `git-pulse config`

Manage `git-pulse` configuration.

### Usage

```bash
git-pulse config
git-pulse config show --json
git-pulse config path
git-pulse config set <key> <value>
git-pulse config unset <key>
git-pulse config add-repo <owner/name>
git-pulse config remove-repo <owner/name>
```

### Supported `set` / `unset` keys

- `githubToken`
- `githubClientId`
- `openaiApiKey`
- `pollingIntervalMs`
- `activityLookbackDays`
- `staleIssueDays`
- `defaultView`
- `theme`
- `logLevel`
- `notifications.reviewRequested`
- `notifications.ciFailures`
- `notifications.staleIssues`
- `notifications.stars`
- `notifications.forks`
- `notifications.mentions`
- `dashboard.refreshIntervalMs`
- `dashboard.showBurnout`
- `dashboard.compactMode`

## `git-pulse auth`

Authenticate with GitHub.

### Usage

```bash
git-pulse auth login --client-id <oauth-client-id>
git-pulse auth login --with-token <github-token>
git-pulse auth status
git-pulse auth logout
```

### Notes

- `login --client-id` uses GitHub device flow
- `login --with-token` is the recommended fallback for local experimentation
- `status` prints the current auth mode and cached login
- `logout` removes stored GitHub credentials
