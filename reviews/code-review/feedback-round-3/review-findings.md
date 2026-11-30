# Findings: assets360 (round 3)

Hunt on the working tree (base `dead7b98933f8e5716107243011b7ad7ffab0bab`, uncommitted changes). `eslint .` 0 errors, `tsc --noEmit` exit 0, 436 tests pass, build OK. Greps for `any`, `as` casts, `@ts-ignore`, `vi.mock`, `console.log`, `data-testid`, inline `style`, `dangerouslySetInnerHTML`, `localStorage`, `window.location`: none in production code. All round-2 Should Fix (S1–S4) and Nice N1 (`AssetsView`), N2 (`SeriesPanel`), N4, N5, N6 are resolved.

## Must Fix

None.

## Should Fix

None.

## Nice Fix

| # | Where | Finding |
| - | ----- | ------- |
| N1 | `src/features/assets/BrowseSections.tsx` (168 lines) | Three components of about 50 lines in one file; one file per section would fall under 150. |
| N2 | `src/features/assets/useAssetsViewModel.ts` (202 lines) | Model type plus 12 injected collaborators; the type could move to its own file. |
| N3 | `package.json` | `@cognite/sdk` 10.20.0 (10.22.0) and `vite` 8.2.4 (8.4.0) can be bumped. |
| N4 | `package.json` | React 18 (Aura peer pins it); dev tooling behind (Vitest 5 breaks jest-dom types, ESLint 10, TypeScript 7). |
| N5 | `@cognite/aura` transitive | 8 low KaTeX advisories, no usable fix. |

## Not verified

Live-CDF behaviour of `containsAny`, `not exists`, `aggregate`; the time series `unit` relation is not resolved (only `sourceUnit`); Fusion URL double slash (SDK).
