/**
 * GitHub API client that blends GraphQL and REST endpoints for activity intelligence, digests, and watch mode.
 */

import { setTimeout as delay } from 'node:timers/promises';

import { graphql } from '@octokit/graphql';
import { retry } from '@octokit/plugin-retry';
import { Octokit, type RestEndpointMethodTypes } from '@octokit/rest';

import type {
  ActivityItem,
  BurnoutLevel,
  BurnoutScore,
  CheckStatus,
  ContributorActivity,
  DigestData,
  DigestQueryOptions,
  GitHubClientOptions,
  GitHubRateLimitSnapshot,
  IssueHealthItem,
  PulseData,
  PulseQueryOptions,
  PullRequestReviewItem,
  RepositoryGrowth,
  RepositoryStats,
  ReviewDecision,
  UserIdentity,
  WatchNotificationEvent,
  WatchQueryOptions,
  WatchSnapshot,
  WorkflowFailure,
} from '../types/index.js';
import { getChildLogger, normalizeError } from '../utils/logger.js';

const RetryingOctokit = Octokit.plugin(retry);

type RestClient = InstanceType<typeof RetryingOctokit>;
type RepoEvent = RestEndpointMethodTypes['activity']['listRepoEvents']['response']['data'][number];
type WorkflowRun =
  RestEndpointMethodTypes['actions']['listWorkflowRunsForRepo']['response']['data']['workflow_runs'][number];

interface RateLimitResponse {
  readonly rateLimit: {
    readonly limit: number;
    readonly remaining: number;
    readonly used: number;
    readonly resetAt: string;
  };
}

interface ViewerResponse extends RateLimitResponse {
  readonly viewer: {
    readonly login: string;
    readonly name: string | null;
    readonly url: string;
  };
}

interface ViewerRepositoriesResponse extends ViewerResponse {
  readonly viewer: ViewerResponse['viewer'] & {
    readonly repositories: {
      readonly nodes: Array<{
        readonly name: string;
        readonly nameWithOwner: string;
        readonly description: string | null;
        readonly url: string;
        readonly stargazerCount: number;
        readonly forkCount: number;
        readonly isArchived: boolean;
        readonly isPrivate: boolean;
        readonly pushedAt: string | null;
        readonly owner: {
          readonly login: string;
        };
        readonly watchers: {
          readonly totalCount: number;
        };
        readonly issues: {
          readonly totalCount: number;
        };
        readonly pullRequests: {
          readonly totalCount: number;
        };
        readonly defaultBranchRef: {
          readonly name: string;
        } | null;
      }>;
      readonly pageInfo: {
        readonly hasNextPage: boolean;
        readonly endCursor: string | null;
      };
    };
  };
}

interface RepositoryInsightsResponse extends RateLimitResponse {
  readonly repository: {
    readonly pullRequests: {
      readonly nodes: Array<{
        readonly id: string;
        readonly number: number;
        readonly title: string;
        readonly url: string;
        readonly createdAt: string;
        readonly updatedAt: string;
        readonly isDraft: boolean;
        readonly reviewDecision: string | null;
        readonly author: {
          readonly login: string;
        } | null;
        readonly comments: {
          readonly totalCount: number;
        };
        readonly reviewRequests: {
          readonly nodes: Array<{
            readonly requestedReviewer:
              | {
                  readonly __typename: 'User';
                  readonly login: string;
                }
              | {
                  readonly __typename: 'Team';
                  readonly name: string;
                }
              | null;
          }>;
        };
        readonly statusCheckRollup: {
          readonly state: string;
        } | null;
      }>;
    };
    readonly issues: {
      readonly nodes: Array<{
        readonly id: string;
        readonly number: number;
        readonly title: string;
        readonly url: string;
        readonly updatedAt: string;
        readonly author: {
          readonly login: string;
        } | null;
        readonly comments: {
          readonly totalCount: number;
        };
        readonly assignees: {
          readonly totalCount: number;
        };
        readonly labels: {
          readonly nodes: Array<{
            readonly name: string;
          }>;
        };
      }>;
    };
  } | null;
}

interface RepositoryBundle {
  readonly repository: RepositoryStats;
  readonly pullRequests: PullRequestReviewItem[];
  readonly issues: IssueHealthItem[];
  readonly events: RepoEvent[];
  readonly failures: WorkflowFailure[];
}

interface CollectedIntelligence {
  readonly generatedAt: string;
  readonly viewer: UserIdentity;
  readonly repositories: RepositoryStats[];
  readonly prQueue: PullRequestReviewItem[];
  readonly staleIssues: IssueHealthItem[];
  readonly ciFailures: WorkflowFailure[];
  readonly growth: RepositoryGrowth[];
  readonly contributors: ContributorActivity[];
  readonly activityFeed: ActivityItem[];
  readonly burnout: BurnoutScore;
  readonly summary: string;
  readonly rateLimit: GitHubRateLimitSnapshot;
}

