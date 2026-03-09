/**
 * Configuration command for managing tokens, watched repositories, and runtime preferences.
 */

import type { Command } from 'commander';

import type { GitPulseConfig, NotificationPreferences } from '../types/index.js';
import {
  addWatchedRepo,
  getConfigPath,
  getDefaultConfig,
  loadConfig,
  removeWatchedRepo,
  sanitizeConfig,
  saveConfig,
  updateConfig,
} from '../utils/config.js';

const configurableKeys = [
  'githubToken',
  'githubClientId',
  'openaiApiKey',
  'pollingIntervalMs',
  'activityLookbackDays',
  'staleIssueDays',
  'defaultView',
  'theme',
  'logLevel',
  'notifications.reviewRequested',
  'notifications.ciFailures',
  'notifications.staleIssues',
  'notifications.stars',
  'notifications.forks',
  'notifications.mentions',
  'dashboard.refreshIntervalMs',
  'dashboard.showBurnout',
  'dashboard.compactMode',
] as const;

type ConfigurableKey = (typeof configurableKeys)[number];

/**
 * Registers the `config` command and its subcommands.
 *
 * @param program Root commander program instance.
 * @returns The same program instance for fluent composition.
 */
export function registerConfigCommand(program: Command): Command {
  const configCommand = program
    .command('config')
    .description('Manage git-pulse configuration stored in ~/.git-pulse/config.json')
    .action(() => {
      printConfig(false);
    });

  configCommand
    .command('show')
    .description('Show the active configuration with secrets masked')
    .option('--json', 'Emit JSON instead of a formatted summary')
    .action((options: { json?: boolean }) => {
      printConfig(Boolean(options.json));
    });

  configCommand
    .command('path')
    .description('Print the configuration file path')
    .action(() => {
      console.log(getConfigPath());
    });

  configCommand
    .command('set')
    .description('Set a configuration value')
    .argument('<key>', `Key to update (${configurableKeys.join(', ')})`)
    .argument('<value>', 'Value to store')
    .action((key: string, value: string) => {
      const nextConfig = applyConfigValue(key as ConfigurableKey, value);
      console.log(`Updated ${key}.`);
      console.log(JSON.stringify(sanitizeConfig(nextConfig), null, 2));
    });

  configCommand
    .command('unset')
    .description('Reset a configuration value to its default')
    .argument('<key>', `Key to reset (${configurableKeys.join(', ')})`)
    .action((key: string) => {
      const nextConfig = resetConfigEntry(key as ConfigurableKey);
      console.log(`Reset ${key}.`);
      console.log(JSON.stringify(sanitizeConfig(nextConfig), null, 2));
    });

  configCommand
    .command('add-repo')
    .description('Add a repository to the watched-repository list')
    .argument('<repo>', 'Repository in owner/name format')
    .action((repo: string) => {
      const nextConfig = addWatchedRepo(repo);
      console.log(`Watching ${repo}.`);
      console.log(`Watched repositories: ${nextConfig.watchedRepos.join(', ') || 'none'}`);
    });

  configCommand
    .command('remove-repo')
    .description('Remove a repository from the watched-repository list')
    .argument('<repo>', 'Repository in owner/name format')
    .action((repo: string) => {
      const nextConfig = removeWatchedRepo(repo);
      console.log(`Removed ${repo} from the watch list.`);
      console.log(`Watched repositories: ${nextConfig.watchedRepos.join(', ') || 'none'}`);
    });

  return program;
}

function printConfig(asJson: boolean): void {
  const sanitized = sanitizeConfig();

  if (asJson) {
    console.log(JSON.stringify(sanitized, null, 2));
    return;
  }

  console.log(`Config path: ${getConfigPath()}`);
  console.log(`GitHub token: ${sanitized.githubToken}`);
  console.log(`OpenAI key: ${sanitized.openaiApiKey}`);
  console.log(`GitHub client ID: ${sanitized.githubClientId ?? 'not configured'}`);
  console.log(`Auth strategy: ${sanitized.authStrategy ?? 'not configured'}`);
  console.log(`Watched repos: ${sanitized.watchedRepos.join(', ') || 'none'}`);
  console.log(`Polling interval: ${sanitized.pollingIntervalMs}ms`);
  console.log(`Activity lookback: ${sanitized.activityLookbackDays} day(s)`);
  console.log(`Stale issue threshold: ${sanitized.staleIssueDays} day(s)`);
  console.log(`Default view: ${sanitized.defaultView}`);
  console.log(`Theme: ${sanitized.theme}`);
  console.log(`Log level: ${sanitized.logLevel}`);
  console.log(
    `Notifications: ${Object.entries(sanitized.notifications)
      .filter(([, enabled]) => enabled)
      .map(([key]) => key)
      .join(', ')}`,
  );
}

