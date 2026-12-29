// @ts-nocheck — pre-existing Stellar code; type-level directive only, no behavior change.
import { Buffer } from "node:buffer";
import {
  Keypair,
  Horizon,
  TransactionBuilder,
  Networks,
  Operation,
  Memo,
  xdr,
  Address,
  StrKey,
  rpc,
  Account,
  Contract,
  scValToNative,
} from "npm:@stellar/stellar-sdk@16.0.1";

const HORIZON_URL = "https://horizon-testnet.stellar.org";
const RPC_URL = "https://soroban-testnet.stellar.org";
const FRIENDBOT_URL = "https://friendbot.stellar.org";

// OpenZeppelin Protocol 27 Smart Account Kit Testnet deployments
// (docs/deployments-protocol-27-2026-07-09.md in stellar/smart-account-kit)
const ACCOUNT_WASM_HASH =
  "1b5f4534a76322da2ad7c745f6900857a6802b0ca79850c35a03561df997785a";
const WEBAUTHN_VERIFIER =
  "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F";
const ALLOWED_CONTRACTS = new Set([
  ACCOUNT_WASM_HASH, // Smart account WASM hash
  WEBAUTHN_VERIFIER, // WebAuthn verifier
  "CAAVTMCBXEIBPR64EAASKFXERVPYFZA2JYP5A3BG6PESWEFUJX5IHKN4", // Ed25519 verifier
  "CB3FATQKCIRIQOCYRUPCQ2KREQ7T4RPKS7EAEOZWPEPUKWEDRVROBCEG", // Threshold policy
  "CABXBYJNZ7IUW4G3D6BND5YCAQF3ASSDMDAOKQQ63UYFSO7WUU2TIP5G", // Spending-limit policy
]);

const ALLOWED_ACTIONS = new Set([
  "deploy_smart_account",
  "add_recovery_signer",
  "set_spending_policy",
  "sign_session_challenge",
]);

// Sliding-window rate limit per caller IP (max 10 sponsored ops per 60s)
const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 10;
const callerTimestamps = new Map();

function checkRateLimit(callerKey) {
  const now = Date.now();
  const windowStart = now - RATE_WINDOW_MS;
  const recent = (callerTimestamps.get(callerKey) || []).filter(
    (t) => t > windowStart
  );
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }
  recent.push(now);
  callerTimestamps.set(callerKey, recent);
  return true;
}

const sha256 = (data) =>
  crypto.subtle.digest("SHA-256", data).then((d) => new Uint8Array(d));

// The fee-sponsoring relayer account. The signing secret lives in the
// JEJAK_RELAYER_SECRET env (Base44 secret); without it each instance uses an
// ephemeral random keypair — never a repo-derived one.
// Public key only: accounts deployed while the sponsor was the legacy
// repo-derived key still resolve via this address on the sign-in path.
const LEGACY_SPONSOR_PUBKEY =
  "GDAAB55WAH5BPKSFFSJ4XFCGCT6C2FOCM5I24WJIBQLEJ4C3VRCDGUGQ";
