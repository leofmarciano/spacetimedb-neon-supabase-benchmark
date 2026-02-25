// ============================================================================
// Postgres seeder — deterministic bulk insert via COPY protocol
// ============================================================================

import pg from 'pg';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import copyFrom from 'pg-copy-streams';
import { generateItems, generateUsers, generatePosts, getScaleCounts } from './generators.js';
import type { Scale } from '../../config/types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;
const { from: copyFromStdin } = copyFrom;

/**
 * Seeds a Postgres database with deterministic data for the given scale.
 * Uses COPY protocol for maximum throughput.
 */
export async function seedPostgres(
  connectionString: string,
  scale: Scale,
  options: { skipIfSeeded?: boolean } = {},
): Promise<void> {
  const pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    max: 2,
  });

  try {
    const counts = getScaleCounts(scale);

    // Check if already seeded
    if (options.skipIfSeeded) {
      try {
        const res = await pool.query(
          "SELECT value FROM _bench_metadata WHERE key = 'seed_scale'"
        );
        if (res.rows[0]?.value === scale) {
          console.log(`Database already seeded at scale ${scale}. Skipping.`);
          return;
        }
      } catch {
        // Table might not exist yet, proceed with seeding
      }
    }

    console.log(`Seeding ${scale}: ${counts.items} items, ${counts.users} users...`);

    // Apply schemas first (idempotent with IF NOT EXISTS)
    console.log('  Applying schemas...');
    const schemasDir = resolve(__dirname, '../../schemas/postgres');
    const schemaFiles = ['common.sql', '001_w1_oltp_cart.sql', '002_w2_feed.sql', '003_w3_realtime.sql'];
    for (const file of schemaFiles) {
      const sql = readFileSync(resolve(schemasDir, file), 'utf-8');
      const statements = sql.split(';').map(s => s.trim()).filter(s => s.length > 0);
      for (const stmt of statements) {
        await pool.query(stmt);
      }
    }

    // Truncate existing data (tables now guaranteed to exist)
    await pool.query('TRUNCATE cart_items, carts, likes, like_counts, posts, room_state, room_members, rooms, items, users CASCADE');

    // Seed users via COPY
    console.log('  Seeding users...');
    await copyData(pool, 'users', ['id', 'name'], function* () {
      for (const user of generateUsers(counts.users)) {
        yield `${user.id}\t${user.name}\n`;
      }
    });

    // Seed items via COPY
    console.log('  Seeding items...');
    await copyData(pool, 'items', ['id', 'name', 'price', 'stock', 'popularity'], function* () {
      for (const item of generateItems(counts.items)) {
        yield `${item.id}\t${item.name}\t${item.price}\t${item.stock}\t${item.popularity}\n`;
      }
    });

    // Reset sequences
    await pool.query(`SELECT setval('users_id_seq', ${counts.users})`);
    await pool.query(`SELECT setval('items_id_seq', ${counts.items})`);

    // Record seed metadata
    const upsertMeta = `INSERT INTO _bench_metadata (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()`;
    await pool.query(upsertMeta, ['seed_scale', scale]);
    await pool.query(upsertMeta, ['seed_timestamp', new Date().toISOString()]);
    await pool.query(upsertMeta, ['seed_items', String(counts.items)]);
    await pool.query(upsertMeta, ['seed_users', String(counts.users)]);

    // Verify counts
    const itemCount = await pool.query('SELECT COUNT(*) FROM items');
    const userCount = await pool.query('SELECT COUNT(*) FROM users');
    console.log(`  Verified: ${itemCount.rows[0].count} items, ${userCount.rows[0].count} users`);

    // Analyze tables for query planner
    console.log('  Running ANALYZE...');
    await pool.query('ANALYZE items');
    await pool.query('ANALYZE users');

    console.log('Seeding complete.');
  } finally {
    await pool.end();
  }
}

/**
 * Bulk-loads data into a table using COPY FROM STDIN.
 */
async function copyData(
  pool: InstanceType<typeof Pool>,
  table: string,
  columns: string[],
  generator: () => Generator<string>,
): Promise<void> {
  const client = await pool.connect();
  try {
    const copyStream = client.query(
      copyFromStdin(`COPY ${table} (${columns.join(', ')}) FROM STDIN`)
    );

    const readable = Readable.from(generator());
    await pipeline(readable, copyStream);
  } finally {
    client.release();
  }
}
