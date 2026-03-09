/**
 * Pulse command for fetching and rendering a live GitHub activity overview.
 */

import type { Command } from 'commander';

import { GitHubClient } from '../api/github.js';
import type { PulseData } from '../types/index.js';
import { renderDashboard } from '../ui/dashboard.js';
import { loadConfig } from '../utils/config.js';
import {
  formatBurnoutLabel,
  formatCheckStatus,
  formatRelativeTime,
  truncateText,
} from '../utils/format.js';

interface PulseCommandOptions {
  readonly repo?: string[];
  readonly limit?: number;
  readonly includeArchived?: boolean;
  readonly dashboard?: boolean;
  readonly interval?: number;
  readonly json?: boolean;
}

/**
 * Registers the `pulse` command.
 *
 * @param program Root commander program instance.
 * @returns The same program instance for fluent composition.
 */
export function registerPulseCommand(program: Command): Command {
  program
    .command('pulse')
    .description('Fetch a real-time GitHub activity pulse across your repositories')
    .option('-r, --repo <repo...>', 'Limit to specific repositories in owner/name format')
    .option('-l, --limit <number>', 'Limit the number of repositories included', parseInteger)
    .option('--include-archived', 'Include archived repositories in the pulse')
    .option('--dashboard', 'Render the live Ink mission-control dashboard')
    .option('--interval <seconds>', 'Dashboard refresh interval in seconds', parseInteger)
    .option('--json', 'Emit raw JSON')
    .action(async (options: PulseCommandOptions) => {
      const config = loadConfig();
      if (!config.githubToken) {
        throw new Error(
          'GitHub token missing. Run `git-pulse auth login` or `git-pulse config set githubToken <token>` first.',
        );
      }

      const query = {
        watchedRepos: options.repo?.length ? options.repo : config.watchedRepos,
        limit: options.limit,
        includeArchived: options.includeArchived,
        sinceDays: config.activityLookbackDays,
        staleIssueDays: config.staleIssueDays,
      };
      const client = new GitHubClient({ token: config.githubToken });
      const pulse = await client.getPulseData(query);

      if (options.json) {
        console.log(JSON.stringify(pulse, null, 2));
        return;
      }

      const shouldRenderDashboard =
        Boolean(options.dashboard) ||
        (config.defaultView === 'dashboard' && process.stdout.isTTY && !options.json);

      if (shouldRenderDashboard && process.stdout.isTTY) {
        await renderDashboard({
          initialData: pulse,
          refreshIntervalMs:
            (options.interval ?? Math.floor(config.dashboard.refreshIntervalMs / 1000)) * 1000,
          fetcher: async () => client.getPulseData(query),
        });
        return;
      }

      console.log(buildPulseReport(pulse));
    });

  return program;
}

/**
 * Builds a plain-text summary report for the `pulse` command.
 *
 * @param data Pulse data returned by the GitHub client.
 * @returns A formatted terminal report.
 */
export function buildPulseReport(data: PulseData): string {
  const repoLines = data.repositories
    .slice(0, 6)
    .map(
      (repository) =>
        `- ${repository.fullName}: ${repository.openPullRequests} open PRs, ${repository.openIssues} open issues, last activity ${repository.lastActivityAt ? formatRelativeTime(repository.lastActivityAt) : 'n/a'}`,
    );
  const prLines = data.prQueue
    .slice(0, 5)
    .map(
      (pullRequest) =>
        `- ${pullRequest.repo}#${pullRequest.number}: ${truncateText(pullRequest.title, 60)} (${pullRequest.reviewDecision}, ${formatCheckStatus(pullRequest.checkStatus)})`,
    );
  const failureLines = data.ciFailures
    .slice(0, 5)
    .map(
      (failure) =>
        `- ${failure.repo}: ${failure.workflowName} failed on ${failure.branch} (${failure.commitMessage})`,
    );

  return [
    `git-pulse for @${data.viewer.login}`,
    data.summary,
    `Burnout watch: ${formatBurnoutLabel(data.burnout)}`,
    '',
    'Top repositories',
    ...(repoLines.length > 0 ? repoLines : ['- No repositories matched the current filter.']),
    '',
    'PR queue',
    ...(prLines.length > 0 ? prLines : ['- No urgent pull requests found.']),
    '',
    'CI failures',
    ...(failureLines.length > 0 ? failureLines : ['- No failing workflows detected.']),
  ].join('\n');
}

function parseInteger(value: string): number {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Expected a positive integer, received "${value}".`);
  }

  return parsed;
}