function applyConfigValue(key: ConfigurableKey, rawValue: string): GitPulseConfig {
  const normalizedValue = rawValue.trim();

  switch (key) {
    case 'githubToken':
      return updateConfig({ githubToken: normalizedValue, authStrategy: 'pat' });
    case 'githubClientId':
      return updateConfig({ githubClientId: normalizedValue });
    case 'openaiApiKey':
      return updateConfig({ openaiApiKey: normalizedValue });
    case 'pollingIntervalMs':
      return updateConfig({ pollingIntervalMs: coercePositiveInteger(key, normalizedValue) });
    case 'activityLookbackDays':
      return updateConfig({ activityLookbackDays: coercePositiveInteger(key, normalizedValue) });
    case 'staleIssueDays':
      return updateConfig({ staleIssueDays: coercePositiveInteger(key, normalizedValue) });
    case 'defaultView':
      return updateConfig({
        defaultView: coerceEnum(key, normalizedValue, ['summary', 'dashboard']),
      });
    case 'theme':
      return updateConfig({ theme: coerceEnum(key, normalizedValue, ['system', 'dark', 'light']) });
    case 'logLevel':
      return updateConfig({
        logLevel: coerceEnum(key, normalizedValue, ['silent', 'error', 'info', 'debug']),
      });
    case 'notifications.reviewRequested':
      return updateNotifications({ reviewRequested: coerceBoolean(normalizedValue) });
    case 'notifications.ciFailures':
      return updateNotifications({ ciFailures: coerceBoolean(normalizedValue) });
    case 'notifications.staleIssues':
      return updateNotifications({ staleIssues: coerceBoolean(normalizedValue) });
    case 'notifications.stars':
      return updateNotifications({ stars: coerceBoolean(normalizedValue) });
    case 'notifications.forks':
      return updateNotifications({ forks: coerceBoolean(normalizedValue) });
    case 'notifications.mentions':
      return updateNotifications({ mentions: coerceBoolean(normalizedValue) });
    case 'dashboard.refreshIntervalMs':
      return updateConfig({
        dashboard: {
          ...loadConfig().dashboard,
          refreshIntervalMs: coercePositiveInteger(key, normalizedValue),
        },
      });
    case 'dashboard.showBurnout':
      return updateConfig({
        dashboard: {
          ...loadConfig().dashboard,
          showBurnout: coerceBoolean(normalizedValue),
        },
      });
    case 'dashboard.compactMode':
      return updateConfig({
        dashboard: {
          ...loadConfig().dashboard,
          compactMode: coerceBoolean(normalizedValue),
        },
      });
    default:
      throw new Error(`Unsupported config key "${key}".`);
  }
}

function resetConfigEntry(key: ConfigurableKey): GitPulseConfig {
  const defaults = getDefaultConfig();
  const current = loadConfig();

  switch (key) {
    case 'githubToken':
      return saveConfig({
        ...current,
        githubToken: undefined,
        authStrategy: undefined,
        githubUserLogin: undefined,
      });
    case 'githubClientId':
      return saveConfig({ ...current, githubClientId: undefined });
    case 'openaiApiKey':
      return saveConfig({ ...current, openaiApiKey: undefined });
    case 'pollingIntervalMs':
      return updateConfig({ pollingIntervalMs: defaults.pollingIntervalMs });
    case 'activityLookbackDays':
      return updateConfig({ activityLookbackDays: defaults.activityLookbackDays });
    case 'staleIssueDays':
      return updateConfig({ staleIssueDays: defaults.staleIssueDays });
    case 'defaultView':
      return updateConfig({ defaultView: defaults.defaultView });
    case 'theme':
      return updateConfig({ theme: defaults.theme });
    case 'logLevel':
      return updateConfig({ logLevel: defaults.logLevel });
    case 'notifications.reviewRequested':
      return updateNotifications({ reviewRequested: defaults.notifications.reviewRequested });
    case 'notifications.ciFailures':
      return updateNotifications({ ciFailures: defaults.notifications.ciFailures });
    case 'notifications.staleIssues':
      return updateNotifications({ staleIssues: defaults.notifications.staleIssues });
    case 'notifications.stars':
      return updateNotifications({ stars: defaults.notifications.stars });
    case 'notifications.forks':
      return updateNotifications({ forks: defaults.notifications.forks });
    case 'notifications.mentions':
      return updateNotifications({ mentions: defaults.notifications.mentions });
    case 'dashboard.refreshIntervalMs':
      return updateConfig({
        dashboard: {
          ...current.dashboard,
          refreshIntervalMs: defaults.dashboard.refreshIntervalMs,
        },
      });
    case 'dashboard.showBurnout':
      return updateConfig({
        dashboard: {
          ...current.dashboard,
          showBurnout: defaults.dashboard.showBurnout,
        },
      });
    case 'dashboard.compactMode':
      return updateConfig({
        dashboard: {
          ...current.dashboard,
          compactMode: defaults.dashboard.compactMode,
        },
      });
    default:
      throw new Error(`Unsupported config key "${key}".`);
  }
}

function updateNotifications(partial: Partial<NotificationPreferences>): GitPulseConfig {
  const current = loadConfig();

  return updateConfig({
    notifications: {
      ...current.notifications,
      ...partial,
    },
  });
}

function coerceBoolean(value: string): boolean {
  if (['true', '1', 'yes', 'on'].includes(value.toLowerCase())) {
    return true;
  }

  if (['false', '0', 'no', 'off'].includes(value.toLowerCase())) {
    return false;
  }

  throw new Error(`Expected a boolean value, received "${value}".`);
}

function coercePositiveInteger(key: string, value: string): number {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${key} must be a positive integer.`);
  }

  return parsed;
}

function coerceEnum<TValue extends string>(
  key: string,
  value: string,
  allowedValues: readonly TValue[],
): TValue {
  if (!allowedValues.includes(value as TValue)) {
    throw new Error(`${key} must be one of: ${allowedValues.join(', ')}.`);
  }

  return value as TValue;
}
