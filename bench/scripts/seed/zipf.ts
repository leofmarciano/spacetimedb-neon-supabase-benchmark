// ============================================================================
// Zipf distribution sampler
// ============================================================================

/**
 * Zipf distribution sampler. Generates values from 1 to n following
 * a Zipf distribution with the given skew parameter.
 *
 * With skew=1.07, approximately 1% of items receive ~30% of accesses.
 */
export class ZipfSampler {
  private readonly n: number;
  private readonly skew: number;
  private readonly harmonicSum: number;
  private readonly cdf: Float64Array;

  constructor(n: number, skew: number = 1.07) {
    this.n = n;
    this.skew = skew;

    // Compute the generalized harmonic number H(n,s)
    let sum = 0;
    this.cdf = new Float64Array(n + 1);
    for (let i = 1; i <= n; i++) {
      sum += 1.0 / Math.pow(i, skew);
      this.cdf[i] = sum;
    }
    this.harmonicSum = sum;

    // Normalize to CDF
    for (let i = 1; i <= n; i++) {
      this.cdf[i] /= this.harmonicSum;
    }
  }

  /**
   * Sample a value from 1 to n following Zipf distribution.
   * Uses binary search on the CDF for O(log n) sampling.
   * @param random A uniform random number in [0, 1)
   */
  sample(random: number): number {
    // Binary search for the value
    let lo = 1;
    let hi = this.n;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.cdf[mid] < random) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    return lo;
  }
}
