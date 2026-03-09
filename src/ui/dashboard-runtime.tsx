/**
 * Live Ink dashboard renderer for repository cards, pull-request queues, activity feeds, and burnout risk.
 */

import { Box, render, Text, useApp, useInput } from 'ink';
import Spinner from 'ink-spinner';
import TextInput from 'ink-text-input';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import type { PulseData, RepositoryStats } from '../types/index.js';
import { formatDateTime, truncateText } from '../utils/format.js';
import { normalizeError } from '../utils/logger.js';

import { ActivityFeed } from './components/ActivityFeed.js';
import { BurnoutMeter } from './components/BurnoutMeter.js';
import { PRQueue } from './components/PRQueue.js';
import { RepoCard } from './components/RepoCard.js';

interface DashboardRenderOptions {
  readonly initialData: PulseData;
  readonly fetcher?: () => Promise<PulseData>;
  readonly refreshIntervalMs?: number;
  readonly title?: string;
}

/**
 * Renders the interactive dashboard and waits until the Ink app exits.
 *
 * @param options Dashboard render options including data and optional refresh handler.
 * @returns A promise that resolves when the dashboard exits.
 */
export async function renderDashboard(options: DashboardRenderOptions): Promise<void> {
  const instance = render(<DashboardApp {...options} />);
  await instance.waitUntilExit();
}

function DashboardApp(props: DashboardRenderOptions): JSX.Element {
  const { exit } = useApp();
  const [data, setData] = useState(props.initialData);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [isEditingFilter, setIsEditingFilter] = useState(false);

  const refresh = useCallback(async () => {
    if (!props.fetcher || isRefreshing) {
      return;
    }

    try {
      setIsRefreshing(true);
      const nextData = await props.fetcher();
      setData(nextData);
      setErrorMessage(undefined);
    } catch (error) {
      setErrorMessage(normalizeError(error).message);
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, props]);

  useEffect(() => {
    if (!props.fetcher || !props.refreshIntervalMs) {
      return;
    }

    const timer = setInterval(() => {
      void refresh();
    }, props.refreshIntervalMs);

    return () => clearInterval(timer);
  }, [props.fetcher, props.refreshIntervalMs, refresh]);

  useInput((input, key) => {
    if (isEditingFilter) {
      if (key.escape) {
        setIsEditingFilter(false);
      }
      return;
    }

    if (input === 'q') {
      exit();
    }

    if (input === 'r') {
      void refresh();
    }

    if (input === '/') {
      setIsEditingFilter(true);
    }
  });

  const filteredRepositories = useMemo(
    () => filterRepositories(data.repositories, filterText),
    [data.repositories, filterText],
  );
  const filteredFeed = useMemo(
    () =>
      data.feed.filter(
        (item) =>
          filterText.length === 0 || item.repo.toLowerCase().includes(filterText.toLowerCase()),
      ),
    [data.feed, filterText],
  );
  const filteredPrQueue = useMemo(
    () =>
      data.prQueue.filter(
        (item) =>
          filterText.length === 0 || item.repo.toLowerCase().includes(filterText.toLowerCase()),
      ),
    [data.prQueue, filterText],
  );

  return (
    <Box flexDirection="column" paddingX={1}>
      <Text bold color="green">
        {props.title ?? 'git-pulse'} mission control
      </Text>
      <Text color="gray">
        {truncateText(data.summary, 100)} · Last refresh {formatDateTime(data.generatedAt)} · Rate
        limit {data.rateLimit.remaining}/{data.rateLimit.limit}
      </Text>
      <Text color="gray">
        Controls: q quit · r refresh · / filter repos {isRefreshing ? '· refreshing…' : ''}
      </Text>
      {isEditingFilter ? (
        <Box marginBottom={1}>
          <Text color="yellow">Filter: </Text>
          <TextInput
            value={filterText}
            onChange={setFilterText}
            onSubmit={() => setIsEditingFilter(false)}
            placeholder="owner/repo"
          />
        </Box>
      ) : null}
      {errorMessage ? <Text color="red">Dashboard refresh error: {errorMessage}</Text> : null}
      {isRefreshing ? (
        <Text color="cyan">
          <Spinner type="dots" /> Refreshing dashboard…
        </Text>
      ) : null}
      <Box flexWrap="wrap" marginTop={1}>
        {filteredRepositories.slice(0, 6).map((repo) => (
          <RepoCard key={repo.fullName} repo={repo} />
        ))}
      </Box>
      <Box>
        <PRQueue items={filteredPrQueue} />
        <Box marginLeft={1}>
          <BurnoutMeter burnout={data.burnout} />
        </Box>
      </Box>
      <Box marginTop={1}>
        <ActivityFeed items={filteredFeed} />
      </Box>
    </Box>
  );
}

function filterRepositories(
  repositories: RepositoryStats[],
  filterText: string,
): RepositoryStats[] {
  if (!filterText) {
    return repositories;
  }

  const normalizedFilter = filterText.toLowerCase();

  return repositories.filter((repository) =>
    repository.fullName.toLowerCase().includes(normalizedFilter),
  );
}
