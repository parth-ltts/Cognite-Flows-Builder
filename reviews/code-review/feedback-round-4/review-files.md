# File inventory: assets360 (round 4)

Base commit `dead7b98933f8e5716107243011b7ad7ffab0bab`. The working tree has uncommitted changes (71 `git status` entries), so this describes the working tree. All `.ts`/`.tsx` outside `node_modules`, `dist`, `.cognite-bundles`, `.claude`, `.agents`, `coverage`, `reviews`. ✓ good, ~ acceptable with a note.

Changes since round 3: `BrowseSections.tsx` split into `AssetsSection.tsx`, `TimeSeriesSection.tsx`, `ActivitiesSection.tsx` (52–61 lines each) and `Split.tsx`; the view model type moved to `assetsViewModelType.ts`; `SeriesService.test.ts` mock typing adjusted.

| File group | Structure | Quality | Patterns | Tests | Notes |
| ---------- | --------- | ------- | -------- | ----- | ----- |
| `src/main.tsx` | ✓ | ✓ | ✓ | n/a (bootstrap) | `retry: false`, `refetchOnWindowFocus: false`. |
| `src/App.tsx` | ✓ | ✓ | ✓ | ✓ | Host failure handled; Aura tokens. |
| `src/lib/*` | ✓ | ✓ | ✓ | ✓ | Jittered retry with `Retry-After`. |
| `src/cdf/*` (services, storages, mappers, types, views) | ✓ | ✓ | ✓ | ✓ | Interface + class + factory, DI by context. |
| `src/state/*`, `src/host/*` | ✓ | ✓ | ✓ | ✓ / via VM tests | |
| `src/features/assets/useAssetsViewModel.ts` (160) | ~ | ✓ | ✓ | ✓ | Stateless; 12 injected collaborators; 10 lines over 150. |
| `src/features/assets/assetsViewModelType.ts`, `useHostSyncedUpdate.ts` | ✓ | ✓ | ✓ | ✓ (type only / tested) | |
| `src/features/assets/AssetsView.tsx` (about 100) and the three `*Section.tsx` files, `Split.tsx` | ✓ | ✓ | ✓ | via AssetsView/App tests | Render only. |
| `src/features/assets/chart/*` | ✓ | ✓ | ✓ | ✓ | No `data-testid`, no inline style. |
| Other `src/features/assets/*` | ✓ | ✓ | ✓ | ✓ / via detail tests | |
| 44 `*.test.ts(x)`, `src/__mocks__/*`, `vitest.config.ts`, `vitest.setup.ts`, `vite.config.ts` | ✓ | ✓ | ✓ | n/a | No `vi.mock`; coverage includes all of `src/`. |
