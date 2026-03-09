/**
 * Authentication command that supports GitHub device flow and personal-access-token fallback.
 */

import { setTimeout as delay } from 'node:timers/promises';

import type { Command } from 'commander';

import { GitHubClient } from '../api/github.js';
import type { DeviceFlowPayload, DeviceFlowTokenResponse } from '../types/index.js';
import { loadConfig, saveConfig } from '../utils/config.js';

const githubDeviceCodeUrl = 'https://github.com/login/device/code';
const githubAccessTokenUrl = 'https://github.com/login/oauth/access_token';
const defaultScopes = ['repo', 'read:org', 'notifications'];

/**
 * Registers the `auth` command and its subcommands.
 *
 * @param program Root commander program instance.
 * @returns The same program instance for fluent composition.
 */
export function registerAuthCommand(program: Command): Command {
  const authCommand = program.command('auth').description('Authenticate git-pulse with GitHub');

  authCommand
    .command('login')
    .description('Authenticate with GitHub using device flow or a personal access token')
    .option('--with-token <token>', 'Store a GitHub personal access token directly')
    .option('--client-id <clientId>', 'GitHub OAuth app client ID for device flow')
    .option('--scopes <scopes>', 'Space-separated OAuth scopes', defaultScopes.join(' '))
    .action(async (options: { withToken?: string; clientId?: string; scopes?: string }) => {
      const config = loadConfig();
      const scopes = options.scopes?.trim() ? options.scopes.trim().split(/\s+/) : defaultScopes;

      if (options.withToken) {
        const viewer = await verifyToken(options.withToken);
        saveConfig({
          ...config,
          githubToken: options.withToken.trim(),
          githubUserLogin: viewer.login,
          authStrategy: 'pat',
        });
        console.log(`Authenticated as @${viewer.login} using a personal access token.`);
        return;
      }

      const clientId =
        options.clientId?.trim() || config.githubClientId || process.env.GIT_PULSE_GITHUB_CLIENT_ID;

      if (!clientId) {
        throw new Error(
          'GitHub device flow requires a client ID. Pass --client-id, set GIT_PULSE_GITHUB_CLIENT_ID, or use --with-token.',
        );
      }

      const deviceCode = await requestDeviceCode(clientId, scopes);
      console.log(`Open ${deviceCode.verification_uri} and enter code ${deviceCode.user_code}.`);
      console.log('Waiting for GitHub authorization...');

      const token = await pollForAccessToken(clientId, deviceCode);
      const viewer = await verifyToken(token);

      saveConfig({
        ...config,
        githubToken: token,
        githubClientId: clientId,
        githubUserLogin: viewer.login,
        authStrategy: 'device',
      });
      console.log(`Authenticated as @${viewer.login} using GitHub device flow.`);
    });

  authCommand
    .command('status')
    .description('Show the current authentication status')
    .action(() => {
      const config = loadConfig();
      if (!config.githubToken) {
        console.log('GitHub is not authenticated. Run `git-pulse auth login` to continue.');
        return;
      }

      console.log(
        `Authenticated as @${config.githubUserLogin ?? 'unknown'} via ${config.authStrategy ?? 'unknown'}.`,
      );
    });

  authCommand
    .command('logout')
    .description('Remove the stored GitHub token and auth metadata')
    .action(() => {
      const config = loadConfig();
      saveConfig({
        ...config,
        githubToken: undefined,
        githubUserLogin: undefined,
        authStrategy: undefined,
      });
      console.log('GitHub credentials removed from git-pulse config.');
    });

  return program;
}

async function verifyToken(token: string): Promise<{ login: string }> {
  const client = new GitHubClient({ token });
  return client.getViewer();
}

async function requestDeviceCode(clientId: string, scopes: string[]): Promise<DeviceFlowPayload> {
  const response = await fetch(githubDeviceCodeUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: clientId,
      scope: scopes.join(' '),
    }),
  });

  if (!response.ok) {
    throw new Error(
      `GitHub device flow failed to start (${response.status} ${response.statusText}).`,
    );
  }

  return (await response.json()) as DeviceFlowPayload;
}

async function pollForAccessToken(clientId: string, payload: DeviceFlowPayload): Promise<string> {
  const deadline = Date.now() + payload.expires_in * 1000;
  let intervalSeconds = payload.interval;

  while (Date.now() < deadline) {
    await delay(intervalSeconds * 1000);

    const response = await fetch(githubAccessTokenUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        device_code: payload.device_code,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      }),
    });

    if (!response.ok) {
      throw new Error(`GitHub token exchange failed (${response.status} ${response.statusText}).`);
    }

    const tokenResponse = (await response.json()) as DeviceFlowTokenResponse;
    if (tokenResponse.access_token) {
      return tokenResponse.access_token;
    }

    switch (tokenResponse.error) {
      case 'authorization_pending':
        continue;
      case 'slow_down':
        intervalSeconds += 5;
        continue;
      case 'access_denied':
        throw new Error('GitHub authorization was denied by the user.');
      case 'expired_token':
        throw new Error('GitHub device code expired before authorization completed.');
      default:
        throw new Error(
          tokenResponse.error_description ??
            tokenResponse.error ??
            'Unknown GitHub authentication error.',
        );
    }
  }

  throw new Error('Timed out while waiting for GitHub device authorization.');
}
