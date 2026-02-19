# Foosball QA Runbook

## Scope
- Covers local validation for latency/interpolation behavior and multiplayer stability.
- Applies to the Foosball MVP in this monorepo.

## T026: Network Simulation (Client)
- Use browser URL query params when running `apps/web` to emulate poor network conditions:
  - `netLatencyMs`: fixed inbound latency in ms.
  - `netJitterMs`: random jitter range in ms (`+/-`).
  - `netDropPct`: inbound snapshot drop percentage.
- Example:
  - `http://localhost:5173/?netLatencyMs=120&netJitterMs=40&netDropPct=3`
- Expected:
  - HUD shows an active `Net Sim` chip.
  - Match remains playable with interpolation smoothing.

## T027: Interpolation Stability Tests
- Run:
  - `pnpm --filter @hack/web run test`
- Coverage includes:
  - Snapshot interpolation math.
  - Buffer ordering and cap behavior.
  - Jittered receive-time interpolation consistency.
  - Buffer pruning safety.

## T028: Soak Harness
- Quick local run (2 minutes, one table):
  - `pnpm run soak:foosball:quick`
- Full local soak (30 minutes, two tables by default):
  - `pnpm run soak:foosball`
- Optional env vars:
  - `SOAK_DURATION_SECONDS` (default `1800`)
  - `SOAK_PAIR_COUNT` (default `2`)
  - `SOAK_REPORT_INTERVAL_SECONDS` (default `15`)
  - `SOAK_PORT` (default `3011`)
- Pass criteria:
  - `errors=0`
  - `disconnects=0`
  - non-zero snapshot throughput

## T029: Regression Suite
- Standard quality gate:
  - `pnpm run test`
  - `pnpm run typecheck`
  - `pnpm run lint`
  - `pnpm run build`

## T030: CI Enforcement
- CI workflow is at:
  - `.github/workflows/ci.yml`
- It executes install + lint + typecheck + tests + build on pushes and pull requests.
