// ============================================================================
// Supabase metrics — scrapes Prometheus-compatible metrics endpoint
// ============================================================================

/**
 * Fetches and parses Supabase Prometheus metrics.
 * Endpoint: https://<project-ref>.supabase.co/customer/v1/privileged/metrics
 * Requires the service role key for authentication.
 */
export async function collectSupabaseMetrics(
  metricsUrl: string,
  serviceRoleKey: string,
): Promise<Record<string, number>> {
  const metrics: Record<string, number> = {};

  try {
    const res = await fetch(metricsUrl, {
      headers: {
        'apikey': serviceRoleKey,
        'Authorization': `Bearer ${serviceRoleKey}`,
      },
    });

    if (!res.ok) {
      console.warn(`Supabase metrics fetch failed: ${res.status} ${res.statusText}`);
      return metrics;
    }

    const text = await res.text();

    // Parse Prometheus text format
    for (const line of text.split('\n')) {
      if (line.startsWith('#') || line.trim() === '') continue;

      // Simple metric: metric_name value
      // Labeled metric: metric_name{label="value"} value
      const match = line.match(/^([a-zA-Z_:][a-zA-Z0-9_:]*)\s+([0-9eE.+-]+)$/);
      if (match) {
        metrics[match[1]] = parseFloat(match[2]);
        continue;
      }

      // Labeled metrics — extract key metrics
      const labeledMatch = line.match(/^([a-zA-Z_:][a-zA-Z0-9_:]*)\{.*\}\s+([0-9eE.+-]+)$/);
      if (labeledMatch) {
        const key = labeledMatch[1];
        // Aggregate some labeled metrics
        if (!metrics[key]) metrics[key] = 0;
        metrics[key] += parseFloat(labeledMatch[2]);
      }
    }
  } catch (err) {
    console.warn('Could not collect Supabase metrics:', err instanceof Error ? err.message : err);
  }

  return metrics;
}
