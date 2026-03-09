/**
 * Public dashboard entrypoint that exposes the Ink dashboard renderer.
 */

import type { PulseData } from '../types/index.js';

import { renderDashboard as renderDashboardRuntime } from './dashboard-runtime.js';

interface DashboardRenderOptions {
  readonly initialData: PulseData;
  readonly fetcher?: (() => Promise<PulseData>) | undefined;
  readonly refreshIntervalMs?: number | undefined;
  readonly title?: string | undefined;
}

/**
 * Renders the git-pulse mission-control dashboard.
 *
 * @param options Dashboard render options including initial data and optional refresh callback.
 * @returns A promise that resolves when the dashboard exits.
 */
export async function renderDashboard(options: DashboardRenderOptions): Promise<void> {
  await renderDashboardRuntime({
    initialData: options.initialData,
    ...(options.fetcher ? { fetcher: options.fetcher } : {}),
    ...(options.refreshIntervalMs ? { refreshIntervalMs: options.refreshIntervalMs } : {}),
    ...(options.title ? { title: options.title } : {}),
  });
}