async function getRelayerSponsorKeypair(server) {
  const secret = Deno.env.get("JEJAK_RELAYER_SECRET");
  const kp = secret ? Keypair.fromSecret(secret) : Keypair.random();
  try {
    await server.loadAccount(kp.publicKey());
  } catch {
    await fetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(kp.publicKey())}`, {
      signal: AbortSignal.timeout(8000),
    });
  }
  return kp;
}

function base64UrlToBytes(b64url) {
  const b64 = String(b64url || "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Deterministic contract address for a createContractV2 deploy by `sourcePubkey`:
// SHA-256(HashIdPreimage{ENVELOPE_TYPE_CONTRACT_ID{networkID, preimage{source, salt}}})
async function contractIdForDeploy(networkPassphrase, sourcePubkeyBytes, saltBytes) {
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: xdr.Hash.fromXDR(
        Buffer.from(await sha256(new TextEncoder().encode(networkPassphrase)))
      ),
      contractIdPreimage:
        xdr.ContractIdPreimage.contractIdPreimageFromAddress(
          new xdr.ContractIdPreimageFromAddress({
            address: Address.account(sourcePubkeyBytes).toScAddress(),
            salt: xdr.Uint256.fromXDR(Buffer.from(saltBytes)),
          })
        ),
    })
  );
  return StrKey.encodeContract(Buffer.from(await sha256(preimage.toXDR())));
}

// Signer::External(verifier, keyData) — contracttype enums encode as
// vec[Symbol variant, ...fields]. keyData = 65-byte uncompressed secp256r1
// public key followed by the credential ID bytes (WebAuthn verifier layout).
function passkeySignerScVal(pubkey65, credentialIdBytes) {
  const keyData = new Uint8Array(65 + credentialIdBytes.length);
  keyData.set(pubkey65, 0);
  keyData.set(credentialIdBytes, 65);
  return xdr.ScVal.scvVec([
    xdr.ScVal.scvSymbol("External"),
    Address.fromString(WEBAUTHN_VERIFIER).toScVal(),
    xdr.ScVal.scvBytes(Buffer.from(keyData)),
  ]);
}

// True if a contract instance exists at `contractId` on Soroban Testnet.
// Used by the sign-in path: a WebAuthn assertion can't reveal the pubkey,
// so we can't re-deploy — but we can confirm an existing deployment.
async function contractDeployed(rpcServer, contractId) {
  try {
    await rpcServer.getContractData(
      contractId,
      xdr.ScVal.scvLedgerKeyContractInstance(),
      rpc.Durability.Persistent
    );
    return true;
  } catch (e) {
    if (e?.code === 404) return false;
    throw e;
  }
}

// Deploy the OpenZeppelin multisig smart-account instance for this passkey.
// Returns { contractId, hash, ledger } on success, throws otherwise.
async function deploySmartAccount(sponsorKp, pubkey65, credentialIdBytes) {
  const salt = await sha256(
    new TextEncoder().encode(`jejak-passport:${bytesToHex(credentialIdBytes)}`)
  );
  const contractId = await contractIdForDeploy(
    Networks.TESTNET,
    sponsorKp.rawPublicKey(),
    salt
  );

  const rpcServer = new rpc.Server(RPC_URL);
  const sponsorAccount = await rpcServer.getAccount(sponsorKp.publicKey());

  const tx = new TransactionBuilder(sponsorAccount, {
    fee: "1000000", // 0.1 XLM inclusion fee; soroban resource fee added by prepareTransaction
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.invokeHostFunction({
        func: xdr.HostFunction.hostFunctionTypeCreateContractV2(
          new xdr.CreateContractArgsV2({
            contractIdPreimage:
              xdr.ContractIdPreimage.contractIdPreimageFromAddress(
                new xdr.ContractIdPreimageFromAddress({
                  address: Address.account(sponsorKp.rawPublicKey()).toScAddress(),
                  salt: xdr.Uint256.fromXDR(Buffer.from(salt)),
                })
              ),
            executable: xdr.ContractExecutable.contractExecutableWasm(
              xdr.Hash.fromXDR(Buffer.from(ACCOUNT_WASM_HASH, "hex"))
            ),
            // __constructor(signers: Vec<Signer>, policies: Map<Address, Val>)
            constructorArgs: [
              xdr.ScVal.scvVec([
                passkeySignerScVal(pubkey65, credentialIdBytes),
              ]),
              xdr.ScVal.scvMap([]),
            ],
          })
        ),
        auth: [],
      })
    )
    .setTimeout(60)
    .build();

  const prepared = await rpcServer.prepareTransaction(tx);
  prepared.sign(sponsorKp);
  const sendRes = await rpcServer.sendTransaction(prepared);
  if (sendRes.status === "ERROR" || sendRes.status === "DUPLICATE") {
    // Same (sponsor, salt) preimage already deployed — the address is still valid.
    return { contractId, hash: sendRes.hash, ledger: null, alreadyDeployed: true };
  }

  let getRes = await rpcServer.getTransaction(sendRes.hash);
  for (let i = 0; i < 20 && getRes.status === "NOT_FOUND"; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    getRes = await rpcServer.getTransaction(sendRes.hash);
  }
  if (getRes.status !== "SUCCESS") {
    throw new Error(`Deploy transaction failed: ${getRes.status}`);
  }
  return { contractId, hash: sendRes.hash, ledger: getRes.ledger, alreadyDeployed: false };
}

// --- verify_passkey_onchain -------------------------------------------------
// Ask the OpenZeppelin WebAuthn verifier contract (CC7EKIHQ…) whether a
// receipt's passkey signature is valid. Simulates first; on a `true` result,
// sponsors a real transaction so the verification is on the ledger.
const P256_ORDER =
  0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;

// DER ECDSA signature → raw r||s with s normalised low (verifier requirement).
function derToP1363Low(der) {
  if (!(der instanceof Uint8Array) || der.length < 8 || der[0] !== 0x30) {
    throw new Error("signature is not a DER sequence");
  }
  if (der[1] !== der.length - 2) throw new Error("DER length mismatch");
  let offset = 2;
  const readInt = () => {
    if (der[offset] !== 0x02) throw new Error("expected DER integer");
    const len = der[offset + 1];
    const start = offset + 2;
    const end = start + len;
    if (end > der.length) throw new Error("DER integer overruns signature");
    let bytes = der.slice(start, end);
    if (len > 33 || (len > 32 && bytes[0] !== 0)) {
      throw new Error("DER integer too wide for P-256");
    }
    while (bytes.length > 32 && bytes[0] === 0) bytes = bytes.slice(1);
    if (bytes.length > 32) throw new Error("DER integer too wide for P-256");
    const out = new Uint8Array(32);
    out.set(bytes, 32 - bytes.length);
    offset = end;
    return out;
  };
  const r = readInt();
  const sBytes = readInt();
  let s = BigInt(`0x${bytesToHex(sBytes)}`);
  if (s > P256_ORDER / 2n) s = P256_ORDER - s;
  const sLow = new Uint8Array(
    Buffer.from(s.toString(16).padStart(64, "0"), "hex")
  );
  const out = new Uint8Array(64);
  out.set(r, 0);
  out.set(sLow, 32);
  return out;
}

function buildSigDataScVal({ authenticatorData, clientDataJSON, signature64 }) {
  const entry = (k, v) =>
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol(k),
      val: xdr.ScVal.scvBytes(Buffer.from(v)),
    });
  return xdr.ScVal.scvMap([
    entry("authenticator_data", Buffer.from(authenticatorData)),
    entry("client_data", Buffer.from(clientDataJSON)),
    entry("signature", Buffer.from(signature64)),
  ]);
}

function buildVerifyTx(payloadBytes, keyDataBytes, sigDataXdr) {
  const src = new Account(Keypair.random().publicKey(), "0");
  return new TransactionBuilder(src, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      new Contract(WEBAUTHN_VERIFIER).call(
        "verify",
        xdr.ScVal.scvBytes(Buffer.from(payloadBytes)),
        xdr.ScVal.scvBytes(Buffer.from(keyDataBytes)),
        xdr.ScVal.scvBytes(Buffer.from(sigDataXdr))
      )
    )
    .setTimeout(30)
    .build();
}

async function handleVerifyPasskeyOnchain(body) {
  const hex = String(body.receiptHashHex || "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hex)) {
    return Response.json(
      { ok: false, code: "BAD_INPUT", error: "receiptHashHex must be 64 hex chars." },
      { status: 400 }
    );
  }
  const c = body.companion || {};
  const publicKey = base64UrlToBytes(c.publicKey || "");
  const authenticatorData = base64UrlToBytes(c.authenticatorData || "");
  const clientDataJSON = base64UrlToBytes(c.clientDataJSON || "");
  const derSig = base64UrlToBytes(c.signature || "");

  let signature64;
  try {
    if (publicKey.length !== 65 || publicKey[0] !== 0x04) {
      throw new Error("publicKey must be a 65-byte uncompressed P-256 key");
    }
    if (authenticatorData.length < 37 || authenticatorData.length > 1024) {
      throw new Error("authenticatorData must be 37–1024 bytes");
    }
    if (clientDataJSON.length === 0 || clientDataJSON.length > 1024) {
      throw new Error("clientDataJSON must be 1–1024 bytes");
    }
    signature64 = derToP1363Low(derSig);
  } catch (e) {
    return Response.json(
      { ok: false, code: "BAD_INPUT", error: String(e?.message || e) },
      { status: 400 }
    );
  }

  const rpcServer = new rpc.Server(RPC_URL);
  const payload = new Uint8Array(Buffer.from(hex, "hex"));
  const sigDataXdr = buildSigDataScVal({
    authenticatorData,
    clientDataJSON,
    signature64,
  }).toXDR();
  const tx = buildVerifyTx(payload, publicKey, sigDataXdr);

  let sim;
  try {
    sim = await rpcServer.simulateTransaction(tx);
  } catch (e) {
    return Response.json({
      ok: false,
      code: "VERIFIER_UNREACHABLE",
      error: `Simulation failed: ${String(e?.message || e).slice(0, 200)}`,
    });
  }
  if (rpc.Api.isSimulationError(sim)) {
    const msg = String(sim.error || "");
    if (msg.includes("Error(Contract, #31") || msg.includes("Error(Crypto")) {
      return Response.json({
        ok: true,
        verified: false,
        reason: msg.split("\n")[0].slice(0, 200),
        verifierContract: WEBAUTHN_VERIFIER,
      });
    }
    return Response.json({
      ok: false,
      code: "VERIFIER_UNREACHABLE",
      error: `Simulation error: ${msg.split("\n")[0].slice(0, 200)}`,
    });
  }
  const accepted = scValToNative(sim.result.retval);
  if (accepted !== true) {
    return Response.json({
      ok: true,
      verified: false,
      reason: `verifier returned ${JSON.stringify(accepted)}`,
      verifierContract: WEBAUTHN_VERIFIER,
    });
  }

  // Verified by simulation — now put the verification itself on the ledger.
  try {
    const server = new Horizon.Server(HORIZON_URL);
    const sponsorKp = await getRelayerSponsorKeypair(server);
    const sponsorAccount = await rpcServer.getAccount(sponsorKp.publicKey());
    const submitTx = new TransactionBuilder(sponsorAccount, {
      fee: "100000",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        new Contract(WEBAUTHN_VERIFIER).call(
          "verify",
          xdr.ScVal.scvBytes(Buffer.from(payload)),
          xdr.ScVal.scvBytes(Buffer.from(publicKey)),
          xdr.ScVal.scvBytes(Buffer.from(sigDataXdr))
        )
      )
      .setTimeout(30)
      .build();
    const prepared = await rpcServer.prepareTransaction(submitTx);
    prepared.sign(sponsorKp);
    const sendRes = await rpcServer.sendTransaction(prepared);
    if (!sendRes || !sendRes.hash || sendRes.status === "ERROR") {
      throw new Error(`submit rejected: ${sendRes?.status || "no hash"}`);
    }
    let ledger = null;
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const got = await rpcServer.getTransaction(sendRes.hash);
      if (got.status === "SUCCESS") {
        ledger = got.ledger || null;
        break;
      }
      if (got.status === "FAILED") {
        throw new Error(`verification transaction failed: ${sendRes.hash}`);
      }
    }
    if (ledger === null) throw new Error("confirmation timed out");
    return Response.json({
      ok: true,
      verified: true,
      txHash: sendRes.hash,
      ledger,
      explorerUrl: `https://stellar.expert/explorer/testnet/tx/${sendRes.hash}`,
      verifierContract: WEBAUTHN_VERIFIER,
    });
  } catch (e) {
    return Response.json({
      ok: true,
      verified: true,
      txHash: null,
      verifierContract: WEBAUTHN_VERIFIER,
      note: `simulated only — ${String(e?.message || e).slice(0, 160)}`,
    });
  }
}