/**
 * Central GitHub client used by commands and dashboard refresh loops.
 */
export class GitHubClient {
  private readonly graphqlClient: typeof graphql;
  private readonly logger = getChildLogger({ component: 'github-api' });
  private readonly octokit: RestClient;

  private rateLimit: GitHubRateLimitSnapshot = {
    limit: 5000,
    remaining: 5000,
    used: 0,
    resetsAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  };

  public constructor(options: GitHubClientOptions) {
    this.octokit = new RetryingOctokit({
      auth: options.token,
      request: {
        timeout: 15_000,
      },
      retry: {
        enabled: true,
        doNotRetry: [400, 401, 403, 404, 422],
      },
      userAgent: 'git-pulse/0.1.0',
    });

    this.graphqlClient = graphql.defaults({
      headers: {
        authorization: `token ${options.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
  }

  public async getViewer(): Promise<UserIdentity> {
    const response = await this.runGraphql<ViewerResponse>(
      `
        query ViewerContext {
          viewer {
            login
            name
            url
          }
          rateLimit {
            limit
            remaining
            used
            resetAt
          }
        }
      `,
    );

    return {
      login: response.viewer.login,
      name: response.viewer.name ?? undefined,
      url: response.viewer.url,
    };
  }

  public async getRepositories(options: PulseQueryOptions = {}): Promise<RepositoryStats[]> {
    const repositories: RepositoryStats[] = [];
    let cursor: string | null = null;

    do {
      const response: ViewerRepositoriesResponse =
        await this.runGraphql<ViewerRepositoriesResponse>(
          `
          query ViewerRepositories($cursor: String) {
            viewer {
              login
              name
              url
              repositories(
                first: 50
                after: $cursor
                affiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]
                orderBy: { field: PUSHED_AT, direction: DESC }
              ) {
                nodes {
                  name
                  nameWithOwner
                  description
                  url
                  stargazerCount
                  forkCount
                  isArchived
                  isPrivate
                  pushedAt
                  owner {
                    login
                  }
                  watchers {
                    totalCount
                  }
                  issues(states: OPEN) {
                    totalCount
                  }
                  pullRequests(states: OPEN) {
                    totalCount
                  }
                  defaultBranchRef {
                    name
                  }
                }
                pageInfo {
                  hasNextPage
                  endCursor
                }
              }
            }
            rateLimit {
              limit
              remaining
              used
              resetAt
            }
          }
        `,
          { cursor },
        );

      repositories.push(
        ...response.viewer.repositories.nodes
          .filter(
            (node: ViewerRepositoriesResponse['viewer']['repositories']['nodes'][number]) =>
              Boolean(options.includeArchived) || !node.isArchived,
          )
          .map((node: ViewerRepositoriesResponse['viewer']['repositories']['nodes'][number]) => ({
            owner: node.owner.login,
            name: node.name,
            fullName: node.nameWithOwner,
            description: node.description ?? undefined,
            url: node.url,
            stars: node.stargazerCount,
            forks: node.forkCount,
            watchers: node.watchers.totalCount,
            openIssues: node.issues.totalCount,
            openPullRequests: node.pullRequests.totalCount,
            defaultBranch: node.defaultBranchRef?.name ?? 'main',
            lastActivityAt: node.pushedAt ?? undefined,
            isPrivate: node.isPrivate,
            isArchived: node.isArchived,
          })),
      );

      cursor = response.viewer.repositories.pageInfo.hasNextPage
        ? response.viewer.repositories.pageInfo.endCursor
        : null;
    } while (cursor);

    const watchedRepos = new Set((options.watchedRepos ?? []).map((repo) => repo.toLowerCase()));
    const filtered = repositories.filter(
      (repository) =>
        watchedRepos.size === 0 || watchedRepos.has(repository.fullName.toLowerCase()),
    );

    return filtered
      .sort(
        (left, right) =>
          new Date(right.lastActivityAt ?? 0).getTime() -
          new Date(left.lastActivityAt ?? 0).getTime(),
      )
      .slice(0, options.limit && options.limit > 0 ? options.limit : undefined);
  }

  public async getPulseData(options: PulseQueryOptions = {}): Promise<PulseData> {
    const intelligence = await this.collectIntelligence(options);

    return {
      generatedAt: intelligence.generatedAt,
      viewer: intelligence.viewer,
      repositories: intelligence.repositories,
      feed: intelligence.activityFeed,
      prQueue: intelligence.prQueue,
      staleIssues: intelligence.staleIssues,
      ciFailures: intelligence.ciFailures,
      contributorActivity: intelligence.contributors,
      burnout: intelligence.burnout,
      summary: intelligence.summary,
      rateLimit: intelligence.rateLimit,
    };
  }

  public async getDigestData(options: DigestQueryOptions = {}): Promise<DigestData> {
    const intelligence = await this.collectIntelligence(options);

    return {
      generatedAt: intelligence.generatedAt,
      viewer: intelligence.viewer,
      openReviewRequests: intelligence.prQueue.filter((item) => item.needsAttention),
      staleIssues: intelligence.staleIssues,
      ciFailures: intelligence.ciFailures,
      growth: intelligence.growth,
      contributors: intelligence.contributors,
      burnout: intelligence.burnout,
      activityFeed: intelligence.activityFeed,
    };
  }

  public async pollWatchEvents(
    options: WatchQueryOptions = {},
    previousSnapshot?: WatchSnapshot,
  ): Promise<{ snapshot: WatchSnapshot; newEvents: WatchNotificationEvent[] }> {
    const digest = await this.getDigestData({
      ...options,
      sinceDays: options.sinceDays ?? 1,
    });

    const nextEvents: WatchNotificationEvent[] = [
      ...digest.ciFailures.map((failure) => ({
        id: `workflow:${failure.id}`,
        repo: failure.repo,
        title: `${failure.workflowName} is failing`,
        message: `${failure.branch} is red: ${failure.commitMessage}`,
        severity: 'critical' as const,
        url: failure.url,
        occurredAt: failure.failedAt,
      })),
      ...digest.openReviewRequests
        .filter((pullRequest) => pullRequest.urgencyScore >= 60)
        .map((pullRequest) => ({
          id: `pr:${pullRequest.id}`,
          repo: pullRequest.repo,
          title: `PR #${pullRequest.number} needs attention`,
          message: `${pullRequest.title} (${pullRequest.reviewDecision}, ${pullRequest.checkStatus})`,
          severity:
            pullRequest.checkStatus === 'failure' ? ('critical' as const) : ('warning' as const),
          url: pullRequest.url,
          occurredAt: pullRequest.updatedAt,
        })),
      ...digest.staleIssues
        .filter((issue) => issue.isStale)
        .map((issue) => ({
          id: `issue:${issue.id}`,
          repo: issue.repo,
          title: `Issue #${issue.number} is stale`,
          message: `${issue.title} has been inactive for ${issue.ageDays} days.`,
          severity: 'warning' as const,
          url: issue.url,
          occurredAt: issue.updatedAt,
        })),
    ].sort(
      (left, right) => new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime(),
    );

    const previousIds = new Set(previousSnapshot?.criticalItemIds ?? []);
    const newEvents = nextEvents.filter((event) => !previousIds.has(event.id));

    return {
      snapshot: {
        generatedAt: new Date().toISOString(),
        criticalItemIds: nextEvents.map((event) => event.id),
      },
      newEvents,
    };
  }

  public async getRateLimit(): Promise<GitHubRateLimitSnapshot> {
    const response = await this.runGraphql<RateLimitResponse>(
      `
        query RateLimitOnly {
          rateLimit {
            limit
            remaining
            used
            resetAt
          }
        }
      `,
    );

    return this.toRateLimitSnapshot(response.rateLimit);
  }

  private async collectIntelligence(options: PulseQueryOptions): Promise<CollectedIntelligence> {
    const staleIssueDays = options.staleIssueDays ?? 7;
    const sinceDays = options.sinceDays ?? 1;
    const sinceDate = new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000);
    const viewer = await this.getViewer();
    const repositories = await this.getRepositories(options);

    const bundles = await mapWithConcurrency(repositories, 4, async (repository) => {
      const [insights, events, failures] = await Promise.all([
        this.getRepositoryInsights(repository, viewer.login, staleIssueDays),
        this.getRepositoryEvents(repository, sinceDate),
        this.getWorkflowFailures(repository, sinceDate),
      ]);

      return {
        repository,
        pullRequests: insights.pullRequests,
        issues: insights.issues,
        events,
        failures,
      } satisfies RepositoryBundle;
    });

    const prQueue = bundles
      .flatMap((bundle) => bundle.pullRequests)
      .sort((left, right) => right.urgencyScore - left.urgencyScore);
    const staleIssues = bundles
      .flatMap((bundle) => bundle.issues)
      .filter((issue) => issue.isStale)
      .sort((left, right) => right.ageDays - left.ageDays);
    const ciFailures = bundles
      .flatMap((bundle) => bundle.failures)
      .sort(
        (left, right) => new Date(right.failedAt).getTime() - new Date(left.failedAt).getTime(),
      );
    const activityFeed = bundles
      .flatMap((bundle) =>
        bundle.events
          .map((event) => mapRepoEventToActivity(event, viewer.login))
          .filter((item): item is ActivityItem => item !== null),
      )
      .sort(
        (left, right) => new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime(),
      )
      .slice(0, 40);
    const contributors = buildContributorActivity(bundles, sinceDate);
    const growth = bundles
      .map((bundle) => buildRepositoryGrowth(bundle, viewer.login, sinceDate))
      .sort((left, right) => scoreGrowth(right) - scoreGrowth(left));
    const burnout = buildBurnoutScore(prQueue, activityFeed, staleIssues, ciFailures, viewer.login);
    const generatedAt = new Date().toISOString();

    return {
      generatedAt,
      viewer,
      repositories,
      prQueue,
      staleIssues,
      ciFailures,
      growth,
      contributors,
      activityFeed,
      burnout,
      summary: buildWorkspaceSummary(prQueue, staleIssues, ciFailures, repositories.length),
      rateLimit: this.rateLimit,
    };
  }

  private async getRepositoryInsights(
    repository: RepositoryStats,
    viewerLogin: string,
    staleIssueDays: number,
  ): Promise<{ pullRequests: PullRequestReviewItem[]; issues: IssueHealthItem[] }> {
    const response = await this.runGraphql<RepositoryInsightsResponse>(
      `
        query RepositoryInsights($owner: String!, $name: String!) {
          repository(owner: $owner, name: $name) {
            pullRequests(first: 20, states: OPEN, orderBy: { field: UPDATED_AT, direction: DESC }) {
              nodes {
                id
                number
                title
                url
                createdAt
                updatedAt
                isDraft
                reviewDecision
                author {
                  login
                }
                comments {
                  totalCount
                }
                reviewRequests(first: 10) {
                  nodes {
                    requestedReviewer {
                      __typename
                      ... on User {
                        login
                      }
                      ... on Team {
                        name
                      }
                    }
                  }
                }
                statusCheckRollup {
                  state
                }
              }
            }
            issues(first: 20, states: OPEN, orderBy: { field: UPDATED_AT, direction: ASC }) {
              nodes {
                id
                number
                title
                url
                updatedAt
                author {
                  login
                }
                comments {
                  totalCount
                }
                assignees(first: 1) {
                  totalCount
                }
                labels(first: 10) {
                  nodes {
                    name
                  }
                }
              }
            }
          }
          rateLimit {
            limit
            remaining
            used
            resetAt
          }
        }
      `,
      {
        owner: repository.owner,
        name: repository.name,
      },
    );

    if (!response.repository) {
      return {
        pullRequests: [],
        issues: [],
      };
    }

    const pullRequests = response.repository.pullRequests.nodes.map((pullRequest) => {
      const requestedReviewers = pullRequest.reviewRequests.nodes
        .map((node) => {
          const reviewer = node.requestedReviewer;

          if (!reviewer) {
            return null;
          }

          return reviewer.__typename === 'User' ? reviewer.login : `team:${reviewer.name}`;
        })
        .filter((reviewer): reviewer is string => Boolean(reviewer));
      const reviewDecision = mapReviewDecision(pullRequest.reviewDecision);
      const checkStatus = mapCheckStatus(pullRequest.statusCheckRollup?.state);
      const urgencyScore = calculateUrgencyScore({
        requestedReviewers,
        viewerLogin,
        reviewDecision,
        checkStatus,
        isDraft: pullRequest.isDraft,
        updatedAt: pullRequest.updatedAt,
      });

      return {
        id: pullRequest.id,
        repo: repository.fullName,
        number: pullRequest.number,
        title: pullRequest.title,
        author: pullRequest.author?.login ?? 'ghost',
        url: pullRequest.url,
        createdAt: pullRequest.createdAt,
        updatedAt: pullRequest.updatedAt,
        reviewDecision,
        checkStatus,
        isDraft: pullRequest.isDraft,
        commentsCount: pullRequest.comments.totalCount,
        requestedReviewers,
        ageHours: Math.max(
          1,
          Math.floor((Date.now() - new Date(pullRequest.createdAt).getTime()) / (60 * 60 * 1000)),
        ),
        urgencyScore,
        needsAttention:
          !pullRequest.isDraft &&
          (requestedReviewers.some(
            (reviewer) => reviewer.toLowerCase() === viewerLogin.toLowerCase(),
          ) ||
            reviewDecision === 'changes_requested' ||
            checkStatus === 'failure'),
      } satisfies PullRequestReviewItem;
    });

    const issues = response.repository.issues.nodes.map((issue) => {
      const ageDays = Math.max(
        1,
        Math.floor((Date.now() - new Date(issue.updatedAt).getTime()) / (24 * 60 * 60 * 1000)),
      );

      return {
        id: issue.id,
        repo: repository.fullName,
        number: issue.number,
        title: issue.title,
        url: issue.url,
        author: issue.author?.login ?? 'ghost',
        labels: issue.labels.nodes.map((label) => label.name),
        updatedAt: issue.updatedAt,
        comments: issue.comments.totalCount,
        ageDays,
        isAssigned: issue.assignees.totalCount > 0,
        isStale: ageDays >= staleIssueDays,
      } satisfies IssueHealthItem;
    });

    return {
      pullRequests,
      issues,
    };
  }

  private async getRepositoryEvents(
    repository: RepositoryStats,
    sinceDate: Date,
  ): Promise<RepoEvent[]> {
    const events: RepoEvent[] = [];

    try {
      for await (const response of this.octokit.paginate.iterator(
        this.octokit.activity.listRepoEvents,
        {
          owner: repository.owner,
          repo: repository.name,
          per_page: 100,
        },
      )) {
        this.updateRateLimitFromHeaders(response.headers);

        const pageEvents = response.data.filter(
          (event) => new Date(getEventTimestamp(event)).getTime() >= sinceDate.getTime(),
        );
        events.push(...pageEvents);

        const oldestEvent = response.data.at(-1);
        if (
          !oldestEvent ||
          new Date(getEventTimestamp(oldestEvent)).getTime() < sinceDate.getTime()
        ) {
          break;
        }
      }
    } catch (error) {
      const normalized = normalizeError(error);
      this.logger.warn(
        { repo: repository.fullName, error: normalized.message },
        'Unable to read repository events; continuing with partial intelligence.',
      );
    }

    return events;
  }

  private async getWorkflowFailures(
    repository: RepositoryStats,
    sinceDate: Date,
  ): Promise<WorkflowFailure[]> {
    const failures: WorkflowFailure[] = [];
    const failureConclusions = new Set([
      'failure',
      'timed_out',
      'action_required',
      'startup_failure',
      'cancelled',
    ]);

    try {
      for await (const response of this.octokit.paginate.iterator(
        this.octokit.actions.listWorkflowRunsForRepo,
        {
          owner: repository.owner,
          repo: repository.name,
          per_page: 100,
        },
      )) {
        this.updateRateLimitFromHeaders(response.headers);
        const workflowRuns = response.data as WorkflowRun[];

        failures.push(
          ...workflowRuns
            .filter((run: WorkflowRun) => {
              const timestamp = run.updated_at ?? run.created_at;
              return (
                Boolean(timestamp) &&
                new Date(timestamp as string).getTime() >= sinceDate.getTime() &&
                failureConclusions.has(run.conclusion ?? '')
              );
            })
            .map((run: WorkflowRun) => mapWorkflowFailure(repository.fullName, run)),
        );

        const oldestRun = workflowRuns.at(-1);
        const oldestTimestamp = oldestRun?.updated_at ?? oldestRun?.created_at;
        if (!oldestTimestamp || new Date(oldestTimestamp).getTime() < sinceDate.getTime()) {
          break;
        }
      }
    } catch (error) {
      const normalized = normalizeError(error);
      this.logger.warn(
        { repo: repository.fullName, error: normalized.message },
        'Unable to read workflow runs; continuing with partial intelligence.',
      );
    }

    return failures;
  }

  private async runGraphql<T>(
    query: string,
    variables?: Record<string, string | null>,
  ): Promise<T> {
    await this.waitForRateLimitWindow();

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await this.graphqlClient<T>(query, variables);

        if (isRateLimitResponse(response)) {
          this.rateLimit = this.toRateLimitSnapshot(response.rateLimit);
        }

        return response;
      } catch (error) {
        const normalized = normalizeError(error);
        this.logger.warn(
          { attempt, error: normalized.message },
          'GraphQL request failed; retrying if attempts remain.',
        );

        if (attempt === 3) {
          throw error;
        }

        await delay(attempt * 750);
      }
    }

    throw new Error('GraphQL request exhausted all retries.');
  }

  private updateRateLimitFromHeaders(
    headers: Record<string, string | number | string[] | undefined>,
  ): void {
    const limit = headers['x-ratelimit-limit'];
    const remaining = headers['x-ratelimit-remaining'];
    const used = headers['x-ratelimit-used'];
    const reset = headers['x-ratelimit-reset'];

    if (!limit || !remaining || !used || !reset) {
      return;
    }

    this.rateLimit = {
      limit: Number(limit),
      remaining: Number(remaining),
      used: Number(used),
      resetsAt: new Date(Number(reset) * 1000).toISOString(),
    };
  }

  private async waitForRateLimitWindow(): Promise<void> {
    if (this.rateLimit.remaining > 0) {
      return;
    }

    const resetTime = new Date(this.rateLimit.resetsAt).getTime();
    const waitMs = Math.max(0, resetTime - Date.now());

    if (waitMs > 0) {
      this.logger.info({ waitMs }, 'GitHub rate limit exhausted; waiting for reset.');
      await delay(waitMs);
    }
  }

  private toRateLimitSnapshot(rateLimit: RateLimitResponse['rateLimit']): GitHubRateLimitSnapshot {
    return {
      limit: rateLimit.limit,
      remaining: rateLimit.remaining,
      used: rateLimit.used,
      resetsAt: rateLimit.resetAt,
    };
  }
}

