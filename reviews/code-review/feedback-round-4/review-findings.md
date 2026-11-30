# Findings: assets360 (round 4)

Hunt on the working tree (base `dead7b98933f8e5716107243011b7ad7ffab0bab`, uncommitted changes). `eslint .` 0 errors, `tsc --noEmit` exit 0, 436 tests pass, build OK. No `any`, `@ts-ignore`, `vi.mock`, `console.log`, `data-testid`, inline `style`, `dangerouslySetInnerHTML`, `localStorage` or `window.location` in `src/`. The only file over 150 lines is `useAssetsViewModel.ts` (160). Round-3 items N1 (`BrowseSections.tsx`) and the `@cognite/sdk`/`vite` bump are closed: the section files are 52–61 lines, and the bump is not possible because `@cognite/app-sdk` pins those versions exactly.

## Must Fix

None.

## Should Fix

None.

## Nice Fix

| # | Where | Finding |
| - | ----- | ------- |
| N1 | `src/features/assets/useAssetsViewModel.ts` (160 lines) | Ten lines over 150: the 12 injected collaborators and the state wiring. Splitting the list/detail composition into its own hook would bring it under. |
| N2 | `package.json` | React 18 (Aura's peer range pins it); dev tooling behind and blocked: Vitest 5 breaks jest-dom types, ESLint 10 fails peer resolution, TypeScript 7. |
| N3 | `@cognite/aura` transitive | 8 low KaTeX advisories, no usable fix. |

## Not verified

Live-CDF behaviour of `containsAny`, `not exists`, `aggregate`; the time series `unit` relation is not resolved (only `sourceUnit`); Fusion URL double slash (SDK).
