# jejak receipt registry (Soroban)

A permissionless timestamping contract for decision-receipt fingerprints.
Live on Stellar testnet:

    CAO4SIOFRRSDATFUP63IUVKKK7ECNYHQYFCFIGAQHTPXEL7R7FXRQY6M

https://stellar.expert/explorer/testnet/contract/CAO4SIOFRRSDATFUP63IUVKKK7ECNYHQYFCFIGAQHTPXEL7R7FXRQY6M

## What it does

- `anchor(hash)` — stores the ledger sequence of the first anchoring of a
  32-byte receipt fingerprint. Re-anchoring never overwrites: the earliest
  ledger is the one that matters, enforced by the contract itself.
- `check(hash)` — returns that ledger sequence, or 0. Read-only; verifiers
  call it through simulation or read the contract's storage entries directly.

Anyone may anchor any hash — deliberately. The registry proves a fingerprint
*existed at a point in time*; it does not prove who anchored it, and it never
sees the receipt's contents. Backdating is what it makes impossible.

## Why it exists

Before this contract, anchoring was a hash in a transaction memo: you could
confirm a tx you already knew about, but you could not ask the ledger "was
this fingerprint ever anchored?". The registry is that index. The zero-install
verifier (`scripts/verify-receipt.mjs`) reads it directly — hand-encoded XDR,
no SDK, no trust in jejak's servers.

## Build & deploy

```sh
cargo build --release --target wasm32v1-none
stellar contract deploy \
  --wasm target/wasm32v1-none/release/jejak_receipt_registry.wasm \
  --source <key> --network testnet
```

Deployed 29 Dec 2026 by `jejak-contract-deployer`
(`GBH3C5OHBTIUGOIZF2DIRTTQFMEJW57FMNSCMFIQVELXL6VPWJZX34FC`), first anchor of
the sample receipt fingerprint at ledger 6507326.
