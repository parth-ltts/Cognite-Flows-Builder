# Feature Specification: assets360

<!--
  This is your app's living product spec. Edit it directly or ask your coding
  agent to collaborate with you on it.
-->

**Summary:** assets360 gives operations analysts a single view of asset health and performance, so they no longer have to check several systems manually. It loads **every** asset, time series, activity and file from the CDF Core Data Model (`cdf_cdm`) and links them together, so each asset shows all of its time series, activities and files in one place. See [App-Brief.md](App-Brief.md) for the certification brief.

## User Scenarios & Testing

### User Stories

1. As an operations analyst, I want to see asset health and performance in one view, so that I can stop checking several systems manually.
2. As an operations analyst, I want to open an asset and see all of its time series, activities and files, so that I do not have to look them up in separate tools.
3. As an operations analyst, I want to open any time series or activity and see what it is linked to, and the latest value of each time series, so that I can judge the current state without leaving the app.
4. As an operations analyst, I want to see a time series as a chart over a time range I choose, so that I can spot trends and changes at a glance.

**Persona:** Operations analyst who monitors asset health and performance across equipment and KPIs. Works at a desk in an office on a laptop (single screen, so the layout must work at laptop widths).

**Problem today:** The analyst checks several systems manually and stitches the picture together. This costs them time, causes issues to be missed or noticed late, and gives inconsistent numbers across sources.

### Acceptance Scenarios

- Given the app starts, when the counts are loading, then the analyst sees a loading placeholder shaped like the page; once they arrive, the totals and the first page of assets appear, and nothing else is downloaded.
- Given the first page of a list has loaded, when more exist, then a "Load more" button adds the next page of 100; nothing is loaded in advance.
- Given an asset with time series, activities and files, when the analyst selects it, then the app loads what points at it (at most 500 of each kind) and shows each as a tab; a note says when a list was cut.
- Given an activity references time series, when the analyst views that activity, then the referenced time series are shown with it.
- Given a time series, activity or file references no asset, when the counts load, then it is reported as "not linked to any asset", naming only the kinds that have any.
- Given the analyst types in the search box, when they stop typing (300 ms), then the server searches names and descriptions of the current view and the matching items replace the list, with the previous results dimmed meanwhile; if the search filled a whole page, the analyst is told to refine it.
- Given the analyst switches to the Time series or Activities view, when the list loads, then every time series or activity is listed (including those not linked to an asset), searchable by name, external ID, description and tags.
- Given the analyst selects a time series, when its detail opens, then they see its assets, the activities related to it, the files of its assets, and its latest value with the time it was recorded.
- Given the analyst selects an activity, when its detail opens, then they see its assets, the time series it is related to (each with its latest value) and the files of its assets.
- Given the analyst clicks a linked asset, time series or activity in a detail, then the app opens that item in its own view.
- Given a time series has no datapoints, or its latest value cannot be read, when it is shown, then the latest value shows a dash instead of failing the screen.
- Given a list has more than 500 matching items, when it is shown, then only the first 500 are rendered and the analyst is told how many are hidden and to refine the search.
- Given the analyst opens a numeric time series, when its datapoints have loaded, then a line chart of the 24 hours up to the series' latest datapoint is shown with a time axis in UTC, a value axis, an end marker on the last point, and key figures (last, min, max, average).
- Given the analyst hovers or focuses the chart, when the pointer is over a time, then a crosshair and a tooltip show the value (first), the series name and the time.
- Given the analyst picks another range (1h, 24h, 7d, 30d, 90d, 1y), when the new datapoints are loading, then the previous chart stays on screen, dimmed, instead of a loading placeholder, and is replaced when the data arrives.
- Given a state time series, when its chart is shown, then it is drawn as steps with the state names on the value axis, and the last state and number of readings are shown.
- Given a time series that stores text, when it is selected, then no chart or range control is shown and the analyst is told that text values cannot be plotted.
- Given a time series that stopped reporting long ago, when it is selected, then its chart shows the chosen range ending at its latest datapoint (not at the current time), and the text says where the window ends.
- Given a time series that has no datapoints at all, when it is selected, then the analyst is told it has no datapoints. Given a window in which a series has no data, the analyst is told so and advised to try a longer range.
- Given the datapoints cannot be loaded, when the trend is shown, then an error with a retry is shown in the trend only, and the rest of the detail still works.
- Given a chart is shown, when the analyst opens the data table, then every plotted value is listed newest first (at most 500, with a note on how many older ones are left out), and the chart has a text summary of its key figures for assistive technology.
- Given the analyst selected an item, a view, a tab, a time range and a search, when they reload the page or open a shared link, then the same view, selection, tab, range and search are restored.
- Given a CDF request fails, when loading, then the analyst sees an error message and a retry action.
- Given the project has no assets, when data loads, then the analyst sees an empty state.

