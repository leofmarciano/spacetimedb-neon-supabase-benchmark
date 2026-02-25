// ============================================================================
// W1 OLTP Cart — Postgres SQL operations
// ============================================================================

import type { Operation } from '../base-driver.js';

export interface SQLQuery {
  text: string;
  values: unknown[];
  isTransaction?: boolean;
  queries?: Array<{ text: string; values: unknown[] }>;
}

/**
 * Maps generic benchmark operations to parameterized SQL queries.
 */
export function operationToSQL(op: Operation): SQLQuery {
  switch (op.type) {
    case 'getItem':
      return {
        text: 'SELECT id, name, price, stock FROM items WHERE id = $1',
        values: [op.params.itemId],
      };

    case 'listInventory':
      return {
        text: 'SELECT id, name, price, stock FROM items ORDER BY id LIMIT $1 OFFSET $2',
        values: [op.params.pageSize ?? 20, ((op.params.page as number) - 1) * ((op.params.pageSize as number) ?? 20)],
      };

    case 'addToCart':
      return {
        isTransaction: true,
        text: '',
        values: [],
        queries: [
          {
            text: `INSERT INTO carts (user_id, status)
                   VALUES ($1, 'active')
                   ON CONFLICT (user_id) WHERE status = 'active' DO NOTHING`,
            values: [op.params.userId],
          },
          {
            text: `INSERT INTO cart_items (cart_id, item_id, quantity)
                   VALUES (
                     (SELECT id FROM carts WHERE user_id = $1 AND status = 'active' LIMIT 1),
                     $2, $3
                   )
                   ON CONFLICT (cart_id, item_id)
                   DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity`,
            values: [op.params.userId, op.params.itemId, op.params.quantity ?? 1],
          },
          {
            text: 'UPDATE items SET stock = stock - $1 WHERE id = $2 AND stock >= $1',
            values: [op.params.quantity ?? 1, op.params.itemId],
          },
        ],
      };

    case 'checkout': {
      return {
        isTransaction: true,
        text: '',
        values: [],
        queries: [
          {
            text: `UPDATE carts SET status = 'completed', updated_at = NOW()
                   WHERE user_id = $1 AND status = 'active'
                   RETURNING id`,
            values: [op.params.userId],
          },
        ],
      };
    }

    // W2 operations
    case 'fetchFeedPage':
      return {
        text: `SELECT p.id, p.author_id, p.content, p.created_at, COALESCE(lc.count, 0) as likes
               FROM posts p
               LEFT JOIN like_counts lc ON lc.post_id = p.id
               ORDER BY p.created_at DESC
               LIMIT $1 OFFSET $2`,
        values: [op.params.pageSize ?? 20, ((op.params.page as number) - 1) * ((op.params.pageSize as number) ?? 20)],
      };

    case 'publishPost':
      return {
        text: 'INSERT INTO posts (author_id, content, created_at) VALUES ($1, $2, NOW()) RETURNING id',
        values: [op.params.userId, op.params.content ?? 'Benchmark post content'],
      };

    case 'likePost':
      return {
        isTransaction: true,
        text: '',
        values: [],
        queries: [
          {
            text: 'INSERT INTO likes (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            values: [op.params.postId, op.params.userId],
          },
          {
            text: `INSERT INTO like_counts (post_id, count) VALUES ($1, 1)
                   ON CONFLICT (post_id) DO UPDATE SET count = like_counts.count + 1`,
            values: [op.params.postId],
          },
        ],
      };

    case 'unlikePost':
      return {
        isTransaction: true,
        text: '',
        values: [],
        queries: [
          {
            text: 'DELETE FROM likes WHERE post_id = $1 AND user_id = $2',
            values: [op.params.postId, op.params.userId],
          },
          {
            text: `UPDATE like_counts SET count = GREATEST(0, count - 1) WHERE post_id = $1`,
            values: [op.params.postId],
          },
        ],
      };

    default:
      throw new Error(`Unknown operation type: ${op.type}`);
  }
}
