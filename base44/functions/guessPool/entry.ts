// @ts-nocheck
// The wager — staked provenance guesses.
//
// A guess is committed to the public ledger as a SHA-256 hash BEFORE the
// real maker-share is known, so nobody (including us) can change it
// afterwards. When the pool settles, the pot goes to the closest guess as a
// Stellar claimable balance (CAP-23): on-ledger. The demo derives the
// winner's key server-side, so it is custodial in practice.
//
// Two rules this function exists to enforce:
//
// 1. IDENTITY IS DERIVED FROM AUTH, never from the request body. The client
//    used to send `user_id`, which meant it could be "guest" for everybody —
//    so every winner shared one demo claim address and nobody could ever
//    claim anything. Now the caller is resolved server-side.
//
// 2. THE POT IS SPONSORED. No XLM of the guesser's is locked, so the pot is
//    funded by Jejak and `sponsored: true` says so in the data.
//
// 3. NO SIGN-UP IS REQUIRED TO COMPETE. A signed-out visitor guesses with a
//    browser-local anonymous id and counts toward the pot. They can claim it
//    by presenting that same id, which is the secret their claim is bound
//    to. A signed-in guesser is bound to their account id instead. On
//    mainnet both would be the passport wallet.

const ANON_PREFIX = "anon:";
import {
  Keypair,
  Horizon,
  TransactionBuilder,
  Networks,
  Operation,
  Memo,
  Claimant,
} from "npm:@stellar/stellar-sdk@12.3.0";
import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  histogram,
  median,
  latestPerUser,
  isFieldPublic,
  canonicalLabourPct,
  MIN_PCT,
  MAX_PCT,
} from "../../shared/guess.ts";

const HORIZON_URL = "https://horizon-testnet.stellar.org";
const FRIENDBOT_URL = "https://friendbot.stellar.org";
const EXPLORER_TX = (h: string) => `https://stellar.expert/explorer/testnet/tx/${h}`;
const POT_XLM = "10"; // sponsored demo pot per pool — the guesser stakes nothing
// The pool account's secret lives in JEJAK_POOL_SECRET (Base44 secret);
// without it each instance uses an ephemeral random keypair. The winner seed
// is JEJAK_WINNER_SEED, or derived from the pool secret — never a constant.
// The legacy winner prefix remains only so pots created before this change
// can still be claimed (matched against the stored winner_claim_address).
const LEGACY_WINNER_SEED_PREFIX = "jejak-guess-winner-v2";

// The claimable balance a settle just created. The Horizon transaction
// response does not expose a parsed operation result (reading
// `settle.result.operations[...]` returned nothing, so the record was saved
// with an empty `claim_balance_id` and every claim refused with
// `nothing_to_claim`). The balance is looked up instead: the pool account is
// the only sponsor of any pot, and the winner's newest claimable balance is
// this settle's pot. Missing ⇒ the claim refuses honestly.
async function findSettledBalanceId(winnerPk: string, poolPk: string): Promise<string> {
  try {
    const res = await fetch(
      `${HORIZON_URL}/claimable_balances?claimant=${encodeURIComponent(winnerPk)}&sponsor=${encodeURIComponent(poolPk)}`,
    );
    const data = await res.json();
    const recs = (data?._embedded?.records || []).filter((r: any) => r.asset === "native");
    if (!recs.length) return "";
    const sorted = recs.sort((a: any, b: any) => (a.id > b.id ? 1 : -1));
    return String(sorted[sorted.length - 1]?.id || "");
  } catch {
    return "";
  }
}

async function deriveKp(seed: string): Promise<Keypair> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(seed));
  return Keypair.fromRawEd25519Seed(new Uint8Array(d));
}
const hex = (b: Uint8Array) => Array.from(b).map((x) => x.toString(16).padStart(2, "0")).join("");
async function sha256(s: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
}
async function fundViaFriendbot(pk: string) {
  // Friendbot both funds and rate-limits; a single 8s window loses to a 429
  // retry queue easily. Retry with growing patience.
  for (const ms of [8000, 15000, 25000]) {
    try {
      const res = await fetch(`${FRIENDBOT_URL}?addr=${pk}`, { signal: AbortSignal.timeout(ms) });
      if (res.ok) return true;
      // 429 = rate limited — wait and try again rather than aborting the claim.
      await new Promise((r) => setTimeout(r, 2500));
    } catch {
      // timeout / network — try again
    }
  }
  return false;
}

