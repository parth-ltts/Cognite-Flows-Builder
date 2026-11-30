# Assets 360 (assets360) — Flows code review

This document is the platform review for Assets 360, conducted as part of the Cognite Flows app certification process.

## Path to approval

This review found **3 must-fix item(s)** that block approval. Once the must-fix items are addressed, re-run `flows-code-review`.

### Reviewed commit
`dead7b98933f8e5716107243011b7ad7ffab0bab`

## Checks performed

- Pre-checks: `package.json` present, git repository present, `App-Brief.md` present.
- Pulled `flows-review-checks` and `code-quality` from `cognitedata/builder-skills` with `npx @cognite/cli@latest apps skills pull` before scoring. `code-quality` fix steps were not applied.
- Every hunt in `flows-review-checks` Step 1 and every `code-quality` search was run (the `bash` tool was unavailable, so the same patterns were run with ripgrep and PowerShell/Node equivalents). Results, with `file:line` or `none` for each, are in `review-findings.md`.
- Coverage and test config read (`vitest.config.ts`, `vite.config.ts`); package audit (`npm outdated`, `npm audit`); lint; `tsc`; component size; unused files and exports; every non-trivial production file read (`review-files.md`).

## Test coverage

- Framework: Vitest 4.1.10 with v8 coverage, happy-dom. **34 files, 362 tests: 362 passed, 0 failed.**
- **Scope:** coverage config excludes no production file (`coverage.exclude` covers only `node_modules/`, `dist/`, `.claude/`, `.agents/`, `vitest.setup.ts`, `**/*.config.ts`, `**/*.d.ts`; no app test is excluded from the run). Two config weaknesses exist: there is no `coverage.include`, and `coverage.exclude` replaces Vitest's defaults so test files count in the denominator. For that reason the number was re-measured at the full scope the review requires.
- As configured: 98.18% lines (inflated by test files).
- **Full scope** (all `src/**/*.ts(x)` except `*.test.*`, `*.d.ts`, `main.tsx`): **98.02% lines**, 97.27% statements, 95.75% branches, 95.73% functions. Above the 80% gate.
- Lowest files: `src/lib/utils.ts` 0% (unused), `useLatestValuesStorage.ts` 78.6%, `useCdfDatasetStorage.ts` 80%, `useSeriesStorage.ts` 82.4%, `lib/retry.ts` 92.3%, `CdfDataService.ts` 94.4% lines / 55.6% branches.

## Scores

| Area | Criterion | Score | Notes |
| ---- | --------- | ----- | ----- |
| User & customer | 1.1 Known bugs | 3/5 | No ErrorBoundary anywhere in `src/`; `App.tsx:60` has an unhandled promise rejection. Loading, error-with-retry and empty states exist on every fetch UI, so failures are visible, not silent. |
| User & customer | 1.3 Packages | 2/5 | `happy-dom@20.14.6` carries a **high** advisory (dev dependency, fix `21.0.4`); 3 moderate advisories in the Vitest family (fix `4.1.12`). No deprecated packages. Production deps: `@cognite/app-sdk` two minors behind, React one major behind (Aura pins 18). |
| User & customer | 1.4 Tests & coverage | 4/5 | 362 passing tests, 98.0% lines at full scope, tests next to every non-trivial module, no `vi.mock`. Gaps: no `coverage.include` / test files counted, default SDK wiring of the three storage hooks untested. |
| User & customer | 1.5 Dead code | 2/5 | `src/lib/utils.ts` is an unused file (and the only user of `clsx` and `tailwind-merge`). Otherwise lean: lint clean, no `any`, no commented-out code, no `console.*`. `AssetsView.tsx` (295) and `SeriesPanel.tsx` (208) exceed 150 lines but do not fetch. |
| User & customer | 1.6 Patterns & testability | 5/5 | Every hook takes its dependencies from React context; three services each implement an exported interface and are built by a factory; `useAssetsViewModel` is stateless and the only logic holder for the view; no `new CogniteClient` in production; type-safe mocks, no `vi.mock`, no `as unknown as`. |
| Cognite services | 2.1 DMS query patterns | 3/5 | `instances.list` (`CdfDataService.ts:63`) is the only DMS read; relations are joined client-side so there is no N+1, but text search and related-item lookups never use `instances.search` / `instances.query`. |
| Cognite services | 2.2 Server-side filter | 2/5 | All instances of four views are downloaded, then searched and sorted in memory (`filterItems.ts`, `useAssetsViewModel.ts:154-162`). |
| Cognite services | 2.3 Limits & pages | 2/5 | Paging is real (`limit: 1000` + `nextCursor`) but every page of every view is fetched on start-up, whether or not the user ever opens it (`CdfDataService.ts:55-75`). The 500-row cap limits rendering only. |
| Cognite services | 2.4 Call rate | 3/5 | Good: results cached (5 min dataset, 60 s latest/series), series reads only for the selected item, latest values batched and capped. Risk: `refetchOnWindowFocus` is on, so a refocus after 5 min re-downloads everything; retries stack (React Query default × `withRetry`). |
| Cognite services | 2.5 429 backoff | 4/5 | Global concurrency cap of 15 (`cdfTaskRunner`) around every CDF call, exponential backoff on 408/425/429/5xx, bounded at 3 retries, each attempt rescheduled so back-off holds no slot. Missing jitter and `Retry-After`. |
| Cognite services | 2.6 CDF Raw | N/A | No Raw usage (hunt returned `none`). |
| Brand | 3.1 Aura | 4/5 | Aura Card, Alert, Tabs, SegmentedControl, Badge, Skeleton, Search, EmptyState, Collapsible, Button and chart tokens used consistently; labelled controls (`aria-label` on search, tab lists, range control, tables); semantic table where Aura has no primitive. Minor: scaffold token names in `App.tsx`, one inline style. |

