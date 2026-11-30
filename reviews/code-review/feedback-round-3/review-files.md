# File inventory: assets360 (round 3)

Base commit `dead7b98933f8e5716107243011b7ad7ffab0bab`. The working tree has uncommitted changes (67 entries in `git status`), so this describes the working tree. All `.ts`/`.tsx` outside `node_modules`, `dist`, `.cognite-bundles`, `.claude`, `.agents`, `coverage`, `reviews`. ✓ good, ~ acceptable with a note.

Changes since round 2: `src/lib/retry.ts` (jitter, `Retry-After`), `src/main.tsx` (query defaults), `src/App.tsx` (host failure state, Aura tokens), `src/features/assets/BrowseSections.tsx` (new), `useHostSyncedUpdate.ts` (new, with test), `chart/SeriesBody.tsx` (new), test-id removal in `ListPanel`, `SeriesPanel`, `TimeSeriesChart`.

| File group | Structure | Quality | Patterns | Tests | Notes |
| ---------- | --------- | ------- | -------- | ----- | ----- |
| `src/main.tsx` | ✓ | ✓ | ✓ | n/a (bootstrap) | `retry: false`, `refetchOnWindowFocus: false`. |
| `src/App.tsx` | ✓ | ✓ | ✓ | ✓ | Connection failure handled; Aura tokens. |
| `src/lib/*` (format, retry, taskRunner, truncate, useDebouncedValue) | ✓ | ✓ | ✓ | ✓ | Retry: jitter + `Retry-After`, injected randomness. |
| `src/cdf/*` services, storages, mappers, types, views | ✓ | ✓ | ✓ | ✓ | Interface + class + factory, DI by context; unchanged. |
| `src/state/*`, `src/host/*` | ✓ | ✓ | ✓ | ✓ / via VM tests | |
| `src/features/assets/useAssetsViewModel.ts` (202) | ~ | ✓ | ✓ | ✓ | Stateless; host sync extracted. Long because of the model type and 12 injected collaborators. |
| `src/features/assets/useHostSyncedUpdate.ts` | ✓ | ✓ | ✓ | ✓ | New; seeds and debounced sync. |
| `src/features/assets/AssetsView.tsx` (114) | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/BrowseSections.tsx` (168) | ~ | ✓ | ✓ | via AssetsView/App tests | Three components of about 50 lines each. |
| `src/features/assets/chart/SeriesPanel.tsx`, `SeriesBody.tsx`, `TimeSeriesChart.tsx`, `ChartTooltip.tsx`, `SeriesTable.tsx` | ✓ | ✓ | ✓ | ✓ | No `data-testid`, no inline style. |
| Other `src/features/assets/*` components and helpers | ✓ | ✓ | ✓ | ✓ / via detail tests | |
| 44 `*.test.ts(x)`, `src/__mocks__/*`, `vitest.config.ts`, `vitest.setup.ts`, `vite.config.ts` | ✓ | ✓ | ✓ | n/a | No `vi.mock`; coverage config includes all of `src/`. |
