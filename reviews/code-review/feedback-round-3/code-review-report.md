# Assets 360 — Flows code review

This document is the platform review for Assets 360, conducted as part of the Cognite Flows app certification process.

## Path to approval

This review found **0 must-fix item(s)**. There are no should-fix items and 5 nice-to-fix items; none block approval. Commit the working tree and re-run `flows-code-review` so the reviewed commit matches the reviewed code.

### Reviewed commit
`dead7b98933f8e5716107243011b7ad7ffab0bab`

**Caveat:** the working tree has uncommitted changes (67 `git status` entries), so this SHA does not capture the reviewed code. Commit before using this review for submission.

## Checks performed

- `flows-review-checks` and `code-quality` pulled from `cognitedata/builder-skills` before scoring.
- `eslint .` (0 errors), `tsc --noEmit` (0 errors), `vitest run --coverage` (44 files, 436 tests pass), `npm run build` OK.
- Greps listed in `review-findings.md`; component sizes; package audit (`review-packages.md`); inventory (`review-files.md`).

## Coverage

Scope: every file under `src/` (`include: ['src/**/*.{ts,tsx}']`), excluding tests, `.d.ts` and `src/main.tsx`; mocks are measured.

| Metric | Value |
| ------ | ----- |
| Statements | 98.11% |
| Branches | 95.40% |
| Functions | 96.52% |
| Lines | 98.86% |

## Scores

| Item | Score (1-5) | Note |
| ---- | ----------- | ---- |
| 1.1 | 4 | Host failure handled; query defaults set. |
| 1.3 | 4 | Jittered retry with `Retry-After`, no stacked retries. |
| 1.4 | 4 | Two files slightly over 150 lines (N1, N2). |
| 1.5 | 4 | Stateless view model, host-synced state extracted and tested. |
| 1.6 | 5 | Aura components and tokens; no `any`, no casts. |
| 2.1 | 4 | Server-side totals, paging, search; bounded related queries. |
| 2.2 | 5 | Auth via `CogniteSdkProvider`; no secrets. |
| 2.3 | 5 | Explicit properties, bounded requests. |
| 2.4 | 4 | Error states for host, lists, details, chart; retries centralised. |
| 2.5 | 4 | No high/moderate advisories; minor updates available (N3–N5). |
| 2.6 | N/A | Not applicable. |
| 3.1 | 4 | Behaviour-focused tests, default wiring covered, honest scope. |

## Must Fix

None.

## Should Fix

None.

## Nice Fix

1. **N1** `BrowseSections.tsx` (168 lines): one file per section.
2. **N2** `useAssetsViewModel.ts` (202 lines): move the model type out.
3. **N3** Bump `@cognite/sdk` 10.22.0 and `vite` 8.4.0.
4. **N4** React 18 (Aura peer) and dev tooling majors behind.
5. **N5** Aura transitive low advisories (KaTeX).

## Not verified

Live-CDF behaviour of `containsAny`, `not exists`, `aggregate`; time series `unit` relation; Fusion URL double slash (SDK).

## Summary

- Must Fix open: 0
- Should Fix open: 0
- Nice Fix open: 5
