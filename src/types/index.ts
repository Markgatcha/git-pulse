/**
 * Shared domain types for git-pulse commands, API clients, and terminal UI components.
 */

export type LogLevel = 'silent' | 'error' | 'info' | 'debug';

export type SeverityLevel = 'info' | 'success' | 'warning' | 'critical';

export type ActivityType =
  | 'push'
  | 'pull_request'
  | 'issue'
  | 'review_requested'
  | 'review_submitted'
  | 'ci_failure'
  | 'ci_success'
  | 'release'
  | 'star'
  | 'fork'
  | 'mention'
  | 'comment';

export type ReviewDecision =
  | 'approved'
  | 'changes_requested'
  | 'review_required'
  | 'commented'
  | 'unknown';

export type CheckStatus = 'success' | 'failure' | 'pending' | 'neutral';

export type BurnoutLevel = 'low' | 'moderate' | 'elevated' | 'critical';

export type AuthStrategy = 'device' | 'pat';

export interface NotificationPreferences {
  readonly reviewRequested: boolean;
  readonly ciFailures: boolean;
  readonly staleIssues: boolean;
  readonly stars: boolean;
  readonly forks: boolean;
  readonly mentions: boolean;
}

export interface DashboardPreferences {
  readonly refreshIntervalMs: number;
  readonly showBurnout: boolean;
  readonly compactMode: boolean;
}

export interface GitPulseConfig {
  readonly githubToken?: string | undefined;
  readonly githubClientId?: string | undefined;
  readonly githubUserLogin?: string | undefined;
  readonly openaiApiKey?: string | undefined;
  readonly watchedRepos: string[];
  readonly pollingIntervalMs: number;
  readonly activityLookbackDays: number;
  readonly staleIssueDays: number;
  readonly notifications: NotificationPreferences;
  readonly defaultView: 'summary' | 'dashboard';
  readonly theme: 'system' | 'dark' | 'light';
  readonly logLevel: LogLevel;
  readonly dashboard: DashboardPreferences;
  readonly authStrategy?: AuthStrategy | undefined;
}

export interface SanitizedGitPulseConfig extends Omit<
  GitPulseConfig,
  'githubToken' | 'openaiApiKey'
> {
  readonly githubToken: string;
  readonly openaiApiKey: string;
}

export interface UserIdentity {
  readonly login: string;
  readonly name?: string | undefined;
  readonly url: string;
}

export interface RepositoryStats {
  readonly owner: string;
  readonly name: string;
  readonly fullName: string;
  readonly description?: string | undefined;
  readonly url: string;
  readonly stars: number;
  readonly forks: number;
  readonly watchers: number;
  readonly openIssues: number;
  readonly openPullRequests: number;
  readonly defaultBranch: string;
  readonly lastActivityAt?: string | undefined;
  readonly isPrivate: boolean;
  readonly isArchived: boolean;
}

export interface ActivityItem {
  readonly id: string;
  readonly type: ActivityType;
  readonly repo: string;
  readonly actor: string;
  readonly title: string;
  readonly summary: string;
  readonly url?: string | undefined;
  readonly occurredAt: string;
  readonly severity: SeverityLevel;
  readonly isActionRequired: boolean;
  readonly metadata?: Record<string, boolean | number | string> | undefined;
}

export interface PullRequestReviewItem {
  readonly id: string;
  readonly repo: string;
  readonly number: number;
  readonly title: string;
  readonly author: string;
  readonly url: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly reviewDecision: ReviewDecision;
  readonly checkStatus: CheckStatus;
  readonly isDraft: boolean;
  readonly commentsCount: number;
  readonly requestedReviewers: string[];
  readonly ageHours: number;
  readonly urgencyScore: number;
  readonly needsAttention: boolean;
}

export interface IssueHealthItem {
  readonly id: string;
  readonly repo: string;
  readonly number: number;
  readonly title: string;
  readonly url: string;
  readonly author: string;
  readonly labels: string[];
  readonly updatedAt: string;
  readonly comments: number;
  readonly ageDays: number;
  readonly isAssigned: boolean;
  readonly isStale: boolean;
}

