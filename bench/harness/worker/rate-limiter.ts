// ============================================================================
// Token bucket rate limiter
// ============================================================================

/**
 * Token bucket rate limiter for controlling ops/sec.
 * Supports dynamic rate changes for ramp-up/ramp-down.
 * Uses sub-millisecond timing via performance.now().
 */
export class RateLimiter {
  private tokensPerMs: number;
  private tokens: number;
  private maxTokens: number;
  private lastRefill: number;

  constructor(targetOpsPerSec: number) {
    this.tokensPerMs = targetOpsPerSec / 1000;
    this.maxTokens = Math.max(1, targetOpsPerSec / 10); // Allow small bursts
    this.tokens = this.maxTokens;
    this.lastRefill = performance.now();
  }

  /**
   * Update the target rate. Called by the ramp controller.
   */
  setRate(opsPerSec: number): void {
    this.refill();
    this.tokensPerMs = opsPerSec / 1000;
    this.maxTokens = Math.max(1, opsPerSec / 10);
  }

  /**
   * Wait until a token is available.
   * Returns immediately if tokens are available.
   */
  async acquire(): Promise<void> {
    this.refill();

    if (this.tokens >= 1) {
      this.tokens -= 1;
      return;
    }

    // Calculate wait time for next token
    const deficit = 1 - this.tokens;
    const waitMs = deficit / this.tokensPerMs;

    if (waitMs > 1) {
      await sleep(waitMs);
    }

    this.refill();
    this.tokens = Math.max(0, this.tokens - 1);
  }

  /**
   * Try to acquire a token without waiting.
   * Returns true if acquired, false if no tokens available.
   */
  tryAcquire(): boolean {
    this.refill();
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    return false;
  }

  private refill(): void {
    const now = performance.now();
    const elapsed = now - this.lastRefill;
    this.lastRefill = now;
    this.tokens = Math.min(this.maxTokens, this.tokens + elapsed * this.tokensPerMs);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
