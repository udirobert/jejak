import React, { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { coinClink, successHaptic } from "@/lib/haptics";
import { useSliderTick } from "@/hooks/useSliderTick";
import AnimatedFigure from "@/components/journal/AnimatedFigure";
import WatchButton from "@/components/journal/WatchButton";
import {
  createLibrary,
  defineComponent,
  useRenderNode,
} from "@openuidev/react-lang";
import { z } from "zod/v4";
import { createParser } from "@openuidev/lang-core";
import { formatMoney } from "@/lib/money";
import { benchmark, minor, wearDecision } from "@/lib/priceDesk";
import { nextPrompt } from "@/lib/nextPrompt";
import { GARMENT_TYPES, LIFE_SOURCE_URL, WEAR_RHYTHMS, garmentType, needsLeatherCare, typicalLife } from "@/lib/garmentLife";
import { lifeSupport, wearMoney, wearWord } from "@/lib/wearCopy";
import { motion, useReducedMotion } from "framer-motion";
import "./market.css";

// The desk's shared state — values never travel through OpenUI props, they
// resolve in the host so the model can only pick and order instruments.
export const DeskContext = createContext(null);

export function useDesk() {
  return useContext(DeskContext);
}

// Integer minor units print without decimals; fractional get exactly two.
export function deskMoney(minorUnits, currency) {
  const amount = minorUnits / 100;
  return formatMoney(amount, currency, { minDigits: Number.isInteger(amount) ? 0 : 2, maxDigits: 2 });
}

function signed(minorUnits, currency) {
  return `${minorUnits < 0 ? "−" : "+"}${deskMoney(Math.abs(minorUnits), currency)}`;
}

// Hand-inked full-width ruler: dots on the line unless tied, a vermilion
// marker for the price under review, and the median tick when a benchmark
// exists.
function Rail({ kind }) {
  const desk = useDesk();
  if (!desk) return null;
  const rows = kind === "ask" ? desk.askRows : desk.soldRows;
  const bench = kind === "ask" ? desk.bench.ask : desk.bench.sold;
  const label = kind === "ask" ? "asking prices" : "completed sales";
  if (!rows.length) {
    return (
      <section className="mk-panel">
        <div className="mk-panel-head"><span>{kind}</span><h2>No {label} yet</h2></div>
        <p className="mk-note">Import listings to draw this rail.</p>
      </section>
    );
  }
  const values = rows.map((r) => r.price);
  const lo = Math.min(...values, desk.markedPrice);
  const hi = Math.max(...values, desk.markedPrice);
  const span = Math.max(hi - lo, 1);
  const pct = (v) => ((v - lo) / span) * 100;
  // ties (same price) stack above and below the line instead of overlapping
  const counts = new Map();
  for (const r of rows) counts.set(r.price, (counts.get(r.price) || 0) + 1);
  const seen = new Map();
  const diff = desk.markedPrice - (bench.median ?? desk.markedPrice);
  return (
    <section className="mk-panel mk-rail">
      <div className="mk-panel-head">
        <span>{kind === "ask" ? "asking rail" : "sold rail"}</span>
        <h2>{rows.length} {label}</h2>
      </div>
      <p className="mk-note">Item prices only, without delivery.</p>
      <div className="mk-ruler" role="img"
        aria-label={`${label}: ${deskMoney(lo, desk.currency)} to ${deskMoney(hi, desk.currency)}`}>
        <div className="mk-ruler-line" />
        {bench.median != null && (
          <div className="mk-ruler-med" style={{ left: `${pct(bench.median)}%` }}>
            <i />
            <em>median {deskMoney(bench.median, desk.currency)}</em>
          </div>
        )}
        {rows.map((row) => {
          const n = counts.get(row.price);
          const idx = seen.get(row.price) || 0;
          seen.set(row.price, idx + 1);
          const off = n > 1 ? (idx % 2 === 0 ? "mk-up" : "mk-down") : "";
          return (
            <span key={row.id} className={`mk-ruler-dot ${off}`} style={{ left: `${pct(row.price)}%` }}>
              <span className="sr-only">{row.title || row.id} · {deskMoney(row.price, desk.currency)}</span>
            </span>
          );
        })}
        <div className="mk-ruler-mark" style={{ left: `${pct(desk.markedPrice)}%` }}>
          <i />
          <em>{deskMoney(desk.markedPrice, desk.currency)}</em>
        </div>
      </div>
      <div className="mk-rail-labels">
        <span>{deskMoney(lo, desk.currency)}</span>
        <span>{deskMoney(hi, desk.currency)}</span>
      </div>
      {bench.median != null ? (
        <p className="mk-verdict">
          <strong className="mk-accent">{diff === 0 ? "At" : `${deskMoney(Math.abs(diff), desk.currency)} ${diff > 0 ? "above" : "below"}`}</strong>{" "}
          the {kind} median
          <span className="mk-verdict-sub"> · {bench.count} comparable{bench.count === 1 ? "" : "s"}, {deskMoney(bench.low, desk.currency)}–{deskMoney(bench.high, desk.currency)}</span>
        </p>
      ) : (
        <p className="mk-verdict">
          <strong className="mk-accent">{deskMoney(desk.markedPrice, desk.currency)}</strong> under review
          <span className="mk-verdict-sub"> · fewer than 3 {kind} rows — read them individually, no median</span>
        </p>
      )}
    </section>
  );
}

function Slider({ label, min, max, step = 1, value, onChange, tickStep = null }) {
  const tick = useSliderTick(tickStep ?? 10);
  return (
    <label className="mk-field">
      <span>{label}</span>
      <input className="mk-range" type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => {
          const next = Number(e.target.value);
          // Detent ticks only on boundary crossings (docs/consumer-feel.md §4);
          // on iOS this no-ops and the spring figure below carries the feel.
          if (tickStep) tick(next);
          onChange(next);
        }} />
    </label>
  );
}

// (Spring per-wear figures: shared AnimatedFigure, imported above.)