export interface WorkflowFailure {
  readonly id: string;
  readonly repo: string;
  readonly workflowName: string;
  readonly branch: string;
  readonly status: string;
  readonly conclusion: string;
  readonly url: string;
  readonly failedAt: string;
  readonly commitSha: string;
  readonly commitMessage: string;
}

export interface RepositoryGrowth {
  readonly repo: string;
  readonly starsToday: number;
  readonly forksToday: number;
  readonly mergedPullRequests: number;
  readonly openedPullRequests: number;
  readonly newContributors: number;
}

export interface ContributorActivity {
  readonly login: string;
  readonly reposTouched: number;
  readonly commits: number;
  readonly reviews: number;
  readonly pullRequestsOpened: number;
  readonly issuesOpened: number;
  readonly lastActiveAt?: string | undefined;
}

export interface BurnoutScore {
  readonly score: number;
  readonly level: BurnoutLevel;
  readonly reasons: string[];
  readonly signalBreakdown: {
    readonly reviewLoad: number;
    readonly afterHoursActivity: number;
    readonly staleQueue: number;
    readonly contextSwitching: number;
  };
}

export interface PulseData {
  readonly generatedAt: string;
  readonly viewer: UserIdentity;
  readonly repositories: RepositoryStats[];
  readonly feed: ActivityItem[];
  readonly prQueue: PullRequestReviewItem[];
  readonly staleIssues: IssueHealthItem[];
  readonly ciFailures: WorkflowFailure[];
  readonly contributorActivity: ContributorActivity[];
  readonly burnout: BurnoutScore;
  readonly summary: string;
  readonly rateLimit: GitHubRateLimitSnapshot;
}

export interface DigestData {
  readonly generatedAt: string;
  readonly viewer: UserIdentity;
  readonly openReviewRequests: PullRequestReviewItem[];
  readonly staleIssues: IssueHealthItem[];
  readonly ciFailures: WorkflowFailure[];
  readonly growth: RepositoryGrowth[];
  readonly contributors: ContributorActivity[];
  readonly burnout: BurnoutScore;
  readonly activityFeed: ActivityItem[];
}

export interface GitHubRateLimitSnapshot {
  readonly limit: number;
  readonly remaining: number;
  readonly used: number;
  readonly resetsAt: string;
}

export interface WatchSnapshot {
  readonly generatedAt: string;
  readonly criticalItemIds: string[];
}

export interface WatchNotificationEvent {
  readonly id: string;
  readonly repo: string;
  readonly title: string;
  readonly message: string;
  readonly severity: SeverityLevel;
  readonly url?: string | undefined;
  readonly occurredAt: string;
}

export interface PulseQueryOptions {
  readonly watchedRepos?: string[];
  readonly limit?: number | undefined;
  readonly includeArchived?: boolean | undefined;
  readonly staleIssueDays?: number | undefined;
  readonly sinceDays?: number | undefined;
}

export interface DigestQueryOptions extends PulseQueryOptions {
  readonly includeMergedSignals?: boolean | undefined;
}

export interface WatchQueryOptions extends PulseQueryOptions {
  readonly criticalOnly?: boolean | undefined;
}

export interface GitHubClientOptions {
  readonly token: string;
  readonly loggerLevel?: LogLevel;
}

export interface OpenAiClientOptions {
  readonly apiKey?: string | undefined;
  readonly model?: string | undefined;
}

export interface DigestGenerationResult {
  readonly content: string;
  readonly source: 'openai' | 'fallback';
}

export interface DeviceFlowPayload {
  readonly device_code: string;
  readonly user_code: string;
  readonly verification_uri: string;
  readonly expires_in: number;
  readonly interval: number;
}

export interface DeviceFlowTokenResponse {
  readonly access_token?: string | undefined;
  readonly error?: string | undefined;
  readonly error_description?: string | undefined;
  readonly refresh_token?: string | undefined;
  readonly token_type?: string | undefined;
  readonly scope?: string | undefined;
}
