#![no_std]
//! jejak decision-receipt registry.
//!
//! A minimal permissionless timestamping registry. Anchoring proves that a
//! receipt fingerprint existed at a point in time — it does not prove who
//! anchored it, and it is not meant to. The trust model:
//!
//!   - Anyone may anchor any 32-byte hash. Re-anchoring never overwrites the
//!     first record: the earliest ledger is the one that matters, and an
//!     attacker gains nothing by re-anchoring or pre-anchoring junk.
//!   - Verifying is read-only and free: `check` returns the ledger sequence
//!     of the first anchoring, or 0 if the hash was never anchored. Horizon
//!     can then resolve that ledger's close time for a human timestamp.
//!   - The receipt hash itself is a SHA-256 of canonical JSON — the registry
//!     never sees the receipt's contents, so nothing personal is on-chain.

use soroban_sdk::{contract, contractimpl, BytesN, Env};

// Persistent entries live ~30 days by default on testnet; extend each anchor
// generously so receipts outlive the judging window. Values are in ledgers
// (5s each): 518,400 ledgers ≈ 30 days.
const TTL_THRESHOLD: u32 = 518_400;
const TTL_EXTEND_TO: u32 = 1_036_800; // ~60 days

#[contract]
pub struct JejakReceiptRegistry;

#[contractimpl]
impl JejakReceiptRegistry {
    /// Anchor a receipt fingerprint. Returns the ledger sequence of the first
    /// anchoring — if the hash was already anchored, the original sequence is
    /// returned unchanged and no state is overwritten.
    pub fn anchor(env: Env, hash: BytesN<32>) -> u32 {
        if let Some(existing) = env.storage().persistent().get::<BytesN<32>, u32>(&hash) {
            env.storage()
                .persistent()
                .extend_ttl(&hash, TTL_THRESHOLD, TTL_EXTEND_TO);
            return existing;
        }
        let seq = env.ledger().sequence();
        env.storage().persistent().set(&hash, &seq);
        env.storage()
            .persistent()
            .extend_ttl(&hash, TTL_THRESHOLD, TTL_EXTEND_TO);
        env.events().publish(("jejak", "anchor"), hash);
        seq
    }

    /// The ledger sequence at which this hash was first anchored, or 0 if it
    /// has never been anchored. Read-only: callers are expected to simulate.
    pub fn check(env: Env, hash: BytesN<32>) -> u32 {
        env.storage().persistent().get(&hash).unwrap_or(0)
    }
}
