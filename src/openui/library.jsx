import { createContext, Fragment, useContext, useEffect, useRef, useState } from "react";
import {
  action,
  createLibrary,
  defineAction,
  defineComponent,
  useRenderNode,
  useSetFieldValue,
  useTriggerAction,
} from "@openuidev/react-lang";
import { z } from "zod/v4";
import { featuredDungarees } from "@/data/featuredDungarees";
import { useSliderTick } from "@/hooks/useSliderTick";
import "./openui.css";

// Featured-only: the page provides {revealed, skipped, skip, price, facts,
// guessPct} so the brief can withhold generated copy until the guess is
// locked or skipped. Null everywhere else — generic scans render unchanged.
// Optional host slot `comparison` renders between the revealed banner and the
// handoff CTA; only featured briefs provide it.
export const FeaturedReveal = createContext(null);

const confidence = z.enum(["high", "medium", "low"]);
const basis = z.enum(["confirmed", "strongly_inferred", "inferred"]);
const routeKind = z.enum(["materials", "processing", "assembly", "port", "brand", "retail"]);
const costKey = z.enum(["materials", "labour", "freight", "brand", "retail"]);
const ledgerTone = z.enum(["fact", "estimate", "limit"]);

const stageSchema = z.object({
  kind: routeKind.describe("The role this place plays in the route."),
  label: z.string().min(2).max(40).describe("Short human-readable stage label."),
  country: z.string().min(2).max(40).describe("Exact country from the supplied trace."),
  code: z.string().min(0).max(2).describe("Exact uppercase ISO country code from the supplied trace, or an empty string."),
  basis,
  confidence,
});

const costLineSchema = z.object({
  key: costKey.describe("The exact cost bucket key."),
  label: z.string().min(2).max(28).describe("Short receipt row label."),
  pct: z.number().min(0).max(100).describe("Exact midpoint percent for this bucket."),
  note: z.string().min(4).max(90).describe("Plain-language interpretation of this line."),
  confidence,
});

const ledgerNoteSchema = z.object({
  tone: ledgerTone.describe("fact for supplied data, estimate for model interpretation, limit for uncertainty."),
  label: z.string().min(2).max(28),
  detail: z.string().min(8).max(130),
});

function StageToken({ stage, index }) {
  return (
    <div className={`fb-stage fb-stage-${stage.confidence} fb-basis-${stage.basis}`}>
      <div className="fb-stage-index">{String(index + 1).padStart(2, "0")}</div>
      <div className="fb-stage-copy">
        <strong>{stage.label}</strong>
        <span>{stage.country} · {stage.basis.replaceAll("_", " ")}</span>
      </div>
      <div className="fb-stage-stamp">{stage.confidence}</div>
    </div>
  );
}

const ScanHero = defineComponent({
  name: "ScanHero",
  description: "The opening verdict panel for one scanned object. Names the object, confidence and the question the brief answers.",
  props: z.object({
    productName: z.string().min(3).max(48).describe("Exact product name from the normalized scan."),
    category: z.string().min(2).max(32).describe("Exact category from the normalized scan."),
    priceLabel: z.string().min(2).max(24).describe("Exact display price passed in the scan facts."),
    confidenceLabel: z.string().min(4).max(28).describe("Short honest confidence label such as 'medium confidence'."),
    coreQuestion: z.string().min(10).max(90).describe("The concrete shopping question this interface answers."),
    verdict: z.string().min(10).max(150).describe("One-sentence field-journal verdict in first person, with uncertainty named."),
  }),
  component: ({ props }) => (
    <header className="fb-hero">
      <div className="fb-kicker">field brief / OpenUI</div>
      <div className="fb-hero-grid">
        <div>
          <h1>{props.productName}</h1>
          <p className="fb-category">{props.category}</p>
        </div>
        <div className="fb-price-block">
          <span>{props.priceLabel}</span>
          <em>{props.confidenceLabel}</em>
        </div>
      </div>
      <p className="fb-verdict">{props.verdict}</p>
      <p className="fb-question">{props.coreQuestion}</p>
    </header>
  ),
});

