# AGENTS.md — working agreement for this repository

Read this before working in the repo — contributors and AI coding agents alike.
It is the short, non-negotiable summary. Rationale lives in
`docs/ARCHITECTURE.md`; the ordered backlog lives in `docs/PLAN.md`. When any of
the three disagree, fix them in the same commit — the plan, the design, and the
code must not diverge silently.

---

## Mission

`n8n-probe` is a **testing and observability toolkit for n8n custom nodes and
workflows**. It packages, as a reusable public library, the patterns n8n keeps
internal: a typed mock execution context, node unit-test helpers, HTTP mocking
presets, an in-process workflow runner (plus an opt-in real-instance tier), and
drop-in OpenTelemetry tracing + Prometheus metrics for node executions.

It is **not** an n8n node. It must never claim the reserved `n8n-nodes-*`
package prefix except for the throwaway fixture app (see below).

## Language

All code, comments, identifiers, docs, commit messages, changesets and
community posts are in **English**. The project lives in an English-speaking
ecosystem (n8n source, npm, `community.n8n.io`); mixing languages guarantees
drift between docs and reality. Chat with the maintainer can be any language;
anything written to the repo is English.

---

## Non-negotiable constraints

These were verified against the live npm registry on 2026-09-01. Re-verify with
`npm view <pkg> version` before a fresh install — a few months of drift is
expected — but do not "upgrade to latest" past these ceilings without updating
the relevant ADR first.

### Runtime

- **Node.js `>=22.22 <27`.** n8n itself requires Node `>=24` since 2.36, but
  node authors still build and test on 22. Develop and pin CI's primary job on
  **Node 22**, the floor; also test on Node 24 and 26 (the current LTS). Node 22
  reaches end-of-life on 2027-04-30 — raise the floor to 24 then, in a minor
  release.
- **pnpm** — this is a pnpm workspace. Use the version in `packageManager`
  (`pnpm@11.22.0`). Never `npm install` or `yarn` here.

### Language / toolchain

- **TypeScript `~5.9.3`. Do NOT move to TypeScript 6 or 7 (`tsgo`).**
  `typescript-eslint` (current stable) caps its peer range below `6.1.0`;
  adopting TS 6/7 breaks type-aware linting and is untested against every n8n
  type package. Revisit only when `typescript-eslint` ships a peer range that
  includes it.
- **`turbo.json` uses the `"tasks"` key**, never `"pipeline"` (removed in
  Turborepo 2.0).
- `tsc` runs in `strict` mode with `noUncheckedIndexedAccess`.

### Testing

- **Vitest: the workspace builds on `^4`; the published peer range is
  `^4.0.0 || ^5.0.0`.** Every major in that range must have a `consumer smoke`
  CI leg (ADR-0002). Never a pre-release.
