/**
 * Formatting helpers for terminal output, status labels, and digest rendering.
 */

import type { BurnoutScore, CheckStatus, SeverityLevel } from '../types/index.js';

const colorCodes: Record<SeverityLevel | 'neutral', string> = {
  critical: '\u001b[31m',
  info: '\u001b[36m',
  neutral: '\u001b[90m',
  success: '\u001b[32m',
  warning: '\u001b[33m',
};

const resetCode = '\u001b[0m';

/**
 * Formats an ISO timestamp or Date into a human-friendly relative time string.
 *
 * @param input Date-like value to format.
 * @param now Reference time used for testability.
 * @returns Relative time such as `5m ago` or `2d ago`.
 */
export function formatRelativeTime(input: Date | string, now: Date = new Date()): string {
  const date = input instanceof Date ? input : new Date(input);
  const deltaMs = now.getTime() - date.getTime();
  const deltaSeconds = Math.max(0, Math.floor(deltaMs / 1000));

  if (deltaSeconds < 60) {
    return `${deltaSeconds}s ago`;
  }

  const deltaMinutes = Math.floor(deltaSeconds / 60);
  if (deltaMinutes < 60) {
    return `${deltaMinutes}m ago`;
  }

  const deltaHours = Math.floor(deltaMinutes / 60);
  if (deltaHours < 48) {
    return `${deltaHours}h ago`;
  }

  const deltaDays = Math.floor(deltaHours / 24);
  return `${deltaDays}d ago`;
}

/**
 * Formats an ISO timestamp or Date into a local date-time string.
 *
 * @param input Date-like value to format.
 * @returns Localized date-time string.
 */
export function formatDateTime(input: Date | string): string {
  const date = input instanceof Date ? input : new Date(input);

  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

/**
 * Shortens a string without exceeding the requested maximum length.
 *
 * @param value Text to truncate.
 * @param maxLength Maximum output length, including the ellipsis.
 * @returns Truncated text when needed, otherwise the original string.
 */
export function truncateText(value: string, maxLength: number): string {
  if (maxLength < 4) {
    throw new Error('maxLength must be at least 4 characters.');
  }

  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength - 1)}…`;
}

/**
 * Adds ANSI color based on a severity level.
 *
 * @param value Text to colorize.
 * @param severity Severity used to choose the ANSI color.
 * @returns ANSI-colored text.
 */
export function colorize(value: string, severity: SeverityLevel | 'neutral'): string {
  return `${colorCodes[severity]}${value}${resetCode}`;
}

/**
 * Formats a check-run status into a short label for tables and dashboards.
 *
 * @param status Check status to render.
 * @returns A readable short label.
 */
export function formatCheckStatus(status: CheckStatus): string {
  switch (status) {
    case 'failure':
      return 'Failing';
    case 'pending':
      return 'Pending';
    case 'success':
      return 'Healthy';
    case 'neutral':
    default:
      return 'Unknown';
  }
}

/**
 * Formats a burnout score into a concise, human-readable label.
 *
 * @param burnout Burnout score to render.
 * @returns A formatted burnout label including score and level.
 */
export function formatBurnoutLabel(burnout: BurnoutScore): string {
  return `${burnout.level.toUpperCase()} (${burnout.score}/100)`;
}

/**
 * Pads a label to a fixed width using spaces.
 *
 * @param label Label to pad.
 * @param width Total output width.
 * @returns Right-padded label.
 */
export function padLabel(label: string, width: number): string {
  return label.padEnd(width, ' ');
}

/**
 * Formats numbers using compact notation for dashboards and digests.
 *
 * @param value Number to format.
 * @returns Compact number string such as `1.2K`.
 */
export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 1,
    notation: 'compact',
  }).format(value);
}

/**
 * Returns a pluralized phrase for the provided count.
 *
 * @param count Numeric count.
 * @param singular Singular noun.
 * @param plural Optional plural noun override.
 * @returns A formatted pluralized phrase.
 */
export function pluralize(count: number, singular: string, plural?: string): string {
  const suffix = count === 1 ? singular : (plural ?? `${singular}s`);

  return `${count} ${suffix}`;
}
