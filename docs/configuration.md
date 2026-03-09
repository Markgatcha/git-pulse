# Configuration reference

`git-pulse` stores configuration in:

```text
~/.git-pulse/config.json
```

The file is managed through the `conf` package, but the resulting format is plain JSON for easy inspection.

## Recommended commands

```bash
git-pulse config show
git-pulse config set pollingIntervalMs 300000
git-pulse config set openaiApiKey "$OPENAI_API_KEY"
git-pulse config add-repo Markgatcha/git-pulse
```

## Top-level configuration keys

| Key                    | Type                               | Default   | Description                                        |
| ---------------------- | ---------------------------------- | --------- | -------------------------------------------------- |
| `githubToken`          | string                             | unset     | GitHub personal access token or device-flow token  |
| `githubClientId`       | string                             | unset     | OAuth app client ID for GitHub device flow         |
| `githubUserLogin`      | string                             | unset     | Cached login from the most recent successful auth  |
| `openaiApiKey`         | string                             | unset     | OpenAI API key used for digest generation          |
| `watchedRepos`         | string[]                           | `[]`      | Repositories to prioritize, in `owner/name` format |
| `pollingIntervalMs`    | number                             | `300000`  | Watch-mode polling interval in milliseconds        |
| `activityLookbackDays` | number                             | `1`       | Default lookback window for pulse and watch mode   |
| `staleIssueDays`       | number                             | `7`       | Issue inactivity threshold                         |
| `defaultView`          | `summary \| dashboard`             | `summary` | Default pulse rendering mode                       |
| `theme`                | `system \| dark \| light`          | `system`  | Reserved for future TUI theme controls             |
| `logLevel`             | `silent \| error \| info \| debug` | `info`    | Log verbosity                                      |
| `authStrategy`         | `device \| pat`                    | unset     | Last successful GitHub auth strategy               |

## Notification settings

Nested under `notifications`:

| Key                             | Default | Meaning                                        |
| ------------------------------- | ------- | ---------------------------------------------- |
| `notifications.reviewRequested` | `true`  | Notify when PR attention events appear         |
| `notifications.ciFailures`      | `true`  | Notify on failing workflow runs                |
| `notifications.staleIssues`     | `true`  | Notify when stale issue thresholds are crossed |
| `notifications.stars`           | `true`  | Reserved for future growth notifications       |
| `notifications.forks`           | `true`  | Reserved for future growth notifications       |
| `notifications.mentions`        | `true`  | Reserved for mention-specific watch routing    |

## Dashboard settings

Nested under `dashboard`:

| Key                           | Default  | Meaning                               |
| ----------------------------- | -------- | ------------------------------------- |
| `dashboard.refreshIntervalMs` | `120000` | Background dashboard refresh interval |
| `dashboard.showBurnout`       | `true`   | Reserved for future toggleable panels |
| `dashboard.compactMode`       | `false`  | Reserved for future denser layouts    |

## Example config file

```json
{
  "githubToken": "ghp_exampletoken",
  "githubClientId": "Iv1.exampleclientid",
  "githubUserLogin": "markgatcha",
  "openaiApiKey": "sk-example",
  "watchedRepos": ["Markgatcha/git-pulse", "github/docs"],
  "pollingIntervalMs": 300000,
  "activityLookbackDays": 1,
  "staleIssueDays": 7,
  "defaultView": "dashboard",
  "theme": "system",
  "logLevel": "info",
  "authStrategy": "device",
  "notifications": {
    "reviewRequested": true,
    "ciFailures": true,
    "staleIssues": true,
    "stars": true,
    "forks": true,
    "mentions": true
  },
  "dashboard": {
    "refreshIntervalMs": 120000,
    "showBurnout": true,
    "compactMode": false
  }
}
```

## Common tasks

### Set an OpenAI API key

```bash
git-pulse config set openaiApiKey "$OPENAI_API_KEY"
```

### Change the default pulse view

```bash
git-pulse config set defaultView dashboard
```

### Reduce watch-mode polling frequency

```bash
git-pulse config set pollingIntervalMs 600000
```

### Reset a value to its default

```bash
git-pulse config unset pollingIntervalMs
```
