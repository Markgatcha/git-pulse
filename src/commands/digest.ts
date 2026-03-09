/**
 * Digest command for producing AI-assisted or deterministic daily GitHub summaries.
 */

import type { Command } from 'commander';

import { GitHubClient } from '../api/github.js';
import { OpenAiDigestClient } from '../api/openai.js';
import type { DigestData, DigestGenerationResult } from '../types/index.js';
import { loadConfig } from '../utils/config.js';
import { formatDateTime, pluralize } from '../utils/format.js';

interface DigestCommandOptions {
  readonly repo?: string[];
  readonly days?: number;
  readonly json?: boolean;
}

/**
 * Registers the `digest` command.
 *
 * @param program Root commander program instance.
 * @returns The same program instance for fluent composition.
 */
export function registerDigestCommand(program: Command): Command {
  program
    .command('digest')
    .description('Generate an AI-powered daily summary of GitHub work that needs attention')
    .option('-r, --repo <repo...>', 'Limit to specific repositories in owner/name format')
    .option('-d, --days <number>', 'Number of days of activity to summarize', parseInteger)
    .option('--json', 'Emit JSON instead of markdown')
    .action(async (options: DigestCommandOptions) => {
      const config = loadConfig();
      if (!config.githubToken) {
        throw new Error(
          'GitHub token missing. Run `git-pulse auth login` or set githubToken in config first.',
        );
      }

      const client = new GitHubClient({ token: config.githubToken });
      const data = await client.getDigestData({
        watchedRepos: options.repo?.length ? options.repo : config.watchedRepos,
        sinceDays: options.days ?? config.activityLookbackDays,
        staleIssueDays: config.staleIssueDays,
      });
      const aiClient = new OpenAiDigestClient({ apiKey: config.openaiApiKey, model: 'gpt-4o' });
      const digest = await aiClient.generateDigest(data);

      if (options.json) {
        console.log(
          JSON.stringify(
            {
              metadata: {
                generatedAt: data.generatedAt,
                viewer: data.viewer.login,
                source: digest.source,
              },
              digest: digest.content,
              data,
            },
            null,
            2,
          ),
        );
        return;
      }

      console.log(buildDigestReport(data, digest));
    });

  return program;
}

/**
 * Builds the final markdown report displayed by the `digest` command.
 *
 * @param data Digest data collected from GitHub.
 * @param digest Generated digest metadata and markdown content.
 * @returns The final markdown report shown to the user.
 */
export function buildDigestReport(data: DigestData, digest: DigestGenerationResult): string {
  return [
    `# git-pulse digest for @${data.viewer.login}`,
    '',
    `Generated: ${formatDateTime(data.generatedAt)}`,
    `Summary source: ${digest.source === 'openai' ? 'OpenAI gpt-4o' : 'deterministic fallback'}`,
    `Signals: ${pluralize(data.openReviewRequests.length, 'PR')} · ${pluralize(data.ciFailures.length, 'failing workflow')} · ${pluralize(data.staleIssues.length, 'stale issue')}`,
    '',
    digest.content.trim(),
  ].join('\n');
}

function parseInteger(value: string): number {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Expected a positive integer, received "${value}".`);
  }

  return parsed;
}