function isRateLimitResponse(value: unknown): value is RateLimitResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'rateLimit' in value &&
    typeof (value as RateLimitResponse).rateLimit.remaining === 'number'
  );
}

function mapReviewDecision(input: string | null): ReviewDecision {
  switch (input) {
    case 'APPROVED':
      return 'approved';
    case 'CHANGES_REQUESTED':
      return 'changes_requested';
    case 'REVIEW_REQUIRED':
      return 'review_required';
    case 'COMMENTED':
      return 'commented';
    default:
      return 'unknown';
  }
}

function mapCheckStatus(input?: string | null): CheckStatus {
  switch (input) {
    case 'SUCCESS':
      return 'success';
    case 'EXPECTED':
    case 'PENDING':
      return 'pending';
    case 'FAILURE':
    case 'ERROR':
      return 'failure';
    default:
      return 'neutral';
  }
}

function calculateUrgencyScore(input: {
  readonly requestedReviewers: string[];
  readonly viewerLogin: string;
  readonly reviewDecision: ReviewDecision;
  readonly checkStatus: CheckStatus;
  readonly isDraft: boolean;
  readonly updatedAt: string;
}): number {
  const requestedForViewer = input.requestedReviewers.some(
    (reviewer) => reviewer.toLowerCase() === input.viewerLogin.toLowerCase(),
  );
  const ageHours = Math.floor(
    (Date.now() - new Date(input.updatedAt).getTime()) / (60 * 60 * 1000),
  );

  let score = 0;
  if (requestedForViewer) {
    score += 40;
  }
  if (input.reviewDecision === 'changes_requested') {
    score += 20;
  }
  if (input.checkStatus === 'failure') {
    score += 25;
  }
  if (input.checkStatus === 'pending') {
    score += 10;
  }
  if (ageHours > 24) {
    score += 15;
  }
  if (ageHours > 72) {
    score += 10;
  }
  if (input.isDraft) {
    score -= 20;
  }

  return Math.max(0, Math.min(100, score));
}