const RouteStrip = defineComponent({
  name: "RouteStrip",
  description: "A compact evidence map of the object's journey. Every stage must be copied from the supplied normalized route.",
  props: z.object({
    title: z.string().min(4).max(40),
    stages: z.array(stageSchema).min(2).max(5).describe("Exact stage objects from the supplied route, in original order."),
    caveat: z.string().min(10).max(140).describe("One sentence naming what remains uncertain in the route."),
  }),
  component: ({ props }) => (
    <section className="fb-panel fb-route-panel">
      <div className="fb-panel-head">
        <span>route</span>
        <h2>{props.title}</h2>
      </div>
      <div className="fb-route-strip">
        {props.stages.map((stage, index) => (
          <StageToken key={`${stage.code}-${index}`} stage={stage} index={index} />
        ))}
      </div>
      <p className="fb-caveat">{props.caveat}</p>
    </section>
  ),
});

const MoneyReceipt = defineComponent({
  name: "MoneyReceipt",
  description: "The torn receipt for where the object's price went. Percentages must match the supplied midpoint split exactly.",
  props: z.object({
    title: z.string().min(4).max(40),
    lines: z.array(costLineSchema).min(3).max(5).describe("Cost lines using the exact midpoint percentages supplied."),
    labourLine: z.string().min(5).max(90).describe("Short emphasis on the labour line, without claiming the exact worker wage."),
    receiptNote: z.string().min(10).max(140).describe("Honest note about what the split does and does not prove."),
  }),
  component: ({ props }) => {
    const reveal = useContext(FeaturedReveal);
    const animated = reveal != null && reveal.revealed;
    const ordered = [...props.lines].sort((a, b) => b.pct - a.pct);
    return (
      <section className="fb-panel fb-receipt">
        <div className="fb-panel-head">
          <span>money</span>
          <h2>{props.title}</h2>
        </div>
        <div className="fb-receipt-lines">
          {ordered.map((line, i) => (
            <div className={`fb-cost-line fb-cost-${line.key}`} key={line.key}>
              <div className="fb-cost-label">
                <strong>{line.label}</strong>
                <span>{line.confidence}</span>
              </div>
              <div className="fb-cost-bar" aria-hidden="true">
                <i
                  className={animated ? "fjr-bar" : ""}
                  style={animated ? { width: `${line.pct}%`, animationDelay: `${i * 120}ms` } : { width: `${Math.max(4, line.pct)}%` }}
                />
              </div>
              <b>{line.pct}%</b>
              <p>{line.note}</p>
            </div>
          ))}
        </div>
        <div className="fb-labour-note">{props.labourLine}</div>
        <p className="fb-caveat">{props.receiptNote}</p>
      </section>
    );
  },
});

const lockGuessAction = defineAction({
  name: "LockGuess",
  description: "Lock the shopper's labour-share guess and reveal the estimate. The renderer sends the slider value in form state.",
  params: z.object({}),
});

const GuessChallenge = defineComponent({
  name: "GuessChallenge",
  description: "Interactive before/after challenge. The shopper guesses labour's share, locks it with the custom action, then sees the estimate.",
  props: z.object({
    prompt: z.string().min(8).max(90),
    initialPct: z.number().min(0).max(60).describe("Initial slider position for the shopper's guess."),
    actualPct: z.number().min(0).max(100).describe("Exact labour midpoint percentage from the supplied split."),
    lockLabel: z.string().min(2).max(28),
    revealLabel: z.string().min(20).max(90).describe("Copy shown after the lock; a complete honest phrase naming the estimate framing, not a placeholder."),
    lock: action().describe("Must be generated with @LockGuess()."),
  }),
  component: ({ props }) => <GuessChallengeView props={props} />,
});

