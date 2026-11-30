## Package audit: assets360 (round 2)

Base commit `dead7b98933f8e5716107243011b7ad7ffab0bab` plus the uncommitted working tree. Commands: `npm outdated --json`, `npm audit --json`; `npm view <pkg> deprecated` for `@cognite/app-sdk`, `react`, `recharts` (none deprecated). `package-lock.json` is present. Compared with round 1: `clsx` and `tailwind-merge` are gone; `happy-dom` and the Vitest family were upgraded.

### Dependencies

| Package | Used version | Latest | Deprecated | CVEs | Health |
| ------- | ------------ | ------ | ---------- | ---- | ------ |
| `@cognite/app-sdk` | 0.9.0 | 0.11.51330 | no | none | **Warn** (pre-1.0, two minors behind; the platform SDK) |
| `@cognite/aura` | 1.51086.0 | 1.51410.0 | no | 8 low, transitive (`katex`, `mermaid`, `@streamdown/*`) | Pass (one minor behind; the low advisories have no usable fix) |
| `@cognite/sdk` | 10.20.0 | 10.22.0 | no | none | Pass |
| `@tabler/icons-react` | 3.x | current | no | none | Pass |
| `@tanstack/react-query` | 5.x | current | no | none | Pass |
| `react` / `react-dom` | 18.3.1 | 19.3.1 | no | none | **Warn** (1 major behind; Aura's peer range is `^18.3.1`) |
| `recharts` | 3.11.1 | 3.11.2 | no | none | Pass |

Dev dependencies flagged by `npm outdated` (not shipped to users): `vitest`, `@vitest/ui`, `@vitest/coverage-v8` 4.1.12 (latest 5.1.2), `happy-dom` 21.0.4 (current), `vite` 7.3.8 (8.4.0), `@vitejs/plugin-react` 5.2.0 (6.3.0), `typescript` 5.9.3 (7.0.2), `eslint`/`@eslint/js` 9.39.4 (10.x), `@testing-library/jest-dom` 6.9.1 (8.0.0), `@types/react*` 18 (19), `postcss`, `autoprefixer` (patch). Dev tooling only; Warn.

### Security audit

| Severity | Count |
| -------- | ----- |
| Critical | 0 |
| High | 0 |
| Moderate | 0 |
| Low | 8 |

#### Vulnerabilities

| Package | Severity | Title | Patched in | Advisory |
| ------- | -------- | ----- | ---------- | -------- |
| `katex`, `mermaid`, `rehype-katex`, `remark-math`, `micromark-extension-math`, `@streamdown/math`, `@streamdown/mermaid`, `@cognite/aura` | low | KaTeX prototype pollution can bypass trust restrictions (transitive through Aura) | no usable fix (audit suggests `@cognite/aura@0.3.5`, a downgrade) | via `npm audit` |

Round 1's high advisory (`happy-dom`) and 3 moderate advisories (Vitest family) are resolved.
