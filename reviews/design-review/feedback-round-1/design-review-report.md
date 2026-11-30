# Design Review — assets360 — round 1

## User and tasks

- **Primary user:** Operations analyst who monitors asset health and performance across equipment and KPIs. Works at a desk, in an office, on a laptop (from `App-Brief.md`).
- **Tasks evaluated:**
  1. Find an asset and see its linked data (time series with latest values, activities, files).
  2. Check a time series trend (latest value, time range, chart, data table).
  3. Trace an activity to its assets and time series.
- **Context:** Desktop or laptop only, by design. Read-only app; no structured user research yet (informal chats only). Success criterion from the brief: an asset health check in under 10 minutes (baseline not yet measured).

## Task walkthrough findings

Walked by the app owner in the running app. Tasks 1 and 3 were smooth. Task 2 had minor friction.

- **Task 1 — Find an asset and see its linked data:** Smooth, no problems.
- **Task 2 — Check a time series trend:** Done, with minor friction: the unit shows "—" for time series. Only the source unit is read; the `unit` relation to `CogniteUnit` is not resolved.
- **Task 3 — Trace an activity to its assets and time series:** Smooth, no problems.

## Probe evidence

- Q1: `@cognite/aura` installed; 0 hard-coded hex/rgb/hsl colours; 0 inline styles.
- Q3: 0 vague button labels.
- Q4: loading, error with Retry and empty states on the overview, lists, details and chart; no mutations (read-only).
- Q5: 0 `onClick` on `div`/`span`; rows use buttons.
- Q6: no destructive actions.
- Q7: responsive utilities in 5 files, viewport meta present, 0 fixed-pixel sizes; desktop-first by design.
- Q9: `dist/` 2.4 MB (includes KaTeX fonts), main JS 1.0 MB (300 KB gzip); no code-splitting; lists paged at 100 with server-side search.
- Q10: `aria-label`s on lists, tabs, search and chart; chart has a text summary and a data table; `aria-busy` while refreshing; 0 `<img>`. No `eslint-plugin-jsx-a11y`; contrast not measured.

## Scores

| Question | Score | Rationale | Improvement note |
| --- | --- | --- | --- |
| Q1 Aura consistency | 5 | Aura components and tokens only; no hard-coded colours or inline styles. | None. |
| Q2 Navigation & hierarchy | 4 | One screen with tabs; links between items switch tab and open the detail; no lost-location problems in the walkthrough. No breadcrumb or explicit "back". | Consider showing where a link came from. |
| Q3 Labels & language | 4 | Clear labels and action-oriented copy; the unit column shows "—" with no explanation. | Resolve the `unit` relation or label the column "Source unit". |
| Q4 Feedback & validation | 5 | Loading skeletons, errors with Retry at every level, busy state kept in place while refreshing. | None. |
| Q5 Clickability | 5 | Real buttons and tabs, hover and selected-row styling. | None. |
| Q6 Error prevention | 5 | Read-only app, no destructive actions. | None. |
| Q7 Responsive | 4 | Desktop-first per the brief; responsive grid breakpoints; not tested on phones. | Check the layout at 13" laptop width and tablet. |
| Q8 Empty states | 5 | Empty project, empty search, empty list, no datapoints and no selection all have copy and next steps. | None. |
| Q9 Performance | 4 | Server-side paging and search, bounded requests; 300 KB gzip main bundle, not code-split, no list virtualisation. | Lazy-load the chart library. |
| Q10 Accessibility | 4 | Labels, roles, text alternative and table for the chart, keyboard-operable controls; contrast and an axe scan not verified. | Run an axe scan and check contrast in light and dark. |

## Summary

- Average score: 4.5
- Quality level: Excellent

## Must Fix (any score < 3)

- None.

## Should Fix (any score 3 – 3.7)

- None.

## Nice to Fix (any score 3.8 – 4.4)

- Q2: show where a followed link came from, or offer a way back.
- Q3: the unit shows "—"; resolve the `unit` relation (or label the column "Source unit").
- Q7: check the layout on 13" laptop and tablet widths.
- Q9: lazy-load the chart library; the main bundle is 300 KB gzip.
- Q10: run an axe scan and verify contrast in light and dark mode.