function mapWorkflowFailure(repo: string, run: WorkflowRun): WorkflowFailure {
  return {
    id: String(run.id),
    repo,
    workflowName: run.name ?? run.display_title ?? 'Unknown workflow',
    branch: run.head_branch ?? 'unknown',
    status: run.status ?? 'unknown',
    conclusion: run.conclusion ?? 'unknown',
    url: run.html_url,
    failedAt: run.updated_at ?? run.created_at,
    commitSha: run.head_sha ?? 'unknown',
    commitMessage: run.display_title ?? 'Workflow run failed',
  };
}

function mapRepoEventToActivity(event: RepoEvent, viewerLogin: string): ActivityItem | null {
  const payload = event.payload as Record<string, any>;
  const repoName = event.repo.name;
  const actor = event.actor?.login ?? 'unknown';
  const occurredAt = getEventTimestamp(event);

  switch (event.type) {
    case 'PushEvent':
      return {
        id: event.id,
        type: 'push',
        repo: repoName,
        actor,
        title: 'Code pushed',
        summary: `${actor} pushed ${(payload.commits as unknown[] | undefined)?.length ?? 0} commit(s) to ${(payload.ref as string | undefined)?.replace('refs/heads/', '') ?? 'a branch'}.`,
        occurredAt,
        severity: 'info',
        isActionRequired: false,
        metadata: {
          commits: (payload.commits as unknown[] | undefined)?.length ?? 0,
        },
      };
    case 'PullRequestEvent': {
      const action = payload.action as string | undefined;
      const merged = Boolean(payload.pull_request?.merged);
      return {
        id: event.id,
        type: action === 'review_requested' ? 'review_requested' : 'pull_request',
        repo: repoName,
        actor,
        title: action === 'review_requested' ? 'Review requested' : 'Pull request updated',
        summary: `${actor} ${action ?? 'updated'} PR #${payload.number ?? '?'}.`,
        url: payload.pull_request?.html_url as string | undefined,
        occurredAt,
        severity: action === 'review_requested' || merged ? 'warning' : 'info',
        isActionRequired: action === 'review_requested',
        metadata: {
          action: action ?? 'unknown',
          merged,
        },
      };
    }
    case 'PullRequestReviewEvent':
      return {
        id: event.id,
        type: 'review_submitted',
        repo: repoName,
        actor,
        title: 'Review submitted',
        summary: `${actor} submitted a ${String(payload.review?.state ?? 'review').toLowerCase()} review.`,
        url: payload.pull_request?.html_url as string | undefined,
        occurredAt,
        severity:
          String(payload.review?.state ?? '').toUpperCase() === 'CHANGES_REQUESTED'
            ? 'warning'
            : 'info',
        isActionRequired: false,
      };
    case 'IssuesEvent':
      return {
        id: event.id,
        type: 'issue',
        repo: repoName,
        actor,
        title: 'Issue activity',
        summary: `${actor} ${payload.action ?? 'updated'} issue #${payload.issue?.number ?? '?'}.`,
        url: payload.issue?.html_url as string | undefined,
        occurredAt,
        severity: payload.action === 'reopened' ? 'warning' : 'info',
        isActionRequired: false,
        metadata: {
          action: payload.action ?? 'unknown',
        },
      };
    case 'IssueCommentEvent': {
      const isMention = String(payload.comment?.body ?? '').includes(`@${viewerLogin}`);
      return {
        id: event.id,
        type: isMention ? 'mention' : 'comment',
        repo: repoName,
        actor,
        title: isMention ? 'Mentioned in comment' : 'Comment added',
        summary: `${actor} commented on issue or PR #${payload.issue?.number ?? '?'}.`,
        url: payload.comment?.html_url as string | undefined,
        occurredAt,
        severity: isMention ? 'warning' : 'info',
        isActionRequired: isMention,
      };
    }
    case 'WatchEvent':
      return {
        id: event.id,
        type: 'star',
        repo: repoName,
        actor,
        title: 'Repository starred',
        summary: `${actor} starred ${repoName}.`,
        occurredAt,
        severity: 'success',
        isActionRequired: false,
      };
    case 'ForkEvent':
      return {
        id: event.id,
        type: 'fork',
        repo: repoName,
        actor,
        title: 'Repository forked',
        summary: `${actor} forked ${repoName}.`,
        occurredAt,
        severity: 'success',
        isActionRequired: false,
      };
    case 'ReleaseEvent':
      return {
        id: event.id,
        type: 'release',
        repo: repoName,
        actor,
        title: 'Release published',
        summary: `${actor} published ${payload.release?.tag_name ?? 'a release'}.`,
        url: payload.release?.html_url as string | undefined,
        occurredAt,
        severity: 'success',
        isActionRequired: false,
      };
    default:
      return null;
  }
}

