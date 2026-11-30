# File inventory: assets360 (round 2)

Base commit `dead7b98933f8e5716107243011b7ad7ffab0bab`. **The working tree has 26 tracked files changed and 24 new files relative to this commit** (the round-1 fixes are not committed yet), so this inventory describes the working tree. Every `.ts`/`.tsx` file outside `node_modules`, `dist`, `.cognite-bundles`, `.claude`, `.agents`, `coverage`, `reviews`. Config files included. Line counts are non-blank lines.

Legend: ✓ good, ~ acceptable with a note, ✗ problem. "Tests" is ✓ when a sibling `*.test.*` exists, `via X` when exercised through another module's tests, `n/a` for config, constants and types.

## Production files

| File | Lines | Structure | Quality | Patterns | Tests | Notes |
| ---- | ----- | --------- | ------- | -------- | ----- | ----- |
| `src/main.tsx` | 20 | ✓ | ~ | ~ | n/a (bootstrap) | `QueryClient` sets `staleTime`/`gcTime`; `refetchOnWindowFocus` and default `retry` are left on (finding 2.4). |
| `src/App.tsx` | 74 | ✓ | ~ | ✓ | ✓ | Host connection via DI props. `connectToHostApp().then` at `:60` has no `.catch`. Scaffold fallbacks use `bg-muted/50`, `text-foreground`. |
| `src/cdf/types.ts` | 109 | ✓ | ✓ | ✓ | ✓ | Domain types, `Linked*`, `Page`, `Overview`; `parseRefKey`/`refKey` tested. |
| `src/cdf/views.ts` | 52 | ✓ | ✓ | ✓ | n/a (constants) | Four `cdf_cdm` view references and explicit property lists (no `*`). |
| `src/cdf/instanceCalls.ts` | 18 | ✓ | ✓ | ✓ | ✓ | `createCaller`: concurrency cap + bounded retry, each attempt rescheduled. |
| `src/cdf/CatalogService.ts` | 86 | ✓ | ✓ | ✓ | ✓ | Interface + class + factory. Totals/unlinked counts via `instances.aggregate`; pages via `instances.list` (limit 100, cursor); text via `instances.search`. |
| `src/cdf/RelatedService.ts` | 186 | ✓ | ✓ | ✓ | ✓ | Interface + class + factory. `retrieve` by ID, one `instances.query` per selected item, caps of 500 and 100 followed references, `truncated` flag. |
| `src/cdf/LatestValueService.ts` | 73 | ✓ | ✓ | ✓ | ✓ | Batches of 100, `ignoreUnknownIds`. |
| `src/cdf/SeriesService.ts` | 124 | ✓ | ✓ | ✓ | ✓ | Window anchored to the latest datapoint; numeric aggregates, state raw, text skipped. |
| `src/cdf/chartRange.ts` | 38 | ✓ | ✓ | ✓ | ✓ | Pure presets. |
| `src/cdf/mappers.ts`, `propertyReaders.ts`, `seriesSummary.ts` | 93 / 50 / 54 | ✓ | ✓ | ✓ | ✓ | Type-guarded, no casts. |
| `src/cdf/cdfServices.ts` | 28 | ✓ | ✓ | ✓ | ✓ (`defaultWiring.test.tsx`) | Context-injected services; default wiring covered by a test through the real `CogniteSdkProvider`. |
| `src/cdf/useOverviewStorage.ts` | 18 | ✓ | ✓ | ✓ | ✓ | |
| `src/cdf/useListStorage.ts` | 64 | ✓ | ✓ | ✓ | ✓ | Infinite query, debounced search, previous results kept while searching. |
| `src/cdf/useDetailStorage.ts` | 41 | ✓ | ✓ | ✓ | ✓ | Idle / loading / error / ready / not-found. |
| `src/cdf/useLatestValuesStorage.ts`, `useSeriesStorage.ts` | 43 / 56 | ✓ | ✓ | ✓ | ✓ | Same-series frame kept on range change only. |
| `src/host/hostConnectionContext.ts` | 12 | ✓ | ✓ | ✓ | via App/VM tests | Trivial context. |
| `src/state/assetsState.ts` | 62 | ✓ | ✓ | ✓ | ✓ | Validating parser for host-synced state. |
| `src/state/assetsStateContext.ts`, `AssetsStateProvider.tsx` | 13 / 9 | ✓ | ✓ | ✓ | via VM tests | |
| `src/lib/format.ts`, `retry.ts`, `taskRunner.ts`, `truncate.ts`, `useDebouncedValue.ts` | 33 / 32 / 36 / 6 / 10 | ✓ | ✓ (`retry.ts` ~: no jitter, no `Retry-After`) | ✓ | ✓ | |
| `src/features/assets/useAssetsViewModel.ts` | 226 | ✓ | ✓ | ✓ | ✓ | Stateless view model; DI for 12 collaborators; debounced host sync; cleanup on unmount. |
| `src/features/assets/AssetsView.tsx` | 244 | ~ | ✓ | ✓ | ✓ | Over 150 lines (three tab sections); no fetching inside. |
| `src/features/assets/ListPanel.tsx`, `DetailSlot.tsx` | 91 / 63 | ✓ | ✓ | ✓ | ✓ | `ListPanel` has `data-testid` at `:76`. |
| `src/features/assets/AssetDetail.tsx`, `TimeSeriesDetail.tsx`, `ActivityDetail.tsx` | 68 / 71 / 51 | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/chart/SeriesPanel.tsx` | 208 | ~ | ✓ | ✓ | ✓ | Over 150 lines (panel + body + figures). Inline `style` at `:79`; `data-testid` at `:160`. |
| `src/features/assets/chart/TimeSeriesChart.tsx`, `ChartTooltip.tsx` | 89 / 41 | ✓ | ✓ | ✓ | ✓ | Aura chart tokens as CSS variables. `data-testid` at `TimeSeriesChart.tsx:48`. |
| `src/features/assets/chart/SeriesTable.tsx` | 43 | ✓ | ✓ | ✓ | via SeriesPanel tests | Has logic (500-row cap, state column). |
| `src/features/assets/DataTable.tsx`, `DetailCard.tsx`, `LoadingView.tsx`, `StatTile.tsx`, `Timestamp.tsx`, `TypeBadge.tsx`, `TruncationNote.tsx` | 64 / 12 / 34 / 15 / 15 / 7 / 11 | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/DetailHeader.tsx`, `DetailSection.tsx`, `ItemLink.tsx`, `LinkedTables.tsx` | 37 / 12 / 19 / 95 | ✓ | ✓ | ✓ | via detail/view tests | |
| `src/features/assets/describeUnlinked.ts`, `itemNames.ts`, `latestCell.ts` | 15 / 5 / 8 | ✓ | ✓ | ✓ | ✓ | |

Removed since round 1 (verified absent): `src/lib/utils.ts`, `src/cdf/CdfDataService.ts`, `src/cdf/linkDataset.ts`, `src/cdf/useCdfDatasetStorage.ts`, `src/features/assets/filterItems.ts`.

## Test, mock and config files

| File | Notes |
| ---- | ----- |
| 43 `*.test.ts(x)` files | Integration (`App.test.tsx`: real app + view model + query storage, only the CDF services faked), per-module unit tests, hook tests with context injection. No `vi.mock`. |
| `src/__mocks__/cdfNodes.ts`, `cdfServices.tsx`, `chartLayout.ts` | Typed factories and spy services; `chartLayout` gives recharts a size under happy-dom. Now measured by coverage (no exclusion). |
| `vitest.config.ts` | Read. `coverage.include: ['src/**/*.{ts,tsx}']`, `coverage.exclude: tests, d.ts, main.tsx`. |
| `vite.config.ts` | Read. No `test`/`coverage` block. |
| `vitest.setup.ts` | jest-dom matchers. |
