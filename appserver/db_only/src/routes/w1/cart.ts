// ============================================================================
// W1 Cart routes — add to cart, checkout
// ============================================================================

import type { FastifyInstance } from 'fastify';
import type { Pool } from 'pg';

export function registerW1CartRoutes(app: FastifyInstance, pool: Pool): void {
  // POST add item to cart
  app.post<{
    Body: { userId: number; itemId: number; quantity?: number };
  }>('/cart/add', async (request, reply) => {
    const { userId, itemId, quantity = 1 } = request.body;

    if (!userId || !itemId) {
      return reply.status(400).send({ error: 'userId and itemId required' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Find or create active cart
      let cartRes = await client.query(
        "SELECT id FROM carts WHERE user_id = $1 AND status = 'active' LIMIT 1",
        [userId]
      );

      let cartId: number;
      if (cartRes.rows.length === 0) {
        cartRes = await client.query(
          "INSERT INTO carts (user_id, status) VALUES ($1, 'active') RETURNING id",
          [userId]
        );
        cartId = cartRes.rows[0].id;
      } else {
        cartId = cartRes.rows[0].id;
      }

      // Check and decrement stock
      const stockRes = await client.query(
        'UPDATE items SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING stock',
        [quantity, itemId]
      );

      if (stockRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return reply.status(409).send({ error: 'Insufficient stock' });
      }

      // Add to cart (upsert)
      await client.query(
        `INSERT INTO cart_items (cart_id, item_id, quantity)
         VALUES ($1, $2, $3)
         ON CONFLICT (cart_id, item_id)
         DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity`,
        [cartId, itemId, quantity]
      );

      await client.query('COMMIT');
      return { success: true, cartId };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  });

  // POST checkout
  app.post<{
    Body: { userId: number };
  }>('/cart/checkout', async (request, reply) => {
    const { userId } = request.body;

    if (!userId) {
      return reply.status(400).send({ error: 'userId required' });
    }

    const res = await pool.query(
      `UPDATE carts SET status = 'completed', updated_at = NOW()
       WHERE user_id = $1 AND status = 'active'
       RETURNING id`,
      [userId]
    );

    if (res.rows.length === 0) {
      return reply.status(404).send({ error: 'No active cart found' });
    }

    return { success: true, cartId: res.rows[0].id };
  });
}
