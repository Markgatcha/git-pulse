import { describe, expect, it } from '@jest/globals';

import { buildDigestReport } from '../../src/commands/digest.js';
import type { DigestData, DigestGenerationResult } from '../../src/types/index.js';

const digestData: DigestData = {
  generatedAt: '2026-03-09T22:00:00.000Z',
  viewer: {
    login: 'markgatcha',
    url: 'https://github.com/markgatcha',
  },
  openReviewRequests: [
    {
      id: 'pr-1',
      repo: 'Markgatcha/git-pulse',
      number: 18,
      title: 'Fix flaky digest snapshots',
      author: 'octocat',
      url: 'https://github.com/Markgatcha/git-pulse/pull/18',
      createdAt: '2026-03-08T12:00:00.000Z',
      updatedAt: '2026-03-09T20:00:00.000Z',
      reviewDecision: 'review_required',
      checkStatus: 'failure',
      isDraft: false,
      commentsCount: 4,
      requestedReviewers: ['markgatcha'],
      ageHours: 30,
      urgencyScore: 88,
      needsAttention: true,
    },
  ],
  staleIssues: [],
  ciFailures: [],
  growth: [],
  contributors: [],
  burnout: {
    score: 62,
    level: 'elevated',
    reasons: ['Review queue is heavy.'],
    signalBreakdown: {
      reviewLoad: 24,
      afterHoursActivity: 12,
      staleQueue: 8,
      contextSwitching: 18,
    },
  },
  activityFeed: [],
};

describe('buildDigestReport', () => {
  it('builds a markdown digest with metadata and content', () => {
    const generated: DigestGenerationResult = {
      content: '## TL;DR\n- Review queue is hot.\n',
      source: 'openai',
    };

    const report = buildDigestReport(digestData, generated);

    expect(report).toContain('# git-pulse digest for @markgatcha');
    expect(report).toContain('Summary source: OpenAI gpt-4o');
    expect(report).toContain('Signals: 1 PR');
    expect(report).toContain('## TL;DR');
  });

  it('labels deterministic fallback summaries clearly', () => {
    const generated: DigestGenerationResult = {
      content: '# Daily GitHub Pulse — markgatcha',
      source: 'fallback',
    };

    const report = buildDigestReport(digestData, generated);

    expect(report).toContain('Summary source: deterministic fallback');
  });
});
