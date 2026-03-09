import { describe, expect, it } from '@jest/globals';

import { formatBurnoutLabel, formatRelativeTime, truncateText } from '../../src/utils/format.js';

describe('format utilities', () => {
  it('formats relative time in hours and days', () => {
    const now = new Date('2026-03-09T22:00:00.000Z');

    expect(formatRelativeTime('2026-03-09T21:30:00.000Z', now)).toBe('30m ago');
    expect(formatRelativeTime('2026-03-08T20:00:00.000Z', now)).toBe('26h ago');
  });

  it('truncates strings without exceeding the maximum length', () => {
    expect(truncateText('Mission control for GitHub', 12)).toBe('Mission con…');
    expect(truncateText('short', 12)).toBe('short');
  });

  it('formats burnout labels consistently', () => {
    expect(
      formatBurnoutLabel({
        score: 48,
        level: 'moderate',
        reasons: [],
        signalBreakdown: {
          reviewLoad: 12,
          afterHoursActivity: 8,
          staleQueue: 10,
          contextSwitching: 18,
        },
      }),
    ).toBe('MODERATE (48/100)');
  });
});
