// Proof-conditional payment — the receipt unlocks the money.
//
// A resale buyer who has just watched a receipt check itself can pay the
// seller *through the receipt*: the browser locks XLM in a CAP-23 claimable
// balance whose claimants are timelocked mirror-images of each other —
//   - the buyer may reclaim any time BEFORE the deadline (buyer protection:
//      goods never arrive, or not as described → money comes back)
//   - the seller may collect only AFTER the deadline (so the payment cannot
//      be pulled once the protection window closes)
// No contract, no server, no arbitration: the honest asymmetry (a buyer can
// reclaim even after receiving goods — seller protection needs dispute
// resolution, which is future work) is stated in the UI and the README.
//
// The fiat asking price converts to XLM at payment time from Reflector's
// testnet SEP-40 feeds (fiat/FX for the currency, external CEX/DEX for XLM).
// Both feeds share one scale convention, so the conversion uses their ratio
// and any uniform scale factor cancels. Staleness is rejected hard: an
// oracle older than 15 minutes is no oracle at all.

import { HORIZON_TESTNET_URL } from "./stellarConfig.js";

const SOROBAN_RPC = "https://soroban-testnet.stellar.org";
const REFLECTOR_FX_TESTNET = "CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W";
const REFLECTOR_CEX_TESTNET = "CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63";
const EXPLORER_TX = (h) => `https://stellar.expert/explorer/testnet/tx/${h}`;
const ORACLE_MAX_AGE_SECONDS = 15 * 60;
const LOCAL_KEY = "jejak:escrow-records:v1";
export const PAYOUT_KEY_STORAGE = "jejak:escrow-payout-key:v1";

let sdkPromise = null;
function sdk() {
  if (!sdkPromise) sdkPromise = import("@stellar/stellar-sdk");
  return sdkPromise;
}

// --- payment terms riding the share link -----------------------------------
// `pay=<CCY>:<amount>:<sellerG>:<windowHours>` appended to the receipt hash.
// Terms are per-listing, so they live OUTSIDE the sealed receipt — the seal
// proves the decision; the terms are just what this seller asks today.