## Must Fix (3)

1. **Update `happy-dom` (high-severity advisories).** `package.json`, `happy-dom@20.14.6` (fix `21.0.4`, semver-major); also bump `vitest`, `@vitest/ui`, `@vitest/coverage-v8` to `4.1.12` to clear the moderate advisories. Criterion 1.3. Run the suite afterwards (the app tests rely on happy-dom's layout behaviour; `src/__mocks__/chartLayout.ts` stubs `getBoundingClientRect`).
   _Impact:_ The advisory lets untrusted HTML parsed in tests execute code on the developer or CI machine; the deployed app is not exposed, but a high advisory blocks certification.

2. **Remove the unused `src/lib/utils.ts`** and the two dependencies only it uses (`clsx`, `tailwind-merge`). `src/lib/utils.ts:1-5`, `package.json`. Criterion 1.5.
   _Impact:_ Dead scaffold code and two unused packages enlarge the review and supply-chain surface for no benefit.

3. **Stop downloading the whole dataset and filtering it in the browser.** `src/cdf/CdfDataService.ts:34-40,55-75` drains every page of `CogniteAsset`, `CogniteTimeSeries`, `CogniteActivity` and `CogniteFile` at start-up; `src/features/assets/filterItems.ts` and `src/features/assets/useAssetsViewModel.ts:154-162` then search and sort the full arrays. Load each list page by page (cursor, a page the user can see), move text search to `instances.search` (or a `query` with filters), fetch an item's related assets / time series / activities / files on selection (`instances.query` with `in` filters or reverse relations, batched at 1,000), and take totals from `instances.aggregate` instead of array lengths. Criteria 2.2, 2.3 (and 2.1).
   _Impact:_ On a project with hundreds of thousands of instances, first load downloads and links every asset, time series, activity and file in the browser, which is slow, memory-heavy and a large burst of DMS reads for every user.

## Should Fix (5)

1. Add a React `ErrorBoundary` (with an Aura `Alert` and a reload action) around `AssetsView` — `src/App.tsx`, `src/main.tsx` — 1.1.
2. Handle a failed host connection: add `.catch` to `connectToHostApp().then(...)` — `src/App.tsx:60` — 1.1.
3. Use `instances.search` / `instances.query` for search and related-item reads instead of `instances.list` only — `src/cdf/CdfDataService.ts:63` (completes Must Fix 3) — 2.1.
4. Configure the query client: `refetchOnWindowFocus: false` for the dataset query and `retry: false` (the services already retry) — `src/main.tsx:9-16` — 2.4.
5. Upgrade `@cognite/app-sdk` (0.9.0 → 0.11.x), `@cognite/aura`, `@cognite/sdk` and record the React 19 plan (Aura pins React 18) — `package.json` — 1.3.

## Nice Fix (8)

1. Add jitter and honour `Retry-After` in `withRetry` — `src/lib/retry.ts:34` — 2.5.
2. Set `coverage.include: ['src/**/*.{ts,tsx}']` and exclude tests and `main.tsx` explicitly — `vitest.config.ts:25-29` — 1.4.
3. Cover the default SDK wiring of the three storage hooks (78–82% lines) — `src/cdf/useCdfDatasetStorage.ts`, `useLatestValuesStorage.ts`, `useSeriesStorage.ts` — 1.4.
4. Split `AssetsView.tsx` (295 lines, one component per tab) and `SeriesPanel.tsx` (208 lines) — 1.5.
5. Replace scaffold token names `bg-muted/50` / `text-foreground` with Aura semantic tokens and the inline `style` with a class — `src/App.tsx:19,36`, `src/features/assets/chart/SeriesPanel.tsx:79` — 3.1.
6. Remove `data-testid` from production markup — `SeriesPanel.tsx:160`, `TimeSeriesChart.tsx:48` — 1.5.
7. Align file naming / folder layout with `code-quality` (kebab-case, `hooks/`, `components/`) or document the repo convention — `src/` — 1.5.
8. Apply minor/patch updates (`recharts` 3.11.2, `postcss`, `autoprefixer`) — `package.json` — 1.3.

## Artifacts

`review-files.md` (inventory), `review-findings.md` (hunt results), `review-packages.md` (package audit), this report.

## Summary

- Must Fix open: 3
- Should Fix open: 5
- Nice Fix open: 8
