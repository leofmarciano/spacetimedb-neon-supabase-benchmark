# How to Interpret Benchmark Results

## Key Metrics

### Throughput (ops/s)
Sustained operations per second during the steady-state phase. Higher is better, but only meaningful when the SLO is met.

**Pitfall**: High throughput with high error rate is useless. Always check error rate alongside throughput.

### Latency Percentiles
- **p50**: Median — "typical" request experience
- **p95**: 1 in 20 requests is this slow or worse
- **p99**: 1 in 100 — where user complaints begin
- **p99.9**: 1 in 1000 — SLA territory

**Pitfall**: Mean latency hides tail issues. A mean of 10ms can have a p99 of 500ms.

### Error Rate
Percentage of operations that failed (timeout, connection error, constraint violation, etc). The SLO defines acceptable thresholds.

### Jitter
Standard deviation of latency. Low jitter = predictable performance. High jitter = the system is struggling or has noisy neighbors.

## Common Pitfalls

### Network vs Database Latency
If the loadgen and database are in different regions, RTT dominates. Check `rtt_baseline.json` — if median RTT is 50ms, a p50 of 55ms means only 5ms is actual database work.

### Cold Start Effects
Neon scales to zero after 5 minutes of inactivity. The first request after idle can take 500ms-3s. W4 explicitly measures this. Don't compare cold-start latency with always-on latency.

### Coordinated Omission
If the system is slow and the harness waits for each response before sending the next, it underreports queue time. Our token-bucket rate limiter measures from intent-time (when the operation should have started), not send-time.

### Connection Pooling Differences
- Neon uses PgBouncer in transaction mode
- Supabase uses Supavisor + PgBouncer
- SpacetimeDB uses persistent WebSocket connections

These have fundamentally different characteristics under load. The "default" profile uses each platform's recommended configuration.

### Warm Cache vs Cold Cache
After seeding, the first queries may hit cold cache (disk reads). After warmup, the working set is typically in memory. That's why we discard warmup data from measurements.

## Reading the Comparison Report

### SLO Column
- **PASS**: The platform met the target p95 and error rate
- **FAIL**: One or both SLO conditions were violated

A platform that achieves lower throughput but passes SLO is more production-ready than one with higher throughput but SLO failures.

### Stability Column
- **Stable**: p95 variation across repetitions <= 10%
- **Unstable**: Results vary significantly between runs

Unstable results should be treated with skepticism. They may indicate: noisy neighbors, connection pool exhaustion, garbage collection pauses, or platform autoscaling.

### Cost Column
Estimated cost per 1 million operations: `monthly_plan_cost / (sustained_ops_per_sec * seconds_per_month / 1M)`. This is a rough estimate, not a billing projection. Actual costs depend on usage patterns, overages, and additional features.