function buildContributorActivity(
  bundles: RepositoryBundle[],
  sinceDate: Date,
): ContributorActivity[] {
  const contributors = new Map<
    string,
    {
      repos: Set<string>;
      commits: number;
      reviews: number;
      pullRequestsOpened: number;
      issuesOpened: number;
      lastActiveAt?: string | undefined;
    }
  >();

  for (const bundle of bundles) {
    for (const event of bundle.events) {
      if (new Date(getEventTimestamp(event)).getTime() < sinceDate.getTime()) {
        continue;
      }

      const login = event.actor?.login;
      if (!login) {
        continue;
      }

      const record = contributors.get(login) ?? {
        repos: new Set<string>(),
        commits: 0,
        reviews: 0,
        pullRequestsOpened: 0,
        issuesOpened: 0,
        lastActiveAt: undefined as string | undefined,
      };

      record.repos.add(bundle.repository.fullName);
      record.lastActiveAt = latestTimestamp(record.lastActiveAt, getEventTimestamp(event));

      const payload = event.payload as Record<string, any>;
      switch (event.type) {
        case 'PushEvent':
          record.commits += (payload.commits as unknown[] | undefined)?.length ?? 0;
          break;
        case 'PullRequestReviewEvent':
          record.reviews += 1;
          break;
        case 'PullRequestEvent':
          if (payload.action === 'opened') {
            record.pullRequestsOpened += 1;
          }
          break;
        case 'IssuesEvent':
          if (payload.action === 'opened') {
            record.issuesOpened += 1;
          }
          break;
        default:
          break;
      }

      contributors.set(login, record);
    }
  }

  return [...contributors.entries()]
    .map(([login, record]) => ({
      login,
      reposTouched: record.repos.size,
      commits: record.commits,
      reviews: record.reviews,
      pullRequestsOpened: record.pullRequestsOpened,
      issuesOpened: record.issuesOpened,
      lastActiveAt: record.lastActiveAt,
    }))
    .sort(
      (left, right) =>
        right.commits +
        right.reviews +
        right.pullRequestsOpened +
        right.issuesOpened -
        (left.commits + left.reviews + left.pullRequestsOpened + left.issuesOpened),
    )
    .slice(0, 10);
}

