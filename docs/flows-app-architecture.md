# How to build a Cognite Flows custom app

A step-by-step guide and architecture overview, based on how Assets 360 was built.

![Flows app architecture](./flows-app-architecture.png)

The diagram is also available as an editable [SVG](./flows-app-architecture.svg).

## 1. Delivery flow

```mermaid
flowchart LR
  A[1 Brief<br/>flows-app-brief] --> B[2 Scaffold<br/>start-flows-app]
  B --> C[3 Auth and host<br/>setup-flows-auth]
  C --> D[4 Build<br/>tests first]
  D --> E[5 Code review<br/>flows-code-review]
  E -- Must Fix open > 0 --> D
  E -- Must Fix open = 0 --> F[6 Design review<br/>flows-design-review]
  F -- average < 3.8 --> D
  F -- average >= 3.8 --> G[7 Submit<br/>flows-external-app-submit]
```

| # | Step | What you do | Output |
| - | ---- | ----------- | ------ |
| 1 | **Brief** | Run `flows-app-brief`. Define the user, their top tasks, the data needed and success criteria. | `App-Brief.md`, `SPEC.md` |
| 2 | **Scaffold** | Run `start-flows-app`. Creates a Vite + React + TypeScript app with Aura, Tailwind and the Fusion open plugin so `npm run dev` prints a Fusion URL. | Running app skeleton |
| 3 | **Auth and host** | Run `setup-flows-auth`. Connect to the host with `connectToHostApp`, wrap the tree in `CogniteSdkProvider`, handle loading and failed-connection states. | Authenticated `CogniteClient` |
| 4 | **Build** | Write tests first, then the data layer, view models and Aura UI. Keep `SPEC.md` in sync. | Working features and passing tests |
| 5 | **Code review** | Run `flows-code-review`. Fix every Must Fix and Should Fix, then re-run until `Must Fix open: 0`. | `reviews/code-review/feedback-round-N/` |
| 6 | **Design review** | Run `flows-design-review`. Walk each task as the user, score 10 questions, and reach an average of 3.8 or more. | `reviews/design-review/feedback-round-N/` |
| 7 | **Submit** | Commit all changes so the reviewed commit matches the code, then run `flows-external-app-submit`. | App published to Fusion |

## 2. Runtime architecture

The app runs in an iframe inside Fusion and talks to the host through `@cognite/app-sdk`.

```mermaid
flowchart LR
  H[Fusion host<br/>URL, token, project] <--> S[App shell<br/>connectToHostApp<br/>CogniteSdkProvider]
  S --> V[View<br/>Aura components]
  V --> VM[View model<br/>stateless]
  VM --> ST[Storage hooks<br/>TanStack Query, shared state]
  ST --> SV[Services<br/>interface + class, retry]
  SV --> CDF[(Cognite Data Fusion<br/>cdf_cdm views)]
  ST -. syncInternalState .-> H
  H -. initialState .-> ST
```

| Layer | Responsibility | Example in this repo |
| ----- | -------------- | -------------------- |
| App shell | Connect to host, provide the SDK client and query client, show startup and error states | `src/main.tsx`, `src/App.tsx` |
| View | Render only; Aura components and semantic tokens; loading, error and empty states | `src/features/assets/*View.tsx`, `*Section.tsx` |
| View model | Business logic as commands and derivations; no `useState` of its own | `src/features/assets/useAssetsViewModel.ts` |
| Storage hooks | Shared state and server data, so sibling components stay in sync | `src/state/*`, `src/cdf/use*Storage.ts` |
| Services | Interface plus class plus factory; request construction, parsing, retry with backoff | `src/cdf/*Service.ts`, `src/lib/retry.ts` |
| CDF | Data model views (`cdf_cdm`) and datapoints, read with the token from the host | CogniteAsset, CogniteTimeSeries, CogniteActivity, CogniteFile |

## 3. Rules to follow while building

1. **Spec first.** Keep `SPEC.md` in sync with user-visible behaviour.
2. **Tests first.** Behaviour tests, then unit tests, then source. Vitest, no `vi.mock` where injection works.
3. **Dependency injection.** Pass SDK clients, services, timers and randomness through React context defaults.
4. **Interface-based services.** Never reference the concrete class outside its own file.
5. **Host-synced state.** If a user would expect it to survive a reload or a shared link (tab, filter, selection, search), seed it from `initialState` and push it with `syncInternalState`.
6. **Host APIs, not globals.** Use `api.getBaseUrl()`, `api.getAccessToken()`, `api.getProject()`, `api.navigateInternal()`. Never set `window.location` or hard-code a cluster URL.
7. **Aura first.** Import each component from its own subpath, for example `@cognite/aura/components/button`.
8. **Strict TypeScript.** No `any`, no `as` casts (except `Partial<T> as T` in test mocks).
9. **Bounded CDF requests.** Page lists, search on the server, limit related queries, retry only transient errors.
10. **Conventional Commits.** Small buildable commits; commit before the final code review so the reviewed SHA matches the code.

## 4. Quality gates before launch

| Gate | Pass condition |
| ---- | -------------- |
| `eslint`, `tsc --noEmit`, `vitest run`, `npm run build` | All green |
| Code review | `Must Fix open: 0` (aim for Should Fix 0 too) |
| Design review | Average score 3.8 or higher, no question below 3 |
| Git state | Working tree committed, reviewed commit matches the code |

## 5. Commands

```bash
npm run dev        # start the app and print the Fusion URL
npm run lint       # eslint
npx tsc --noEmit   # type check
npx vitest run     # tests (add --coverage for coverage)
npm run build      # production build
```
