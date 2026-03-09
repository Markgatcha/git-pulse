#!/usr/bin/env node
/**
 * git-pulse CLI entry point that wires commander subcommands and top-level error handling.
 */

import { createRequire } from 'node:module';

import { Command } from 'commander';

import { registerAuthCommand } from './commands/auth.js';
import { registerConfigCommand } from './commands/config.js';
import { registerDigestCommand } from './commands/digest.js';
import { registerPulseCommand } from './commands/pulse.js';
import { registerWatchCommand } from './commands/watch.js';
import { normalizeError } from './utils/logger.js';

const require = createRequire(import.meta.url);
const packageJson = require('../package.json') as { version: string };

async function main(): Promise<void> {
  const program = new Command();

  program
    .name('git-pulse')
    .description(
      'Real-time AI-powered GitHub activity intelligence for terminal-native developers.',
    )
    .version(packageJson.version)
    .showHelpAfterError();

  registerPulseCommand(program);
  registerDigestCommand(program);
  registerWatchCommand(program);
  registerConfigCommand(program);
  registerAuthCommand(program);

  try {
    await program.parseAsync(process.argv);
  } catch (error) {
    const normalized = normalizeError(error);
    console.error(`git-pulse: ${normalized.message}`);
    process.exitCode = 1;
  }
}

void main();