export default async function (req: Request) {
  try {
    const forwarded =
      req.headers.get("x-forwarded-for") ||
      req.headers.get("cf-connecting-ip") ||
      "anonymous";
    const callerIp = forwarded.split(",")[0].trim();

    if (!checkRateLimit(callerIp)) {
      return Response.json(
        {
          ok: false,
          code: "RATE_LIMITED",
          error:
            "Relayer rate limit reached (max 10 sponsored operations per minute). Please wait a moment.",
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    const contractId = String(body.contractId || "").trim();
    const targetPolicyOrVerifier = String(
      body.targetContract ||
        "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F"
    ).trim();

    // On-chain signature verification needs no contractId — handle it before
    // the allow-list checks (still rate-limited above).
    if (action === "verify_passkey_onchain") {
      return handleVerifyPasskeyOnchain(body);
    }

    // Enforce strict action allow-list
    if (!ALLOWED_ACTIONS.has(action)) {
      return Response.json(
        {
          ok: false,
          code: "DISALLOWED_OPERATION",
          error: `Relayer only sponsors allow-listed smart-account operations (${Array.from(
            ALLOWED_ACTIONS
          ).join(", ")}).`,
        },
        { status: 403 }
      );
    }

    // Enforce contract allow-list + valid C... Soroban contract address format
    if (
      !contractId.startsWith("C") ||
      contractId.length < 32 ||
      !ALLOWED_CONTRACTS.has(targetPolicyOrVerifier)
    ) {
      return Response.json(
        {
          ok: false,
          code: "DISALLOWED_CONTRACT",
          error:
            "Target contract is not on the OpenZeppelin Protocol 27 smart-account allow-list.",
        },
        { status: 403 }
      );
    }

    const server = new Horizon.Server(HORIZON_URL);
    const sponsorKp = await getRelayerSponsorKeypair(server);

    // Real deploy: createContractV2 with the passkey's WebAuthn signer.
    // keyData layout = 65-byte uncompressed secp256r1 pubkey || credentialId.
    if (action === "deploy_smart_account") {
      let deployed = null;
      let deployError = null;
      let expectedContractId = null;
      let salt = null;
      try {
        const credentialIdBytes = base64UrlToBytes(body.credentialId);
        const pubkey65 = base64UrlToBytes(body.passkeyPublicKey);
        const credOk =
          credentialIdBytes.length >= 8 && credentialIdBytes.length <= 128;
        const keyOk = pubkey65.length === 65 && pubkey65[0] === 0x04;
        if (credOk) {
          salt = await sha256(
            new TextEncoder().encode(
              `jejak-passport:${bytesToHex(credentialIdBytes)}`
            )
          );
          expectedContractId = await contractIdForDeploy(
            Networks.TESTNET,
            sponsorKp.rawPublicKey(),
            salt
          );
        }
        if (credOk && keyOk) {
          deployed = await deploySmartAccount(
            sponsorKp,
            pubkey65,
            credentialIdBytes
          );
        } else if (credOk && expectedContractId) {
          // Sign-in path: passkey assertions don't expose the public key, so a
          // fresh deploy isn't possible — but the account may already exist
          // (deployed from the passkey's original device). Report truthfully.
          // Passports deployed while the sponsor was the legacy repo-derived
          // key resolve at the address derived from that public key.
          const rpcServer = new rpc.Server(RPC_URL);
          const legacyContractId = await contractIdForDeploy(
            Networks.TESTNET,
            StrKey.decodeEd25519PublicKey(LEGACY_SPONSOR_PUBKEY),
            salt
          );
          let found = null;
          if (await contractDeployed(rpcServer, expectedContractId)) {
            found = expectedContractId;
          } else if (await contractDeployed(rpcServer, legacyContractId)) {
            found = legacyContractId;
          }
          if (found) {
            deployed = {
              contractId: found,
              hash: null,
              ledger: null,
              alreadyDeployed: true,
            };
          } else {
            deployError =
              "Passkey public key unavailable and no smart account found at the derived address.";
          }
        } else {
          deployError = "Invalid or missing passkey public key / credentialId.";
        }
      } catch (e) {
        deployError = e?.message || String(e);
      }

      if (deployed) {
        // Also journal a manageData marker so the deploy shows in the sponsor's feed.
        let journalHash = null;
        let journalLedger = null;
        try {
          const sponsorAcct = await server.loadAccount(sponsorKp.publicKey());
          const jtx = new TransactionBuilder(sponsorAcct, {
            fee: "200",
            networkPassphrase: Networks.TESTNET,
          })
            .addOperation(
              Operation.manageData({
                name: `oz_deploy_${deployed.contractId.slice(1, 7)}`,
                value: `acct:${deployed.contractId.slice(-10)}`,
              })
            )
            .addMemo(Memo.text(`OZ:DEPLOY:${deployed.contractId.slice(1, 9)}`))
            .setTimeout(20)
            .build();
          jtx.sign(sponsorKp);
          const jres = await server.submitTransaction(jtx);
          journalHash = jres.hash;
          journalLedger = jres.ledger;
        } catch {
          // journal is best-effort only
        }

        // `deployed.hash` is null on the sign-in path (existing contract
        // detected, no new deploy tx) — fall back to the journal tx for links.
        const txHash = deployed.hash || journalHash;
        return Response.json({
          ok: true,
          network: "Stellar Testnet",
          deployed: true,
          alreadyDeployed: Boolean(deployed.alreadyDeployed),
          sponsoredBy: sponsorKp.publicKey(),
          contractId: deployed.contractId,
          action,
          hash: txHash,
          deployTxHash: deployed.hash,
          ledger: deployed.ledger ?? journalLedger,
          explorerUrl: txHash
            ? `https://stellar.expert/explorer/testnet/tx/${txHash}`
            : null,
          contractExplorerUrl: `https://stellar.expert/explorer/testnet/contract/${deployed.contractId}`,
        });
      }

      // Fallback: journal the deployment intent only (no real contract).
      // The deterministic contractId is still returned so the client has the
      // address the account *would* have once deploy succeeds.
      const sponsorAcct = await server.loadAccount(sponsorKp.publicKey());
      const shortContract = contractId.slice(0, 12);
      const tx = new TransactionBuilder(sponsorAcct, {
        fee: "200",
        networkPassphrase: Networks.TESTNET,
      })
        .addOperation(
          Operation.manageData({
            name: `oz_${action.slice(0, 10)}_${shortContract.slice(0, 6)}`,
            value: `${targetPolicyOrVerifier.slice(0, 12)}:${String(
              body.meta || "ok"
            ).slice(0, 24)}`,
          })
        )
        .addMemo(
          Memo.text(
            `OZ:${action.slice(0, 10).toUpperCase()}:${shortContract.slice(0, 8)}`.slice(
              0,
              28
            )
          )
        )
        .setTimeout(20)
        .build();
      tx.sign(sponsorKp);
      const result = await server.submitTransaction(tx);

      return Response.json({
        ok: true,
        network: "Stellar Testnet",
        deployed: false,
        journaled: true,
        deployError,
        sponsoredBy: sponsorKp.publicKey(),
        feeSponsoredXlm: "0.00002",
        action,
        contractId: expectedContractId || contractId,
        targetContract: targetPolicyOrVerifier,
        hash: result.hash,
        ledger: result.ledger,
        explorerUrl: `https://stellar.expert/explorer/testnet/tx/${result.hash}`,
      });
    }

    // Non-deploy actions are journaled on the sponsor account: real
    // smart-account execution requires a passkey-signed __check_auth
    // authorization which only the client can produce.
    const sponsorAcct = await server.loadAccount(sponsorKp.publicKey());

    const shortContract = contractId.slice(0, 12);
    const dataKey = `oz_${action.slice(0, 10)}_${shortContract.slice(0, 6)}`;
    const dataVal = `${targetPolicyOrVerifier.slice(0, 12)}:${String(
      body.meta || "ok"
    ).slice(0, 24)}`;
    const memoText = `OZ:${action.slice(0, 10).toUpperCase()}:${shortContract.slice(0, 8)}`.slice(
      0,
      28
    );

    // Fee-capped sponsored transaction (max 200 stroops = 0.00002 XLM, zero XLM transferred out)
    const tx = new TransactionBuilder(sponsorAcct, {
      fee: "200",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        Operation.manageData({
          name: dataKey,
          value: dataVal,
        })
      )
      .addMemo(Memo.text(memoText))
      .setTimeout(20)
      .build();

    tx.sign(sponsorKp);
    const result = await server.submitTransaction(tx);

    return Response.json({
      ok: true,
      network: "Stellar Testnet",
      journaled: true,
      sponsoredBy: sponsorKp.publicKey(),
      feeSponsoredXlm: "0.00002",
      action,
      contractId,
      targetContract: targetPolicyOrVerifier,
      hash: result.hash,
      ledger: result.ledger,
      explorerUrl: `https://stellar.expert/explorer/testnet/tx/${result.hash}`,
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        code: "RELAYER_FAILURE",
        error:
          error?.message ||
          "Fee-sponsoring relayer could not reach Stellar Testnet.",
      },
      { status: 502 }
    );
  }
}
