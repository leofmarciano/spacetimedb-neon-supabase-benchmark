// ============================================================================
// HTTP client for the app server driver
// ============================================================================

/**
 * Simple HTTP client wrapper for making requests to the app server.
 * Uses native fetch (available in Node 18+).
 */
export class HttpClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async get(path: string): Promise<{ status: number; body: unknown }> {
    const res = await fetch(`${this.baseUrl}${path}`);
    const body = await res.json();
    return { status: res.status, body };
  }

  async post(path: string, data: unknown): Promise<{ status: number; body: unknown }> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const body = await res.json();
    return { status: res.status, body };
  }

  /** Health check — returns true if server responds with 200. */
  async isHealthy(): Promise<boolean> {
    try {
      const res = await fetch(`${this.baseUrl}/health`);
      return res.status === 200;
    } catch {
      return false;
    }
  }
}