function buildRepositoryGrowth(
  bundle: RepositoryBundle,
  viewerLogin: string,
  sinceDate: Date,
): RepositoryGrowth {
  const uniqueContributors = new Set<string>();
  let starsToday = 0;
  let forksToday = 0;
  let mergedPullRequests = 0;
  let openedPullRequests = 0;

  for (const event of bundle.events) {
    if (new Date(getEventTimestamp(event)).getTime() < sinceDate.getTime()) {
      continue;
    }

    const payload = event.payload as Record<string, any>;
    if (event.actor?.login && event.actor.login !== viewerLogin) {
      uniqueContributors.add(event.actor.login);
    }

    switch (event.type) {
      case 'WatchEvent':
        starsToday += 1;
        break;
      case 'ForkEvent':
        forksToday += 1;
        break;
      case 'PullRequestEvent':
        if (payload.action === 'opened') {
          openedPullRequests += 1;
        }
        if (payload.action === 'closed' && Boolean(payload.pull_request?.merged)) {
          mergedPullRequests += 1;
        }
        break;
      default:
        break;
    }
  }

  return {
    repo: bundle.repository.fullName,
    starsToday,
    forksToday,
    mergedPullRequests,
    openedPullRequests,
    newContributors: uniqueContributors.size,
  };
}

