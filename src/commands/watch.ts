/**
 * Watch command for long-running polling, change detection, and desktop notifications.
 */

import { setTimeout as delay } from 'node:timers/promises';

import type { Command } from 'commander';
import notifier from 'node-notifier';

import { GitHubClient } from '../api/github.js';
import type { WatchNotificationEvent, WatchSnapshot } from '../types/index.js';
import { loadConfig } from '../utils/config.js';
import { formatRelativeTime } from '../utils/format.js';

interface WatchCommandOptions {
  readonly repo?: string[];
  readonly interval?: number;
  readonly once?: boolean;
}

/**
 * Registers the `watch` command.
 *
 * @param program Root commander program instance.
 * @returns The same program instance for fluent composition.
 */
export function registerWatchCommand(program: Command): Command {
  program
    .command('watch')
    .description('Continuously poll GitHub for critical changes and surface desktop notifications')
    .option(
      '-r, --repo <repo...>',
      'Limit the watcher to specific repositories in owner/name format',
    )
    .option('-i, --interval <seconds>', 'Polling interval in seconds', parseInteger)
    .option('--once', 'Run one polling cycle and exit')
    .action(async (options: WatchCommandOptions) => {
      const config = loadConfig();
      if (!config.githubToken) {
        throw new Error(
          'GitHub token missing. Run `git-pulse auth login` or set githubToken in config first.',
        );
      }

      const client = new GitHubClient({ token: config.githubToken });
      const pollingIntervalMs =
        (options.interval ?? Math.floor(config.pollingIntervalMs / 1000)) * 1000;
      const query = {
        watchedRepos: options.repo?.length ? options.repo : config.watchedRepos,
        sinceDays: config.activityLookbackDays,
        staleIssueDays: config.staleIssueDays,
      };
      let snapshot: WatchSnapshot | undefined;
      let running = true;

      const stop = (): void => {
        running = false;
      };

      process.once('SIGINT', stop);
      process.once('SIGTERM', stop);

      console.log(`Starting git-pulse watch with a ${pollingIntervalMs / 1000}s polling interval.`);
      console.log(
        'Polling-first mode is active; webhook ingestion is designed for a future extension.',
      );

      while (running) {
        const result = await client.pollWatchEvents(query, snapshot);
        snapshot = result.snapshot;

        if (result.newEvents.length === 0) {
          console.log(`[${new Date().toLocaleTimeString()}] No new critical events.`);
        }

        for (const event of result.newEvents) {
          emitWatchEvent(event, config.notifications);
        }

        if (options.once) {
          break;
        }

        await delay(pollingIntervalMs);
      }

      console.log('git-pulse watch stopped.');
    });

  return program;
}

function emitWatchEvent(
  event: WatchNotificationEvent,
  notifications: ReturnType<typeof loadConfig>['notifications'],
): void {
  if (!shouldNotify(event, notifications)) {
    return;
  }

  notifier.notify({
    title: `git-pulse • ${event.repo}`,
    message: `${event.title} — ${event.message}`,
    open: event.url,
    wait: false,
  });

  console.log(
    `[${formatRelativeTime(event.occurredAt)}] ${event.repo}: ${event.title} — ${event.message}`,
  );
}

function shouldNotify(
  event: WatchNotificationEvent,
  notifications: ReturnType<typeof loadConfig>['notifications'],
): boolean {
  if (event.id.startsWith('workflow:')) {
    return notifications.ciFailures;
  }

  if (event.id.startsWith('issue:')) {
    return notifications.staleIssues;
  }

  if (event.id.startsWith('pr:')) {
    return notifications.reviewRequested;
  }

  return true;
}

function parseInteger(value: string): number {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Expected a positive integer, received "${value}".`);
  }

  return parsed;
}