// Resale / stocking assumptions — every control edits the scenario in place.
function Ticket({ kind }) {
  const desk = useDesk();
  if (!desk) return null;
  const s = desk.scenario;
  const d = kind === "resell" ? desk.resell : desk.stock;
  const max = desk.sliderMax;
  if (kind === "resell") {
    return (
      <section className="mk-panel mk-ticket">
        <div className="mk-panel-head"><span>margin ticket</span><h2>If you resold it</h2></div>
        <p className="mk-note">
          {desk.bench.sold.median == null
            ? "No sold benchmark; this sale price is a scenario."
            : desk.saleIsDefault
            ? "Starting from the sold median, not a guaranteed resale price."
            : "Your assumed sale price, not a forecast."}
        </p>
        <Slider label={`Assumed sale price · ${deskMoney(s.salePrice, desk.currency)}`}
          min={1} max={max} value={s.salePrice}
          onChange={(v) => desk.updateScenario({ salePrice: v })} />
        <div className="mk-field-row">
          <Slider label={`Platform fee · ${s.feePct}%`} min={0} max={40} value={s.feePct}
            onChange={(v) => desk.updateScenario({ feePct: v })} />
          <Slider label={`Fixed costs · ${deskMoney(s.overhead, desk.currency)}`} min={0} max={5000} value={s.overhead}
            onChange={(v) => desk.updateScenario({ overhead: v })} />
        </div>
        {d ? (
          <div className="mk-figures">
            <div><span>net proceeds</span><strong>{deskMoney(d.net, desk.currency)}</strong></div>
            <div><span>contribution vs cost</span>
              <strong className={d.contribution < 0 ? "mk-neg" : "mk-pos"}>{signed(d.contribution, desk.currency)}</strong>
            </div>
          </div>
        ) : <p className="mk-note">{desk.missingCost
          ? "Enter your full purchase cost above or set delivery in Buy."
          : "Adjust the assumptions — this scenario cannot be computed."}</p>}
      </section>
    );
  }
  return (
    <section className="mk-panel mk-ticket">
      <div className="mk-panel-head"><span>margin ticket</span><h2>Stocking maths</h2></div>
      <p className="mk-note">What could you pay per unit and still hit the margin? A scenario, not a demand forecast.</p>
      <div className="mk-field-row">
        <Slider label={`Platform fee · ${s.feePct}%`} min={0} max={40} value={s.feePct}
          onChange={(v) => desk.updateScenario({ feePct: v })} />
        <Slider label={`Fixed costs · ${deskMoney(s.overhead, desk.currency)}`} min={0} max={5000} value={s.overhead}
          onChange={(v) => desk.updateScenario({ overhead: v })} />
      </div>
      <div className="mk-field-row">
        <Slider label={`Target margin · ${s.targetPct}%`} min={0} max={90} value={s.targetPct}
          onChange={(v) => desk.updateScenario({ targetPct: v })} />
        <Slider label={`Cost per unit · ${deskMoney(s.cost, desk.currency)}`} min={0} max={max} value={s.cost}
          onChange={(v) => desk.updateScenario({ cost: v })} />
      </div>
      <div className="mk-field-row">
        <Slider label={`Inbound / unit · ${deskMoney(s.inbound, desk.currency)}`} min={0} max={5000} value={s.inbound}
          onChange={(v) => desk.updateScenario({ inbound: v })} />
        <Slider label={`Markdown · ${s.markdownPct}%`} min={0} max={90} value={s.markdownPct}
          onChange={(v) => desk.updateScenario({ markdownPct: v })} />
      </div>
      <p className="mk-note">{`${deskMoney(0, desk.currency)} inbound and 0% markdown are illustrative defaults — not your retail delivery cost.`}</p>
      {d ? (
        <div className="mk-figures">
          <div><span>realised price</span><strong>{deskMoney(d.realised, desk.currency)}</strong></div>
          <div><span>landed cost</span><strong>{deskMoney(d.landed, desk.currency)}</strong></div>
          <div><span>Max supplier price</span>
            <strong>{d.ceiling == null ? "impossible" : deskMoney(d.ceiling, desk.currency)}</strong></div>
          <div><span>contribution</span>
            <strong className={d.contribution < 0 ? "mk-neg" : "mk-pos"}>{signed(d.contribution, desk.currency)}</strong>
          </div>
        </div>
      ) : <p className="mk-note">Adjust the assumptions — this scenario cannot be computed.</p>}
    </section>
  );
}

function StockRunPanel() {
  const desk = useDesk();
  if (!desk) return null;
  const s = desk.scenario;
  const d = desk.stock;
  const brokeEven = d && d.breakEven != null && d.breakEven <= s.units;
  return (
    <section className="mk-panel mk-run">
      <div className="mk-panel-head"><span>stock run</span><h2>The batch</h2></div>
      <div className="mk-field-row">
        <Slider label={`units ordered · ${s.units}`} min={1} max={200} value={s.units}
          onChange={(v) => desk.updateScenario({ units: v, soldUnits: Math.min(s.soldUnits, v) })} />
        <Slider label={`sold so far · ${s.soldUnits}`} min={0} max={s.units} value={s.soldUnits}
          onChange={(v) => desk.updateScenario({ soldUnits: v })} />
      </div>
      {d ? (
        <div className="mk-figures">
          <div><span>outlay</span><strong>{deskMoney(d.outlay, desk.currency)}</strong></div>
          <div><span>cash so far</span>
            <strong className={d.cash < 0 ? "mk-neg" : "mk-pos"}>{signed(d.cash, desk.currency)}</strong></div>
          <div><span>break-even</span>
            <strong>{brokeEven ? `${d.breakEven} sold` : "Cannot break even on this batch"}</strong></div>
          <div><span>remaining</span><strong>{d.remaining} units</strong></div>
        </div>
      ) : <p className="mk-note">This run cannot be computed — check the assumptions.</p>}
    </section>
  );
}

