// ============================================================================
// Cart operations — transactional reducers for W1
// ============================================================================

use spacetimedb::ReducerContext;
use crate::tables::*;

/// Add an item to the user's active cart.
/// Creates a cart if none exists. Decrements stock atomically (reducer = transaction).
#[spacetimedb::reducer]
pub fn add_to_cart(ctx: &ReducerContext, user_id: u32, item_id: u32, quantity: u32) {
    // Find or create active cart
    let cart_id = match ctx.db.cart().iter().find(|c| c.user_id == user_id && c.status == "active") {
        Some(cart) => cart.id,
        None => {
            let cart = Cart {
                id: 0, // auto_inc
                user_id,
                status: "active".to_string(),
            };
            ctx.db.cart().insert(cart).id
        }
    };

    // Check stock
    if let Some(mut item) = ctx.db.item().id().find(item_id) {
        if item.stock < quantity as i32 {
            log::warn!("Insufficient stock for item {}", item_id);
            return;
        }

        // Decrement stock
        item.stock -= quantity as i32;
        ctx.db.item().id().update(item);

        // Add or update cart item
        match ctx.db.cart_item().iter().find(|ci| ci.cart_id == cart_id && ci.item_id == item_id) {
            Some(mut ci) => {
                ci.quantity += quantity;
                ctx.db.cart_item().id().update(ci);
            }
            None => {
                ctx.db.cart_item().insert(CartItem {
                    id: 0,
                    cart_id,
                    item_id,
                    quantity,
                });
            }
        }
    }
}

/// Complete checkout for user's active cart.
#[spacetimedb::reducer]
pub fn checkout(ctx: &ReducerContext, user_id: u32) {
    if let Some(mut cart) = ctx.db.cart().iter().find(|c| c.user_id == user_id && c.status == "active") {
        cart.status = "completed".to_string();
        ctx.db.cart().id().update(cart);
    }
}