## Requirements

### Functional Requirements

- FR-001: System MUST NOT download whole views. It reads from these four Core Data Model views, in the amounts the screen needs:
  - `cdf_cdm` `CogniteAsset` `v1`
  - `cdf_cdm` `CogniteTimeSeries` `v1`
  - `cdf_cdm` `CogniteActivity` `v1`
  - `cdf_cdm` `CogniteFile` `v1`
  Totals come from `instances.aggregate` (a count per view); lists are loaded one page of 100 at a time with `instances.list` and `nextCursor`, only for the view on screen and only when the user asks for more; text search uses `instances.search`.
  - `cdf_cdm` `CogniteAsset` `v1`
  - `cdf_cdm` `CogniteTimeSeries` `v1`
  - `cdf_cdm` `CogniteActivity` `v1`
  - `cdf_cdm` `CogniteFile` `v1`
- FR-002: The time series of an asset MUST be the time series whose `CogniteTimeSeries.assets` contains it, found with a server-side `containsAny` filter.
- FR-003: System MUST link activities to assets through `CogniteActivity.assets`, and to time series through `CogniteActivity.timeSeries` ("time series this activity is related to"). An asset's activities are the union of activities that reference the asset directly and activities that use one of the asset's time series.
- FR-004: System MUST link files to assets through `CogniteFile.assets`. `CogniteFile` has no direct relation to time series or activities, so the files shown for a time series or an activity are the files of that item's assets.
- FR-005: System MUST show, for the selected asset, its time series, activities and files, read when it is selected (one `instances.query` with a result set per kind, capped at 500 each). Counts per asset are not shown in lists, because they would need a request per row.
- FR-006: System MUST report the totals of all four views and the number of time series, activities and files that reference no asset, using aggregate counts. An activity counts as not linked when it has no `assets`, whether or not it uses time series that have assets.
- FR-007: System MUST let the analyst search assets, time series and activities by name and description. Search is served by the server (`instances.search`, best 100 matches); external ID and tags are not searched.
- FR-008: System MUST show clear loading, error (with retry) and empty states.
- FR-009: System MUST restore the current view (assets, time series or activities), the selected asset, time series and activity, the selected asset tab, the chart time range and the search text on reload and from shared links, via host-synced state. Changes are sent to the host after they settle (debounced), never losing the latest state.
- FR-013: System MUST offer separate Assets, Time series and Activities views, each with a searchable list and a detail panel; the Time series and Activities lists include items not linked to any asset.
- FR-014: System MUST show, for a selected time series or activity, its linked assets, related time series or activities, and files (derived through assets), and let the analyst open any linked item.
- FR-015: System MUST show the latest datapoint (value and timestamp) of time series in the asset's time series tab, in the time series detail, and for the time series of an activity. Latest values are read with `timeseries.data.retrieveLatest` addressed by instance ID, in batches of at most 100, ignoring unknown IDs, for at most 500 time series per screen. A time series without a datapoint, or a failed read, shows a dash and does not block the screen. State time series show their string value when present.
- FR-016: System MUST cap related items of a selected item at 500 per kind and follow at most 100 references when filtering by them, and MUST say when a list was cut. Lists are shown in the order CDF returns them (no client-side sorting of partial data).
- FR-017: System MUST show a trend chart for the selected time series in the time series view, over a range chosen from 1h, 24h, 7d, 30d, 90d and 1y (default 24h). The range ends at the series' latest datapoint, not at the current time, so a series that stopped reporting still has a chart. Times are shown in UTC.
- FR-018: The latest datapoint of the series MUST be looked up first to anchor the window. Numeric time series MUST then be read as server-side aggregates (average, or step interpolation for step series) with a bucket size per range chosen to give roughly 40 to 200 points, so the number of points stays bounded. State time series MUST be read as raw datapoints (at most 1,000). Text time series MUST NOT be requested or plotted.
- FR-019: The chart MUST be one line on one value axis (never two axes), with a 2px line, a faint area wash, hairline solid gridlines, an end marker, a crosshair tooltip showing the value first, and colours taken from Aura chart tokens so light and dark mode both work.
- FR-020: Every chart MUST have a text summary, key figures, and a table view of the plotted values, so no value is reachable only through the pointer.
- FR-021: While a new range loads, the system MUST keep the previous chart for the same time series on screen (dimmed, marked busy); a different time series MUST NOT show the previous series' chart.
- FR-010: System MUST read data through the host-provided CDF client (project, base URL and token from the Fusion host), with no hardcoded cluster or token.
- FR-010a: If the connection to the Fusion host fails, System MUST show "Failed to connect to Fusion host" instead of loading indefinitely. Transient CDF failures (408, 425, 429, 5xx) are retried with jittered backoff, honouring `Retry-After`, in one place (the services), not again by the query cache.
- FR-011: System MUST limit concurrent CDF requests and retry transient failures (HTTP 429 and 5xx) a bounded number of times.
- FR-012: System MUST be read-only (Tier 1: Monitoring & reporting); it does not write to CDF.

