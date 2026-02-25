// ============================================================================
// Seed reducers — bulk data loading for benchmark setup
// ============================================================================

use spacetimedb::ReducerContext;
use crate::tables::*;

/// Seed items from JSON batch
#[spacetimedb::reducer]
pub fn seed_items(ctx: &ReducerContext, items_json: String) {
    let items: Vec<SeedItem> = serde_json::from_str(&items_json)
        .expect("Failed to parse seed items JSON");

    for seed_item in items {
        ctx.db.item().insert(Item {
            id: seed_item.id,
            name: seed_item.name,
            price: seed_item.price,
            stock: seed_item.stock,
            popularity: seed_item.popularity,
        });
    }
}

/// Seed users from JSON batch
#[spacetimedb::reducer]
pub fn seed_users(ctx: &ReducerContext, users_json: String) {
    let users: Vec<SeedUser> = serde_json::from_str(&users_json)
        .expect("Failed to parse seed users JSON");

    for seed_user in users {
        ctx.db.bench_user().insert(BenchUser {
            id: seed_user.id,
            name: seed_user.name,
        });
    }
}
