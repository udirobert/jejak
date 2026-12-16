import { useState } from "react";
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
import "./openui.css";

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
    <div className={`fb-stage fb-stage-${stage.confidence}`}>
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
    const ordered = [...props.lines].sort((a, b) => b.pct - a.pct);
    return (
      <section className="fb-panel fb-receipt">
        <div className="fb-panel-head">
          <span>money</span>
          <h2>{props.title}</h2>
        </div>
        <div className="fb-receipt-lines">
          {ordered.map((line) => (
            <div className={`fb-cost-line fb-cost-${line.key}`} key={line.key}>
              <div className="fb-cost-label">
                <strong>{line.label}</strong>
                <span>{line.confidence}</span>
              </div>
              <div className="fb-cost-bar" aria-hidden="true">
                <i style={{ width: `${Math.max(4, line.pct)}%` }} />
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
  component: ({ props }) => {
    const triggerAction = useTriggerAction();
    const setFieldValue = useSetFieldValue();
    const [guess, setGuess] = useState(Math.round(props.initialPct));
    const [locked, setLocked] = useState(false);

    const changeGuess = (event) => {
      const next = Number(event.target.value);
      setGuess(next);
      setLocked(false);
      setFieldValue("jejakGuess", "GuessChallenge", "pct", next, false);
    };

    const lockGuess = () => {
      setFieldValue("jejakGuess", "GuessChallenge", "pct", guess, false);
      setLocked(true);
      triggerAction(props.lockLabel, "jejakGuess", props.lock);
    };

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
          />
          <strong>{guess}%</strong>
        </div>
        <button className="fb-lock-button" type="button" onClick={lockGuess}>
          {locked ? "Locked" : props.lockLabel}
        </button>
        {locked ? (
          <div className="fb-reveal">
            <span>estimate</span>
            <strong>{props.actualPct}%</strong>
            <p>{props.revealLabel}</p>
          </div>
        ) : null}
      </section>
    );
  },
});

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
    const sections = {
      route: <div key="route">{renderNode(props.route)}</div>,
      money: <div key="money">{renderNode(props.money)}</div>,
      challenge: <div key="challenge">{renderNode(props.challenge)}</div>,
      evidence: <div key="evidence">{renderNode(props.evidence)}</div>,
    };
    const order = sectionOrder[props.emphasis] || sectionOrder.money;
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
