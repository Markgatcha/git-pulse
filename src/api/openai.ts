/**
 * OpenAI digest client with deterministic fallback summaries when AI access is unavailable.
 */

import OpenAI from 'openai';

import type { DigestData, DigestGenerationResult, OpenAiClientOptions } from '../types/index.js';
import { formatBurnoutLabel, pluralize } from '../utils/format.js';
import { getChildLogger, normalizeError } from '../utils/logger.js';

const defaultModel = 'gpt-4o';

/**
 * Wrapper around the OpenAI SDK for markdown digest generation.
 */
export class OpenAiDigestClient {
  private readonly client: OpenAI | undefined;
  private readonly logger = getChildLogger({ component: 'openai-digest' });
  private readonly model: string;

  public constructor(options: OpenAiClientOptions) {
    this.model = options.model ?? defaultModel;
    this.client = options.apiKey ? new OpenAI({ apiKey: options.apiKey }) : undefined;
  }

  public async generateDigest(data: DigestData): Promise<DigestGenerationResult> {
    if (!this.client) {
      return {
        content: buildFallbackDigest(data),
        source: 'fallback',
      };
    }

    try {
      const completion = await this.client.chat.completions.create({
        model: this.model,
        temperature: 0.3,
        messages: [
          {
            role: 'system',
            content:
              'You are git-pulse, an experienced engineering chief of staff. Produce concise markdown with actionable priorities, operational risk, and positive momentum. Never invent facts that are not in the provided data.',
          },
          {
            role: 'user',
            content: buildDigestPrompt(data),
          },
        ],
      });

      const content = completion.choices[0]?.message?.content?.trim();
      if (!content) {
        throw new Error('OpenAI returned an empty digest.');
      }

      return {
        content,
        source: 'openai',
      };
    } catch (error) {
      const normalized = normalizeError(error);
      this.logger.warn(
        { error: normalized.message },
        'OpenAI digest generation failed; falling back to deterministic summary.',
      );

      return {
        content: buildFallbackDigest(data),
        source: 'fallback',
      };
    }
  }
}

/**
 * Builds the prompt sent to OpenAI for daily digest generation.
 *
 * @param data Digest payload assembled from GitHub activity and workflow intelligence.
 * @returns Prompt text instructing the model how to summarize the digest.
 */
export function buildDigestPrompt(data: DigestData): string {
  return [
    'Create a daily GitHub mission-control digest in markdown.',
    'Use the following sections in this order:',
    '1. TL;DR',
    '2. What needs attention now',
    '3. CI and operational risk',
    '4. Repo momentum',
    '5. Burnout watch',
    '6. Recommended next moves',
    '',
    'Tone: decisive, optimistic, and specific.',
    'Constraints:',
    '- Keep the digest under 450 words.',
    '- Call out exact repo names and PR numbers when relevant.',
    '- Mention positive momentum, not only risk.',
    '- Do not include implementation details about APIs or data collection.',
    '',
    'Digest payload:',
    JSON.stringify(
      {
        generatedAt: data.generatedAt,
        viewer: data.viewer,
        openReviewRequests: data.openReviewRequests.slice(0, 10),
        staleIssues: data.staleIssues.slice(0, 10),
        ciFailures: data.ciFailures.slice(0, 10),
        growth: data.growth.slice(0, 10),
        contributors: data.contributors.slice(0, 10),
        burnout: data.burnout,
        activityFeed: data.activityFeed.slice(0, 12),
      },
      null,
      2,
    ),
  ].join('\n');
}

/**
 * Builds a deterministic markdown digest for environments without OpenAI access.
 *
 * @param data Digest payload assembled from GitHub activity and workflow intelligence.
 * @returns A markdown digest that remains useful without AI summarization.
 */
export function buildFallbackDigest(data: DigestData): string {
  const topReviewItems = data.openReviewRequests
    .slice(0, 5)
    .map(
      (item) =>
        `- **${item.repo}#${item.number}** — ${item.title} (${item.reviewDecision}, ${item.checkStatus}, ${item.ageHours}h old)`,
    );
  const failingWorkflows = data.ciFailures
    .slice(0, 5)
    .map(
      (failure) =>
        `- **${failure.repo}** — ${failure.workflowName} on \`${failure.branch}\` failed (${failure.commitMessage})`,
    );
  const staleIssues = data.staleIssues
    .slice(0, 5)
    .map(
      (issue) =>
        `- **${issue.repo}#${issue.number}** — ${issue.title} has been quiet for ${issue.ageDays} day(s)`,
    );
  const momentum = data.growth
    .slice(0, 5)
    .map(
      (growth) =>
        `- **${growth.repo}** — ${pluralize(growth.starsToday, 'new star')}, ${pluralize(growth.forksToday, 'new fork')}, ${pluralize(growth.mergedPullRequests, 'merged PR')}`,
    );
  const contributors = data.contributors
    .slice(0, 5)
    .map(
      (contributor) =>
        `- **${contributor.login}** — ${pluralize(contributor.commits, 'commit')}, ${pluralize(contributor.reviews, 'review')}, ${pluralize(contributor.pullRequestsOpened, 'opened PR')}`,
    );
  const recentActivity = data.activityFeed
    .slice(0, 5)
    .map((item) => `- **${item.repo}** — ${item.summary}`);

  return [
    `# Daily GitHub Pulse — ${data.viewer.login}`,
    '',
    '## TL;DR',
    `- ${pluralize(data.openReviewRequests.length, 'pull request')} need direct attention.`,
    `- ${pluralize(data.ciFailures.length, 'workflow')} are failing right now.`,
    `- ${pluralize(data.staleIssues.length, 'stale issue')} may need triage or reassignment.`,
    `- Burnout watch: **${formatBurnoutLabel(data.burnout)}**.`,
    '',
    '## What needs attention now',
    ...(topReviewItems.length > 0 ? topReviewItems : ['- No review queue hotspots right now.']),
    '',
    '## CI and operational risk',
    ...(failingWorkflows.length > 0
      ? failingWorkflows
      : ['- No failing workflows detected in the selected window.']),
    '',
    '## Stale backlog',
    ...(staleIssues.length > 0
      ? staleIssues
      : ['- No stale issues crossed the configured threshold.']),
    '',
    '## Repo momentum',
    ...(momentum.length > 0 ? momentum : ['- No notable star, fork, or PR movement detected.']),
    '',
    '## Contributor activity',
    ...(contributors.length > 0
      ? contributors
      : ['- Contributor activity was quiet in the selected window.']),
    '',
    '## Recent activity',
    ...(recentActivity.length > 0
      ? recentActivity
      : ['- No recent repository events were captured.']),
    '',
    '## Burnout watch',
    `- Score: **${data.burnout.score}/100** (${data.burnout.level}).`,
    ...(data.burnout.reasons.length > 0
      ? data.burnout.reasons.map((reason) => `- ${reason}`)
      : ['- Workload indicators look healthy right now.']),
    '',
    '## Recommended next moves',
    `1. Clear the highest-urgency review items first (${pluralize(data.openReviewRequests.length, 'PR')}).`,
    `2. Unblock CI failures before new work piles onto ${pluralize(data.ciFailures.length, 'broken workflow')}.`,
    `3. Triage ${pluralize(data.staleIssues.length, 'stale issue')} to reduce backlog drag.`,
  ].join('\n');
}