// Shared view so the featured pre-reveal can reuse the real challenge (and its
// @LockGuess plan) with host-written copy instead of the generated prompt.
function GuessChallengeView({ props, hideReveal = false }) {
  const triggerAction = useTriggerAction();
  const setFieldValue = useSetFieldValue();
  const reveal = useContext(FeaturedReveal);
  const [guess, setGuess] = useState(Math.round(props.initialPct));
  const [locked, setLocked] = useState(false);
  const tickGuess = useSliderTick(5);

  const changeGuess = (event) => {
    const next = Number(event.target.value);
    tickGuess(next);
    setGuess(next);
    if (reveal == null) setLocked(false); // featured locks stay locked
    setFieldValue("jejakGuess", "GuessChallenge", "pct", next, false);
  };

  const lockGuess = () => {
    setFieldValue("jejakGuess", "GuessChallenge", "pct", guess, false);
    setLocked(true);
    triggerAction(props.lockLabel, "jejakGuess", props.lock);
  };

  const guessAmount = reveal?.price ? (reveal.price * guess) / 100 / 100 : null;

  return (
    <section className="fb-panel fb-guess">
      <div className="fb-panel-head">
        <span>challenge</span>
        <h2>{props.prompt}</h2>
      </div>
      <div className="fb-slider-row">
        <input
          aria-label="Labour share guess"
          type="range"
          min="0"
          max="60"
          value={guess}
          onChange={changeGuess}
          disabled={reveal != null && locked}
        />
        <strong>{guess}%</strong>
      </div>
      {guessAmount != null ? (
        <p className="fb-guess-amount">about £{guessAmount.toFixed(2)} of the price</p>
      ) : null}
      <button className="fb-lock-button" type="button" onClick={lockGuess} disabled={reveal != null && locked}>
        {locked ? "Locked" : props.lockLabel}
      </button>
      {locked && !hideReveal ? (
        <div className="fb-reveal">
          <span>estimate</span>
          <strong>{props.actualPct}%</strong>
          <p>{props.revealLabel}</p>
        </div>
      ) : null}
    </section>
  );
}

// Shown once the featured guess is locked or skipped, in the same slot the
// challenge occupied: the guess beside the illustrative midpoint, ink-circled.
function FeaturedRevealBanner({ reveal }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: false });
  }, []);
  const facts = reveal.facts ?? {};
  const labour = facts.labourActualPct ?? 0;
  const money = (pct) => (reveal.price ? `£${((reveal.price * pct) / 100 / 100).toFixed(2)}` : null);
  const guessPct = reveal.guessPct;
  const range = reveal.range ?? {};
  return (
    <section className="fb-panel fb-reveal-banner" ref={ref} tabIndex={-1} aria-live="polite">
      <div className="fb-panel-head">
        <span>{reveal.skipped && guessPct == null ? "estimate revealed" : "your guess"}</span>
      </div>
      <div className="fb-reveal-compare">
        {guessPct != null ? (
          <div className="fjr-figure">
            <span className="fjr-figure-label">You guessed</span>
            <strong>{guessPct}%</strong>
            <span className="fjr-figure-money">{money(guessPct)}</span>
          </div>
        ) : (
          <div className="fjr-figure">
            <span className="fjr-figure-label">Skipped — no guess locked</span>
          </div>
        )}
        <div className="fjr-figure fjr-actual">
          <span className="fjr-figure-label">Illustrative split</span>
          <strong className="fjr-value">
            {labour}%
            <svg className="fjr-circle-svg" viewBox="0 0 120 44" preserveAspectRatio="none" aria-hidden="true">
              <ellipse className="fjr-circle" cx="60" cy="22" rx="55" ry="18" fill="none" stroke="var(--j-stamp)" strokeWidth="2.4" strokeDasharray="220" />
            </svg>
          </strong>
          <span className="fjr-figure-money">{money(labour)}</span>
        </div>
      </div>
      {guessPct != null && !reveal.skipped ? (
        <p className="fjr-diff">£{(Math.abs(guessPct - labour) * reveal.price / 10000).toFixed(2)} apart on this example</p>
      ) : null}
      <p className="fb-caveat">
        Illustrative range {range.low ?? "?"}–{range.high ?? "?"}% of the retail price — an example split, not brand accounts, payroll or verified wages.
        {" "}
        <a href="https://www.oxfam.org.au/pdf/A-Living-Wage-in-Australias-Clothing-Supply-Chain_Deloitte.pdf" target="_blank" rel="noreferrer">
          Australian industry context
        </a>
        {" "}only.
      </p>
    </section>
  );
}

