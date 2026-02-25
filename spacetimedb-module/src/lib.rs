// ============================================================================
// SpacetimeDB Benchmark Module
// Implements equivalent schemas and operations for all workloads
// ============================================================================

pub mod tables;
pub mod reducers;

use spacetimedb::ReducerContext;

/// Init reducer — called when the module is first published
#[spacetimedb::reducer(init)]
pub fn init(_ctx: &ReducerContext) {
    log::info!("Benchmark module initialized");
}
