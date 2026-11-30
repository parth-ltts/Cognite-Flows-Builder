## Package audit: assets360 (round 3)

Commands: `npm outdated`, `npm audit --json`. Lockfile present. Compared with round 2: `@cognite/app-sdk` 0.11.51330, `vite` 8.2.4, `@vitejs/plugin-react` 6.3.0, `@cognite/aura`, `recharts`, `postcss`, `autoprefixer` updated.

### Dependencies

| Package | Used | Latest | Deprecated | CVEs | Health |
| ------- | ---- | ------ | ---------- | ---- | ------ |
| `@cognite/app-sdk` | 0.11.51330 | 0.11.51330 | no | none | Pass |
| `@cognite/aura` | 1.51410.0 | 1.51410.0 | no | 8 low, transitive | Pass |
| `@cognite/sdk` | 10.20.0 | 10.22.0 | no | none | Pass (minor behind) |
| `recharts`, `@tanstack/react-query`, `@tabler/icons-react` | current | current | no | none | Pass |
| `react` / `react-dom` | 18.3.1 | 19.3.1 | no | none | Warn (Aura peer range pins 18) |

Dev-only behind: `vitest`/`@vitest/*` 4.1.12 (5.1.2; v5 breaks jest-dom type augmentation, tried and reverted), `eslint` 9 (10), `typescript` 5.9 (7), `@testing-library/jest-dom` 6.9 (8), `vite` 8.2.4 (8.4.0), `@types/react*` 18.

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