export function encodePayTerms({ currency, amount, address, windowHours }) {
  const ccy = String(currency || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
  const amt = Number(amount);
  const hrs = Number(windowHours);
  if (!ccy || !(amt > 0) || !/^G[A-Z0-9]{55}$/.test(address || "") || !(hrs >= 0.25)) {
    throw new Error("payment terms incomplete");
  }
  return `${ccy}:${amt}:${address}:${hrs}`;
}

export function decodePayTerms(str) {
  if (typeof str !== "string") return null;
  const parts = str.split(":");
  if (parts.length !== 4) return null;
  const [ccy, amt, addr, hrs] = parts;
  const amount = Number(amt);
  const windowHours = Number(hrs);
  if (!/^[A-Z]{3}$/.test(ccy) || !(amount > 0) || amount > 1e6) return null;
  if (!/^G[A-Z0-9]{55}$/.test(addr)) return null;
  if (!(windowHours >= 0.25) || windowHours > 24 * 30) return null;
  return { currency: ccy, amount, address: addr, windowHours };
}

/** Extract the pay param from a location.hash string, or null. */
export function payTermsFromHash(hash) {
  if (typeof hash !== "string") return null;
  const h = hash.startsWith("#") ? hash.slice(1) : hash;
  const m = h.match(/(?:^|&)pay=([^&]+)/);
  return m ? decodePayTerms(decodeURIComponent(m[1])) : null;
}

// --- conversion maths (pure, unit-tested) -----------------------------------

// Both oracle prices carry the same scale (14 decimals, same convention), so
// the ratio priceFiat/priceXlm is units-of-XLM-per-one-fiat — the scale cancels.
// xlm = fiatAmount × fiatPrice / xlmPrice, computed in integer-ish safety.
export function xlmForFiat(fiatAmount, fiatPriceRaw, xlmPriceRaw) {
  const fiat = Number(fiatAmount);
  const fp = Number(fiatPriceRaw);
  const xp = Number(xlmPriceRaw);
  if (!(fiat > 0) || !(fp > 0) || !(xp > 0)) throw new Error("conversion inputs invalid");
  return (fiat * fp) / xp;
}

// --- Reflector oracle reads (browser-direct simulation) ---------------------

async function simulateLastprice(rpcServer, contractId, symbol) {
  const { Contract, TransactionBuilder, Networks, Account, xdr, scValToNative } = await sdk();
  const contract = new Contract(contractId);
  const assetVal = xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Other"), xdr.ScVal.scvSymbol(symbol)]);
  const account = new Account("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF", "0");
  const tx = new TransactionBuilder(account, { fee: "100", networkPassphrase: Networks.TESTNET })
    .addOperation(contract.call("lastprice", assetVal))
    .setTimeout(30)
    .build();
  const sim = await rpcServer.simulateTransaction(tx);
  if (sim.error) throw new Error("oracle read failed");
  return scValToNative(sim.result.retval);
}

/** Read the fiat→XLM rate for a currency from Reflector's testnet feeds.
 * Throws on staleness, missing data, or non-positive prices — the caller
 * must never fall back to a guessed rate. */
export async function oracleRateForFiat(currency) {
  const ccy = String(currency || "").toUpperCase();
  const { rpc } = await sdk();
  const rpcServer = new rpc.Server(SOROBAN_RPC);
  const [fiatTick, xlmTick] = await Promise.all([
    simulateLastprice(rpcServer, REFLECTOR_FX_TESTNET, ccy),
    simulateLastprice(rpcServer, REFLECTOR_CEX_TESTNET, "XLM"),
  ]);
  if (!fiatTick || !xlmTick) throw new Error(`Reflector does not publish ${ccy} or XLM on testnet`);
  const now = Math.floor(Date.now() / 1000);
  const fiatTs = Number(fiatTick.timestamp);
  const xlmTs = Number(xlmTick.timestamp);
  const ageSeconds = Math.max(now - fiatTs, now - xlmTs);
  if (ageSeconds > ORACLE_MAX_AGE_SECONDS) {
    throw new Error(`the oracle price is ${Math.round(ageSeconds / 60)} minutes old — refusing to convert on a stale rate`);
  }
  const fiatPrice = Number(fiatTick.price);
  const xlmPrice = Number(xlmTick.price);
  if (!(fiatPrice > 0) || !(xlmPrice > 0)) throw new Error("oracle returned a non-positive price");
  return {
    fiatPrice,
    xlmPrice,
    xlmPerFiat: fiatPrice / xlmPrice,
    ageSeconds,
    timestamp: Math.min(fiatTs, xlmTs),
    source: "Reflector SEP-40 testnet (FX + CEX feeds)",
  };
}

// --- the browser's payout keypair (seller side) ------------------------------

export async function payoutKeypair() {
  const { Keypair } = await sdk();
  let secret = null;
  try {
    secret = localStorage.getItem(PAYOUT_KEY_STORAGE);
  } catch { /* memoryless contexts fall through */ }
  let kp = null;
  try {
    kp = secret ? Keypair.fromSecret(secret) : null;
  } catch {
    kp = null;
  }
  if (!kp) {
    kp = Keypair.random();
    try {
      localStorage.setItem(PAYOUT_KEY_STORAGE, kp.secret());
    } catch { /* session-only key */ }
  }
  return kp;
}

export function payoutAddressIfAny() {
  try {
    const secret = localStorage.getItem(PAYOUT_KEY_STORAGE);
    if (!secret) return null;
    // deriving the public key needs the SDK; callers use payoutKeypair when
    // they actually need it. Cheap sync check only for presence.
    return secret ? "present" : null;
  } catch {
    return null;
  }
}

// --- shared horizon helpers --------------------------------------------------

async function horizonServer() {
  const { Horizon } = await sdk();
  return new Horizon.Server(HORIZON_TESTNET_URL);
}

async function ensureFunded(server, kp) {
  try {
    return await server.loadAccount(kp.publicKey());
  } catch {
    const res = await fetch(
      `https://friendbot.stellar.org/?addr=${encodeURIComponent(kp.publicKey())}`,
      { signal: AbortSignal.timeout(45_000) }
    ).catch(() => null);
    const funded = res?.ok || (await server.loadAccount(kp.publicKey()).catch(() => null));
    if (!funded) throw new Error("couldn't fund the testnet account — friendbot unavailable, try again shortly");
    return await server.loadAccount(kp.publicKey());
  }
}

async function submitAndWait(server, tx) {
  const result = await server.submitTransaction(tx);
  return result;
}

// --- escrow lifecycle --------------------------------------------------------

/** Buyer: lock `xlmAmount` in a claimable balance with the mirrored timelock.
 * Returns the balance id, tx hash, and deadline. The buyer's keypair pays the
 * escrow amount plus the base reserve the balance carries. */
export async function createEscrow({ buyerKeypair, sellerAddress, xlmAmount, windowHours, receiptHashHex }) {
  const { Horizon, TransactionBuilder, Networks, Operation, Memo, Asset, Claimant } = await sdk();
  const server = await horizonServer();
  const account = await ensureFunded(server, buyerKeypair);
  const deadline = Math.floor(Date.now() / 1000) + Math.round(Number(windowHours) * 3600);
  const amount = Number(xlmAmount).toFixed(7);

  const sellerClaim = new Claimant(
    sellerAddress,
    Claimant.predicateNot(Claimant.predicateBeforeAbsoluteTime(String(deadline)))
  );
  const buyerClaim = new Claimant(
    buyerKeypair.publicKey(),
    Claimant.predicateBeforeAbsoluteTime(String(deadline))
  );

  const hashTag = String(receiptHashHex || "").slice(0, 8) || "00000000";
  const tx = new TransactionBuilder(account, { fee: "1000", networkPassphrase: Networks.TESTNET })
    .addOperation(
      Operation.createClaimableBalance({
        asset: Asset.native(),
        amount,
        claimants: [sellerClaim, buyerClaim],
      })
    )
    .addMemo(Memo.text(`JEJAK-ESC:${hashTag}`.slice(0, 28)))
    .setTimeout(30)
    .build();
  tx.sign(buyerKeypair);
  const result = await submitAndWait(server, tx);

  // The balance id lives in the result meta — cheapest reliable path is the
  // claimant query: we know seller, amount, and recency.
  const balanceId = await findBalanceId(server, sellerAddress, amount);
  const record = {
    balanceId,
    txHash: result.hash,
    ledger: result.ledger,
    explorerUrl: EXPLORER_TX(result.hash),
    sellerAddress,
    buyerAddress: buyerKeypair.publicKey(),
    amount,
    deadline,
    receiptHashHex: receiptHashHex || null,
    createdAt: Math.floor(Date.now() / 1000),
  };
  rememberEscrow(record);
  return record;
}

async function findBalanceId(server, claimantAddress, amount, attempts = 5) {
  for (let i = 0; i < attempts; i++) {
    try {
      const page = await server.claimableBalances().claimant(claimantAddress).limit(20).order("desc").call();
      const match = page.records.find((r) => Math.abs(Number(r.amount) - Number(amount)) < 0.0000005);
      if (match) return match.id;
    } catch { /* horizon indexing lag — retry */ }
    await new Promise((r) => setTimeout(r, 1200));
  }
  return null; // tx is real either way; the id is a convenience
}

/** Seller or buyer: claim a claimable balance with the signer's keypair.
 * Works for both directions — the ledger enforces which predicate is open. */
export async function claimBalance({ keypair, balanceId }) {
  const { TransactionBuilder, Networks, Operation } = await sdk();
  const server = await horizonServer();
  const account = await ensureFunded(server, keypair);
  const tx = new TransactionBuilder(account, { fee: "1000", networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.claimClaimableBalance({ balanceId }))
    .setTimeout(30)
    .build();
  tx.sign(keypair);
  const result = await submitAndWait(server, tx);
  return { txHash: result.hash, ledger: result.ledger, explorerUrl: EXPLORER_TX(result.hash) };
}

/** Every claimable balance where `address` is a claimant, newest first, with
 * the timelock state decoded for display. */
export async function listEscrowsForClaimant(address) {
  const server = await horizonServer();
  try {
    const page = await server.claimableBalances().claimant(address).limit(50).order("desc").call();
    const now = Math.floor(Date.now() / 1000);
    return page.records.map((r) => {
      const me = r.claimants.find((c) => c.destination === address);
      return {
        id: r.id,
        amount: r.amount,
        asset: r.asset,
        sponsor: r.sponsor || null,
        claimants: r.claimants.map((c) => c.destination),
        deadline: deadlineFromPredicate(r.claimants),
        myClaimOpen: predicateOpenFor(me?.predicate, now),
        rawPredicate: me?.predicate || null,
      };
    });
  } catch {
    return [];
  }
}

// Horizon renders predicates as nested JSON — {not:{abs_before:epoch}} for the
// seller, {abs_before:epoch} for the buyer. The deadline is whichever epoch
// appears inside.
function deadlineFromPredicate(claimants) {
  for (const c of claimants) {
    const found = findAbsBefore(c.predicate);
    if (found) return found;
  }
  return null;
}
function findAbsBefore(pred) {
  if (!pred || typeof pred !== "object") return null;
  if (pred.abs_before) return Number(pred.abs_before);
  for (const key of ["not", "and", "or"]) {
    const inner = pred[key];
    if (Array.isArray(inner)) {
      for (const p of inner) {
        const found = findAbsBefore(p);
        if (found) return found;
      }
    } else if (inner) {
      const found = findAbsBefore(inner);
      if (found) return found;
    }
  }
  return null;
}
function predicateOpenFor(pred, now) {
  if (!pred) return false;
  if (pred.unconditional) return true;
  if (pred.abs_before) return now < Number(pred.abs_before);
  if (pred.not) return !predicateOpenFor(pred.not, now);
  if (pred.abs_before_epoch) return now < Number(pred.abs_before_epoch);
  return false;
}

// --- buyer-side local records ------------------------------------------------

function rememberEscrow(record) {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
    all.unshift(record);
    localStorage.setItem(LOCAL_KEY, JSON.stringify(all.slice(0, 20)));
  } catch { /* memoryless */ }
}

export function escrowRecordsForReceipt(receiptHashHex) {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
    return all.filter((r) => !receiptHashHex || r.receiptHashHex === receiptHashHex);
  } catch {
    return [];
  }
}
