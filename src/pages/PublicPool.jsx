import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { base44 } from "@/api/base44Client";
import ScreenShell from "@/components/ScreenShell";
import JournalButton from "@/components/journal/JournalButton";
import MarginNote from "@/components/journal/MarginNote";
import WagerPanel from "@/components/journal/WagerPanel";
import GuessField from "@/components/journal/GuessField";
import { getAnonId } from "@/lib/anonId";
import { poolUrl, setPageMeta, resetPageMeta } from "@/lib/share";
import { useReducedMotion } from "framer-motion";
import { selectHaptic } from "@/lib/haptics";
import { toast } from "sonner";
import { useSliderTick } from "@/hooks/useSliderTick";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

// The guess-first pool rooms. Pools are keyed by HS code, so this table and
// the word lists inside it are the category itself — the same table the
// backend settles against (imported, not copied, so they can't drift).
import { CATEGORY_LABOUR_MID } from "../../base44/shared/guess.ts";

const CATEGORY_WORDS = {
  "6110": ["hoodie", "sweatshirt", "jumper", "knitwear", "sweater"],
  "6404": ["trainers", "sneakers", "running shoes", "footwear"],
  "090111": ["coffee", "espresso", "specialty coffee", "coffee beans"],
  "392690": ["phone case", "mobile accessories", "cases"],
};

const CATEGORY_NAME = {
  "6110": "Jumpers, sweatshirts & hoodies",
  "6404": "Trainers & sneakers",
  "090111": "Coffee",
  "392690": "Phone cases & accessories",
};

const CATEGORY_ITEM = {
  "6110": "hoodie or jumper",
  "6404": "pair of trainers",
  "090111": "bag of coffee",
  "392690": "phone case",
};

const fmtViews = (n) =>
  n == null ? "" : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : `${n}`;

// The buy/wait/pass call (docs/social.md § Social decisions): local to this
// device, one call per room, never attributed or counted publicly.
const CALL_KEY = "jejak:pool-call:v1";
function loadCalls() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CALL_KEY));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

