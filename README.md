# Benchmark: SpacetimeDB vs Neon vs Supabase

A realistic, reproducible, and honest benchmark comparing **SpacetimeDB**, **Neon**, and **Supabase** across multiple workloads, two architectural tracks, and standardized SLO-based evaluation criteria.

---

## Overview

This benchmark is designed to avoid the most common mistakes in database performance comparisons: architectural mismatches, non-reproducible setups, and cherry-picked metrics. It measures each platform fairly by separating concerns and measuring what actually matters for production systems.

**Key principles:**

- Two explicit tracks prevent apples-to-oranges comparisons
- SLO targets are declared before tests run — throughput without SLO is just marketing
- Tail latency (p99, p99.9) is a first-class metric
- Deterministic seeds and artifact hashing make every run reproducible
- Statistical validity requires a minimum of 5 repetitions per data point

---

## Two Tracks

### Track A — DB-Only
Databases used purely as persistence and query layers, with application logic in an external app server. This is the classic architecture.

> Answers: *"Which platform performs better as a database in a traditional architecture?"*

### Track B — Integrated Backend
SpacetimeDB used as a full integrated backend (module + state), compared against an equivalent Postgres + app server setup.

> Answers: *"Which approach delivers better end-to-end performance when the backend and state are tightly coupled?"*

---

## Platforms

| Platform | Track | Plan | Region | Monthly Cost |
|---|---|---|---|---|
| **Neon** | DB-Only | Scale | us-east-2 | $69/mo |
| **Supabase** | DB-Only | Pro | us-east-1 | $25/mo |
| **SpacetimeDB** | Integrated | Maincloud Free | us-east-1 | $0/mo |

Platform configurations live in [`bench/config/platforms.json`](bench/config/platforms.json). No credentials are stored there — only plan metadata, declared limits, and environment variable references.

---

## Workloads

### W1 — OLTP: Cart & Inventory
Short transactions, real contention, hot keys.

- **Mix:** 80% reads, 20% writes
- **Distribution:** Zipf (top 1% of items receive 30% of operations)
- **Operations:** `GET item`, `LIST inventory page`, `ADD to cart` (transactional), `CHECKOUT` (transactional with validations)
- **Extra metrics:** rollback/abort rate, lock contention

### W2 — Feed & Counters
Paginated reads + event writes + concurrent counters.

- **Operations:** publish post, fetch feed page, like/unlike with concurrency

### W3 — Realtime State (Rooms)
WebSocket connections, stateful rooms, continuous updates.

- **Setup:** N WebSocket connections, rooms sized at 50 / 200 / 1000 users
- **Tick rate:** 10–20 updates/s per room
- **Track B:** SpacetimeDB module handles subscription and broadcast natively
- **Track A:** Postgres + app server WebSocket with equivalent semantics

### W4 — Cold Start & Burst
Captures warmup penalties, reconnection behavior, and scaling latency.

- **Idle phase:** 10 minutes with no traffic
- **Burst:** instant ramp to X connections and Y ops/s
- **Metrics:** time-to-stable-p95, error rate during warmup, reconnect and timeout counts

---

## Repository Structure

```
/bench
  /config
    env.example              # Template — copy to .env
    platforms.json           # Platform metadata (no secrets)
    workloads.json           # Workload parameters
    platforms.schema.json
    workloads.schema.json
  /scripts
    setup/                   # Schema and module deployment
    seed/                    # Deterministic dataset generation
    verify/                  # Preflight checks
    run/                     # Test execution
    collect/                 # Artifact collection
    teardown/                # Cleanup
  /harness
    cli/                     # bench CLI (controller)
    worker/                  # bench-worker (load generator)
    drivers/
      postgres/              # Postgres driver (pooling, batching, prepared statements)
      spacetimedb/           # SpacetimeDB driver (WS/HTTP)
    report/                  # Report generation
    telemetry/               # Metrics collection and export
  /appserver
    /db_only
      api/                   # HTTP endpoints
      realtime/              # WebSocket server
      otel/                  # OpenTelemetry instrumentation
  /workloads
    W1_oltp_cart/
    W2_feed/
    W3_realtime_state/
    W4_coldstart_burst/
  /schemas
    postgres/
    spacetimedb/
  /artifacts
    runs/<run_id>/           # Per-run output artifacts
  /docs
    RFC-0001.md
    RUNBOOK.md
    INTERPRETATION.md
```

---

## Getting Started