- **`vitest-mock-extended` `^5`** for deep, type-safe `IExecuteFunctions`
  mocking (the `jest-mock-extended` equivalent n8n's own node tests use).
- **MSW `^3`** for in-process HTTP mocking — a **peer dependency** of
  `mock-http`: users build handlers with their own `msw` import, and both must be
  the same copy.
- For cross-service HTTP mocking use **`testcontainers` + the official
  `wiremock/wiremock` Docker image**. Do **not** depend on
  `@wiremock/wiremock-testcontainers-node` (stuck at `0.0.1`, abandoned).
- Never assert exact span durations or timings — use ranges/thresholds. Timing
  assertions are flaky by design.

### Observability

- **Metrics go through the OpenTelemetry Metrics API only** and are exposed in
  Prometheus format via `@opentelemetry/exporter-prometheus`. See ADR-0003.
- **Do NOT install `prom-client`** (deprecated by its author) **or
  `@prometheus-io/client`.** One instrumentation call site emits both the span
  and the metric update; there is no second registry.
- Use the **stable OpenTelemetry 3.x packages** (`@opentelemetry/api ^1.10`,
  `@opentelemetry/sdk-trace ^3.x`, `@opentelemetry/sdk-metrics ^3.x`,
  `@opentelemetry/exporter-prometheus ^0.300`, `@opentelemetry/instrumentation-http`).
  3.x removed `sdk-trace-node`/`sdk-trace-base`; `@n8n-probe/otel` registers the
  context manager and propagators itself (`packages/otel/src/register.ts`).
  Do **not** depend on `@opentelemetry/sdk-node` (still `0.x`, marked
  experimental). Compose the SDK from the stable parts.

### Release / supply chain

- Publish via **Changesets + npm Trusted Publishing (OIDC)** with provenance
  attestation on. **No static `NPM_TOKEN` secret** — npm is restricting
  token-based publish, and provenance is already mandatory for n8n community
  nodes (since 2026-05-01). The release workflow needs `id-token: write`.
- `@n8n-probe/*` packages are `0.x`; minor bumps may break. Every published
  package ships `README.md`, `LICENSE`, `files`, `exports`, `sideEffects: false`
  and `repository`/`homepage` metadata.

### Scope discipline (v1)

- v1 fully supports **programmatic-style nodes** (explicit `execute()`).
  **Declarative/routing nodes are best-effort only** — the mock context must not
  break on them, but they are documented as "not fully supported in v1"
  (ADR-0005). Do not half-implement them silently.
- Cover **n8n-specific semantics** that most authors get wrong: `pairedItem`
  propagation through a chain, `continueOnFail`, node `typeVersion`. Not just
  the happy path.
- Do not add Jest compat, a CLI, a VS Code extension, or declarative support to
  v1. Ship a solid `0.1.0` with a written roadmap instead.

---

## Repository layout

```
packages/
  core/        typed mock IExecuteFunctions context + data/binary fixtures
  unit/        executeNode(NodeClass, {...}) + output/error assertions   (depends on core)
  mock-http/   MSW builder + presets + WireMock-via-testcontainers helper
  e2e/         workflow() builder; runWorkflow (fast, in-process) + runWorkflowInFullInstance (Docker, opt-in)
  otel/        initTracing() + traced() wrapper + expectSpan() for tests
  metrics/     initMetrics() + instrument(nodeType); Prometheus exposition via OTel exporter
apps/
  example-node/  a real fixture node — package name "n8n-nodes-probe-example", NOT published,
                 used as the fixture across unit / mock-http / e2e / otel / metrics tests
  dogfood/       private, unpublished; drives the fixture through all five pillars at once
                 (kept out of example-node itself to avoid a workspace dependency cycle — ADR-0009)
docker/          docker-compose demo: n8n + Prometheus + Grafana + Jaeger
docs/            ARCHITECTURE.md (ADRs + API sketches + config templates), PLAN.md (ordered backlog)
.github/         CI workflow, issue/PR templates, branch-protection ruleset as code
```

Package dependency direction: `core` ← `unit`; `core` ← `mock-http`;
`n8n-workflow`/`n8n-core` ← `e2e` (which needs no `core`). Keep it a DAG — no
cycles. Each library is independently installable; Docker-only helpers load
`testcontainers` as an optional peer, never a hard dependency.

---

## Conventions

- **Commits: Conventional Commits** (`feat(core): …`, `fix(e2e): …`,
  `chore: …`, `docs: …`, `build: …`, `ci: …`, `style: …`). Update the
  `docs/PLAN.md` checkbox for a task in the same commit that lands it.
- **A behaviour change touches three things together**: the code, its tests,
  and the docs (`ARCHITECTURE.md` / package `README.md` / `PLAN.md`).
- **Changesets**: every user-facing change to a published package gets a
  changeset. `apps/example-node` is excluded from versioning.
- **Public API**: no `any` (`@typescript-eslint/no-explicit-any: error`),
  explicit return types on exported functions, `consistent-type-imports`.
- **Tests**: co-located `*.test.ts` for the fast tier; `*.full.test.ts` +
  `vitest.full.config.ts` for the opt-in Docker tier. Every public export has
  tests; aim for 100% of the public surface exercised, >90% line coverage on
  `core` and `unit`.
- **No open handles** at the end of a test suite; timeouts on every network
  wait; an unmatched MSW handler must fail loudly, never hang.
- README carries an explicit **non-affiliation disclaimer**. "n8n" is a
  trademark of n8n GmbH — nominative use only, never the logo or wordmark.

## CI rules

The main branch must stay green. Two rules make that structural, and
`scripts/check-workflow-invariants.sh` (run by the `guards` job) enforces them:

1. **Every job in `.github/workflows/ci.yml` runs on `pull_request`.** Nothing
   there may be gated to a push to the default branch only — such a job runs
   _after_ merge, so it can never be a required status check and can turn `main`
   red with nothing able to block it. This already happened twice with an
   inlined release job (npm `E404`, then "Actions is not permitted to create
   pull requests"). Release-type automation goes in its **own** workflow file
   (added in Milestone 9), where being `push: [main]`-only is fine.
2. **The branch ruleset requires exactly one check: `ci`.** It is an aggregate
   job that `needs:` every gating job. Add or rename a job → wire it into
   `ci`'s `needs:`; you never touch `.github/rulesets/main.json` for that, so
   protection cannot silently rot when the job list changes.

Third-party tools pulled in CI (e.g. `actionlint`) are pinned to a version and
checksum-verified, never `@latest` or an unpinned install script. The same goes
for GitHub Actions: every `uses:` names a full commit SHA with the release as a
`# vX.Y.Z` comment, which Dependabot keeps current — a tag can be repointed,
and the release job holds the publish token. The `guards` job enforces this
too (rule 3 in the script).

The live ruleset is code in `.github/rulesets/main.json`. Change that file
first, then apply it:
`gh api -X PUT repos/:owner/:repo/rulesets/22094683 --input .github/rulesets/main.json`.

## Definition of Done (per task)

1. `pnpm install --frozen-lockfile && pnpm build && pnpm format:check && pnpm lint
&& pnpm typecheck && pnpm test` all green on a clean checkout.
2. New/changed public API has tests and a copy-pasteable example in the
   package `README.md`.
3. `docs/PLAN.md` checkbox ticked; `docs/ARCHITECTURE.md` / ADRs updated if a
   decision changed; a changeset added if a published package changed.
4. CI green on Node 22, 24 and 26. The full E2E tier is **not** required per PR.

## Definition of Done (v1 / `0.1.0`)

- `pnpm install --frozen-lockfile` green in CI on Node 22, 24 and 26.
- The toolkit is dogfooded on `apps/example-node` across all four pillars
  (unit, e2e fast + full, tracing/metrics).
- The package `exports`/`types`/`main` are verified by installing a
  `pnpm pack` tarball into a **fresh external project** generated by
  `npm create @n8n/node` — not only from inside this monorepo.
- `docker compose up` brings the demo stack live in under ~2 minutes with a
  pre-provisioned Grafana dashboard and traces landing in Jaeger.
- Docs site (or a thorough root README section) covers a 5-minute quickstart,
  one guide per pillar and the ADRs.

---

## Current state

Milestones 0–10 are done: all six packages are published on npm, released
hands-off through Changesets + npm Trusted Publishing, and `0.3.0` landed the
planned breaking batch (ESM-only `core`/`unit`/`mock-http`, MSW 3). The
roadmap in `docs/PLAN.md` now puts adoption ahead of new scope: declarative
nodes and full-tier credentials wait for demand (ADR-0005), so day-to-day work
is dependency and n8n-compatibility upkeep.

The `ci` gate is `guards` + `build` (Node 22/24/26) + `consumer` (the packed
tarballs installed into a project outside the workspace —
`scripts/consumer-smoke.mjs`; run it locally after `pnpm build` when you touch
`exports`, dependencies or build config). CI jobs outside the `ci` gate, both
nightly or by PR label: `e2e-full`
(Docker tiers, label `e2e-full`) and `n8n-compat` (fast suite against the
oldest n8n packages the peer range allows and against `stable`, label
`n8n-compat`). A red run of either is a signal to act on, not a merge blocker.
The n8n peer range is `^2.16.0 || ^3.0.0`. The lockfile tracks the newest n8n
3 release through the Dependabot `n8n` group, so every PR tests n8n 3, and
`n8n-compat` covers the 2.x floor and `stable`. A new n8n major means widening
the peer range only after CI is green on it.
