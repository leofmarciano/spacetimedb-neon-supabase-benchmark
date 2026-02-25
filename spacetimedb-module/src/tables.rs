// ============================================================================
// SpacetimeDB table definitions — equivalent to Postgres schemas
// ============================================================================

use spacetimedb::{table, SpacetimeType};

// --- W1: OLTP Cart & Inventory ---

#[table(name = item, public)]
pub struct Item {
    #[primary_key]
    #[auto_inc]
    pub id: u32,
    pub name: String,
    pub price: u32,       // cents
    pub stock: i32,
    pub popularity: u32,  // Zipf rank
}

#[table(name = bench_user, public)]
pub struct BenchUser {
    #[primary_key]
    #[auto_inc]
    pub id: u32,
    pub name: String,
}

#[table(name = cart, public)]
pub struct Cart {
    #[primary_key]
    #[auto_inc]
    pub id: u32,
    pub user_id: u32,
    pub status: String,  // "active", "completed", "cancelled"
}

#[table(name = cart_item, public)]
pub struct CartItem {
    #[primary_key]
    #[auto_inc]
    pub id: u32,
    pub cart_id: u32,
    pub item_id: u32,
    pub quantity: u32,
}

// --- W2: Feed & Counters ---

#[table(name = post, public)]
pub struct Post {
    #[primary_key]
    #[auto_inc]
    pub id: u32,
    pub author_id: u32,
    pub content: String,
    pub created_at: u64,  // Unix timestamp ms
}

#[table(name = like_record, public)]
pub struct LikeRecord {
    #[primary_key]
    #[auto_inc]
    pub id: u32,
    pub post_id: u32,
    pub user_id: u32,
}

#[table(name = like_count, public)]
pub struct LikeCount {
    #[primary_key]
    pub post_id: u32,
    pub count: u32,
}

// --- W3: Realtime State ---

#[table(name = room, public)]
pub struct Room {
    #[primary_key]
    #[auto_inc]
    pub id: u32,
    pub name: String,
    pub max_users: u32,
}

#[table(name = room_member, public)]
pub struct RoomMember {
    #[primary_key]
    #[auto_inc]
    pub id: u32,
    pub room_id: u32,
    pub user_id: u32,
}

#[table(name = room_state, public)]
pub struct RoomState {
    #[primary_key]
    pub room_id: u32,
    pub state_json: String,
    pub version: u32,
}

// --- Seed data structures ---

#[derive(SpacetimeType, serde::Deserialize)]
pub struct SeedItem {
    pub id: u32,
    pub name: String,
    pub price: u32,
    pub stock: i32,
    pub popularity: u32,
}

#[derive(SpacetimeType, serde::Deserialize)]
pub struct SeedUser {
    pub id: u32,
    pub name: String,
}