## Success Criteria

- SC-001: An asset health check takes the analyst under 10 minutes. The current baseline is unknown and must be measured before launch.
- SC-002: The totals shown equal the instance counts of the four views in the project (they are the aggregate counts, not the number of loaded rows).

## Clarifications

- What defines "health" and "needs attention" (thresholds, status field, alarms, computed score)? The four views do not say; latest values are available, but a health rule is not defined.
- Latest values are shown, but there is still no threshold or "needs attention" flag. Which values count as unhealthy, and for which time series?
- Is 500 time series per screen enough for latest values, and 500 rows per list enough?
- Are the range presets (1h to 1y) and their bucket sizes right for the analysts, and should a custom date range be offered?
- Which asset scope does the analyst monitor (whole hierarchy, a site, a unit)? The app currently loads everything in the project.
- What is the current time to complete a health check (baseline for SC-001)?
- Should lists be sortable by name? Lists are in CDF order because sorting a partly loaded list would mislead and server-side sorting needs a cursorable index on the property.

## Assumptions

- Target environment: Fusion project `publicdatacdm` in organization `publicdata` (cluster `api.cognitedata.com`), per `app.json`.
- The view `CogniteAsset` is what was referred to as "CogniteAssets"; `CogniteTimeSeries` is the time series view.
- The four views live in the system space `cdf_cdm` at version `v1`, and instances are populated in the project.
- Desktop/laptop browser only; mobile and tablet are out of scope for v1.
- Charts use `recharts`, the charting library Aura lists as its peer, styled with Aura chart tokens (no raw colours).
- The chart shows one time series at a time; comparing several series on one chart and showing min/max bands are out of scope for v1.
- Read-only app; no editing of assets or data.
- Users are authenticated through Fusion; no separate login.
- Tier 1: Monitoring & reporting; support path is Cognite Support.

---

## Data Models & CDF Integration *(mandatory)*

### Existing views