async function ensureFunded(server: Horizon.Server, pk: string) {
  try {
    return await server.loadAccount(pk);
  } catch {
    await fundViaFriendbot(pk);
    // Funded-or-not, load once more; an unfunded account makes the submit
    // fail loudly and the claim tells the truth about why.
    return await server.loadAccount(pk);
  }
}

// Canonical JSON: keys sorted recursively, no whitespace. (v2) The same field
// snapshot must hash identically wherever it is recomputed — that is what
// makes the attestation checkable rather than a claim.
function canonicalJson(value: any): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(",")}}`;
}

// The caller's identity, resolved from the request's auth. Never from the body.
async function callerId(base44: any) {
  try {
    const user = await base44.auth.me();
    if (user?.id) return { id: String(user.id), authenticated: true };
  } catch {
    // signed out — fall through
  }
  return { id: "", authenticated: false };
}

// A guess is bucketed so the distribution can be shown without attributing any
// individual guess to a person. Two-percentage-point buckets over 1..40.
// (histogram / median / latestPerUser live in base44/shared/guess.ts so they
// can be tested without a Stellar connection.)

export default async function (req: Request) {
  const base44 = createClientFromRequest(req);
  const sr = base44.asServiceRole;
  const server = new Horizon.Server(HORIZON_URL);
  const poolSecret = Deno.env.get("JEJAK_POOL_SECRET");
  const poolKp = poolSecret ? Keypair.fromSecret(poolSecret) : Keypair.random();
  const winnerSeed = Deno.env.get("JEJAK_WINNER_SEED") || poolKp.secret();
  const winnerKpFor = (userId: string) => deriveKp(`${winnerSeed}:${userId}`);

  try {
    const body = await req.json();
    const { action } = body || {};
    const caller = await callerId(base44);

    // ---- commit: anchor the guess hash onchain before the reveal ----
    if (action === "commit") {
      const { product_id, guess_pct, product_name, anon_id } = body;
      const pct = Number(guess_pct);
      if (!product_id || !isFinite(pct) || pct < MIN_PCT || pct > MAX_PCT) {
        return Response.json({ ok: false, reason: "bad_guess" }, { status: 400 });
      }

      // Signed in -> bound to their account. Signed out -> bound to a
      // browser-local anonymous id. Either way their guess counts toward the
      // pot: requiring a sign-up to compete empties the field at a busy
      // booth, which is exactly where you want it full.
      const user_id = caller.authenticated
        ? caller.id
        : `${ANON_PREFIX}${String(anon_id || "unknown").slice(0, 64)}`;
      const eligible = true;

      const salt = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
      const canonical = `jejak.guess.v1|${product_id}|${pct}|${salt}`;
      const guessHash = await sha256(canonical);

      // Record the guess first. The ledger anchor is proof of timing, not a
      // precondition for taking part: a consumer-speed lock lands here in one
      // round-trip and the anchor catches up in the background (defer_anchor)
      // or inline for callers that ask for the synchronous path (scripts).
      const record = await sr.entities.Guess.create({
        product_id,
        product_name: typeof product_name === "string" ? product_name : "",
        guess_pct: pct,
        user_id,
        // The record is owned by the person who made the guess, so RLS keeps
        // it private to them. An anonymous guess has no account to own it,
        // so it is owned by nobody — its claim is bound to the anonymous id
        // instead. The shared pool is read through this function with the
        // service role and surfaced only as an unattributed field.
        owner_id: caller.authenticated ? caller.id : "",
        eligible,
        salt,
        guess_hash: guessHash,
        commit_tx: "",
        explorer_url: "",
        status: "committed",
        pot_xlm: POT_XLM,
        sponsored: true,
      });

      const anchorGuess = async () => {
        // Anchor: 0.1 XLM self-payment with the guess hash as Memo.hash
        const { Asset } = await import("npm:@stellar/stellar-sdk@12.3.0");
        const acct = await ensureFunded(server, poolKp.publicKey());
        const tx = new TransactionBuilder(acct, { fee: "200" })
          .addOperation(Operation.payment({ destination: poolKp.publicKey(), asset: Asset.native(), amount: "0.1" }))
          .addMemo(Memo.hash(guessHash))
          .setNetworkPassphrase(Networks.TESTNET)
          .setTimeout(120)
          .build();
        tx.sign(poolKp);
        const res = await server.submitTransaction(tx);
        await sr.entities.Guess.update(record.id, {
          commit_tx: res.hash,
          explorer_url: EXPLORER_TX(res.hash),
        });
        return {
          commit_tx: res.hash,
          ledger: res.ledger,
          explorer_url: EXPLORER_TX(res.hash),
        };
      };

      if (body.defer_anchor === true) {
        return Response.json({
          ok: true,
          guess_id: record.id,
          guess_hash: guessHash,
          commit_tx: "",
          ledger: null,
          explorer_url: "",
          canonical,
          eligible,
          pot_xlm: POT_XLM,
          sponsored: true,
          anchoring: "pending",
        });
      }

      const anchored = await anchorGuess();
      return Response.json({
        ok: true,
        guess_id: record.id,
        guess_hash: guessHash,
        commit_tx: anchored.commit_tx,
        ledger: anchored.ledger,
        explorer_url: anchored.explorer_url,
        canonical,
        eligible,
        pot_xlm: POT_XLM,
        sponsored: true,
        anchoring: "done",
      });
    }

    // ---- anchor_commit: the proof lands behind a fast lock ----
    if (action === "anchor_commit") {
      const { guess_id, product_id, anon_id } = body;
      const user_id = caller.authenticated
        ? caller.id
        : `${ANON_PREFIX}${String(anon_id || "unknown").slice(0, 64)}`;
      const record = guess_id ? await sr.entities.Guess.get(guess_id).catch(() => null) : null;
      if (!record || record.user_id !== user_id || (product_id && record.product_id !== product_id)) {
        return Response.json({ ok: false, reason: "not_found" }, { status: 404 });
      }
      if (record.commit_tx) {
        return Response.json({
          ok: true,
          guess_id: record.id,
          guess_hash: record.guess_hash,
          commit_tx: record.commit_tx,
          explorer_url: record.explorer_url || EXPLORER_TX(record.commit_tx),
          anchoring: "done",
        });
      }
      try {
        const { Asset } = await import("npm:@stellar/stellar-sdk@12.3.0");
        const acct = await ensureFunded(server, poolKp.publicKey());
        const tx = new TransactionBuilder(acct, { fee: "200" })
          .addOperation(Operation.payment({ destination: poolKp.publicKey(), asset: Asset.native(), amount: "0.1" }))
          .addMemo(Memo.hash(record.guess_hash))
          .setNetworkPassphrase(Networks.TESTNET)
          .setTimeout(120)
          .build();
        tx.sign(poolKp);
        const res = await server.submitTransaction(tx);
        await sr.entities.Guess.update(record.id, {
          commit_tx: res.hash,
          explorer_url: EXPLORER_TX(res.hash),
        });
        return Response.json({
          ok: true,
          guess_id: record.id,
          guess_hash: record.guess_hash,
          commit_tx: res.hash,
          ledger: res.ledger,
          explorer_url: EXPLORER_TX(res.hash),
          anchoring: "done",
        });
      } catch (err) {
        // The guess still counts; only the proof record is missing.
        return Response.json(
          { ok: false, reason: "anchor_failed", error: String(err?.message || err).slice(0, 200) },
          { status: 502 },
        );
      }
    }

    // ---- resolve / settle: reveal the field, rank the round, settle the pot ----
    if (action === "resolve" || action === "settle") {
      const { product_id, labour_pct, anon_id } = body;
      const supplied = Number(labour_pct);
      if (!product_id || !isFinite(supplied)) {
        return Response.json({ ok: false, reason: "bad_input" }, { status: 400 });
      }
      // The pool is keyed by category, so everyone in it is compared against
      // the SAME truth — the category's estimate — rather than whichever
      // person's trace happened to resolve it.
      const actual = canonicalLabourPct(product_id, supplied);

      // Every guess ever made on this product is the field — it accumulates.
      const all = (await sr.entities.Guess.filter({ product_id }, "-created_date", 300)) || [];
      const field = latestPerUser(all);
      const pcts = field.map((g: any) => Number(g.guess_pct));

      // This round's eligible guesses compete for the pot.
      const eligible = field.filter((g: any) => g.eligible);
      const ranked = eligible
        .map((g: any) => ({ g, err: Math.abs(Number(g.guess_pct) - actual) }))
        .sort((a, b) => a.err - b.err);

      const callerIds: string[] = [];
      if (caller.authenticated) callerIds.push(caller.id);
      if (anon_id) callerIds.push(`${ANON_PREFIX}${String(anon_id).slice(0, 64)}`);
      const mine = callerIds.length
        ? field.find((g: any) => callerIds.includes(g.user_id)) || null
        : null;
      const yourErrorPct = mine ? Math.abs(Number(mine.guess_pct) - actual) : null;
      const myRank = mine && mine.eligible
        ? ranked.findIndex((r: any) => r.g.id === mine.id) + 1
        : null;
      const guessedHigher = mine
        ? pcts.filter((p: number) => p > Number(mine.guess_pct)).length
        : null;

      let settlement = null;
      let attestation = null;

      // A pool of one doesn't settle. The pot opens when a second person
      // guesses — otherwise the first person through the door wins a
      // contested-looking pot on their own, and the whole point of the
      // wager is that there IS a field of people. Their guess stays
      // committed, so the next reveal settles against both.
      const waiting = eligible.length < 2;

      // Consumer-speed reveal: the field opens from the records already
      // written, without waiting on a ledger settlement. The client fires
      // `settle` right after and merges the pot/proof result in.
      if (action === "resolve" && body.defer_settle === true) {
        return Response.json({
          ok: true,
          pool_size: field.length,
          eligible_count: eligible.length,
          waiting,
          settling: !waiting && ranked.length > 0,
          field_pcts: pcts,
          distribution: histogram(pcts),
          median_guess_pct: median(pcts),
          actual_labour_pct: actual,
          your_guess_pct: mine ? Number(mine.guess_pct) : null,
          your_error_pct: yourErrorPct,
          your_rank: myRank,
          guessed_higher: guessedHigher,
          settlement: null,
          attestation: null,
        });
      }

      if (ranked.length && !waiting) {
        const winner = ranked[0];
        // The winner's claim address is derived from their real account id,
        // so only they can claim it.
        const winnerKp = await winnerKpFor(winner.g.user_id);

        // If a closer guess has come in since the last settle, the pot moves.
        // The previous winner's claim is voided so only one pot is live.
        const prevWinner = field.find((g: any) => g.status === "won" && g.claim_balance_id) || null;
        const winnerChanged = !prevWinner || prevWinner.id !== winner.g.id;

        let balanceId = prevWinner?.claim_balance_id || "";
        let settleTx = prevWinner?.settle_tx || "";
        let settleExplorer = prevWinner?.settle_explorer || "";
        let claimAddress = prevWinner?.winner_claim_address || "";

        if (winnerChanged) {
          if (prevWinner) {
            await sr.entities.Guess.update(prevWinner.id, { claim_balance_id: "", claim_tx: "" });
          }
          const { Asset } = await import("npm:@stellar/stellar-sdk@12.3.0");
          const settle = await (async () => {
            const acct = await ensureFunded(server, poolKp.publicKey());
            const tx = new TransactionBuilder(acct, { fee: "200" })
              .addOperation(
                Operation.createClaimableBalance({
                  asset: Asset.native(),
                  amount: POT_XLM,
                  claimants: [new Claimant(winnerKp.publicKey(), Claimant.predicateUnconditional())],
                })
              )
              .addMemo(Memo.text(`JEJAK-POOL:${String(product_id).slice(0, 8)}:WIN`))
              .setNetworkPassphrase(Networks.TESTNET)
              .setTimeout(120)
              .build();
            tx.sign(poolKp);
            return server.submitTransaction(tx);
          })();

          balanceId = await findSettledBalanceId(winnerKp.publicKey(), poolKp.publicKey());
          settleTx = settle.hash;
          settleExplorer = EXPLORER_TX(settle.hash);
          claimAddress = winnerKp.publicKey();
        }

        await Promise.all(
          eligible.map((g: any) =>
            sr.entities.Guess.update(g.id, {
              status: g.id === winner.g.id ? "won" : "lost",
              reveal_error_pct: Math.abs(Number(g.guess_pct) - actual),
              settle_tx: g.id === winner.g.id ? settleTx : "",
              settle_explorer: g.id === winner.g.id ? settleExplorer : "",
              winner_claim_address: g.id === winner.g.id ? claimAddress : "",
              claim_balance_id: g.id === winner.g.id ? balanceId : "",
              pot_xlm: POT_XLM,
            })
          )
        );

        // The winner's identity is never returned to a caller — only whether
        // the caller IS the winner.
        settlement = {
          guess_pct: Number(winner.g.guess_pct),
          error_pct: winner.err,
          claim_address: claimAddress,
          settle_tx: settleTx,
          settle_explorer: settleExplorer,
          pot_xlm: POT_XLM,
          sponsored: true,
          claim_balance_id: balanceId,
          you_won: Boolean(mine && mine.id === winner.g.id),
          // Was anyone actually competing, or was this a one-person pool?
          contested: eligible.length > 1,
        };

        // ---- field attestation: the settlement's evidence, fingerprinted ----
        // The moment a pot actually moves, the exact field that produced the
        // outcome freezes into a canonical jejak.field.v1 record whose
        // SHA-256 lands on the ledger next to the settlement itself. Entries
        // are the commit hashes already public from the commit round — never
        // a user id — so anyone can check the reveal matched the commitments
        // without learning who held which belief. Re-resolves of an
        // unchanged winner attest nothing new: the settlement didn't move,
        // so neither does its evidence.
        if (winnerChanged && settleTx) {
          try {
            const entries = field
              .map((g: any) => ({
                commit_hash: String(g.guess_hash || ""),
                guess_pct: Number(g.guess_pct),
                eligible: Boolean(g.eligible),
                error_pct: Math.abs(Number(g.guess_pct) - actual),
              }))
              .sort((a: any, b: any) => a.guess_pct - b.guess_pct);
            const fieldRecord = {
              schema: "jejak.field.v1",
              product_id: String(product_id),
              labour_pct_actual: actual,
              entries,
              field_size: field.length,
              eligible_count: eligible.length,
              median_guess_pct: median(pcts),
              winner_commit_hash: String(winner.g.guess_hash || ""),
              settle_tx: settleTx,
              attested_at: new Date().toISOString(),
            };
            const canonical = canonicalJson(fieldRecord);
            const attestHash = await sha256(canonical);

            const acct = await ensureFunded(server, poolKp.publicKey());
            const attestTx = new TransactionBuilder(acct, { fee: "200" })
              .addOperation(
                Operation.manageData({
                  name: "jejak_field",
                  value: `${String(product_id).replace(/[^a-z0-9]/gi, "").slice(0, 10)}:${attestHash.slice(0, 46)}`.slice(0, 64),
                })
              )
              .addMemo(Memo.hash(attestHash))
              .setNetworkPassphrase(Networks.TESTNET)
              .setTimeout(120)
              .build();
            attestTx.sign(poolKp);
            const attestRes = await server.submitTransaction(attestTx);

            attestation = {
              tx: attestRes.hash,
              hash: attestHash,
              explorer: EXPLORER_TX(attestRes.hash),
              canonical,
            };
            // The canonical snapshot is kept with the winning guess — the
            // field evolves with every new commit, so without the frozen
            // JSON the attestation could never be recomputed later.
            await sr.entities.Guess.update(winner.g.id, {
              attestation_tx: attestRes.hash,
              attestation_hash: attestHash,
              attestation_json: canonical,
            });
          } catch (err) {
            // The money path already settled — the proof path must never
            // break it. A missing attestation is reported as absent, not
            // faked.
            console.warn("[guessPool] field attestation failed:", String(err).slice(0, 200));
          }
        }
      }

      // A re-resolve moves nothing, but the attestation still belongs to the
      // round: read back the snapshot stored with the current winner so the
      // proof is visible every time the field is revealed, not only on the
      // exact settle that wrote it.
      if (!attestation && ranked.length && !waiting) {
        const winnerRow = ranked[0]?.g;
        if (winnerRow?.attestation_tx) {
          attestation = {
            tx: winnerRow.attestation_tx,
            hash: winnerRow.attestation_hash,
            explorer: EXPLORER_TX(winnerRow.attestation_tx),
            canonical: winnerRow.attestation_json || null,
          };
        }
      }

      return Response.json({
        ok: true,
        // The whole field, across every round.
        pool_size: field.length,
        // How many of them can actually win the pot.
        eligible_count: eligible.length,
        // True when the pot is still waiting for a second person.
        waiting,
        // Individual beliefs, unattributed. The reveal guarantees the timing;
        // we choose never to say WHO held which belief.
        field_pcts: pcts,
        distribution: histogram(pcts),
        median_guess_pct: median(pcts),
        actual_labour_pct: actual,
        your_guess_pct: mine ? Number(mine.guess_pct) : null,
        your_error_pct: yourErrorPct,
        your_rank: myRank,
        guessed_higher: guessedHigher,
        settlement,
        // The settlement's evidence, fingerprinted on the ledger — null when
        // no new settlement happened this round, and absent means absent.
        attestation,
      });
    }

    // ---- claim: the winner collects the pot, on-ledger ----
    if (action === "claim") {
      const { product_id, anon_id } = body;
      // A winner is bound to their account id, or — if they guessed without
      // signing in — to the anonymous id their guess was made with. That id
      // is the secret the claim is checked against.
      const ids = [];
      if (caller.authenticated) ids.push(caller.id);
      if (anon_id) ids.push(`${ANON_PREFIX}${String(anon_id).slice(0, 64)}`);
      if (!ids.length) {
        return Response.json({ ok: false, reason: "nothing_to_claim" }, { status: 404 });
      }

      const won = (await sr.entities.Guess.filter({ product_id, status: "won" }, "-created_date", 50)) || [];
      const mine = won.find(
        (g: any) => ids.includes(g.user_id) && g.claim_balance_id && !g.claim_tx
      );
      if (!mine) {
        return Response.json({ ok: false, reason: "nothing_to_claim" }, { status: 404 });
      }

      // The claim is signed by the winner's own derived key — the claimant
      // address the pot was created for. Pots created before the seed moved
      // to secrets are claimed with the legacy derivation, chosen by matching
      // the stored claim address.
      let winnerKp = await winnerKpFor(mine.user_id);
      if (mine.winner_claim_address && winnerKp.publicKey() !== mine.winner_claim_address) {
        const legacy = await deriveKp(`${LEGACY_WINNER_SEED_PREFIX}:${mine.user_id}`);
        if (legacy.publicKey() === mine.winner_claim_address) winnerKp = legacy;
      }
      const acct = await ensureFunded(server, winnerKp.publicKey());
      const tx = new TransactionBuilder(acct, { fee: "200" })
        .addOperation(
          Operation.claimClaimableBalance({
            balanceId: mine.claim_balance_id,
            claimant: new Claimant(winnerKp.publicKey(), Claimant.predicateUnconditional()),
          })
        )
        .addMemo(Memo.text(`JEJAK-CLAIM:${String(product_id).slice(0, 8)}`))
        .setNetworkPassphrase(Networks.TESTNET)
        .setTimeout(120)
        .build();
      tx.sign(winnerKp);
      const res = await server.submitTransaction(tx);

      await sr.entities.Guess.update(mine.id, {
        claim_tx: res.hash,
        claim_explorer: EXPLORER_TX(res.hash),
      });

      return Response.json({
        ok: true,
        claim_tx: res.hash,
        claim_explorer: EXPLORER_TX(res.hash),
        amount: mine.pot_xlm,
        currency: "XLM",
        network: "Stellar Testnet",
      });
    }

    // ---- pool_state: the field for a product ----
    if (action === "pool_state") {
      const guesses = (await sr.entities.Guess.filter({ product_id: body.product_id }, "-created_date", 300)) || [];
      const field = latestPerUser(guesses);
      const pcts = field.map((g: any) => Number(g.guess_pct));
      // The DISTRIBUTION stays private until the product has been revealed.
      // Before that, showing it would let a guesser copy the crowd — which
      // is precisely what committing the hash before the reveal prevents.
      // The count is always safe to show.
      const revealed = isFieldPublic(guesses);
      return Response.json({
        ok: true,
        pool_size: field.length,
        eligible_count: field.filter((g: any) => g.eligible).length,
        revealed,
        distribution: revealed ? histogram(pcts) : [],
        field_pcts: revealed ? pcts : [],
        median_guess_pct: revealed ? median(pcts) : null,
      });
    }

    return Response.json({ ok: false, reason: "unknown_action" }, { status: 400 });
  } catch (e: any) {
    return Response.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}
