/**
 * Cross-platform configuration helpers backed by `conf` and stored at ~/.git-pulse/config.json.
 */

import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import Conf from 'conf';

import type { GitPulseConfig, SanitizedGitPulseConfig } from '../types/index.js';

const configDirectory = join(homedir(), '.git-pulse');

/**
 * Default configuration for git-pulse installations.
 *
 * @param _unused Reserved for future extension.
 * @returns The default configuration object.
 */
export function getDefaultConfig(_unused?: never): GitPulseConfig {
  return {
    watchedRepos: [],
    pollingIntervalMs: 5 * 60 * 1000,
    activityLookbackDays: 1,
    staleIssueDays: 7,
    notifications: {
      reviewRequested: true,
      ciFailures: true,
      staleIssues: true,
      stars: true,
      forks: true,
      mentions: true,
    },
    defaultView: 'summary',
    theme: 'system',
    logLevel: 'info',
    dashboard: {
      refreshIntervalMs: 2 * 60 * 1000,
      showBurnout: true,
      compactMode: false,
    },
  };
}

mkdirSync(configDirectory, { recursive: true });

const configStore = new Conf<GitPulseConfig>({
  projectName: 'git-pulse',
  cwd: configDirectory,
  configName: 'config',
  defaults: getDefaultConfig(),
});

/**
 * Returns the on-disk configuration path used by git-pulse.
 *
 * @param _unused Reserved for future extension.
 * @returns Absolute path to the config file.
 */
export function getConfigPath(_unused?: never): string {
  return join(configDirectory, 'config.json');
}

/**
 * Loads and normalizes the persisted configuration.
 *
 * @param _unused Reserved for future extension.
 * @returns The normalized application configuration.
 */
export function loadConfig(_unused?: never): GitPulseConfig {
  return normalizeConfig(configStore.store);
}

/**
 * Persists a full git-pulse configuration.
 *
 * @param config The complete configuration to persist.
 * @returns The normalized configuration that was saved.
 */
export function saveConfig(config: GitPulseConfig): GitPulseConfig {
  const normalized = normalizeConfig(config);
  configStore.store = normalized;

  return normalized;
}

/**
 * Applies a partial update to the configuration store.
 *
 * @param partialConfig Partial configuration values to merge with the current config.
 * @returns The updated configuration.
 */
export function updateConfig(partialConfig: Partial<GitPulseConfig>): GitPulseConfig {
  const current = loadConfig();

  return saveConfig({
    ...current,
    ...partialConfig,
    notifications: {
      ...current.notifications,
      ...partialConfig.notifications,
    },
    dashboard: {
      ...current.dashboard,
      ...partialConfig.dashboard,
    },
  });
}

/**
 * Removes a configuration key by setting it back to the default value or `undefined`.
 *
 * @param key The configuration key to reset.
 * @returns The updated configuration after reset.
 */
export function resetConfigValue<K extends keyof GitPulseConfig>(key: K): GitPulseConfig {
  const current = loadConfig();
  const defaults = getDefaultConfig();

  const nextConfig: GitPulseConfig = {
    ...current,
    [key]: defaults[key],
  };

  return saveConfig(nextConfig);
}

/**
 * Adds a repository to the watched-repository list.
 *
 * @param repo Full repository name in `owner/name` format.
 * @returns The updated configuration.
 */
export function addWatchedRepo(repo: string): GitPulseConfig {
  const normalizedRepo = normalizeRepoName(repo);
  const config = loadConfig();
  const nextRepos = Array.from(new Set([...config.watchedRepos, normalizedRepo]));

  return updateConfig({ watchedRepos: nextRepos });
}

/**
 * Removes a repository from the watched-repository list.
 *
 * @param repo Full repository name in `owner/name` format.
 * @returns The updated configuration.
 */
export function removeWatchedRepo(repo: string): GitPulseConfig {
  const normalizedRepo = normalizeRepoName(repo);
  const config = loadConfig();

  return updateConfig({
    watchedRepos: config.watchedRepos.filter(
      (candidate) => candidate.toLowerCase() !== normalizedRepo.toLowerCase(),
    ),
  });
}

/**
 * Produces a safe-to-print configuration view with masked secrets.
 *
 * @param config Optional configuration override; defaults to the persisted config.
 * @returns A sanitized configuration object suitable for logs and terminal output.
 */
export function sanitizeConfig(config: GitPulseConfig = loadConfig()): SanitizedGitPulseConfig {
  return {
    ...config,
    githubToken: maskSecret(config.githubToken),
    openaiApiKey: maskSecret(config.openaiApiKey),
  };
}

/**
 * Masks a token or secret for terminal-friendly display.
 *
 * @param value Secret value to mask.
 * @returns A masked representation of the input.
 */
export function maskSecret(value?: string): string {
  if (!value) {
    return 'not configured';
  }

  if (value.length <= 8) {
    return '*'.repeat(value.length);
  }

  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

function normalizeConfig(config: Partial<GitPulseConfig>): GitPulseConfig {
  const defaults = getDefaultConfig();

  return {
    ...defaults,
    ...config,
    watchedRepos: [
      ...new Set((config.watchedRepos ?? defaults.watchedRepos).map(normalizeRepoName)),
    ],
    notifications: {
      ...defaults.notifications,
      ...config.notifications,
    },
    dashboard: {
      ...defaults.dashboard,
      ...config.dashboard,
    },
  };
}

function normalizeRepoName(repo: string): string {
  const trimmed = repo.trim();
  const segments = trimmed.split('/');

  if (segments.length !== 2 || segments.some((segment) => segment.trim().length === 0)) {
    throw new Error(`Expected repository name in "owner/name" format, received "${repo}".`);
  }

  return `${segments[0]}/${segments[1]}`;
}
