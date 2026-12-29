// Direct-to-Stellar decision receipts — no jejak backend.
//
// Free-tier Base44 credits ran out, so the receipt path talks to the public
// Stellar testnet from the browser: Horizon for classic transactions,
// Soroban RPC for the WebAuthn verifier contract. The browser holds its own
// throwaway testnet keypair (localStorage, friendbot-funded) — it pays the
// sub-cent fees itself. Nothing here is mainnet; the stored key is testnet
// play money only.

import { sha256Hex, derToP1363, base64UrlToBytes, hexToBytes } from "./decisionReceipt";
import { HORIZON_TESTNET_URL, SOROBAN_RPC_URL } from "./stellarConfig";

const FRIENDBOT_URL = "https://friendbot.stellar.org";
const ANCHOR_KEY_STORAGE = "jejak:testnet-anchor-key:v1";
const RECEIPT_REGISTRY_CONTRACT =
  "CAO4SIOFRRSDATFUP63IUVKKK7ECNYHQYFCFIGAQHTPXEL7R7FXRQY6M";
const WEBAUTHN_VERIFIER_CONTRACT =
  "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F";
const P256_ORDER = BigInt(
  "0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551"
);
const EXPLORER_TX = (h) => `https://stellar.expert/explorer/testnet/tx/${h}`;

// The SDK is heavy — it only ever loads on demand, so the landing bundle
// stays small.
let sdkPromise = null;
function sdk() {
  if (!sdkPromise) sdkPromise = import("@stellar/stellar-sdk");
  return sdkPromise;
}

function withTimeout(promise, ms, fallback) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// --- the browser's own testnet anchor account ------------------------------

let memoryKey = null; // last resort when localStorage is unavailable

export async function anchorKeypair() {
  const { Keypair } = await sdk();
  let secret = null;
  try {
    secret = localStorage.getItem(ANCHOR_KEY_STORAGE);
  } catch {
    secret = memoryKey;
  }
  let kp;
  try {
    kp = secret ? Keypair.fromSecret(secret) : null;
  } catch {
    kp = null;
  }
  if (!kp) {
    kp = Keypair.random();
    try {
      localStorage.setItem(ANCHOR_KEY_STORAGE, kp.secret());
    } catch {
      memoryKey = kp.secret();
    }
  }
  return kp;
}

async function ensureAnchorFunded(Horizon, kp) {
  const server = new Horizon.Server(HORIZON_TESTNET_URL);
  try {
    return await withTimeout(server.loadAccount(kp.publicKey()), 10000, null) || (() => { throw new Error("load timeout"); })();
  } catch {
    // Account doesn't exist yet (or testnet was reset) — friendbot funds it.
    const res = await fetch(
      `${FRIENDBOT_URL}?addr=${encodeURIComponent(kp.publicKey())}`,
      { signal: AbortSignal.timeout(45_000) }
    ).catch(() => null);
    // Friendbot refuses an account that already exists (another tab got there
    // first), so only fail if the account really isn't there.
    const funded = res?.ok || (await server.loadAccount(kp.publicKey()).catch(() => null));
    if (!funded) {
      throw new Error(
        "Couldn't fund this browser's testnet account — friendbot is unavailable right now. Try again in a moment."
      );
    }
    return await withTimeout(server.loadAccount(kp.publicKey()), 10000, null) || (() => { throw new Error("account still not visible after friendbot"); })();
  }
}

// One funding attempt at a time, shared by the prewarm and the seal.
let fundingPromise = null;
function fundedAccount(Horizon, kp) {
  const ready = (fundingPromise || Promise.resolve())
    .catch(() => null)
    .then(() => ensureAnchorFunded(Horizon, kp));
  fundingPromise = ready;
  return ready;
}

// Fund the browser's account before the first click, so sealing doesn't wait
// on friendbot. Silent: the seal reports its own errors.
export async function prewarmAnchor() {
  try {
    const { Horizon } = await sdk();
    await fundedAccount(Horizon, await anchorKeypair());
  } catch {
    // the seal retries
  }
}

