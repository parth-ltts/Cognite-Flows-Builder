# File inventory: assets360 (round 1)

Reviewed commit `dead7b98933f8e5716107243011b7ad7ffab0bab`. Every `.ts`/`.tsx` file outside `node_modules`, `dist`, `.cognite-bundles`, `.claude`, `.agents` and `coverage`. Config files included. Line counts are non-blank lines.

Legend: ✓ good, ~ acceptable with a note, ✗ problem. "Tests" is ✓ when a sibling `*.test.*` file exists, `via X` when exercised only through another module's tests, `n/a` for config, constants and types.

## Production files

| File | Lines | Structure | Quality | Patterns | Tests | Notes |
| ---- | ----- | --------- | ------- | -------- | ----- | ----- |
| `src/main.tsx` | 20 | ✓ | ✓ | ~ | n/a (bootstrap) | `QueryClient` defaults: `staleTime` 5 min, but default `refetchOnWindowFocus`/`retry` left on (finding 2.4). |
| `src/App.tsx` | 74 | ✓ | ~ | ✓ | ✓ | Host connection via DI props. `connectToHostApp().then` at `:60` has no `.catch`. Fallbacks use `bg-muted/50`, `text-foreground` (template tokens). |
| `src/cdf/types.ts` | 71 | ✓ | ✓ | ✓ | n/a (types, `refKey` covered via mappers) | Discriminated/narrow domain types. |
| `src/cdf/views.ts` | 9 | ✓ | ✓ | ✓ | n/a (constants) | The four `cdf_cdm` view references. |
| `src/cdf/CdfDataService.ts` | 75 | ✓ | ~ | ✓ | ✓ | Interface + class + factory. `listAll` drains every page of four views (`:55-75`). |
| `src/cdf/LatestValueService.ts` | 73 | ✓ | ✓ | ✓ | ✓ | Batches of 100, `ignoreUnknownIds`, task runner + retry. |
| `src/cdf/SeriesService.ts` | 124 | ✓ | ✓ | ✓ | ✓ | Anchors window to latest datapoint; numeric aggregates / state raw / text skipped. |
| `src/cdf/chartRange.ts` | 38 | ✓ | ✓ | ✓ | ✓ | Pure presets. |
| `src/cdf/linkDataset.ts` | 123 | ✓ | ✓ | ✓ | ✓ | Pure join by instance key; no N+1. |
| `src/cdf/mappers.ts` | 93 | ✓ | ✓ | ✓ | ✓ | Type-guarded, no casts. |
| `src/cdf/propertyReaders.ts` | 50 | ✓ | ✓ | ✓ | ✓ | |
| `src/cdf/seriesSummary.ts` | 54 | ✓ | ✓ | ✓ | ✓ | |
| `src/cdf/useCdfDatasetStorage.ts` | 39 | ✓ | ✓ | ✓ | ✓ | Context-injected source. Default SDK wiring (`useCdfDataSource`) not exercised (80% lines). |
| `src/cdf/useLatestValuesStorage.ts` | 43 | ✓ | ✓ | ✓ | ✓ | Same: default wiring uncovered (78.6% lines). |
| `src/cdf/useSeriesStorage.ts` | 56 | ✓ | ✓ | ✓ | ✓ | Keeps previous frame only for the same series. Default wiring uncovered (82% lines). |
| `src/host/hostConnectionContext.ts` | 12 | ✓ | ✓ | ✓ | via App/VM tests | Trivial context. |
| `src/state/assetsState.ts` | 62 | ✓ | ✓ | ✓ | ✓ | Validating parser for host-synced state. |
| `src/state/assetsStateContext.ts` | 13 | ✓ | ✓ | ✓ | via VM tests | Throws outside provider. |
| `src/state/AssetsStateProvider.tsx` | 9 | ✓ | ✓ | ✓ | via VM tests | |
| `src/lib/format.ts` | 33 | ✓ | ✓ | ✓ | ✓ | |
| `src/lib/retry.ts` | 32 | ✓ | ~ | ✓ | ✓ | Exponential backoff on 408/425/429/5xx; **no jitter, no `Retry-After`**. |
| `src/lib/taskRunner.ts` | 36 | ✓ | ✓ | ✓ | ✓ | FIFO concurrency cap (15). |
| `src/lib/truncate.ts` | 6 | ✓ | ✓ | ✓ | ✓ | |
| `src/lib/utils.ts` | 5 | ✗ | ✗ | n/a | ✗ | **Unused.** `cn()` is imported nowhere; scaffold leftover (finding 1.5). |
| `src/features/assets/useAssetsViewModel.ts` | 227 | ✓ | ✓ | ✓ | ✓ | Stateless view model, DI via context, debounced host sync, cleanup on unmount. |
| `src/features/assets/AssetsView.tsx` | 295 | ~ | ✓ | ✓ | ✓ | Over 150 lines: three near-identical tab sections. No fetching inside. |
| `src/features/assets/chart/SeriesPanel.tsx` | 208 | ~ | ✓ | ✓ | ✓ | Over 150 lines: panel + body + key figures. Inline `style` at `:79`; `data-testid` at `:160`. |
| `src/features/assets/chart/TimeSeriesChart.tsx` | 89 | ✓ | ✓ | ✓ | ✓ | Aura chart tokens via CSS vars. `data-testid` at `:48`. |
| `src/features/assets/chart/ChartTooltip.tsx` | 41 | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/chart/SeriesTable.tsx` | 43 | ✓ | ✓ | ✓ | via SeriesPanel tests | Has logic (500-row cap, state column); covered through panel tests. |
| `src/features/assets/AssetDetail.tsx` | 67 | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/TimeSeriesDetail.tsx` | 70 | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/ActivityDetail.tsx` | 50 | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/DataTable.tsx` | 64 | ✓ | ✓ | ✓ | ✓ | Aura has no table primitive; semantic table with tokens. |
| `src/features/assets/DetailCard.tsx` | 12 | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/DetailHeader.tsx` | 37 | ✓ | ✓ | ✓ | via detail tests | |
| `src/features/assets/DetailSection.tsx` | 12 | ✓ | ✓ | ✓ | via detail tests | |
| `src/features/assets/ItemLink.tsx` | 19 | ✓ | ✓ | ✓ | via view tests | |
| `src/features/assets/LinkedTables.tsx` | 95 | ✓ | ✓ | ✓ | via detail tests | |
| `src/features/assets/LoadingView.tsx` | 34 | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/StatTile.tsx` | 15 | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/Timestamp.tsx` | 15 | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/TypeBadge.tsx` | 7 | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/describeUnlinked.ts` | 15 | ✓ | ✓ | ✓ | ✓ | |
| `src/features/assets/filterItems.ts` | 37 | ✓ | ~ | ✓ | ✓ | Filtering and sorting happen in the browser over the full dataset (finding 2.2). |
| `src/features/assets/latestCell.ts` | 8 | ✓ | ✓ | ✓ | ✓ | |

## Test, mock and config files

| File | Lines | Notes |
| ---- | ----- | ----- |
| `src/App.test.tsx` | 284 | Integration: real app + view model + query storage, only the CDF services mocked. |
| `src/cdf/CdfDataService.test.ts`, `LatestValueService.test.ts`, `SeriesService.test.ts` | 146 / 138 / 238 | Request shape, paging, retry, failure. |
| `src/cdf/chartRange.test.ts`, `linkDataset.test.ts`, `mappers.test.ts`, `propertyReaders.test.ts`, `seriesSummary.test.ts` | 57 / 104 / 160 / 93 / 91 | Pure logic. |
| `src/cdf/useCdfDatasetStorage.test.tsx`, `useLatestValuesStorage.test.tsx`, `useSeriesStorage.test.tsx` | 101 / 99 / 153 | Context-injected; no `vi.mock`. |
| `src/features/assets/*.test.ts(x)` (16 files) | 17 to 516 | Views, details, view model, table, tooltip, chart, panel. Largest: `useAssetsViewModel.test.tsx` (516). |
| `src/lib/*.test.ts` (4 files), `src/state/assetsState.test.ts` | 29 to 68 | |
| `src/__mocks__/cdfNodes.ts`, `chartLayout.ts` | 92 / 15 | Typed factories; `chartLayout` gives recharts a size under happy-dom. |
| `vitest.config.ts` | 29 | Read. See `review-findings.md` "Config inspected". |
| `vite.config.ts` | 26 | Read. No `test`/`coverage` block. |
| `vitest.setup.ts` | 1 | jest-dom matchers. |
