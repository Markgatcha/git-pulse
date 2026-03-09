/**
 * Pull request queue component for the Ink dashboard.
 */

import { Box, Text } from 'ink';
import Table from 'ink-table';
import React from 'react';

import type { PullRequestReviewItem } from '../../types/index.js';
import { formatCheckStatus, truncateText } from '../../utils/format.js';

interface PRQueueProps {
  readonly items: PullRequestReviewItem[];
}

/**
 * Renders the most urgent pull requests in a tabular queue.
 *
 * @param props Component props containing pull request review items.
 * @returns A rendered Ink component tree.
 */
export function PRQueue(props: PRQueueProps): JSX.Element {
  const TableComponent = Table as unknown as React.ComponentType<{
    data: Array<Record<string, string>>;
  }>;
  const rows = props.items.slice(0, 8).map((item) => ({
    Repo: item.repo,
    PR: `#${item.number}`,
    Title: truncateText(item.title, 28),
    Decision: item.reviewDecision.replace(/_/g, ' '),
    Checks: formatCheckStatus(item.checkStatus),
    Reviewers: item.requestedReviewers.slice(0, 2).join(', ') || '—',
    Age: `${item.ageHours}h`,
  }));

  return (
    <Box borderStyle="round" borderColor="magenta" flexDirection="column" paddingX={1} width={86}>
      <Text bold color="magenta">
        PR Queue
      </Text>
      {rows.length > 0 ? (
        <TableComponent data={rows} />
      ) : (
        <Text color="gray">No pull requests need review.</Text>
      )}
    </Box>
  );
}
