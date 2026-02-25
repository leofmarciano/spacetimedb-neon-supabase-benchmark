# Benchmark Runbook

Step-by-step instructions for running the benchmark suite.

## Prerequisites

- Node.js >= 20
- Rust toolchain (for SpacetimeDB module)
- `spacetime` CLI (for SpacetimeDB)
- Active accounts on Neon, Supabase, and/or SpacetimeDB

## 1. Provision Platforms

### Neon
1. Create a project at https://neon.tech
2. Choose a plan (Scale recommended for benchmarking)
3. Note the pooled and direct connection strings
4. Ensure the region matches your loadgen (e.g., us-east-2)

### Supabase
1. Create a project at https://supabase.com
2. Choose a plan (Pro recommended)
3. Note connection strings (port 6543 for pooled, 5432 for direct)
4. Note the service role key for metrics collection

### SpacetimeDB
1. Install the CLI: `curl -sSf https://install.spacetimedb.com | sh`
2. For Maincloud: sign up at https://spacetimedb.com
3. For local: run `spacetimedb start`

## 2. Choose Parity Mode

Decide before running:
- **Cost parity**: Choose tiers with similar monthly cost
- **Capacity parity**: Approximate CPU/RAM/IO across providers

Document your choice in the `.env` or pass `--parity-mode`.

## 3. Configure Environment

```bash
cp .env.example .env
# Edit .env with your actual connection strings and keys
```

Validate:
```bash
npx tsx bench/scripts/verify/validate-env.ts
```

## 4. Setup and Seed

```bash
# Apply schemas and seed data for Neon
npm run bench -- seed --platform neon --scale 100k

# Apply schemas and seed data for Supabase
npm run bench -- seed --platform supabase --scale 100k

# For SpacetimeDB: build and publish module first
npx tsx bench/scripts/setup/publish-module.ts
```

## 5. Run Preflight

The benchmark automatically runs preflight checks before each run. These validate:
- Connectivity and RTT
- Dataset integrity (correct row counts)
- Region consistency

## 6. Execute Benchmarks

```bash
# W1: OLTP Cart on Neon (db_only track)
npm run bench -- run --platform neon --track db_only --workload W1 --scale 100k --repeat 5

# W1: OLTP Cart on Supabase (db_only track)
npm run bench -- run --platform supabase --track db_only --workload W1 --scale 100k --repeat 5

# W1: OLTP Cart on SpacetimeDB (integrated track)
npm run bench -- run --platform spacetimedb --track integrated --workload W1 --scale 100k --repeat 5
```

### For DB-only track with app server:
```bash
# Start the app server first (in a separate terminal)
npm run --workspace=@benchmark/appserver-db-only start

# Then run the benchmark
npm run bench -- run --platform neon --track db_only --workload W1 --scale 100k --repeat 5
```

## 7. Compare Results

```bash
npm run bench -- compare --workload W1 --scale 100k
```

## 8. Review Artifacts

Each run generates artifacts in `bench/artifacts/runs/<run_id>/`:
- `run.json` — metadata
- `config_snapshot.json` — redacted configuration
- `summary.md` — human-readable results
- `metrics_summary.json` — machine-readable metrics
- `latency_histogram.csv` — percentile distribution
- `timeseries_ops.csv` — per-second throughput
- `errors.csv` — error log
- `rtt_baseline.json` — network RTT measurements

## Troubleshooting

### High error rate
- Check connection limits (`declared_limits.max_connections` in platforms.json)
- Reduce `concurrency.connections` in workloads.json
- Verify seeding completed successfully

### High latency
- Check RTT baseline in artifacts — network latency dominates if > 50ms
- Ensure loadgen and database are in the same region
- For Neon: check if compute scaled to zero (W4 workload tests this explicitly)

### Connection timeouts
- Neon: ensure pooler is used (connection string with `-pooler`)
- Supabase: use port 6543 for transaction-mode pooling
- Reduce pool size if exceeding platform limits

## Checklist Before Publishing Results

- [ ] All platforms in the same region (or documented if not)
- [ ] Parity mode declared (cost or capacity)
- [ ] Minimum 5 repetitions per data point
- [ ] No instability flags in repetition analysis
- [ ] RTT baseline documented
- [ ] Config snapshot reviewed for accuracy
- [ ] No secrets in artifacts (redaction verified)
