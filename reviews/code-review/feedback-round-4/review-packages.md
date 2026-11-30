## Package audit: assets360 (round 4)

Commands: `npm audit --json`, `npm outdated`, `npm ls` (0 invalid). Lockfile present. Unchanged from round 3.

### Dependencies

| Package | Used | Latest | Deprecated | CVEs | Health |
| ------- | ---- | ------ | ---------- | ---- | ------ |
| `@cognite/app-sdk` | 0.11.51330 | 0.11.51330 | no | none | Pass |
| `@cognite/aura` | 1.51410.0 | 1.51410.0 | no | 8 low, transitive | Pass |
| `@cognite/sdk` | 10.20.0 | 10.22.0 | no | none | Pass (pinned exactly by `@cognite/app-sdk`; 10.22.0 makes the tree invalid) |
| `vite` | 8.2.4 | 8.4.0 | no | none | Pass (same exact pin) |
| `react` / `react-dom` | 18.3.1 | 19.3.1 | no | none | Warn (Aura peer range pins 18) |
| `recharts`, `@tanstack/react-query`, `@tabler/icons-react` | current | current | no | none | Pass |

Dev-only behind: Vitest family 4.1.12 (5.x breaks jest-dom types), `eslint` 9 (10 fails peer resolution), `typescript` 5.9 (7), `@types/react*` 18.

### Security audit

| Severity | Count |
| -------- | ----- |
| Critical | 0 |
| High | 0 |
| Moderate | 0 |
| Low | 8 |

| Package | Severity | Title | Patched in |
| ------- | -------- | ----- | ---------- |
| `katex`, `mermaid`, `@streamdown/*` via `@cognite/aura` | low | KaTeX trust bypass (transitive) | no usable fix |