// Poll getTransaction over raw JSON-RPC rather than the SDK helper: testnet's
// protocol has moved past what this SDK version can decode ("Bad union
// switch"), while the status field we need is plain JSON.
async function rpcGetTransactionStatus(txHash) {
  const res = await fetch(SOROBAN_RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getTransaction",
      params: { hash: txHash },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return { status: "RPC_ERROR" };
  const json = await res.json();
  return {
    status: json?.result?.status || "NOT_FOUND",
    ledger: json?.result?.ledger || null,
  };
}

async function rpcCall(method, params) {
  const res = await fetch(SOROBAN_RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Soroban RPC returned ${res.status}`);
  return res.json();
}

// Best-effort: also write the fingerprint into the receipt-registry contract.
// Never throws — the memo anchor is the seal; this is additive. Capped so the
// seal never waits more than a few seconds on it.
async function anchorInRegistryBestEffort(recordHashHex, kp) {
  try {
    const { Contract, TransactionBuilder, Networks, xdr, rpc } = await sdk();
    const rpcServer = new rpc.Server(SOROBAN_RPC_URL);
    const contract = new Contract(RECEIPT_REGISTRY_CONTRACT);
    const account = await withTimeout(rpcServer.getAccount(kp.publicKey()), 10000, null);
    if (!account) return null;
    const hashBytes = new Uint8Array(
      String(recordHashHex).match(/../g).map((h) => parseInt(h, 16))
    );
    const tx = new TransactionBuilder(account, {
      fee: "100000",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(contract.call("anchor", xdr.ScVal.scvBytes(hashBytes)))
      .setTimeout(30)
      .build();
    const prepared = await withTimeout(rpcServer.prepareTransaction(tx), 15000, null);
    if (!prepared) return null;
    prepared.sign(kp);
    const sendRes = await withTimeout(rpcServer.sendTransaction(prepared), 10000, null);
    if (!sendRes || sendRes.status === "ERROR" || !sendRes.hash) return null;
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const got = await rpcGetTransactionStatus(sendRes.hash);
      if (got.status === "SUCCESS") {
        return { txHash: sendRes.hash, ledger: got.ledger, explorerUrl: EXPLORER_TX(sendRes.hash) };
      }
      if (got.status === "FAILED") return null;
    }
    return null; // submitted but unconfirmed in the budget — don't make the user wait
  } catch {
    return null;
  }
}

// Seal a decision record: the same transaction the relayer used to build —
// a manageData breadcrumb on our own account plus Memo.hash of the receipt
// fingerprint — submitted straight to Horizon from the browser's account.
export async function anchorDecision({ canonicalJson, pieceId, mode }) {
  const {
    Horizon,
    TransactionBuilder,
    Networks,
    Operation,
    Memo,
  } = await sdk();
  const recordHashHex = await sha256Hex(canonicalJson);
  const kp = await anchorKeypair();
  const senderAccount = await fundedAccount(Horizon, kp);

  const pieceSlug =
    String(pieceId || "piece")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 8) || "piece";
  const deskMode =
    String(mode || "buy")
      .toLowerCase()
      .replace(/[^a-z]/g, "")
      .slice(0, 6) || "buy";

  const tx = new TransactionBuilder(senderAccount, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.manageData({
        name: `jejak_dec_${pieceSlug}`.slice(0, 64),
        value: `${deskMode}:${recordHashHex.slice(0, 48)}`.slice(0, 64),
      })
    )
    .addMemo(Memo.hash(recordHashHex))
    .setTimeout(25)
    .build();
  tx.sign(kp);

  const server = new Horizon.Server(HORIZON_TESTNET_URL);
  const result = await withTimeout(server.submitTransaction(tx), 30000, null);
  if (!result) {
    throw new Error("Horizon did not confirm the seal transaction in time — try again.");
  }

  // The seal is done — the registry write rides along best-effort and is
  // allowed to be unconfirmed by the time we return.
  const contractAnchor = await withTimeout(
    anchorInRegistryBestEffort(recordHashHex, kp),
    6000,
    null
  );

  return {
    ok: true,
    hash: result.hash,
    ledger: result.ledger,
    from: kp.publicKey(),
    recordHashHex,
    memoType: "hash",
    explorerUrl: EXPLORER_TX(result.hash),
    contractAnchor,
    registryContract: RECEIPT_REGISTRY_CONTRACT,
  };
}

// Re-read an anchored transaction from Horizon and compare its memo to an
// expected fingerprint. Any lookup problem is "unverifiable", not a mismatch.
export async function checkAnchor(txHash, expectedHex) {
  try {
    const res = await fetch(
      `${HORIZON_TESTNET_URL}/transactions/${encodeURIComponent(txHash)}`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (!res.ok) {
      return { verified: false, verificationStatus: "unverifiable", onChainHashHex: null };
    }
    const tx = await res.json();
    if (tx.memo_type !== "hash" || !tx.memo) {
      return { verified: false, verificationStatus: "unverifiable", onChainHashHex: null };
    }
    const bin = atob(tx.memo);
    let onChainHashHex = "";
    for (let i = 0; i < bin.length; i++) {
      onChainHashHex += bin.charCodeAt(i).toString(16).padStart(2, "0");
    }
    const verified = onChainHashHex === String(expectedHex).toLowerCase();
    return {
      verified,
      verificationStatus: verified ? "match" : "mismatch",
      onChainHashHex,
    };
  } catch {
    return { verified: false, verificationStatus: "unverifiable", onChainHashHex: null };
  }
}

// DER ECDSA → raw r||s with s normalised low, as the verifier contract needs.
function derToLowS64(derBytes) {
  const raw = derToP1363(derBytes, 32);
  let s = BigInt(`0x${bytesToHex(raw.slice(32))}`);
  if (s > P256_ORDER / 2n) s = P256_ORDER - s;
  const sLow = new Uint8Array(32);
  const hexS = s.toString(16).padStart(64, "0");
  for (let i = 0; i < 32; i++) sLow[i] = parseInt(hexS.slice(i * 2, i * 2 + 2), 16);
  const out = new Uint8Array(64);
  out.set(raw.slice(0, 32), 0);
  out.set(sLow, 32);
  return out;
}

function buildSigDataScVal(xdr, companion) {
  const entry = (k, v) =>
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(k), val: xdr.ScVal.scvBytes(v) });
  const map = xdr.ScVal.scvMap([
    entry("authenticator_data", base64UrlToBytes(companion.authenticatorData)),
    entry("client_data", base64UrlToBytes(companion.clientDataJSON)),
    entry("signature", derToLowS64(base64UrlToBytes(companion.signature))),
  ]);
  // sig_data is Bytes holding the XDR of the map — the contract decodes it.
  return xdr.ScVal.scvBytes(new Uint8Array(map.toXDR()));
}

// Ask the OpenZeppelin WebAuthn verifier contract to check a receipt's
// passkey signature — simulated first; with {record:true} a real transaction
// from the browser's anchor account puts the verification on the ledger.
export async function checkPasskeyOnchain(hashHex, companion, { record = false } = {}) {
  try {
    const {
      Keypair,
      Account,
      Contract,
      TransactionBuilder,
      Networks,
      xdr,
      rpc,
      scValToNative,
    } = await sdk();
    const payload = hexToBytes(hashHex);
    if (payload.length !== 32) {
      return { ok: false, error: "receipt hash must be 64 hex chars" };
    }
    const keyData = base64UrlToBytes(companion.publicKey || "");
    if (keyData.length !== 65 || keyData[0] !== 0x04) {
      return { ok: false, error: "no 65-byte passkey public key in this signature" };
    }
    const sigData = buildSigDataScVal(xdr, companion);
    const buildCallTx = (account) =>
      new TransactionBuilder(account, {
        fee: "100",
        networkPassphrase: Networks.TESTNET,
      })
        .addOperation(
          new Contract(WEBAUTHN_VERIFIER_CONTRACT).call(
            "verify",
            xdr.ScVal.scvBytes(payload),
            xdr.ScVal.scvBytes(keyData),
            sigData
          )
        )
        .setTimeout(30)
        .build();

    const rpcServer = new rpc.Server(SOROBAN_RPC_URL);
    let sim;
    try {
      sim = await withTimeout(
        rpcServer.simulateTransaction(
          buildCallTx(new Account(Keypair.random().publicKey(), "0"))
        ),
        30000,
        "timeout"
      );
      if (sim === "timeout") {
        return { ok: false, error: "Soroban RPC simulation timed out" };
      }
    } catch (e) {
      return { ok: false, error: `simulation failed: ${String(e?.message || e).slice(0, 160)}` };
    }
    if (rpc.Api.isSimulationError(sim)) {
      const msg = String(sim.error || "");
      if (msg.includes("Error(Contract, #31") || msg.includes("Error(Crypto")) {
        return {
          ok: true,
          verified: false,
          reason: msg.split("\n")[0].slice(0, 200),
          verifierContract: WEBAUTHN_VERIFIER_CONTRACT,
        };
      }
      return {
        ok: false,
        error: `simulation error: ${msg.split("\n")[0].slice(0, 200)}`,
      };
    }
    const accepted = scValToNative(sim.result.retval);
    if (accepted !== true) {
      return {
        ok: true,
        verified: false,
        reason: `verifier returned ${JSON.stringify(accepted)}`,
        verifierContract: WEBAUTHN_VERIFIER_CONTRACT,
      };
    }

    if (!record) {
      return { ok: true, verified: true, txHash: null, verifierContract: WEBAUTHN_VERIFIER_CONTRACT };
    }

    // Record the verification on the ledger from the browser's account.
    try {
      const { Horizon } = await sdk();
      const kp = await anchorKeypair();
      await fundedAccount(Horizon, kp);
      const account = await withTimeout(
        rpcServer.getAccount(kp.publicKey()),
        10000,
        null
      );
      if (!account) throw new Error("account lookup timed out");
      const prepared = await withTimeout(
        rpcServer.prepareTransaction(buildCallTx(account)),
        20000,
        null
      );
      if (!prepared) throw new Error("prepare timed out");
      prepared.sign(kp);
      const sendRes = await withTimeout(
        rpcServer.sendTransaction(prepared),
        15000,
        null
      );
      if (!sendRes || !sendRes.hash || sendRes.status === "ERROR") {
        throw new Error(`submit rejected: ${sendRes?.status || "no hash"}`);
      }
      let ledger = null;
      for (let i = 0; i < 10; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const got = await rpcGetTransactionStatus(sendRes.hash);
        if (got.status === "SUCCESS") {
          ledger = got.ledger || null;
          break;
        }
        if (got.status === "FAILED") {
          throw new Error(`verification transaction failed: ${sendRes.hash}`);
        }
      }
      if (ledger === null) throw new Error("confirmation timed out");
      return {
        ok: true,
        verified: true,
        txHash: sendRes.hash,
        ledger,
        explorerUrl: EXPLORER_TX(sendRes.hash),
        verifierContract: WEBAUTHN_VERIFIER_CONTRACT,
      };
    } catch (e) {
      // Verified by simulation; only the record leg failed.
      return {
        ok: true,
        verified: true,
        txHash: null,
        verifierContract: WEBAUTHN_VERIFIER_CONTRACT,
        note: `simulated only — ${String(e?.message || e).slice(0, 160)}`,
      };
    }
  } catch (e) {
    return { ok: false, error: String(e?.message || e).slice(0, 200) };
  }
}
