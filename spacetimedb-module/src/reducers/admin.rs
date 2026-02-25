// ============================================================================
// Admin reducers — data management for benchmark lifecycle
// ============================================================================

use spacetimedb::ReducerContext;
use crate::tables::*;

/// Clear all data for clean re-seeding
#[spacetimedb::reducer]
pub fn clear_all(ctx: &ReducerContext) {
    // Delete all rows from each table
    for row in ctx.db.cart_item().iter() {
        ctx.db.cart_item().id().delete(row.id);
    }
    for row in ctx.db.cart().iter() {
        ctx.db.cart().id().delete(row.id);
    }
    for row in ctx.db.item().iter() {
        ctx.db.item().id().delete(row.id);
    }
    for row in ctx.db.bench_user().iter() {
        ctx.db.bench_user().id().delete(row.id);
    }
    for row in ctx.db.post().iter() {
        ctx.db.post().id().delete(row.id);
    }
    for row in ctx.db.like_record().iter() {
        ctx.db.like_record().id().delete(row.id);
    }
    for row in ctx.db.like_count().iter() {
        ctx.db.like_count().post_id().delete(row.post_id);
    }
    for row in ctx.db.room_state().iter() {
        ctx.db.room_state().room_id().delete(row.room_id);
    }
    for row in ctx.db.room_member().iter() {
        ctx.db.room_member().id().delete(row.id);
    }
    for row in ctx.db.room().iter() {
        ctx.db.room().id().delete(row.id);
    }

    log::info!("All data cleared");
}

/// Get row counts for preflight validation
#[spacetimedb::reducer]
pub fn get_counts(ctx: &ReducerContext) {
    let items = ctx.db.item().iter().count();
    let users = ctx.db.bench_user().iter().count();
    let carts = ctx.db.cart().iter().count();
    let posts = ctx.db.post().iter().count();
    let rooms = ctx.db.room().iter().count();

    log::info!(
        "Counts: items={}, users={}, carts={}, posts={}, rooms={}",
        items, users, carts, posts, rooms
    );
}
