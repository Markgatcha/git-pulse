/**
 * Repository card component for the Ink dashboard.
 */

import { Box, Text } from 'ink';
import React from 'react';

import type { RepositoryStats } from '../../types/index.js';
import { formatCompactNumber, formatRelativeTime, truncateText } from '../../utils/format.js';

interface RepoCardProps {
  readonly repo: RepositoryStats;
}

/**
 * Renders a compact repository status card for the dashboard.
 *
 * @param props Component props containing repository statistics.
 * @returns A rendered Ink component tree.
 */
export function RepoCard(props: RepoCardProps): JSX.Element {
  const { repo } = props;
  const activityLabel = repo.lastActivityAt
    ? formatRelativeTime(repo.lastActivityAt)
    : 'no activity';

  return (
    <Box
      borderStyle="round"
      borderColor={repo.isArchived ? 'gray' : 'cyan'}
      flexDirection="column"
      marginRight={1}
      marginBottom={1}
      paddingX={1}
      width={38}
    >
      <Text color={repo.isPrivate ? 'yellow' : 'green'}>
        {repo.fullName}
        {repo.isPrivate ? ' (private)' : ''}
        {repo.isArchived ? ' [archived]' : ''}
      </Text>
      <Text>{truncateText(repo.description ?? 'No description available.', 34)}</Text>
      <Text color="gray">Last activity: {activityLabel}</Text>
      <Text>
        ⭐ {formatCompactNumber(repo.stars)} · Forks {formatCompactNumber(repo.forks)} · Open PRs{' '}
        {repo.openPullRequests}
      </Text>
      <Text>
        Issues {repo.openIssues} · Watchers {formatCompactNumber(repo.watchers)} · Branch{' '}
        {repo.defaultBranch}
      </Text>
    </Box>
  );
}
