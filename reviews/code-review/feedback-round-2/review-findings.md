# Findings: assets360 (round 2)

Hunt run on the working tree (base commit `dead7b98933f8e5716107243011b7ad7ffab0bab`, plus uncommitted changes). Results: `eslint` 0 errors, `tsc --noEmit` exit 0, 424 tests pass, no unused files or exports, no commented-out code, no `any`, no `@ts-ignore`, `as` only in test mocks (`Partial<T> as T`), no `vi.mock`, every logic module has a sibling test or is covered through a module that has one.

Round 1 Must Fix items (3) are resolved. No new Must Fix item was found.

## Must Fix

None open.

## Should Fix

| # | Where | Finding |
| - | ----- | ------- |
| S1 | `src/main.tsx` | `QueryClient` sets `staleTime`/`gcTime` only. `refetchOnWindowFocus` stays on and the default `retry: 3` stacks on top of the service-level retry in `createCaller`, so a failing call can run up to 4 x 4 attempts. Set `retry: false` (the services already retry) and decide on `refetchOnWindowFocus`. |
| S2 | `src/App.tsx:60` | `void connectToHostApp().then(...)` has no `.catch`. If the host connection fails, the promise rejects unhandled and the app never leaves its loading state with no message. Handle the rejection and show an error state. |
| S3 | `src/lib/retry.ts` | Exponential backoff without jitter and without honouring `Retry-After` on 429. Concurrent callers back off in lockstep. Add jitter and read `Retry-After` when present. |
| S4 | `package.json` | `@cognite/app-sdk` 0.9.0 is two minors behind 0.11.x (pre-1.0, so minors can break). Upgrade and re-run the wiring tests. |

## Nice Fix

| # | Where | Finding |
| - | ----- | ------- |
| N1 | `src/features/assets/AssetsView.tsx` (244 lines) | Over 150 lines. The three tab sections could move into small section components. |
| N2 | `src/features/assets/chart/SeriesPanel.tsx` (208 lines) | Over 150 lines. Split panel, body and figures. |
| N3 | `src/features/assets/useAssetsViewModel.ts` (226 lines) | Injects 12 collaborators. Consider grouping host-sync into its own hook. |
| N4 | `src/features/assets/chart/SeriesPanel.tsx:79` | Inline `style` on an element. Prefer a token class. |
| N5 | `ListPanel.tsx:76`, `SeriesPanel.tsx:160`, `TimeSeriesChart.tsx:48` | `data-testid` in production markup. Prefer roles/labels in tests. |
| N6 | `src/App.tsx:19,36` | Scaffold fallbacks use `bg-muted/50` and `text-foreground`; switch to Aura semantic tokens and components. |
| N7 | `package.json` | `react` 18.3.1 (19 available; Aura peer range pins 18) and dev tooling several majors behind (Vitest 5, Vite 8, ESLint 10, TypeScript 7). |
| N8 | `@cognite/aura` transitive | 8 low advisories (KaTeX) with no usable fix; track upstream. |

## Not verified

- Behaviour of `containsAny`, `not exists` filters and `aggregate` counts against a live CDF project (tested against fakes only).
- The `unit` relation of a time series is not resolved; only `sourceUnit` is shown.
- Fusion URL has a double slash (comes from `@cognite/app-sdk`).