| View | Space | Version | Used for |
| --- | --- | --- | --- |
| `CogniteAsset` | `cdf_cdm` | `v1` | Assets (their `path` is not read: it is up to 100 references per asset and unused) |
| `CogniteTimeSeries` | `cdf_cdm` | `v1` | Time series, linked to assets via `assets` |
| `CogniteActivity` | `cdf_cdm` | `v1` | Activities, linked to assets via `assets` and to time series via `timeSeries` |
| `CogniteFile` | `cdf_cdm` | `v1` | Files, linked to assets via `assets` |

Nothing is downloaded in bulk. Each screen asks only for what it shows:

| Need | Request |
| --- | --- |
| Totals and "not linked" counts | `instances.aggregate` with `count` per view; the not-linked counts add a `not exists` filter on the view's `assets` property (7 small requests, no instances) |
| A page of a list | `instances.list`, `sources` = the view, `limit: 100`, `cursor`; only for the view on screen, only when asked |
| Search | `instances.search` on `name` and `description`, `limit: 100` |
| The selected item | `instances.retrieve` by instance ID |
| What points at an asset | one `instances.query` with a result set per kind (time series, activities, files), each filtered with `hasData` and a `containsAny` on the reference property (`assets`), `limit: 501`; activities that use the asset's time series are a second query (`containsAny` on `timeSeries`) |
| Related items of a time series or activity | `instances.retrieve` of the referenced IDs, plus `instances.query` for activities and files (`containsAny`) |

Every call runs under a concurrency cap and retries transient failures. Results are cached per project (React Query).

**Source of truth:** the property definitions below come from the [Core data model reference](https://docs.cognite.com/cdf/dm/dm_reference/dm_core_data_model) and were checked against it.

| View | Properties the app reads | Relationships |
| --- | --- | --- |
| `CogniteAsset` | `name`, `description`, `tags`, `sourceId`, `parent`, `root`, `path`, `assetClass`, `type` | Reverse relations `timeSeries`, `activities`, `files` exist on the view but are not used; the app derives the same links from the child side. |
| `CogniteTimeSeries` | `name`, `description`, `tags`, `sourceId`, `type` (`numeric`, `string` or `state`), `isStep`, `sourceUnit`, `unit` | `assets` (direct relation list to `CogniteAsset`) |
| `CogniteActivity` | `name`, `description`, `tags`, `sourceId`, `startTime`, `endTime`, `scheduledStartTime`, `scheduledEndTime` | `assets` (to `CogniteAsset`), `timeSeries` (to `CogniteTimeSeries`) |
| `CogniteFile` | `name`, `description`, `tags`, `sourceId`, `mimeType`, `directory`, `isUploaded`, `uploadedTime`, `category` | `assets` (to `CogniteAsset`). No relation to time series or activities. |

**Datapoints:** the trend chart first reads the latest datapoint (to anchor the window), then aggregates (or raw state datapoints) with `timeseries.data.retrieve`, and latest values come from the Time Series API (`timeseries.data.retrieveLatest`), addressing each `CogniteTimeSeries` node by `instanceId`. Reading them needs the same capabilities as the views (below); no separate time series ACL is required.

**Not read yet:** `equipment` (on time series, activity and file), `stateSet`, `object3D`, `aliases`, and the source-system properties. Equipment is out of scope for v1.

### Access required

Users need these capabilities, or the app shows an error or empty data:

- `dataModelInstancesAcl.READ` on the instances (this is the only ACL needed for files).
- `dataModelsAcl.READ` on `cdf_cdm` to read the view definitions.
- `dataModelInstancesAcl.READ` on `cdf_cdm_units` to resolve units.
- `dataModelsAcl.READ` on `cdf_extraction_extensions` for properties set by Cognite extractors.

### New views

None. The app is read-only and reuses the four existing views.

### Spaces

- `cdf_cdm`: system space that holds the Core Data Model view definitions listed above.
- Instance data is read across whichever spaces the project's instances live in (no space filter), since the analyst needs all assets.