const EvidenceLedger = defineComponent({
  name: "EvidenceLedger",
  description: "A compact ledger separating what is supplied fact, what is estimated, and what cannot be known from the scan.",
  props: z.object({
    title: z.string().min(4).max(40),
    notes: z.array(ledgerNoteSchema).min(2).max(5),
    honestyLine: z.string().min(10).max(140).describe("A direct first-person limitation sentence."),
  }),
  component: ({ props }) => (
    <section className="fb-panel fb-ledger">
      <div className="fb-panel-head">
        <span>ledger</span>
        <h2>{props.title}</h2>
      </div>
      <div className="fb-ledger-lines">
        {props.notes.map((note, index) => (
          <div className={`fb-ledger-line fb-tone-${note.tone}`} key={`${note.label}-${index}`}>
            <span>{note.tone}</span>
            <strong>{note.label}</strong>
            <p>{note.detail}</p>
          </div>
        ))}
      </div>
      <p className="fb-caveat">{props.honestyLine}</p>
    </section>
  ),
});

const HandoffCard = defineComponent({
  name: "HandoffCard",
  description: "The next useful action, usually a built-in OpenURL handoff into the real Jejak comparison surface.",
  props: z.object({
    title: z.string().min(4).max(48),
    body: z.string().min(10).max(150),
    primaryLabel: z.string().min(2).max(32),
    primary: action().describe("Usually @OpenUrl(poolUrl), using the exact poolUrl supplied."),
    secondaryLabel: z.string().min(2).max(32).optional(),
    secondary: action().optional().describe("Optional second action, usually @OpenUrl('/atlas')."),
  }),
  component: ({ props }) => {
    const triggerAction = useTriggerAction();
    return (
      <section className="fb-handoff">
        <div>
          <span>next move</span>
          <h2>{props.title}</h2>
          <p>{props.body}</p>
        </div>
        <div className="fb-handoff-actions">
          <button type="button" onClick={() => triggerAction(props.primaryLabel, undefined, props.primary)}>
            {props.primaryLabel}
          </button>
          {props.secondary && props.secondaryLabel ? (
            <button type="button" className="fb-secondary" onClick={() => triggerAction(props.secondaryLabel, undefined, props.secondary)}>
              {props.secondaryLabel}
            </button>
          ) : null}
        </div>
      </section>
    );
  },
});

const sectionOrder = {
  money: ["route", "money", "challenge", "evidence"],
  route: ["money", "route", "challenge", "evidence"],
  guess: ["route", "challenge", "money", "evidence"],
  evidence: ["money", "evidence", "route", "challenge"],
};