function BasketPanel() {
  const desk = useDesk();
  if (!desk) return null;
  const mix = desk.mix;
  if (!mix || !mix.brands.length) {
    return (
      <section className="mk-panel">
        <div className="mk-panel-head"><span>basket</span><h2>Basket mix</h2></div>
        <p className="mk-note">Add priced pieces to compare spend across brands.</p>
      </section>
    );
  }
  const max = Math.max(...mix.brands.map((b) => b.spend), 1);
  return (
    <section className="mk-panel mk-basket">
      <div className="mk-panel-head"><span>basket</span><h2>Where this spend sits</h2></div>
      <p className="mk-note">Priced items in this selection, not market demand.</p>
      {mix.brands.map((b) => (
        <div className="mk-basket-row" key={b.label.toLowerCase()}>
          <div className="mk-basket-label">
            <strong className="break-words">{b.label}</strong>
            <span>{b.units} unit{b.units === 1 ? "" : "s"}</span>
          </div>
          <div className="mk-basket-bar" aria-hidden="true"><i style={{ width: `${(b.spend / max) * 100}%` }} /></div>
          <b>{deskMoney(b.spend, desk.currency)}</b>
        </div>
      ))}
      <p className="mk-note">Total {deskMoney(mix.spend, desk.currency)} across {mix.units} unit{mix.units === 1 ? "" : "s"}.</p>
    </section>
  );
}

function GapPanel() {
  const desk = useDesk();
  if (!desk) return null;
  return (
    <section className="mk-panel mk-gap">
      <p className="mk-note">
        {desk.piece?.source === "retail" && !desk.hasRealEvidence
          ? "I found no verified second-hand comparisons for this variant — resale starts at zero."
          : "Nothing to measure this price against yet."}
      </p>
      <button type="button" className="mk-cta" onClick={desk.openImport}>Add comparisons</button>
    </section>
  );
}

// Sold points placed by actual date, not sequence; same-day sales stack
// instead of implying movement between them. No connecting line.
function TrailPanel() {
  const desk = useDesk();
  if (!desk) return null;
  const rows = desk.soldRows;
  if (rows.length < 2) {
    return (
      <section className="mk-panel">
        <div className="mk-panel-head"><span>sale trail</span><h2>Sold history</h2></div>
        <p className="mk-note">At least two dated sales are needed before a trail means anything.</p>
      </section>
    );
  }
  const timed = rows.map((r) => ({ ...r, t: r.date ? Date.parse(r.date) : NaN }));
  const dated = timed.filter((r) => Number.isFinite(r.t));
  const tLo = Math.min(...dated.map((r) => r.t));
  const tHi = Math.max(...dated.map((r) => r.t));
  const tSpan = Math.max(tHi - tLo, 1);
  const pLo = Math.min(...rows.map((r) => r.price));
  const pHi = Math.max(...rows.map((r) => r.price));
  const pSpan = Math.max(pHi - pLo, 1);
  const x = (r) => (Number.isFinite(r.t) ? ((r.t - tLo) / tSpan) * 100 : 50);
  const y = (r) => pHi === pLo ? 50 : ((r.price - pLo) / pSpan) * 100;
  const sameDay = new Map();
  for (const r of dated) sameDay.set(r.date, (sameDay.get(r.date) || 0) + 1);
  const daySeen = new Map();
  return (
    <section className="mk-panel mk-trail">
      <div className="mk-panel-head"><span>sale trail</span><h2>When it sold, for how much</h2></div>
      <div className="mk-trail-plot" role="img"
        aria-label={`Sold prices by date, ${deskMoney(pLo, desk.currency)} to ${deskMoney(pHi, desk.currency)}`}>
        {rows.map((r) => {
          const dup = sameDay.get(r.date) > 1;
          const idx = dup ? (daySeen.get(r.date) || 0) : 0;
          daySeen.set(r.date, (daySeen.get(r.date) || 0) + 1);
          return (
            <span key={r.id}
              title={`${r.date || "undated"} · ${deskMoney(r.price, desk.currency)}`}
              className={`mk-trail-dot${dup && idx % 2 ? " mk-stack" : ""}${r.synthetic ? " mk-syn" : ""}`}
              style={{ left: `${x(r)}%`, bottom: `${y(r)}%` }}>
              <span className="sr-only">{r.date || "undated"} · {deskMoney(r.price, desk.currency)}{r.synthetic ? " · synthetic marker" : ""}</span>
            </span>
          );
        })}
      </div>
      <div className="mk-rail-labels">
        <span>{dated.length ? dated.sort((a, b) => a.t - b.t)[0].date : "earlier"}</span>
        {rows.some((r) => r.synthetic) && <span className="mk-rail-med">synthetic dates</span>}
        <span>{dated.length ? dated.sort((a, b) => a.t - b.t)[dated.length - 1].date : "latest"}</span>
      </div>
      <p className="mk-note">Low {deskMoney(pLo, desk.currency)} · High {deskMoney(pHi, desk.currency)} — points in date order, what sold, not a trend or a volume claim.</p>
    </section>
  );
}

// Decimal minor parser that also accepts an explicit 0 — minor() alone
// returns null for zero, but free delivery is a real answer.
const parseAmount = (text) => {
  const m = minor(text);
  if (m != null) return m;
  return /^0(?:\.0{1,2})?$/.test(String(text).trim()) ? 0 : null;
};

// One editable money line on the receipt. The draft lives locally while
// typing — nothing commits until a valid value is blurred or Enter'd.
function CostField({ label, minorValue, onCommit, allowZero = true, note = null, onClear = null, inputId = null }) {
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState(false);
  const commit = () => {
    if (draft == null) return;
    const text = draft.trim();
    if (text === "") { setDraft(null); setError(false); onClear?.(); return; }
    const v = parseAmount(text);
    if (v == null || (!allowZero && v < 1)) {
      setDraft(null);
      setError(true);
      return;
    }
    setError(false);
    setDraft(null);
    if (v !== minorValue) onCommit(v);
  };
  return (
    <label className={`mk-cost-field${error ? " mk-cost-error" : ""}`}>
      <span className="mk-cost-label">{label}</span>
      <span className="mk-cost-input">
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          value={draft ?? (minorValue == null ? "" : (minorValue / 100).toFixed(2))}
          placeholder={minorValue == null ? "unknown" : ""}
          onChange={(e) => { setDraft(e.target.value); setError(false); }}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
          aria-label={label}
        />
      </span>
      {error && <span className="mk-cost-hint">Invalid amount · kept previous value</span>}
      {note && !error && <span className="mk-cost-hint">{note}</span>}
    </label>
  );
}

