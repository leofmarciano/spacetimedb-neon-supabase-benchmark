// ============================================================================
// App Server for DB-only track
// Fastify HTTP/WebSocket server with Postgres backend
// ============================================================================

import Fastify from 'fastify';
import pg from 'pg';
import { config as loadDotenv } from 'dotenv';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerW1Routes } from './routes/w1/items.js';
import { registerW1CartRoutes } from './routes/w1/cart.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
loadDotenv({ path: resolve(__dirname, '../../../.env') });

const { Pool } = pg;

const PORT = parseInt(process.env.APPSERVER_PORT || '4000', 10);
const HOST = process.env.APPSERVER_HOST || '0.0.0.0';

// Determine which Postgres to connect to based on env
const CONNECTION_STRING =
  process.env.NEON_CONNECTION_STRING ||
  process.env.SUPABASE_CONNECTION_STRING ||
  process.env.DATABASE_URL;

if (!CONNECTION_STRING) {
  console.error('No database connection string found. Set NEON_CONNECTION_STRING, SUPABASE_CONNECTION_STRING, or DATABASE_URL.');
  process.exit(1);
}

const pool = new Pool({
  connectionString: CONNECTION_STRING,
  ssl: { rejectUnauthorized: false },
  max: 30,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
});

const app = Fastify({
  logger: {
    level: 'info',
    transport: {
      target: 'pino-pretty',
      options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
    },
  },
});

// Request timing hook
app.addHook('onRequest', async (request) => {
  (request as unknown as Record<string, number>).__startTime = performance.now();
});

app.addHook('onResponse', async (request, reply) => {
  const start = (request as unknown as Record<string, number>).__startTime;
  if (start) {
    const latencyMs = performance.now() - start;
    reply.header('X-Response-Time', latencyMs.toFixed(3));
  }
});

// Health check
app.get('/health', async () => {
  const res = await pool.query('SELECT 1 as ok');
  return { status: 'ok', db: res.rows[0]?.ok === 1 };
});

// Metrics endpoint (basic)
app.get('/metrics', async () => {
  return {
    pool: {
      totalCount: pool.totalCount,
      idleCount: pool.idleCount,
      waitingCount: pool.waitingCount,
    },
    uptime: process.uptime(),
    memory: process.memoryUsage(),
  };
});

// Register workload routes
registerW1Routes(app, pool);
registerW1CartRoutes(app, pool);

// Start server
const start = async () => {
  try {
    await app.listen({ port: PORT, host: HOST });
    console.log(`App server listening on ${HOST}:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();

export { app, pool };
