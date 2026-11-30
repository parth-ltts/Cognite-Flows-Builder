# Assets 360 — Flows code review

This document is the platform review for Assets 360, conducted as part of the Cognite Flows app certification process.

## Path to approval

This review found **0 must-fix item(s)** that block approval. There are 4 should-fix and 8 nice-to-fix items; none block approval. Commit the working tree (see below) and re-run `flows-code-review` so the reviewed commit matches the reviewed code.

### Reviewed commit
`dead7b98933f8e5716107243011b7ad7ffab0bab`

**Caveat:** the working tree has uncommitted changes (26 tracked files modified or deleted, 24 new files). This SHA does not capture the reviewed code. Commit the changes (conventional commits, small steps) before using this review for submission.

## Checks performed

- Skills `flows-review-checks` and `code-quality` pulled from `cognitedata/builder-skills` before scoring.
- `eslint` (0 errors), `tsc --noEmit` (exit 0), `vitest run` (43 files, 424 tests pass).
- Greps for `any`, `as` casts, `@ts-ignore`, `vi.mock`, `data-testid`, inline styles, commented-out code, hard-coded colours, direct SDK use in components.
- Component sizes, unused files and exports, naming, modules without sibling tests, query-client options.
- Package audit (`npm outdated`, `npm audit`, deprecation check): see `review-packages.md`.
- Full file inventory: see `review-files.md`; findings: `review-findings.md`.

## Coverage

Scope: every file under `src/` (`coverage.include: ['src/**/*.{ts,tsx}']`), excluding only tests, `.d.ts` and `src/main.tsx`. Mocks are measured.

| Metric | Value |
| ------ | ----- |
| Lines | 98.97% |
| Statements | 98.17% |
| Branches | 95.41% |
| Functions | 96.73% |

## Scores

| Item | Score (1-5) | Note |
| ---- | ----------- | ---- |
| 1.1 | 3 | Query-client defaults and host-connection failure handling (S1, S2). |
| 1.3 | 3 | Retry without jitter / `Retry-After`; stacked retries (S1, S3). |
| 1.4 | 4 | Services behind interfaces, DI everywhere; a few large files (N1–N3). |
| 1.5 | 4 | Stateless view model, host-synced state seeded and synced. |
| 1.6 | 5 | Aura components and tokens; typed code, no `any`. |
| 2.1 | 4 | Server-side totals, paging and search; capped related queries. |
| 2.2 | 5 | No secrets, auth via `CogniteSdkProvider`, no raw globals. |
| 2.3 | 5 | Explicit view properties, bounded requests. |
| 2.4 | 3 | Error paths for host connection and retries (S1–S3). |
| 2.5 | 4 | Packages: no high/moderate advisories; SDK two minors behind (S4). |
| 2.6 | N/A | Not applicable. |
| 3.1 | 4 | Behaviour-focused tests, default wiring covered; honest coverage scope. |

## Must Fix

None open.

## Should Fix

1. **S1** `src/main.tsx`: set `retry: false` on the `QueryClient` (services already retry) and decide on `refetchOnWindowFocus`.
2. **S2** `src/App.tsx:60`: handle rejection of `connectToHostApp()` and show an error state.
3. **S3** `src/lib/retry.ts`: add jitter and honour `Retry-After`.
4. **S4** `package.json`: upgrade `@cognite/app-sdk` 0.9.0 to 0.11.x.

## Nice Fix

1. **N1** `AssetsView.tsx` (244 lines): extract tab sections.
2. **N2** `SeriesPanel.tsx` (208 lines): split panel, body, figures.
3. **N3** `useAssetsViewModel.ts` (226 lines, 12 collaborators): extract host-sync.
4. **N4** `SeriesPanel.tsx:79`: replace inline `style`.
5. **N5** `data-testid` in production markup (`ListPanel.tsx:76`, `SeriesPanel.tsx:160`, `TimeSeriesChart.tsx:48`).
6. **N6** `App.tsx:19,36`: scaffold fallback tokens/markup to Aura.
7. **N7** `react` 18 and dev tooling majors behind.
8. **N8** Aura transitive low advisories (KaTeX); track upstream.

## Not verified

Live-CDF behaviour of `containsAny`, `not exists` and `aggregate`; resolution of the time series `unit` relation; the double slash in the Fusion URL (SDK).

## Summary

- Must Fix open: 0
- Should Fix open: 4
- Nice Fix open: 8