// The true-cost instrument IS the buy decision now: one answer, one chart,
// one slider, one act. Every assumption folds into disclosures. All figures
// are user assumptions, never predicted outcomes.
function CostReceipt() {
  const desk = useDesk();
  if (!desk) return null;
  return <BuyDecision desk={desk} />;
}

function BuyDecision({ desk }) {
  const s = desk.scenario;
  const cost = desk.cost;
  const cur = desk.currency;
  const piece = desk.piece;
  const comparing = s.alternativeCost != null && s.alternativeWears != null;
  const d = comparing ? wearDecision(s) : null;
  const clipId = useId().replace(/[:]/g, "");
  const reduce2 = useReducedMotion();
  const life = desk.life ?? typicalLife({ ...piece, garment: s.garment });
  const untouched = !!desk.untouched;

  // The "worn well" moment: crossing the garment's typical life upward fires
  // the stamp haptic + clink once. A winner change while comparing still
  // fires it too. First render and never-changed states stay quiet.
  const pastLife = !!life && !untouched && s.wears >= life.wears;
  const prevMoment = useRef(undefined);
  const moment = pastLife || (d && d.cheaper !== "tie" ? d.cheaper : pastLife);
  useEffect(() => {
    const cur = JSON.stringify([pastLife, d?.cheaper ?? null]);
    const prev = prevMoment.current;
    prevMoment.current = cur;
    if (prev === undefined || prev === cur) return;
    const [prevPast, prevCheaper] = JSON.parse(prev);
    const lifeCrossed = pastLife && !prevPast;
    const winnerChanged = d && prevCheaper != null && prevCheaper !== "tie" && d.cheaper !== "tie" && prevCheaper !== d.cheaper;
    if (lifeCrossed || winnerChanged) {
      successHaptic();
      coinClink();
    }
  }, [pastLife, d?.cheaper]);

  const setWears = (wears) =>
    desk.updateScenario({ wears, frequency: null, years: null, ...(s.occasion === "One event" && wears > 1 ? { occasion: null } : {}) });
  const setAltWears = (alternativeWears) => desk.updateScenario({ alternativeWears });
  const setAlternative = (v) =>
    desk.updateScenario({ alternativeCost: v, ...(s.alternativeWears == null ? { alternativeWears: s.wears } : {}) });
  const removeAlternative = () => {
    desk.updateScenario({ alternativeCost: null, alternativeWears: null });
    setEditor(null);
    rowARef.current?.focus();
  };

  const rate = comparing ? s.alternativeCost / s.alternativeWears : null;
  const hasChart = cost?.adjusted != null && cost.adjusted > 0;
  const surplus = cost?.adjusted != null && cost.adjusted <= 0;
  const deliveryKnown = s.shipping != null && cost?.delivered != null;

  // The two input rows — one editor open at a time, Esc or re-tap closes.
  const [editor, setEditor] = useState(null);
  const rootRef = useRef(null);
  const rowARef = useRef(null);
  const rowBRef = useRef(null);
  const toggleEditor = (which) => setEditor((open) => (open === which ? null : which));
  const openEditor = (which, focusId) => {
    setEditor(which);
    requestAnimationFrame(() => focusId && rootRef.current?.querySelector(`#${focusId}`)?.focus());
  };
  // Esc closes the open editor and returns focus to its row. Capture at
  // document level so nothing mid-tree can swallow the key first.
  useEffect(() => {
    if (!editor) return undefined;
    const onEsc = (e) => {
      if (e.key === "Escape") {
        setEditor(null);
        (editor === "a" ? rowARef : rowBRef).current?.focus();
      }
    };
    document.addEventListener("keydown", onEsc, true);
    return () => document.removeEventListener("keydown", onEsc, true);
  }, [editor]);

  // The prompt slot: quiet until the scenario settles — hidden mid-drag and
  // for ~500ms after the last change, while an editor is open, once sealed.
  const prompt = desk.promptFeed ? nextPrompt(desk.promptFeed) : null;
  const [dragging, setDragging] = useState(false);
  const [lastChange, setLastChange] = useState(0);
  const [promptOn, setPromptOn] = useState(false);
  useEffect(() => {
    if (dragging || editor || desk.sealedNow || !prompt) { setPromptOn(false); return undefined; }
    const wait = Math.max(0, 500 - (Date.now() - lastChange));
    const t = setTimeout(() => setPromptOn(true), wait);
    return () => clearTimeout(t);
  }, [prompt, dragging, editor, desk.sealedNow, lastChange]);
  useEffect(() => {
    if (!dragging) return undefined;
    const up = () => { setDragging(false); setLastChange(Date.now()); };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => { window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
  }, [dragging]);

  const deliveryOutcome = prompt?.id === "delivery" ? wearDecision({ ...s, shipping: prompt.option.cost }) : null;
  const promptMoney = (v) => wearMoney(v, cur);

  // The slot above Seal is only reserved when this piece could ever prompt —
  // stable per piece, so it never opens or closes as the wears slider moves.
  const couldPrompt = comparing || !!desk.promptFeed?.cheaperOffer
    || (cur === "GBP" && !!life?.hire) || needsLeatherCare(piece);

  // Headline = the number, and the life sentence next to it. Never a verdict.
  const supportParts = deliveryKnown && !surplus
    ? lifeSupport({ life, wears: s.wears, totalMinor: cost?.adjusted, currency: cur, untouched })
    : null;
  let head = null;
  if (!deliveryKnown) {
    head = <>Add <em>delivery</em> to see it</>;
  } else if (surplus) {
    head = <><em>Resale</em> covers the cost</>;
  } else if (s.wears === 1) {
    head = <><em>{deskMoney(cost.adjusted, cur)}</em> for one wear</>;
  } else {
    head = (
      <>
        <em>
          <AnimatedFigure value={cost.perWear} format={(v) => wearMoney(Math.round(v), cur)} />
        </em>{" "}
        a wear
      </>
    );
  }

  // Row text — the editable values carry the dotted stamp underline.
  const aDetail = `${cost?.delivered != null ? `${deskMoney(cost.delivered, cur)} delivered` : `${deskMoney(s.price, cur)} sticker`}${s.upkeep > 0 ? `, +${deskMoney(s.upkeep, cur)} upkeep` : ""}${s.netResale > 0 ? `, −${deskMoney(s.netResale, cur)} resale` : ""}`;
  const bDetail = comparing ? `${deskMoney(s.alternativeCost, cur)}, worn ${s.alternativeWears} ${s.alternativeWears === 1 ? "time" : "times"}` : null;

  // Editor A's offer shelf: up to four asks by delivered total, unknown
  // postage last, use gated to the desk currency — same rules as before.
  const offers = (desk.askRows || []).filter((r) => r.currency === cur)
    .slice()
    .sort((a, b) => (a.shipping == null ? Infinity : a.price + a.shipping) - (b.shipping == null ? Infinity : b.price + b.shipping))
    .slice(0, 4);
  const offerDate = offers.find((r) => r.date)?.date;
  const offerDateText = offerDate
    ? new Date(`${offerDate}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : null;

  const watchTarget = d?.cheaper === "alternative" && cost?.delivered != null
    && d.ceiling != null && d.ceiling >= cost.delivered / 3 ? d.ceiling : null;
  const citedRow = s.offerId ? (desk.askRows || []).find((r) => r.id === s.offerId) : null;
  const listingUrl = citedRow?.url || piece.url || null;
  const leather = needsLeatherCare(piece);
  const unknownGarment = !garmentType({ ...piece, garment: s.garment });

  return (
    <div className="fd-decision" ref={rootRef}>
      <div className={`bd-answer${pastLife ? " bd-answer-stamped" : ""}`} role="status" aria-atomic="true">
        <p className="bd-headline">{head}</p>
        {supportParts && (
          <p className="bd-support">
            {supportParts.lead ? `${supportParts.lead} ` : ""}
            {supportParts.pre ? (
              <>
                {supportParts.pre}
                <span className="bd-eu">(<a href={LIFE_SOURCE_URL} target="_blank" rel="noreferrer" className="bd-support-link">EU average</a>)</span>
                {supportParts.post}
              </>
            ) : null}
          </p>
        )}
        {surplus && <p className="bd-support">On your resale guess, not a forecast.</p>}
        {pastLife && (
          <motion.span
            className="bd-wornwell"
            initial={reduce2 ? false : { opacity: 0, scale: 1.3, rotate: -8 }}
            animate={{ opacity: 1, scale: 1, rotate: -4 }}
          >
            Worn well
          </motion.span>
        )}
        {!deliveryKnown && (
          <div className="bd-delivery">
            <CostField label="delivery" minorValue={s.shipping}
              onCommit={(v) => desk.updateScenario({ shipping: v, offerId: null })}
              onClear={() => desk.updateScenario({ shipping: null, offerId: null })}
              note="no postage figure — enter 0 only if it is free" />
            <button type="button" className="mk-cost-free"
              onClick={() => desk.updateScenario({ shipping: 0, offerId: null })}>
              Set free
            </button>
          </div>
        )}
      </div>

      <div className="bd-ask">
        <p className="bd-ask-q">How often would you wear it? <span className="bd-ask-cap">over a year</span></p>
        <div className="bd-chips" role="group" aria-label="Wear rhythm">
          {WEAR_RHYTHMS.map((r) => (
            <button key={r.id} type="button"
              aria-pressed={s.wears === r.wears}
              className={`bd-chip${s.wears === r.wears ? " bd-chip-on" : ""}`}
              onClick={() => setWears(r.wears)}>
              {r.label}
            </button>
          ))}
        </div>
        <div className="bd-wears"
          onPointerDown={() => setDragging(true)}
          onPointerUp={() => { setDragging(false); setLastChange(Date.now()); }}
          onPointerCancel={() => { setDragging(false); setLastChange(Date.now()); }}
          onBlur={() => { setDragging(false); setLastChange(Date.now()); }}
          onChange={() => setLastChange(Date.now())}>
          <Slider label={<>or exactly <strong>{s.wears} {s.wears === 1 ? "time" : "times"}</strong></>}
            min={1} max={200} value={s.wears} onChange={setWears} tickStep={10} />
        </div>
      </div>

      {hasChart && (
        <WearChart s={s} cost={cost} comparing={comparing} rate={rate} life={life} cur={cur} clipId={clipId} />
      )}

      <div className="bd-rows">
        <button type="button" ref={rowARef}
          className={`bd-row${editor === "a" ? " bd-row-open" : ""}${comparing ? "" : " bd-row-compact"}`}
          aria-expanded={editor === "a"} aria-controls="bd-editor-a"
          onClick={() => toggleEditor("a")}>
          {comparing ? (
            <>
              <i className="fd-key fd-key-piece" aria-hidden="true" />
              <span className="bd-row-main">
                <span className="bd-row-name">This one</span>
                <span className="bd-row-val">{aDetail}</span>
              </span>
              <span className="bd-row-fig">
                <span className={`fd-stamp${d?.cheaper === "piece" ? "" : " fd-stamp-hid"}`} aria-hidden={d?.cheaper === "piece" ? undefined : "true"}>Lower</span>
                {cost?.perWear != null
                  ? <AnimatedFigure value={cost.perWear} format={(v) => `${wearMoney(Math.round(v), cur)}/wear`} />
                  : "—"}
              </span>
            </>
          ) : (
            <>
              <span className="bd-row-val">{aDetail}</span>
              <span className="bd-row-change">change</span>
            </>
          )}
        </button>
        {editor === "a" && (
          <div id="bd-editor-a" className="bd-editor">
            <CostField label="Price" minorValue={s.price} allowZero={false} inputId="bd-price"
              onCommit={(v) => desk.updateScenario({ price: v, offerId: null })} />
            <div className="mk-cost-line">
              <CostField label="Delivery" minorValue={s.shipping}
                onCommit={(v) => desk.updateScenario({ shipping: v, offerId: null })}
                onClear={() => desk.updateScenario({ shipping: null, offerId: null })}
                note={s.shipping == null ? "no postage figure — enter 0 only if it is free" : ""} />
              {s.shipping == null && (
                <button type="button" className="mk-cost-free"
                  onClick={() => desk.updateScenario({ shipping: 0, offerId: null })}>
                  Set free
                </button>
              )}
            </div>
            {piece.deliveryOptions?.length && s.offerId == null && s.price < 9900 ? (
              <div className="fd-delivery" role="group" aria-label="Delivery option">
                <span className="fd-ticket">Delivery · under £99 order</span>
                {piece.deliveryOptions.map((o) => (
                  <button key={o.label} type="button" aria-pressed={s.shipping === o.cost}
                    className={`fd-chip${s.shipping === o.cost ? " fd-chip-on" : ""}`}
                    onClick={() => desk.updateScenario({ shipping: o.cost, offerId: null })}>
                    {o.label} {deskMoney(o.cost, cur)}
                  </button>
                ))}
              </div>
            ) : null}
            {desk.featured && (
              <p className="bd-terms">
                Checked {piece.checked}, not a live quote.{" "}
                <a href={piece.deliveryUrl} target="_blank" rel="noreferrer">Delivery</a>
                {" · "}
                <a href={piece.returnsPolicyUrl} target="_blank" rel="noreferrer">Returns</a>
              </p>
            )}
            <CostField label="Upkeep over its life" minorValue={s.upkeep} allowZero inputId="bd-upkeep"
              onCommit={(v) => desk.updateScenario({ upkeep: v })}
              note={leather ? "A professional leather clean is about £30 to £90." : "Cleaning, resoling, repairs."} />
            <CostField label="Resale after fees" minorValue={s.netResale} allowZero inputId="bd-resale"
              onCommit={(v) => desk.updateScenario({ netResale: v })}
              note="Your guess, not a forecast." />
            {desk.bench?.sold?.median != null ? (
              <p className="bd-note">
                Median past sale {deskMoney(desk.bench.sold.median, cur)}
                {(desk.soldRows || []).some((r) => r.synthetic) ? " (illustrative)" : ""}
              </p>
            ) : !(desk.listRows || []).length ? (
              <p className="bd-note">I found no second-hand prices.</p>
            ) : null}
            {unknownGarment && (
              <label className="bd-garment">
                <span className="mk-cost-label">What is it?</span>
                <select
                  value={s.garment || ""}
                  onChange={(e) => desk.updateScenario({ garment: e.target.value || null })}
                  className="bd-garment-sel">
                  <option value="">Choose a type…</option>
                  {Object.entries(GARMENT_TYPES).map(([id, g]) => (
                    <option key={id} value={id}>{g.label}</option>
                  ))}
                </select>
              </label>
            )}
            {offers.length > 0 && (
              <>
                <p className="bd-note bd-note-head">Other offers</p>
                <ul className="bd-offers">
                  {offers.map((row) => (
                    <li key={row.id} className="bd-offer">
                      <span className="bd-offer-figs">
                        {deskMoney(row.price, row.currency)}
                        {" + "}{row.shipping == null ? "postage?" : deskMoney(row.shipping, row.currency)}
                        {" = "}<b>{row.shipping == null ? "—" : deskMoney(row.price + row.shipping, row.currency)}</b>
                      </span>
                      {row.condition && <span className="bd-offer-cond">{row.condition}</span>}
                      {row.url && (
                        <a className="bd-offer-link" href={row.url} target="_blank" rel="noopener noreferrer">listing</a>
                      )}
                      <button type="button" aria-pressed={s.offerId === row.id}
                        aria-label={`Use this offer, ${deskMoney(row.price, row.currency)}${row.shipping == null ? " plus unknown postage" : ` delivered ${deskMoney(row.price + row.shipping, row.currency)}`}`}
                        onClick={() => desk.updateScenario({ price: row.price, shipping: row.shipping ?? null, offerId: row.id, stage: 1 })}
                        className="mk-offer-pick">
                        use
                      </button>
                    </li>
                  ))}
                </ul>
                {offers.some((r) => r.source === "snapshot") ? (
                  <p className="bd-note">
                    Title-matched eBay offers{offerDateText ? `, ${offerDateText}` : ""}. Availability and authenticity not verified.
                  </p>
                ) : offers.some((r) => r.synthetic) ? (
                  <p className="bd-note">Illustrative, not real listings.</p>
                ) : null}
              </>
            )}
            {desk.hasOverrides && (
              <button type="button" className="mk-reset" onClick={desk.resetScenario}>Reset</button>
            )}
          </div>
        )}
        {comparing ? (
          <button type="button" ref={rowBRef}
            className={`bd-row${editor === "b" ? " bd-row-open" : ""}`}
            aria-expanded={editor === "b"} aria-controls="bd-editor-b"
            onClick={() => toggleEditor("b")}>
            <i className="fd-key fd-key-alt" aria-hidden="true" />
            <span className="bd-row-main">
              <span className="bd-row-name">Compared with</span>
              <span className="bd-row-val">{bDetail}</span>
            </span>
            <span className="bd-row-fig">
              <span className={`fd-stamp${d?.cheaper === "alternative" ? "" : " fd-stamp-hid"}`} aria-hidden={d?.cheaper === "alternative" ? undefined : "true"}>Lower</span>
              <AnimatedFigure value={Math.round(rate)} format={(v) => `${wearMoney(Math.round(v), cur)}/wear`} />
            </span>
          </button>
        ) : (
          <button type="button" ref={rowBRef}
            className="bd-compare-link"
            aria-expanded={editor === "b"} aria-controls="bd-editor-b"
            onClick={() => toggleEditor("b")}>
            Compare with something else
          </button>
        )}
        {editor === "b" && (
          <div id="bd-editor-b" className="bd-editor">
            <CostField label="Its total" minorValue={s.alternativeCost} allowZero={false} inputId="bd-altcost"
              onCommit={setAlternative} />
            <Slider label={`Worn ${s.alternativeWears ?? s.wears} ${(s.alternativeWears ?? s.wears) === 1 ? "time" : "times"}`}
              min={1} max={200} value={s.alternativeWears ?? s.wears} onChange={setAltWears} tickStep={10} />
            {comparing && d && (
              <p className="bd-note">Even at {d.threshold.toLocaleString("en-GB")} {wearWord(d.threshold)}.</p>
            )}
            {comparing && (
              <button type="button" className="mk-reset" onClick={removeAlternative}>Remove</button>
            )}
          </div>
        )}
      </div>

      <div className={`bd-prompt${!couldPrompt || editor || desk.sealedNow ? " bd-prompt-off" : ""}`} aria-live="polite">
        <div className={`bd-prompt-in${promptOn && prompt ? " bd-prompt-on" : ""}`}>
          {promptOn && prompt && (
            <>
              <span className="bd-prompt-text">
                {prompt.id === "offer" && `A matching listing is ${promptMoney(prompt.saving)} less.`}
                {prompt.id === "rent" && (prompt.wears === 1 ? "Only wearing it once? Hiring may cost less." : "Only a few wears? Hiring may cost less.")}
                {prompt.id === "upkeep" && `Leather needs care. A clean is ${deskMoney(prompt.low, cur)} to ${deskMoney(prompt.high, cur)}.`}
                {prompt.id === "delivery" && `${prompt.option.label} delivery is ${promptMoney(prompt.saving)} less. ${deliveryOutcome?.cheaper === "tie" ? "That makes it even." : "That's enough to make it the cheaper one."}`}
                {prompt.id === "resale" && `Would you resell it? ${promptMoney(prompt.needed)} back makes it even.`}
              </span>
              {prompt.id === "offer" && (
                <button type="button" className="bd-prompt-act"
                  onClick={() => desk.updateScenario({ price: prompt.offer.price, shipping: prompt.offer.shipping, offerId: prompt.offer.id, stage: 1 })}>
                  Use it
                </button>
              )}
              {prompt.id === "rent" && (
                <a className="bd-prompt-act" href="https://www.moneysavingexpert.com/shopping/designer-clothes-rental/" target="_blank" rel="noreferrer">
                  Compare hire sites ↗
                </a>
              )}
              {prompt.id === "upkeep" && (
                <button type="button" className="bd-prompt-act" onClick={() => openEditor("a", "bd-upkeep")}>
                  Add upkeep
                </button>
              )}
              {prompt.id === "delivery" && (
                <button type="button" className="bd-prompt-act"
                  onClick={() => desk.updateScenario({ shipping: prompt.option.cost, offerId: null })}>
                  Use it
                </button>
              )}
              {prompt.id === "resale" && (
                <button type="button" className="bd-prompt-act" onClick={() => openEditor("a", "bd-resale")}>
                  Add a figure
                </button>
              )}
              <button type="button" className="bd-prompt-x" aria-label="Not now"
                onClick={() => desk.dismissPrompt(prompt.id)}>
                ×
              </button>
            </>
          )}
        </div>
      </div>

      {desk.seal}

      <div className="bd-quiet">
        <WatchButton
          item={{ key: `desk:${piece.id || piece.slug || piece.name}`, name: piece.name, priceMinor: s.price, currency: cur, url: listingUrl, targetMinor: watchTarget }}
          label={watchTarget ? `Watch · wins at ${deskMoney(watchTarget, cur)}` : null} />
        {listingUrl && (
          <a href={listingUrl} target="_blank" rel="noreferrer" className="fd-chip fd-link">Listing ↗</a>
        )}
      </div>
    </div>
  );
}

// Cost-per-wear curve on ruled paper: the piece's falling line against its
// typical life. The dashed marker is typical life, not a break-even — the
// alternative's flat line only appears once the shopper is comparing.
function WearChart({ s, cost, comparing, rate, life, cur, clipId }) {
  const altRate = comparing && rate ? rate : 0;
  const maxY = Math.max(altRate, cost.adjusted / s.wears, life ? cost.adjusted / life.wears : 0) * 1.55;
  const x = (n) => 44 + (340 * (n - 1)) / 199;
  const y = (v) => 108 - (90 * v) / maxY;
  const points = Array.from({ length: 200 }, (_, i) => `${x(i + 1)},${y(cost.adjusted / (i + 1))}`).join(" ");
  const curDot = { cx: x(s.wears), cy: y(cost.adjusted / s.wears) };
  const gbp = (v) => `£${(v / 100).toFixed(v >= 10000 ? 0 : 2)}`;
  const marker = life && life.wears <= 200 ? life.wears : null;
  const flagX = marker ? Math.min(Math.max(x(marker), 58), 370) : 0;
  // Label sits right of the dashed line, up near the top where the falling
  // curve can't reach it; flips left when the marker is near the right edge.
  const labelRight = marker != null && x(marker) + 8 + 46 <= 384;
  return (
    <figure className="fd-chart">
      <svg viewBox="0 0 400 134" role="img"
        aria-label={marker ? `Cost per wear falls with use; ${marker} wears is the typical life` : "Cost per wear falls with use"}>
        <defs>
          <clipPath id={`fd-clip-${clipId}`}>
            <rect x="44" y="14" width="340" height="96" />
          </clipPath>
        </defs>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1="44" x2="384" y1={y(maxY * f)} y2={y(maxY * f)} className="fd-grid" />
            <text x="40" y={y(maxY * f) + 3} className="fd-axis" textAnchor="end">{f === 0 ? "£0" : gbp(maxY * f)}</text>
          </g>
        ))}
        {[0.25, 0.75].map((f) => (
          <line key={f} x1="44" x2="384" y1={y(maxY * f)} y2={y(maxY * f)} className="fd-grid" />
        ))}
        {[1, 50, 100, 150, 200].map((n) => (
          <g key={n}>
            <line x1={x(n)} x2={x(n)} y1="16" y2="110" className="fd-grid fd-grid-v" />
            <text x={x(n)} y="120" className="fd-axis" textAnchor="middle">{n}</text>
          </g>
        ))}
        <g clipPath={`url(#fd-clip-${clipId})`}>
          <polyline points={points} className="fd-curve" fill="none" />
          {comparing && rate != null && (
            <line x1="44" x2="384" y1={y(rate)} y2={y(rate)} className="fd-alt" />
          )}
          {marker && (
            <line x1={x(marker)} x2={x(marker)} y1="16" y2="110" className="fd-threshold" />
          )}
          <circle cx={curDot.cx} cy={curDot.cy} r="4" className="fd-dot" />
        </g>
        {marker && (
          <g className="fd-flag" transform={`translate(${flagX} 12)`}>
            <path d="M0 0 h-24 v-11 h24 Z" className="fd-flag-paper" />
            <text x="-12" y="-2.5" textAnchor="middle" className="fd-axis fd-flag-num">{marker}</text>
            <text
              x={x(marker) - flagX + (labelRight ? 7 : -7)}
              y="22"
              textAnchor={labelRight ? "start" : "end"}
              className="fd-axis fd-flag-label"
            >typical life</text>
          </g>
        )}
      </svg>
    </figure>
  );
}

const PriceRail = defineComponent({
  name: "PriceRail",
  description: "A hand-inked scale of comparable prices — asking or completed sales — with the reviewed price and median marked.",
  props: z.object({ kind: z.enum(["ask", "sold"]) }),
  component: ({ props }) => <Rail kind={props.kind} />,
});

const MarginTicket = defineComponent({
  name: "MarginTicket",
  description: "The die-cut margin ticket: editable resale or stocking assumptions with net proceeds, contribution and ceiling.",
  props: z.object({ kind: z.enum(["resell", "stock"]) }),
  component: ({ props }) => <Ticket kind={props.kind} />,
});

const StockRun = defineComponent({
  name: "StockRun",
  description: "The batch run: editable units ordered and sold, with outlay, cash, break-even and remaining.",
  props: z.object({ batch: z.enum(["batch"]) }),
  component: () => <StockRunPanel />,
});

const BasketMix = defineComponent({
  name: "BasketMix",
  description: "Spend and units per brand across the priced selection — what these items cost, not market demand.",
  props: z.object({ basket: z.enum(["brands"]) }),
  component: () => <BasketPanel />,
});

// The focused wear decision supplies focused nodes via DeskContext; every
// other consumer falls back to the standard panels unchanged.
function GapOrWear() {
  return useDesk()?.wearEvidence ?? <GapPanel />;
}

const EvidenceGap = defineComponent({
  name: "EvidenceGap",
  description: "Honest empty state when there is no listing evidence — with the import action.",
  props: z.object({ gap: z.enum(["listings"]) }),
  component: () => <GapOrWear />,
});

const SaleTrail = defineComponent({
  name: "SaleTrail",
  description: "Dated sold points in date order — the sales history behind the price.",
  props: z.object({ trail: z.enum(["history"]) }),
  component: () => <TrailPanel />,
});

function CostOrWear() {
  return useDesk()?.wearComparison ?? <CostReceipt />;
}

const TrueCost = defineComponent({
  name: "TrueCost",
  description: "Interactive ticket, delivery, net resale and cost per wear. User assumptions, not predicted proceeds.",
  props: z.object({ lens: z.literal("wear") }),
  component: () => <CostOrWear />,
});

const MarketSheet = defineComponent({
  name: "MarketSheet",
  description: "Root of the price desk sheet — composes the selected instruments in order.",
  props: z.object({
    parts: z.array(z.union([
      PriceRail.ref, MarginTicket.ref, StockRun.ref,
      BasketMix.ref, EvidenceGap.ref, SaleTrail.ref, TrueCost.ref,
    ])),
  }),
  component: ({ props }) => {
    const render = useRenderNode();
    const desk = useDesk();
    if (desk?.buyDesk) {
      const tc = props.parts.filter((p) => p?.typeName === "TrueCost");
      return (
        <div className="mk-sheet">
          {tc.map((part) => <div key="tc" className="mk-part">{render(part)}</div>)}
        </div>
      );
    }
    return (
      <div className="mk-sheet">
        {props.parts.map((part, i) => <div key={i} className="mk-part">{render(part)}</div>)}
      </div>
    );
  },
});

export const marketLibrary = createLibrary({
  root: "MarketSheet",
  components: [MarketSheet, PriceRail, MarginTicket, StockRun, BasketMix, EvidenceGap, SaleTrail, TrueCost],
  componentGroups: [
    {
      name: "Price desk",
      components: ["MarketSheet", "PriceRail", "MarginTicket", "StockRun", "BasketMix", "EvidenceGap", "SaleTrail", "TrueCost"],
      notes: [
        "Use exactly one MarketSheet root and order the part calls by usefulness.",
        "Each call takes exactly the literal argument shown; never add numbers or other arguments.",
        "All prices, comparisons and scenario values resolve in the host.",
      ],
    },
  ],
});

let parser = null;
function getParser() {
  if (!parser) parser = createParser(marketLibrary.toJSONSchema());
  return parser;
}

// Parse + inspect a sheet program. Returns { result, errors }.
export function inspectMarketProgram(source) {
  const result = getParser().parse(String(source ?? ""));
  const errors = [];
  if (!result.root) errors.push("no rendered root");
  if (result.meta.incomplete) errors.push("incomplete program");
  for (const error of result.meta.errors) errors.push(`${error.code} ${error.path || ""}: ${error.message}`);
  for (const name of result.meta.unresolved) errors.push(`unresolved reference: ${name}`);
  for (const name of result.meta.orphaned) errors.push(`orphaned statement: ${name}`);
  return { result, errors };
}
