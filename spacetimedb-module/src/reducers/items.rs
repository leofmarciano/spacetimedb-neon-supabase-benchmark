// ============================================================================
// Item operations — read-only reducers for W1
// ============================================================================

use spacetimedb::ReducerContext;
use crate::tables::*;

/// Get a single item by ID
#[spacetimedb::reducer]
pub fn get_item(ctx: &ReducerContext, item_id: u32) {
    let _item = ctx.db.item().id().find(item_id);
    // Result is automatically available via subscription
}

/// List inventory page (simulated pagination by iterating)
#[spacetimedb::reducer]
pub fn list_inventory(ctx: &ReducerContext, page: u32, page_size: u32) {
    let skip = (page - 1) * page_size;
    let _items: Vec<_> = ctx.db.item()
        .iter()
        .skip(skip as usize)
        .take(page_size as usize)
        .collect();
}