// A pool you can land in without tracing anything first. The wager couldn't
// acquire anyone who hadn't scanned — this page is the fix, and it's where
// people arrive from a shared link: same field, same truth, no account.
//
// The constitution still holds here: a calibration game about the world, not
// a game about each other. The pot is sponsored; no sign-up; the field shows
// positions, not people.
export default function PublicPool() {
  const { category } = useParams();
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  const truth = CATEGORY_LABOUR_MID?.[category];
  const name = CATEGORY_NAME[category];
  const words = CATEGORY_WORDS[category] || [];
  const item = CATEGORY_ITEM[category] || "product";

  const [poolState, setPoolState] = useState(null); // pool_state response
  const [guessProof, setGuessProof] = useState(null);
  const [poolResult, setPoolResult] = useState(null);
  const [claimState, setClaimState] = useState({ status: "idle" });
  const [guess, setGuess] = useState(8);
  const tickGuess = useSliderTick(5);
  // Consumer-speed lock (docs/consumer-feel.md §7): reveal optimistically the
  // moment the guess is cast; the ledger commit lands async behind the
  // "sealing" state and a failure rolls the form back with a toast.
  const [lockedLocal, setLockedLocal] = useState(null);
  const [commitState, setCommitState] = useState("idle"); // idle | committing | failed
  const [anchorState, setAnchorState] = useState("idle"); // idle | anchoring | anchored | failed
  const [resolveState, setResolveState] = useState("idle"); // idle | loading | failed
  const [pulse, setPulse] = useState(null);
  const [shared, setShared] = useState(false);
  const [calls, setCalls] = useState(loadCalls);
  const call = calls[category] || null;
  const setCall = (value) => {
    const next = { ...calls };
    if (next[category] === value) delete next[category];
    else next[category] = value;
    setCalls(next);
    try {
      localStorage.setItem(CALL_KEY, JSON.stringify(next));
    } catch {
      // private mode / quota — the call still holds for this session
    }
  };

  useEffect(() => {
    if (!name) return;
    setPageMeta({
      title: `Jejak — ${name} guessing room`,
      description:
        "Scan the product, guess what the label does not tell you, then compare with the crowd. No account needed.",
      url: poolUrl(category),
    });
    return () => resetPageMeta();
  }, [name, category]);

  // The count is safe before the reveal — the distribution isn't. That lock
  // is what keeps the crowd from being copied, here as in the app flow.
  useEffect(() => {
    if (!truth) return;
    let alive = true;
    base44.functions
      .invoke("guessPool", { action: "pool_state", product_id: category })
      .then((r) => {
        const d = r?.data || r;
        if (alive && d?.ok) setPoolState(d);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [category, truth]);

  // What the internet is currently filming in this category — a liveness
  // line, not evidence. Hidden entirely unless the app brings a conversation
  // of size (a count of one is never shown as a count).
  useEffect(() => {
    if (!words.length) return;
    let alive = true;
    base44.functions
      .invoke("orianeEvidence", { action: "category_pulse", words })
      .then((r) => {
        const d = r?.data || r;
        if (alive && d?.available && d.conversation >= 10) setPulse(d);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [category, words.join("|")]);

  if (!truth || !name) {
    return (
      <ScreenShell>
        <div className="mx-auto mt-16 max-w-md px-5 text-center">
          <p className="font-serif-display text-3xl text-journal-ink" style={displayFont}>
            No room here
          </p>
          <p className="mt-2 font-grotesk text-sm text-journal-ink-soft">
            Pools exist for traced categories. Trace something and its room opens.
          </p>
          <div className="mt-4 flex justify-center">
            <JournalButton onClick={() => navigate("/trace")}>Trace something</JournalButton>
          </div>
        </div>
      </ScreenShell>
    );
  }

  const anchorGuess = (guessId, anonId) => {
    if (!guessId) return;
    setAnchorState("anchoring");
    base44.functions
      .invoke("guessPool", {
        action: "anchor_commit",
        guess_id: guessId,
        product_id: category,
        anon_id: anonId,
      })
      .then((ar) => (ar?.data || ar))
      .then((ad) => {
        if (ad?.ok && ad.commit_tx) {
          setGuessProof((p) => ({ ...(p || {}), ...ad, ok: true }));
          setAnchorState("anchored");
        } else {
          console.warn("[guessPool] anchor did not land:", ad);
          setAnchorState("failed");
        }
      })
      .catch((err) => {
        console.warn("[guessPool] anchor failed:", err);
        setAnchorState("failed");
      });
  };

  const settlePool = (anonId) => {
    base44.functions
      .invoke("guessPool", {
        action: "settle",
        product_id: category,
        labour_pct: truth,
        anon_id: anonId,
      })
      .then((sr) => {
        const sd = sr?.data || sr;
        if (sd?.ok) setPoolResult((prev) => (prev ? { ...prev, ...sd } : sd));
      })
      .catch(() => {});
  };

  const resolvePool = (anonId) => {
    setResolveState("loading");
    base44.functions
      .invoke("guessPool", {
        action: "resolve",
        product_id: category,
        // The pool's truth is the category's estimate — the same truth
        // everyone in this field settles against.
        labour_pct: truth,
        anon_id: anonId,
        defer_settle: true,
      })
      .then((r) => {
        const data = r?.data || r;
        if (!data?.ok) throw new Error(data?.error || data?.reason || "resolve failed");
        setResolveState("idle");
        setPoolResult(data);
        if (data.settling) settlePool(anonId);
      })
      .catch((err) => {
        console.warn("[guessPool] field resolve failed:", err);
        setResolveState("failed");
      });
  };

  const commitGuess = () => {
    const anonId = getAnonId();
    setLockedLocal(guess);
    setCommitState("committing");
    setAnchorState("idle");
    setResolveState("idle");
    // Consumer-speed lock: the guess is recorded and the field opens at once;
    // the ledger anchor and pot settlement land behind the reveal.
    base44.functions
      .invoke("guessPool", {
        action: "commit",
        product_id: category,
        guess_pct: guess,
        product_name: name,
        anon_id: anonId,
        defer_anchor: true,
      })
      .then((r) => {
        const data = r?.data || r;
        if (!data?.ok) throw new Error(data?.error || data?.reason || "commit rejected");
        setGuessProof(data);
        setCommitState("idle");
        // The proof of timing catches up in the background.
        anchorGuess(data.guess_id, anonId);
        resolvePool(anonId);
      })
      .catch((err) => {
        console.warn("[guessPool] guess-first commit failed:", err);
        setLockedLocal(null);
        setCommitState("failed");
        toast.error("The commit failed — your guess wasn't locked. Try again.");
      });
  };

  const claimPot = () => {
    setClaimState({ status: "claiming" });
    base44.functions
      .invoke("guessPool", { action: "claim", product_id: category, anon_id: getAnonId() })
      .then((r) => {
        const data = r?.data || r;
        if (!data?.ok) throw new Error(data?.reason || data?.error || "claim rejected");
        setClaimState({ status: "claimed", ...data });
        toast.success(`${data.amount || ""} XLM is yours — it's on the ledger.`);
      })
      .catch((err) => {
        setClaimState({
          status: "failed",
          error: err?.message === "nothing_to_claim"
            ? "There's no pot waiting for this browser."
            : err?.message || "The claim didn't go through — try again.",
        });
      });
  };

  const shareRoom = async () => {
    const url = poolUrl(category);
    const text = `I'm playing Jejak's scan-and-guess game on ${name}. Guess what the label does not tell you, then compare with the crowd: ${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${name} — Jejak`, text });
      } else {
        await navigator.clipboard.writeText(text);
        setShared(true);
        toast.success("Challenge copied — send it to a friend.");
        setTimeout(() => setShared(false), 1800);
      }
    } catch {
      // share sheet dismissed
    }
  };

  const poolSize = poolState?.pool_size ?? 0;

  return (
    <ScreenShell section="Guessing room">
      <div className="mx-auto max-w-xl px-5 pb-12 pt-6 lg:px-10 lg:pt-10">
        <p className="font-plexmono text-[10px] uppercase tracking-[0.18em] text-journal-stamp">
          The scan-and-guess game · no account needed
        </p>
        <h1 className="mt-2 font-serif-display text-4xl leading-[1.05] text-journal-ink md:text-5xl" style={displayFont}>
          {name}
        </h1>
        <p className="mt-3 max-w-md font-grotesk text-[15px] leading-relaxed text-journal-ink-soft">
          Take a typical {item}. Call it first — buy, wait or pass — then guess how much of the
          price reached the people who made it. Lock your guess before the answer, then compare
          with the crowd.
        </p>

        <div className="mt-5 border border-journal-rule bg-journal-card p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-stamp">
              Your call · buy, wait or pass?
            </p>
            {call && (
              <span className="font-plexmono text-[9px] uppercase tracking-[0.12em] text-journal-ink-soft">
                saved on this device only
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Your call on this purchase">
            {["Buy", "Wait", "Pass"].map((label) => (
              <button
                key={label}
                type="button"
                aria-pressed={call === label}
                onClick={() => { selectHaptic(); setCall(label); }}
                className={`pressable min-h-[44px] border px-4 py-2 font-grotesk text-sm no-tap focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${
                  call === label
                    ? "border-journal-ink bg-journal-ink font-medium text-journal-paper"
                    : "border-journal-rule bg-journal-paper text-journal-ink-soft hover:text-journal-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
            {call
              ? `You called ${call.toLowerCase()}. Lock your maker-share guess below to see where everyone stood.`
              : "Call it before you guess. No rankings, and nobody sees who said what — it stays on this device."}
          </p>
        </div>

        <div className="mt-4">
          <JournalButton variant="secondary" onClick={shareRoom}>
            {shared ? "Challenge copied" : "Challenge a friend"}
          </JournalButton>
        </div>

        {poolSize > 0 && !poolResult && (
          <p className="mt-2 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-stamp">
            {poolSize} {poolSize === 1 ? "person has" : "people have"} already guessed in this room
          </p>
        )}

        {pulse && (
          <p className="mt-2 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink-soft">
            this category is in roughly {pulse.conversation.toLocaleString()} indexed videos and
            posts — you're not guessing on trivia
          </p>
        )}

        {lockedLocal != null && !poolResult && (
          <div className="mt-6 border border-journal-rule bg-journal-card p-5 shadow-[0_10px_30px_-16px_rgba(30,27,22,0.3)]" role="status">
            <p className="font-plexmono text-[11px] uppercase tracking-[0.16em] text-journal-stamp">
              <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-journal-stamp" aria-hidden="true" />
              Sealing your guess…
            </p>
            {resolveState === "failed" ? (
              <p className="mt-2 font-grotesk text-[15px] leading-relaxed text-journal-ink-soft">
                Your <strong className="text-journal-ink">{lockedLocal}%</strong> guess is in — the crowd field
                didn't load.{" "}
                <button
                  type="button"
                  onClick={() => resolvePool(getAnonId())}
                  className="underline decoration-journal-stamp/40 underline-offset-2 hover:text-journal-stamp no-tap"
                >
                  Try the field again
                </button>
              </p>
            ) : (
              <p className="mt-2 font-grotesk text-[15px] leading-relaxed text-journal-ink-soft">
                Your <strong className="text-journal-ink">{lockedLocal}%</strong> is cast — the field opens
                now, and the ledger proof lands behind it. Nothing for you to wait on.
              </p>
            )}
          </div>
        )}

        {!poolResult && lockedLocal == null && (
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 border border-journal-rule bg-journal-card p-5 shadow-[0_10px_30px_-16px_rgba(30,27,22,0.3)]"
          >
            <p className="font-serif-display text-2xl text-journal-ink" style={displayFont}>
              What does the label hide?
            </p>
            {guessProof && (
              <p className="mt-2 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink-soft">
                Locked in before the reveal ·{" "}
                <a
                  href={guessProof.explorer_url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline decoration-journal-stamp/40 underline-offset-2 hover:text-journal-stamp"
                >
                  open the proof
                </a>
              </p>
            )}
            <input
              type="range"
              min={1}
              max={40}
              step={1}
              value={guess}
              onChange={(e) => { const v = Number(e.target.value); tickGuess(v); setGuess(v); }}
              aria-label="Guess the maker share percent"
              className="mt-4 w-full cursor-pointer accent-journal-stamp"
            />
            <div className="mt-1 flex justify-between font-plexmono text-[10px] text-journal-ink-soft">
              <span>1%</span>
              <span className="font-medium text-journal-stamp">{guess}%</span>
              <span>40%</span>
            </div>
            <div className="mt-4">
              <JournalButton onClick={commitGuess} className={commitState === "committing" ? "opacity-60" : ""}>
                {commitState === "committing" ? "Locking it in…" : "Lock my guess & reveal"}
              </JournalButton>
            </div>
            <p className="mt-2 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink-soft">
              locked before the answer · compare with the crowd after the reveal
            </p>
          </motion.div>
        )}

        {poolResult && !poolResult.settlement && (
          <div className="mt-6 border border-journal-rule bg-journal-card p-5">
            <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-stamp">
              The field
            </p>
            <div className="mt-4">
              <GuessField
                fieldPcts={poolResult.field_pcts || []}
                yourPct={poolResult.your_guess_pct}
                actualPct={null}
                estimate={null}
                reduce={reduce}
              />
            </div>
            <p className="mt-3 font-grotesk text-[14px] leading-relaxed text-journal-ink">
              Nobody else is in this room yet. The comparison opens when somebody else guesses —
              and their guess is compared with everyone who's in it.
            </p>
          </div>
        )}

        {(anchorState === "anchoring" || anchorState === "failed") && guessProof?.guess_id && !guessProof?.commit_tx && (
          <div
            role={anchorState === "failed" ? "alert" : "status"}
            className="mt-4 max-w-md border border-journal-rule bg-journal-card p-4"
          >
            {anchorState === "anchoring" ? (
              <p className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                Writing the ledger proof behind your guess…
              </p>
            ) : (
              <>
                <p className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-stamp">
                  Proof timestamp didn't land
                </p>
                <p className="mt-1.5 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
                  Your {guessProof.guess_pct ?? guess}% guess is counted in the field, but its separate
                  ledger timestamp was not written — so there is no proof link for it yet.
                </p>
                <button
                  type="button"
                  onClick={() => anchorGuess(guessProof.guess_id, getAnonId())}
                  className="mt-2 min-h-[36px] font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-stamp underline decoration-journal-stamp/40 underline-offset-2 hover:text-journal-ink no-tap"
                >
                  Retry proof
                </button>
              </>
            )}
          </div>
        )}

        <WagerPanel
          guessProof={guessProof}
          poolResult={poolResult}
          estimate={null}
          claimState={claimState}
          onClaim={claimPot}
          poolKey={category}
          subject={name}
          shareUrl={poolUrl(category)}
          reduce={reduce}
          onTraceYours={() => navigate("/trace")}
        />

        {pulse && pulse.items?.length > 0 && (
          <div className="mt-8 border-t border-journal-rule pt-5">
            <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-stamp">
              What the internet is filming
            </p>
            <MarginNote tone="ink">not evidence — just the conversation, sized</MarginNote>
            <ul className="mt-3 space-y-2">
              {pulse.items.slice(0, 5).map((item, i) => (
                <li key={i} className="border border-journal-rule bg-journal-card p-3">
                  <a
                    href={item.postUrl || item.profileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-grotesk text-[13px] leading-relaxed text-journal-ink underline decoration-journal-rule underline-offset-2 hover:decoration-journal-stamp"
                  >
                    {item.handle || item.platform}
                    {item.viewsCount != null ? ` · ${fmtViews(item.viewsCount)} views` : ""}
                  </a>
                  <p className="mt-1 line-clamp-2 font-grotesk text-[12px] leading-snug text-journal-ink-soft">
                    {item.caption}
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-2 font-plexmono text-[9px] uppercase tracking-[0.08em] text-journal-ink-soft">
              volume from public posts · never a stage claim
            </p>
          </div>
        )}

        <div className="mt-8 border-t border-dashed border-journal-rule pt-4">
          <MarginNote tone="ink">
            a social shopping game about evidence · the field shows positions, not people
          </MarginNote>
        </div>
      </div>
    </ScreenShell>
  );
}
