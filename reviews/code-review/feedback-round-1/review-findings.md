# Findings: assets360 (round 1)

Reviewed commit `dead7b98933f8e5716107243011b7ad7ffab0bab`. Checks come from `flows-review-checks` and `code-quality`, both pulled from `cognitedata/builder-skills` at the start of this run (`npx @cognite/cli@latest apps skills pull`). The `bash` tool was unavailable in this session, so the greps in the skill were run with the Grep tool (ripgrep) and PowerShell/Node equivalents with the same patterns. `code-quality` fix steps were not applied.

## Config inspected

- Coverage config file(s): `vitest.config.ts:25-29` (`provider: v8`, reporters, `exclude`). `vite.config.ts` has no `test` or `coverage` block. No `jest.config.*`.
- Production paths excluded from coverage: **none.** `coverage.exclude` is `node_modules/`, `dist/`, `.claude/`, `.agents/`, `vitest.setup.ts`, `**/*.config.ts`, `**/*.d.ts`. All are outside `src/` or in the allowed list.
- Config weaknesses (do not hide production code today):
  - There is **no `coverage.include`**, so v8 reports only files that a test happens to load. A new untested file would not appear.
  - `coverage.exclude` **replaces Vitest's defaults**, so `*.test.*` files are counted in the denominator and inflate the percentage.
- Tests excluded from the test run: `vitest.config.ts:17` excludes `.claude/**` and `.agents/**` (skill folders, not app tests). No app test is excluded.

## Searches

