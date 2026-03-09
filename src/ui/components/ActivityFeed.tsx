/**
 * Activity feed component for the Ink dashboard.
 */

import { Box, Text } from 'ink';
import React from 'react';

import type { ActivityItem } from '../../types/index.js';
import { formatRelativeTime, truncateText } from '../../utils/format.js';

interface ActivityFeedProps {
  readonly items: ActivityItem[];
}

const severityColorMap = {
  critical: 'red',
  info: 'cyan',
  success: 'green',
  warning: 'yellow',
} as const;

/**
 * Renders recent activity in a timestamped feed.
 *
 * @param props Component props containing activity items.
 * @returns A rendered Ink component tree.
 */
export function ActivityFeed(props: ActivityFeedProps): JSX.Element {
  return (
    <Box borderStyle="round" borderColor="blue" flexDirection="column" paddingX={1} width={86}>
      <Text bold color="blue">
        Activity Feed
      </Text>
      {props.items.slice(0, 10).map((item) => (
        <Text key={item.id} color={severityColorMap[item.severity]}>
          [{formatRelativeTime(item.occurredAt)}]{' '}
          {truncateText(`${item.repo} — ${item.summary}`, 78)}
        </Text>
      ))}
      {props.items.length === 0 ? (
        <Text color="gray">No recent activity in the selected window.</Text>
      ) : null}
    </Box>
  );
}
