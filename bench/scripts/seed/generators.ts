// ============================================================================
// Deterministic data generators for seeding
// ============================================================================

import seedrandom from 'seedrandom';
import { ZipfSampler } from './zipf.js';

const SEED = 'benchmark-v1';

export interface ItemRecord {
  id: number;
  name: string;
  price: number;     // cents
  stock: number;
  popularity: number; // rank for Zipf distribution
}

export interface UserRecord {
  id: number;
  name: string;
}

export interface PostRecord {
  id: number;
  author_id: number;
  content: string;
}

/**
 * Generates items deterministically.
 * Yields items one at a time for memory efficiency at 10M scale.
 */
export function* generateItems(count: number, seed: string = SEED): Generator<ItemRecord> {
  const rng = seedrandom(seed + ':items');
  const categories = ['Electronics', 'Books', 'Clothing', 'Home', 'Sports', 'Food', 'Toys', 'Tools', 'Health', 'Auto'];

  for (let i = 1; i <= count; i++) {
    const category = categories[Math.floor(rng() * categories.length)];
    yield {
      id: i,
      name: `${category} Item #${i}`,
      price: Math.floor(rng() * 100_00) + 99,  // $0.99 to $100.98
      stock: Math.floor(rng() * 1000) + 10,      // 10 to 1009
      popularity: i,  // rank 1 = most popular (Zipf rank)
    };
  }
}

/**
 * Generates users deterministically.
 */
export function* generateUsers(count: number, seed: string = SEED): Generator<UserRecord> {
  const rng = seedrandom(seed + ':users');
  const firstNames = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Henry', 'Ivy', 'Jack'];
  const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Wilson', 'Moore'];

  for (let i = 1; i <= count; i++) {
    const first = firstNames[Math.floor(rng() * firstNames.length)];
    const last = lastNames[Math.floor(rng() * lastNames.length)];
    yield {
      id: i,
      name: `${first} ${last} ${i}`,
    };
  }
}

/**
 * Generates posts deterministically (for W2).
 */
export function* generatePosts(count: number, userCount: number, seed: string = SEED): Generator<PostRecord> {
  const rng = seedrandom(seed + ':posts');
  const topics = ['benchmark', 'database', 'performance', 'latency', 'throughput', 'scaling', 'optimization', 'architecture'];

  for (let i = 1; i <= count; i++) {
    const topic = topics[Math.floor(rng() * topics.length)];
    yield {
      id: i,
      author_id: Math.floor(rng() * userCount) + 1,
      content: `Post about ${topic}: This is benchmark content #${i} for feed workload testing.`,
    };
  }
}

/**
 * Computes expected counts for a given scale.
 */
export function getScaleCounts(scale: string): { items: number; users: number; posts: number } {
  switch (scale) {
    case '100k': return { items: 100_000, users: 10_000, posts: 100_000 };
    case '1M':   return { items: 1_000_000, users: 100_000, posts: 1_000_000 };
    case '10M':  return { items: 10_000_000, users: 1_000_000, posts: 10_000_000 };
    default: throw new Error(`Unknown scale: ${scale}. Use 100k, 1M, or 10M.`);
  }
}