| Check | Hits (file:line or none) |
| ----- | ------------------------ |
| ErrorBoundary / componentDidCatch | **none** (no error boundary anywhere in `src/`) |
| TODO / FIXME / HACK / XXX | none |
| `useEffect` (cleanup) | `App.tsx:58-66` (cleanup present); `useAssetsViewModel.ts:116`, `:120`, `:128` (cleanup on `:128-133`; the other two have no side effects needing cleanup) |
| `useQuery` / loading / error states | `useCdfDatasetStorage.ts:35`, `useLatestValuesStorage.ts:45`, `useSeriesStorage.ts:46`. Loading, error+retry and empty states all rendered (`AssetsView.tsx`, `SeriesPanel.tsx`); latest-value failure degrades to a dash. |
| coverage/test exclude | see "Config inspected": no production path excluded; `coverage.include` missing |
| CDF Raw | none (2.6 is N/A) |
| `instances.list/search/query/aggregate/retrieve` | `CdfDataService.ts:63` (`instances.list`, the only DMS read). `__mocks__/cdfNodes.ts:12` is a comment. No `query`, `search` or `aggregate`. |
| QueuedTaskRunner / cdfTaskRunner | `CdfDataService.ts:8,85`, `LatestValueService.ts:6,83`, `SeriesService.ts:7,144` (all CDF calls go through the task runner, cap 15) |
| 429 / Retry-After / backoff | `lib/retry.ts:34` exponential backoff on 408/425/429/5xx, 3 retries. **No jitter, no `Retry-After`.** React Query's own default retry is not disabled (`main.tsx:9-16`). |
| `any` / `as any` / `<any>` / `as unknown as` | none |
| `vi.mock` | none |
| `createContext` / `useContext` | `useCdfDatasetStorage.ts:21,32`, `useLatestValuesStorage.ts:24,39`, `useSeriesStorage.ts:24,42`, `useAssetsViewModel.ts:51,103`, `hostConnectionContext.ts:12,15`, `assetsStateContext.ts:10,14`. Every hook takes its dependencies from context. |
| hooks importing `../` deps (`src/hooks/`) | n/a, no `src/hooks/` directory (hooks live next to their feature) |
| `new CogniteClient` / `createCogniteClient` | `App.test.tsx:331,338` only (test code). Production gets the client from `CogniteSdkProvider` / `useCogniteSdk()`. |
| `class …Service/Client/Repository/Manager` | `CdfDataService.ts:25`, `LatestValueService.ts:42`, `SeriesService.ts:53`. Each `implements` an exported interface and is created only through a factory in its own file. |
| pages using `useQuery` / SDK without a ViewModel | none. `AssetsView.tsx` calls `useAssetsViewModel`; query hooks live in `src/cdf/*Storage.ts`. |
| ViewModel hooks | `features/assets/useAssetsViewModel.ts` |
| `console.log` / `debug` / warn / error / info | none |
| routes (`path:` / `<Route`) | none (single-view app, no router) |
| flag-bag types (`loading?`, `isLoading…isError`) | none |
| duplicated fetch patterns / date formatting | none outside `lib/format.ts` (`formatTimestamp`, `formatAxisTime`); `new Date(` only in `format.ts`, services (timestamp parsing) |
| long `className` strings | 17 hits, all short layout utility lists; `App.tsx:19,20,24,36,37` are the scaffold's |
| unsafe HTML / eval / hex colours | none. One inline `style` at `SeriesPanel.tsx:79` (skeleton height). |
| commented-out code | none (`App.tsx:3` is the scaffold's 3-line import comment) |
| `data-testid` in production | `SeriesPanel.tsx:160`, `TimeSeriesChart.tsx:48` |
| lint | `npm run lint`: **0 errors, 0 warnings** |
| tsc | `npx tsc --noEmit`: **exit 0** |
| unused files | **`src/lib/utils.ts`** (`cn()` is imported nowhere). Unused-export scan: only `cn`. |
| components > 150 lines | `AssetsView.tsx` (295), `SeriesPanel.tsx` (208). Neither fetches data. |
| naming | camelCase/PascalCase file names throughout (`useX.ts`, `Component.tsx`), not kebab-case as in `code-quality` step 7. Consistent across the repo and with the scaffold. |

## Reading notes

- Data layer: `listAll` (`CdfDataService.ts:55-75`) follows `nextCursor` until all four views are drained; `loadDataset` (`:34-40`) starts all four in parallel. Search and sorting then run in the browser (`filterItems.ts:6-37`, `useAssetsViewModel.ts:154-162`) over the full arrays. The 500-row cap (`AssetsView.tsx`) limits rendering, not downloading.
- Auth and host state follow the project conventions (`CogniteSdkProvider`, `syncInternalState`, `initialState`); state is validated by `parseAssetsState`.
- Security: all CDF-provided text is rendered through React text nodes; the tooltip has a test that markup in a series name is not interpreted.

## Must / should / nice

### Must fix
- [ ] **happy-dom high-severity advisories** (host code execution via import alias; SSRF via iframe/stylesheet) — `package.json` devDependency `happy-dom@20.14.6` — 1.3
- [ ] **Unused file `src/lib/utils.ts`** (and its only dependants `clsx`, `tailwind-merge` in `package.json`) — `src/lib/utils.ts:1-5` — 1.5
- [ ] **Entire dataset is downloaded, then searched and sorted in the browser** — `src/cdf/CdfDataService.ts:34-40,55-75`, `src/features/assets/filterItems.ts:6-37`, `src/features/assets/useAssetsViewModel.ts:154-162` — 2.2, 2.3

### Should fix
- [ ] **No ErrorBoundary:** a render error in any screen blanks the whole app — `src/App.tsx`, `src/main.tsx` — 1.1
- [ ] **Unhandled rejection** if the host connection fails — `src/App.tsx:60` (`connectToHostApp().then` with no `.catch`) — 1.1
- [ ] **Read paths use `instances.list` only;** no `instances.search`/`query` for text search or related items — `src/cdf/CdfDataService.ts:63` — 2.1
- [ ] **Query client defaults reload everything and stack retries:** `refetchOnWindowFocus` is on, so after the 5-minute `staleTime` a window refocus re-downloads all four views; React Query's default 3 retries multiply with `withRetry`'s 3 (up to 16 attempts per failing page) — `src/main.tsx:9-16`, `src/lib/retry.ts` — 2.4
- [ ] **Production dependencies behind:** `@cognite/app-sdk` 0.9.0 (latest 0.11.x), `@cognite/aura` and `@cognite/sdk` one minor behind; `react`/`react-dom` 18 (latest 19, pinned by Aura's peer range). Document the upgrade plan — `package.json` — 1.3

### Nice to fix
- [ ] Add jitter and honour `Retry-After` in the retry helper — `src/lib/retry.ts:34` — 2.5
- [ ] Set `coverage.include: ['src/**/*.{ts,tsx}']` and exclude tests/`main.tsx` explicitly, so the printed number is honest and new files cannot slip out — `vitest.config.ts:25-29` — 1.4
- [ ] Cover the default SDK wiring of the three storage hooks (78–82% line coverage) — `src/cdf/useCdfDatasetStorage.ts`, `useLatestValuesStorage.ts`, `useSeriesStorage.ts` — 1.4
- [ ] Split the two over-150-line components (one component per tab; panel / body / figures) — `src/features/assets/AssetsView.tsx`, `src/features/assets/chart/SeriesPanel.tsx` — 1.5
- [ ] Replace scaffold token names `bg-muted/50`, `text-foreground` with Aura semantic tokens and the inline `style` with a class — `src/App.tsx:19,36`, `src/features/assets/chart/SeriesPanel.tsx:79` — 3.1
- [ ] Remove `data-testid` from production markup (query by role/label in tests instead) — `SeriesPanel.tsx:160`, `TimeSeriesChart.tsx:48` — 1.5
- [ ] Align file naming / folder layout with `code-quality` (kebab-case, `hooks/`, `components/`) or record the repo convention — whole `src/` — 1.5
- [ ] Apply minor/patch updates: `recharts` 3.11.2, `@cognite/sdk` 10.22, `@cognite/aura` 1.51410, `postcss`, `autoprefixer` — `package.json` — 1.3