### Infrastructure

All benchmark tests are produced using **Magalu Cloud** DP4-8-300 machines as load generators.

### Prerequisites

- Node.js (see `bench/package.json` for version)
- PostgreSQL client tools
- SpacetimeDB CLI (for Track B)
- SSH access to load generator VMs (2–10 identical machines)

### Configuration

```bash
cp .env.example .env
# Edit .env with your connection strings, API keys, and SSH settings
```

> **Never commit `.env`** — it is listed in `.gitignore`. The only file committed is `.env.example` with placeholder values.

### Running a Benchmark

```bash
# Single platform, single workload
./bench run --platform neon --track db_only --profile default --workload W1 --scale 1M --repeat 5

# SpacetimeDB integrated track
./bench run --platform spacetimedb --track integrated --profile default --workload W3 --scale 1M --repeat 5

# Side-by-side comparison across platforms
./bench compare --workload W1 --scale 1M
```

**Available flags:**

| Flag | Values |
|---|---|
| `--platform` | `neon` \| `supabase` \| `spacetimedb` |
| `--track` | `db_only` \| `integrated` |
| `--profile` | `default` \| `tuned` |
| `--workload` | `W1` \| `W2` \| `W3` \| `W4` |
| `--scale` | `100k` \| `1M` \| `10M` |
| `--repeat` | integer (minimum 5 for valid results) |

---

## Execution Protocol

Every run follows a fixed protocol — no skipping steps:

1. **Preflight** — validates region, RTT, connectivity, SSL, versions, dataset size, and no concurrent tests
2. **Setup** — deploys schemas and modules
3. **Seed** — loads deterministic dataset
4. **Warmup** — discarded, not included in results
5. **Ramp up** — gradual load increase (~2 min)
6. **Steady state** — sustained load measurement (~10–20 min)
7. **Ramp down** (~1 min)
8. **Cooldown & final collection**
9. **Report generation**

---

## Test Profiles

### `default`
Provider defaults with essential indexes and standard pooling. Baseline comparison.

### `tuned`
Documented, reproducible tuning limited to:
- Additional indexes
- Pool and timeout parameters
- Prepared statements and batching
- Provider-allowed configuration adjustments

All changes are recorded in `config_snapshot.json` per run.

---

## Metrics

### Primary (always collected)
- Sustained ops/s
- p50, p95, p99, p99.9 latency
- Error % and timeout %
- Latency jitter
- Time to recover to SLO after saturation

### Resource (when accessible)
- CPU, RAM, network on load generators and app server
- Postgres: active connections, locks, cache hit ratio, checkpoints
- Platform-native metrics when exposed

### Cost Estimation
No fabricated numbers. The report registers:
- Contracted plan and nominal price from `platforms.json`
- Estimated relative cost per 1M ops = `(monthly_cost / sustained_throughput_at_SLO)`

---

## Artifacts

Each run produces a versioned artifact bundle at `/artifacts/runs/<run_id>/`:

| File | Description |
|---|---|
| `run.json` | Metadata: commit SHA, timestamps, platform, workload, profile, track, scale, parity mode |
| `config_snapshot.json` | Configs and declared limits (secrets redacted) |
| `summary.md` | Human-readable result including SLO target |
| `latency_histogram.csv` | Full latency distribution |
| `timeseries_ops.csv` | Throughput over time |
| `errors.csv` | Error log with timestamps |
| `rtt_baseline.json` | RTT from load generators to each endpoint |
| `system_metrics.json` | Load generator and app server resource usage |

Artifacts are signed with a content hash for integrity verification.

---

## Statistical Validity

A result is only considered valid when:

- Minimum **5 repetitions** per data point
- Warmup period discarded
- Both mean and median reported
- Marked **"unstable"** if:
  - p95 variance > 10% across runs, **or**
  - Error rate exceeds SLO limit in more than 1 run

---

## Parity Modes

Since infrastructure is provisioned manually (no IaC), parity between platforms is declared explicitly per run:

- **Cost parity** — tiers with similar monthly cost (most relevant for product decisions)
- **Capacity parity** — approximate CPU/RAM/IO when providers allow

Each run declares a `parity_mode` in `run.json` and the report explains the implications.

---

## Security

- Credentials are never stored in the repository
- Secrets are automatically redacted from all logs and artifacts
- `.env` is in `.gitignore`
- `platforms.json` stores only plan metadata and environment variable references, never values

---

## License

MIT