const FieldBrief = defineComponent({
  name: "FieldBrief",
  description: "Root component for the Jejak field brief. Composes the scan verdict, route, receipt, guess challenge, evidence ledger and handoff into one generated shopping interface.",
  props: z.object({
    hero: ScanHero.ref,
    route: RouteStrip.ref,
    money: MoneyReceipt.ref,
    challenge: GuessChallenge.ref,
    evidence: EvidenceLedger.ref,
    handoff: HandoffCard.ref,
    emphasis: z.enum(["money", "route", "guess", "evidence"]).describe("Which evidence should visually lead after the hero."),
  }),
  component: ({ props }) => {
    const renderNode = useRenderNode();
    const triggerAction = useTriggerAction();
    const reveal = useContext(FeaturedReveal);
    const sections = {
      route: <div key="route">{renderNode(props.route)}</div>,
      money: <div key="money">{renderNode(props.money)}</div>,
      challenge: <div key="challenge">{renderNode(props.challenge)}</div>,
      evidence: <div key="evidence">{renderNode(props.evidence)}</div>,
    };
    const order = sectionOrder[props.emphasis] || sectionOrder.money;

    // Featured: one consistent tree — the same safe hero and compact route
    // sit above the challenge before the reveal and the estimate after it.
    // No generated free text reaches the DOM pre-reveal.
    if (reveal) {
      const facts = reveal.facts ?? {};
      const challengeProps = /** @type {any} */ (props.challenge?.props) ?? {};
      const items = props.emphasis === "evidence" ? ["evidence", "money"] : ["money", "evidence"];
      return (
        <article className="fb-brief fb-featured">
          <header className="fb-hero fb-hero-compact">
            <span className="fb-kicker">field brief / OpenUI</span>
            <h1>{facts.productName ?? "Field brief"}</h1>
            <span className="fb-hero-price">
              {facts.priceLabel} <em>{facts.confidenceLabel}</em>
            </span>
          </header>
          {facts.routeStages?.length ? (
            <section className="fb-route-compact" aria-label="What I can trace">
              <div className="fb-route-line">
                {facts.routeStages.map((stage, index) => (
                  <Fragment key={`${stage.code}-${index}`}>
                    {index > 0 && (
                      <svg className="fb-route-arc" viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true">
                        <path d="M2 30 Q60 -4 118 30" fill="none" stroke="var(--j-ink)" strokeWidth="1.4" strokeDasharray="4 5" />
                      </svg>
                    )}
                    <div className={`fb-seal fb-basis-${stage.basis}`} style={{ animationDelay: `${index * 140}ms` }}>
                      <span className="fb-seal-code" aria-hidden="true">{stage.code || "?"}</span>
                      <span className="fb-seal-label">{stage.code === "GB" ? "UK listing" : `${stage.label} · ${stage.country}`}</span>
                      <span className="fb-seal-note">{stage.basis === "confirmed" ? "confirmed" : `${stage.basis.replaceAll("_", " ")} — not verified`}</span>
                    </div>
                  </Fragment>
                ))}
              </div>
              <details className="fb-source-notes">
                <summary>Sources and their limits</summary>
                <p>
                  <a href={featuredDungarees.url} target="_blank" rel="noreferrer">Brand listing</a> — a selling page, not evidence about this pair.
                  {" "}
                  <a href={featuredDungarees.suppliersUrl} target="_blank" rel="noreferrer">Supplier list</a> — names factories, doesn't tie this garment to one.
                </p>
              </details>
              <p className="fb-caveat">Dashed marks are inferred, not read from a label — no verified shipment or factory.</p>
            </section>
          ) : null}
          {!reveal.revealed ? (
            <section className="fb-guess-slot">
              <GuessChallengeView
                hideReveal
                props={{
                  prompt: `In an illustrative ${facts.priceLabel ?? "£59"} clothing split, what share might go to factory labour?`,
                  initialPct: Number(challengeProps.initialPct ?? 10),
                  actualPct: Number(challengeProps.actualPct ?? facts.labourActualPct ?? 0),
                  lockLabel: "Lock my guess",
                  revealLabel: "",
                  lock: challengeProps.lock,
                }}
              />
              <button type="button" className="fb-secondary fb-skip" onClick={reveal.skip}>
                Skip and reveal the estimate
              </button>
            </section>
          ) : (
            <FeaturedRevealBanner reveal={reveal} />
          )}
          {reveal.revealed ? (
            <>
              {reveal.comparison}
              <div className="fb-handoff-actions fb-cta-early">
                <button type="button" onClick={() => triggerAction("Compare cost per wear", undefined, props.handoff?.props?.primary)}>
                  Compare cost per wear
                </button>
              </div>
              {items.map((key) => sections[key])}
            </>
          ) : null}
        </article>
      );
    }

    return (
      <article className="fb-brief">
        {renderNode(props.hero)}
        {order.map((key) => sections[key])}
        {renderNode(props.handoff)}
      </article>
    );
  },
});

export const fieldBriefLibrary = createLibrary({
  root: "FieldBrief",
  components: [FieldBrief, ScanHero, RouteStrip, MoneyReceipt, GuessChallenge, EvidenceLedger, HandoffCard],
  actions: [lockGuessAction],
  componentGroups: [
    {
      name: "Field brief",
      components: ["FieldBrief", "ScanHero", "RouteStrip", "MoneyReceipt", "GuessChallenge", "EvidenceLedger", "HandoffCard"],
      notes: [
        "Use exactly one FieldBrief root and all six child components.",
        "The route and cost arrays carry facts; copy them exactly from the normalized facts.",
        "Never claim worker wages, certifications or factory conditions that were not supplied.",
      ],
    },
  ],
});
