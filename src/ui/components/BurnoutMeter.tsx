/**
 * Burnout meter component for surfacing overload risk in the dashboard.
 */

import { Box, Text } from 'ink';
import React from 'react';

import type { BurnoutScore } from '../../types/index.js';
import { formatBurnoutLabel } from '../../utils/format.js';

interface BurnoutMeterProps {
  readonly burnout: BurnoutScore;
}

/**
 * Renders a visual burnout indicator with heuristic reasons.
 *
 * @param props Component props containing burnout score information.
 * @returns A rendered Ink component tree.
 */
export function BurnoutMeter(props: BurnoutMeterProps): JSX.Element {
  const { burnout } = props;
  const filledLength = Math.round((burnout.score / 100) * 20);
  const bar = `${'█'.repeat(filledLength)}${'░'.repeat(Math.max(0, 20 - filledLength))}`;
  const color =
    burnout.level === 'critical'
      ? 'red'
      : burnout.level === 'elevated'
        ? 'yellow'
        : burnout.level === 'moderate'
          ? 'magenta'
          : 'green';

  return (
    <Box borderStyle="round" borderColor={color} flexDirection="column" paddingX={1} width={36}>
      <Text bold color={color}>
        Burnout Meter
      </Text>
      <Text color={color}>
        {bar} {formatBurnoutLabel(burnout)}
      </Text>
      {burnout.reasons.length > 0 ? (
        burnout.reasons.slice(0, 3).map((reason) => (
          <Text key={reason} color="gray">
            - {reason}
          </Text>
        ))
      ) : (
        <Text color="gray">- Workload signals look healthy.</Text>
      )}
    </Box>
  );
}