function scoreGrowth(growth: RepositoryGrowth): number {
  return (
    growth.starsToday * 3 +
    growth.forksToday * 3 +
    growth.newContributors * 2 +
    growth.mergedPullRequests +
    growth.openedPullRequests
  );
}

function buildBurnoutScore(
  prQueue: PullRequestReviewItem[],
  feed: ActivityItem[],
  staleIssues: IssueHealthItem[],
  ciFailures: WorkflowFailure[],
  viewerLogin: string,
): BurnoutScore {
  const attentionItems = prQueue.filter((item) => item.needsAttention);
  const afterHoursActivity = feed.filter((item) => {
    if (item.actor.toLowerCase() !== viewerLogin.toLowerCase()) {
      return false;
    }

    const hour = new Date(item.occurredAt).getHours();
    return hour < 6 || hour >= 21;
  }).length;
  const activeRepos = new Set(feed.map((item) => item.repo)).size;

  const reviewLoad = Math.min(35, attentionItems.length * 12);
  const afterHoursLoad = Math.min(25, afterHoursActivity * 8);
  const staleQueue = Math.min(20, (staleIssues.length + ciFailures.length) * 4);
  const contextSwitching = Math.min(20, activeRepos * 3);
  const score = reviewLoad + afterHoursLoad + staleQueue + contextSwitching;
  const level: BurnoutLevel =
    score >= 75 ? 'critical' : score >= 50 ? 'elevated' : score >= 25 ? 'moderate' : 'low';

  const reasons = [
    reviewLoad >= 20 ? `${attentionItems.length} pull request(s) need attention.` : '',
    afterHoursLoad >= 16 ? 'Recent after-hours activity suggests fatigue risk.' : '',
    staleQueue >= 12 ? 'Backlog pressure is growing across issues and workflows.' : '',
    contextSwitching >= 12 ? 'Active work is spread across many repositories.' : '',
  ].filter(Boolean);

  return {
    score,
    level,
    reasons,
    signalBreakdown: {
      reviewLoad,
      afterHoursActivity: afterHoursLoad,
      staleQueue,
      contextSwitching,
    },
  };
}

