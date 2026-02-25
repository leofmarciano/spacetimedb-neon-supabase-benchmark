// ============================================================================
// W1 Item routes — GET item by ID, list inventory
// ============================================================================

import type { FastifyInstance } from 'fastify';
import type { Pool } from 'pg';

export function registerW1Routes(app: FastifyInstance, pool: Pool): void {
  // GET single item by ID
  app.get<{ Params: { id: string } }>('/items/:id', async (request, reply) => {
    const id = parseInt(request.params.id, 10);
    if (isNaN(id)) {
      return reply.status(400).send({ error: 'Invalid item ID' });
    }

    const res = await pool.query(
      'SELECT id, name, price, stock FROM items WHERE id = $1',
      [id]
    );

    if (res.rows.length === 0) {
      return reply.status(404).send({ error: 'Item not found' });
    }

    return res.rows[0];
  });

  // GET paginated inventory
  app.get<{ Querystring: { page?: string; size?: string } }>('/items', async (request) => {
    const page = parseInt(request.query.page || '1', 10);
    const size = Math.min(parseInt(request.query.size || '20', 10), 100);
    const offset = (page - 1) * size;

    const res = await pool.query(
      'SELECT id, name, price, stock FROM items ORDER BY id LIMIT $1 OFFSET $2',
      [size, offset]
    );

    return {
      items: res.rows,
      page,
      size,
      count: res.rows.length,
    };
  });
}
