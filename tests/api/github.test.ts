import { afterAll, afterEach, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { GitHubClient } from '../../src/api/github.js';

const now = new Date('2026-03-09T22:00:00.000Z');
const rateLimitHeaders = {
  'x-ratelimit-limit': '5000',
  'x-ratelimit-remaining': '4990',
  'x-ratelimit-used': '10',
  'x-ratelimit-reset': String(Math.floor(now.getTime() / 1000) + 3600),
};

const server = setupServer(
  http.post('https://api.github.com/graphql', async ({ request }) => {
    const body = await request.text();

    if (body.includes('ViewerContext')) {
      return HttpResponse.json(
        {
          data: {
            viewer: {
              login: 'markgatcha',
              name: 'Mark Gatcha',
              url: 'https://github.com/markgatcha',
            },
            rateLimit: {
              limit: 5000,
              remaining: 4990,
              used: 10,
              resetAt: new Date(now.getTime() + 3600_000).toISOString(),
            },
          },
        },
        { headers: rateLimitHeaders },
      );
    }

    if (body.includes('ViewerRepositories')) {
      return HttpResponse.json(
        {
          data: {
            viewer: {
              login: 'markgatcha',
              name: 'Mark Gatcha',
              url: 'https://github.com/markgatcha',
              repositories: {
                nodes: [
                  {
                    name: 'git-pulse',
                    nameWithOwner: 'Markgatcha/git-pulse',
                    description: 'AI GitHub mission control',
                    url: 'https://github.com/Markgatcha/git-pulse',
                    stargazerCount: 42,
                    forkCount: 7,
                    isArchived: false,
                    isPrivate: false,
                    pushedAt: now.toISOString(),
                    owner: {
                      login: 'Markgatcha',
                    },
                    watchers: {
                      totalCount: 9,
                    },
                    issues: {
                      totalCount: 3,
                    },
                    pullRequests: {
                      totalCount: 1,
                    },
                    defaultBranchRef: {
                      name: 'main',
                    },
                  },
                ],
                pageInfo: {
                  hasNextPage: false,
                  endCursor: null,
                },
              },
            },
            rateLimit: {
              limit: 5000,
              remaining: 4990,
              used: 10,
              resetAt: new Date(now.getTime() + 3600_000).toISOString(),
            },
          },
        },
        { headers: rateLimitHeaders },
      );
    }

    if (body.includes('RepositoryInsights')) {
      return HttpResponse.json(
        {
          data: {
            repository: {
              pullRequests: {
                nodes: [
                  {
                    id: 'PR_kwDO_test',
                    number: 18,
                    title: 'Fix flaky digest snapshots',
                    url: 'https://github.com/Markgatcha/git-pulse/pull/18',
                    createdAt: new Date(now.getTime() - 30 * 3600_000).toISOString(),
                    updatedAt: new Date(now.getTime() - 2 * 3600_000).toISOString(),
                    isDraft: false,
                    reviewDecision: 'REVIEW_REQUIRED',
                    author: {
                      login: 'octocat',
                    },
                    comments: {
                      totalCount: 4,
                    },
                    reviewRequests: {
                      nodes: [
                        {
                          requestedReviewer: {
                            __typename: 'User',
                            login: 'markgatcha',
                          },
                        },
                      ],
                    },
                    statusCheckRollup: {
                      state: 'FAILURE',
                    },
                  },
                ],
              },
              issues: {
                nodes: [
                  {
                    id: 'I_kwDO_test',
                    number: 44,
                    title: 'Refresh stale notification badges',
                    url: 'https://github.com/Markgatcha/git-pulse/issues/44',
                    updatedAt: new Date(now.getTime() - 10 * 24 * 3600_000).toISOString(),
                    author: {
                      login: 'contributor-one',
                    },
                    comments: {
                      totalCount: 2,
                    },
                    assignees: {
                      totalCount: 1,
                    },
                    labels: {
                      nodes: [{ name: 'triage' }],
                    },
                  },
                ],
              },
            },
            rateLimit: {
              limit: 5000,
              remaining: 4990,
              used: 10,
              resetAt: new Date(now.getTime() + 3600_000).toISOString(),
            },
          },
        },
        { headers: rateLimitHeaders },
      );
    }

    return HttpResponse.json({ message: 'Unhandled GraphQL query' }, { status: 400 });
  }),
  http.get('https://api.github.com/repos/:owner/:repo/events', () =>
    HttpResponse.json(
      [
        {
          id: '1001',
          type: 'PushEvent',
          actor: {
            login: 'markgatcha',
          },
          repo: {
            name: 'Markgatcha/git-pulse',
          },
          payload: {
            ref: 'refs/heads/main',
            commits: [{ sha: 'a1' }, { sha: 'b2' }],
          },
          created_at: new Date(now.getTime() - 60 * 60_000).toISOString(),
        },
        {
          id: '1002',
          type: 'WatchEvent',
          actor: {
            login: 'new-fan',
          },
          repo: {
            name: 'Markgatcha/git-pulse',
          },
          payload: {
            action: 'started',
          },
          created_at: new Date(now.getTime() - 50 * 60_000).toISOString(),
        },
        {
          id: '1003',
          type: 'PullRequestReviewEvent',
          actor: {
            login: 'contributor-one',
          },
          repo: {
            name: 'Markgatcha/git-pulse',
          },
          payload: {
            review: {
              state: 'approved',
            },
            pull_request: {
              html_url: 'https://github.com/Markgatcha/git-pulse/pull/18',
            },
          },
          created_at: new Date(now.getTime() - 40 * 60_000).toISOString(),
        },
      ],
      { headers: rateLimitHeaders },
    ),
  ),
  http.get('https://api.github.com/repos/:owner/:repo/actions/runs', () =>
    HttpResponse.json(
      {
        total_count: 1,
        workflow_runs: [
          {
            id: 9001,
            name: 'CI',
            display_title: 'Fix failing digest snapshots',
            html_url: 'https://github.com/Markgatcha/git-pulse/actions/runs/9001',
            head_branch: 'main',
            head_sha: 'abc123',
            status: 'completed',
            conclusion: 'failure',
            created_at: new Date(now.getTime() - 90 * 60_000).toISOString(),
            updated_at: new Date(now.getTime() - 85 * 60_000).toISOString(),
          },
        ],
      },
      { headers: rateLimitHeaders },
    ),
  ),
);

beforeAll(() => {
  jest.setTimeout(15_000);
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe('GitHubClient', () => {
  it('aggregates pulse data across repositories', async () => {
    const client = new GitHubClient({ token: 'test-token' });

    const pulse = await client.getPulseData({
      watchedRepos: ['Markgatcha/git-pulse'],
      staleIssueDays: 7,
      sinceDays: 1,
    });

    expect(pulse.viewer.login).toBe('markgatcha');
    expect(pulse.repositories[0]?.fullName).toBe('Markgatcha/git-pulse');
    expect(pulse.prQueue[0]?.needsAttention).toBe(true);
    expect(pulse.staleIssues[0]?.isStale).toBe(true);
    expect(pulse.ciFailures).toHaveLength(1);
    expect(pulse.feed.map((item) => item.type)).toEqual(
      expect.arrayContaining(['push', 'star', 'review_submitted']),
    );
    expect(pulse.contributorActivity[0]?.login).toBe('markgatcha');
  });

  it('deduplicates watch notifications using the previous snapshot', async () => {
    const client = new GitHubClient({ token: 'test-token' });

    const firstPoll = await client.pollWatchEvents({
      watchedRepos: ['Markgatcha/git-pulse'],
      staleIssueDays: 7,
      sinceDays: 1,
    });
    const secondPoll = await client.pollWatchEvents(
      {
        watchedRepos: ['Markgatcha/git-pulse'],
        staleIssueDays: 7,
        sinceDays: 1,
      },
      firstPoll.snapshot,
    );

    expect(firstPoll.newEvents.length).toBeGreaterThan(0);
    expect(secondPoll.newEvents).toHaveLength(0);
  });
});