function buildWorkspaceSummary(
  prQueue: PullRequestReviewItem[],
  staleIssues: IssueHealthItem[],
  ciFailures: WorkflowFailure[],
  repositoryCount: number,
): string {
  const attentionPrs = prQueue.filter((item) => item.needsAttention).length;

  return `${attentionPrs} PRs need attention, ${ciFailures.length} workflows are failing, and ${staleIssues.length} issues are stale across ${repositoryCount} repositories.`;
}

function latestTimestamp(left?: string, right?: string): string | undefined {
  if (!left) {
    return right;
  }

  if (!right) {
    return left;
  }

  return new Date(right).getTime() > new Date(left).getTime() ? right : left;
}

function getEventTimestamp(event: RepoEvent): string {
  return event.created_at ?? new Date().toISOString();
}

async function mapWithConcurrency<TInput, TOutput>(
  items: readonly TInput[],
  concurrency: number,
  mapper: (item: TInput) => Promise<TOutput>,
): Promise<TOutput[]> {
  const results: TOutput[] = [];
  const queue = [...items];
  const workers = Array.from(
    { length: Math.max(1, Math.min(concurrency, items.length)) },
    async () => {
      while (queue.length > 0) {
        const next = queue.shift();
        if (!next) {
          return;
        }

        results.push(await mapper(next));
      }
    },
  );

  await Promise.all(workers);

  return results;
}
