## Package audit: assets360 (round 1)

Reviewed commit `dead7b98933f8e5716107243011b7ad7ffab0bab`. Commands: `npm outdated --json` and `npm audit --json`; `npm view <pkg> deprecated` for `happy-dom`, `vitest`, `@cognite/app-sdk`, `recharts` (none deprecated). Lockfile `package-lock.json` is present.

### Dependencies

| Package | Used version | Latest | Deprecated | CVEs | Health |
| ------- | ------------ | ------ | ---------- | ---- | ------ |
| `@cognite/app-sdk` | 0.9.0 | 0.11.51330 | no | none | **Warn** (pre-1.0, two minors behind; the platform SDK) |
| `@cognite/aura` | 1.51086.0 | 1.51410.0 | no | 8 low, transitive (`katex`, `mermaid`, `@streamdown/*`) | Pass (one minor behind; low advisories have no usable fix) |
| `@cognite/sdk` | 10.20.0 | 10.22.0 | no | none | Pass |
| `@tabler/icons-react` | 3.x | current | no | none | Pass |
| `@tanstack/react-query` | 5.x | current | no | none | Pass |
| `clsx` | 2.1.x | current | no | none | Pass, **but unused** except by the unused `src/lib/utils.ts` |
| `tailwind-merge` | 3.x | current | no | none | Pass, **but unused** (same reason) |
| `react` / `react-dom` | 18.3.1 | 19.3.1 | no | none | **Warn** (1 major behind; Aura's peer range is `^18.3.1`) |
| `recharts` | 3.11.1 | 3.11.2 | no | none | Pass |

Dev dependencies flagged by the tools (not shipped to users):

| Package | Used version | Latest | Deprecated | CVEs | Health |
| ------- | ------------ | ------ | ---------- | ---- | ------ |
| `happy-dom` | 20.14.6 | 21.0.4 | no | **1 high** (2 advisories) | **Fail** |
| `vitest`, `@vitest/ui`, `@vitest/coverage-v8` | 4.1.10 | 5.1.2 (fix in 4.1.12) | no | 3 moderate | Warn |
| `@vitejs/plugin-react`, `vite`, `typescript`, `eslint`, `@eslint/js`, `@testing-library/jest-dom`, `@types/react*` | one major behind each | | no | none | Warn (dev tooling only) |

### Security audit

| Severity | Count |
| -------- | ----- |
| Critical | 0 |
| High | 1 |
| Moderate | 4 |
| Low | 8 |

#### Vulnerabilities

| Package | Severity | Title | Patched in | Advisory |
| ------- | -------- | ----- | ---------- | -------- |
| `happy-dom` | **high** | Incomplete fix for CVE-2026-33943: unsanitized import alias leads to host code execution; SSRF via iframe and link stylesheet when parsing untrusted HTML | 21.0.4 (semver-major) | via `npm audit` |
| `vitest`, `@vitest/mocker`, `@vitest/ui`, `@vitest/coverage-v8` | moderate | Path traversal / arbitrary file read via `@vitest/mocker` redirect mock; code injection via unauthenticated manual mock registration | 4.1.12 (not major) | via `npm audit` |
| `katex`, `mermaid`, `rehype-katex`, `remark-math`, `micromark-extension-math`, `@streamdown/math`, `@streamdown/mermaid`, `@cognite/aura` | low | KaTeX prototype pollution can bypass trust restrictions (transitive through Aura) | no usable fix (audit suggests `@cognite/aura@0.3.5`, a downgrade) | via `npm audit` |

Reading: the high advisory is in a test-only dependency, so the deployed bundle is not exposed. The review bar still treats any high or critical advisory as blocking, so it is a Must Fix; the fix is a dev dependency bump.
