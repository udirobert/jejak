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

// Small helper shared by the comparison rows: title-matched offers and sales.
function compRowLabel(row) {
  const label = row.kind === "ask" ? "Asking" : row.kind === "undated" ? "Undated sale (review only)" : "Sold";
  const post = row.shipping == null ? " · postage unknown" : row.shipping === 0 ? " · free delivery" : ` · postage ${deskMoney(row.shipping, row.currency)}`;
  return label + post;
}

function BuyDecision({ desk }) {
  const s = desk.scenario;
  const cost = desk.cost;
  const cur = desk.currency;
  const piece = desk.piece;
  const d = wearDecision(s);
  const clipId = useId().replace(/[:]/g, "");
  // The flip moment: when the cheaper side changes under a drag, the stamp
  // re-thuds (CSS) and we add the success haptic + clink. First render and
  // tie transitions never fire it — only a real change of winner.
  const prevCheaper = useRef(undefined);
  useEffect(() => {
    const cur = d?.cheaper ?? null;
    const prev = prevCheaper.current;
    prevCheaper.current = cur;
    if (prev === undefined || prev === cur) return;
    if (cur === "tie" || prev === "tie" || cur == null || prev == null) return;
    successHaptic();
    coinClink();
  }, [d?.cheaper]);

  const setWears = (wears) =>
    desk.updateScenario({ wears, frequency: null, years: null, ...(s.occasion === "One event" && wears > 1 ? { occasion: null } : {}) });
  const setAltWears = (alternativeWears) => desk.updateScenario({ alternativeWears });

  const rate = s.alternativeWears ? s.alternativeCost / s.alternativeWears : null;
  const hasChart = cost?.adjusted != null && cost.adjusted > 0;
  const surplus = cost?.adjusted != null && cost.adjusted <= 0;
  const deliveryKnown = s.shipping != null && cost?.delivered != null;
  const altCostText = deskMoney(s.alternativeCost, cur);
  const wearWord = (n) => (n === 1 ? "wear" : "wears");

  const trialPrice = d && s.shipping != null ? d.ceiling - s.shipping : null;
  const canTryDelivered = d && d.cheaper === "alternative" && trialPrice >= 1 && trialPrice <= 999999999;

  const openNumbers = (focusId) => {
    const el = document.getElementById("bd-numbers");
    if (el && !el.open) el.open = true;
    if (focusId) document.getElementById(focusId)?.focus();
  };

  // One-line verdict states — headline stays under six words.
  let head = null;
  let support = null;
  if (!deliveryKnown) {
    head = <>Add <em>delivery</em> to compare</>;
  } else if (surplus) {
    head = <><em>Resale</em> covers the cost</>;
    support = "On your resale guess, not a forecast.";
  } else if (d?.cheaper === "alternative") {
    head = <>Worth it after <em>{d.threshold.toLocaleString("en-GB")} {wearWord(d.threshold)}</em></>;
    support = `At ${s.wears} ${wearWord(s.wears)}, a ${altCostText} alternative costs less per wear.`;
  } else if (d?.cheaper === "piece") {
    head = <>Worth it at <em>{s.wears} {wearWord(s.wears)}</em></>;
    support = `It matches or beats a ${altCostText} alternative from ${d.threshold.toLocaleString("en-GB")} ${wearWord(d.threshold)} on.`;
  } else if (d?.cheaper === "tie") {
    head = <>Dead even at <em>{s.wears} {wearWord(s.wears)}</em></>;
    support = "One more wear and this one wins.";
  }

  return (
    <div className="fd-decision">
      <div className="bd-answer" role="status" aria-atomic="true">
        <p className="bd-headline">{head}</p>
        {support && <p className="bd-support">{support}</p>}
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
        {desk.compareOffer && (
          <button type="button" className="bd-underbtn"
            onClick={() => desk.updateScenario({ price: desk.compareOffer.price, shipping: desk.compareOffer.shipping, offerId: desk.compareOffer.id, stage: 1 })}>
            Same item, {deskMoney(desk.compareOffer.gap, cur)} less
          </button>
        )}
      </div>

      {hasChart ? (
        <WearChart s={s} cost={cost} d={d} rate={rate} cur={cur} clipId={clipId}
          altCostText={altCostText} altEdited={desk.altEdited}
          onAltEdit={() => openNumbers("bd-altcost")} />
      ) : surplus ? (
        <p className="mk-note" role="status">
          {cost.adjusted === 0
            ? "Assumed resale covers delivery and price. No per-wear curve."
            : "Cost after resale is negative — a hypothetical surplus, not predicted proceeds. No per-wear chart."}
        </p>
      ) : null}

      <div className="bd-wears">
        <Slider label={<>I&apos;d wear it <strong>{s.wears} {s.wears === 1 ? "time" : "times"}</strong></>}
          min={1} max={200} value={s.wears} onChange={setWears} tickStep={10} />
      </div>

      {desk.seal}

      <div className="bd-quiet">
        <WatchButton item={{ key: `desk:${piece.id || piece.slug || piece.name}`, name: piece.name, priceMinor: s.price, currency: cur, url: piece.url }} />
        {piece.url && (
          <a href={piece.url} target="_blank" rel="noreferrer" className="fd-chip fd-link">Listing ↗</a>
        )}
      </div>

      <details className="bd-disc" id="bd-numbers">
        <summary>Change the numbers</summary>
        <div className="bd-disc-body">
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
          <CostField label="Resale after fees" minorValue={s.netResale} allowZero
            onCommit={(v) => desk.updateScenario({ netResale: v })}
            note="Your guess, not a forecast." />
          {!desk.listRows?.length && (
            <p className="bd-gapline">
              I found no second-hand comparisons, so resale starts at zero.{" "}
              <button type="button" className="bd-underbtn" onClick={desk.openImport}>Add some</button>
            </p>
          )}
          <CostField label="Alternative total" minorValue={s.alternativeCost} allowZero={false} inputId="bd-altcost"
            onCommit={(v) => desk.updateScenario({ alternativeCost: v })} />
          <Slider label={`Alternative wears · ${s.alternativeWears}`} min={1} max={200} value={s.alternativeWears}
            onChange={setAltWears} tickStep={10} />
          {canTryDelivered && (
            <button type="button" className="fd-chip fd-try"
              onClick={() => desk.updateScenario({ price: trialPrice, offerId: null })}>
              At {deskMoney(d.ceiling, cur)} delivered it wins today — try it
            </button>
          )}
          {desk.hasOverrides && (
            <button type="button" className="mk-reset" onClick={desk.resetScenario}>Reset</button>
          )}
          {desk.featured && (
            <p className="bd-terms">
              Lucy &amp; Yak listed {deskMoney(piece.price, cur)} + {deskMoney(piece.shipping, cur)}{" "}
              <a href={piece.deliveryUrl} target="_blank" rel="noreferrer">UK standard</a> for this{" "}
              <a href={piece.url} target="_blank" rel="noreferrer">order</a>, checked {piece.checked}.
              {" "}Independent example, not a live quote.{" "}
              <a href={piece.returnUrl} target="_blank" rel="noreferrer">Re:Yak</a> offers a £25 voucher for
              eligible UK returns, not deducted.{" "}
              <a href={piece.returnsPolicyUrl} target="_blank" rel="noreferrer">Return charges</a> apply.
            </p>
          )}
        </div>
      </details>
    </div>
  );
}

// Disclosure 7 — all comparison evidence folded into one ruled row: the
// rendered instrument parts, the merged use/manage row list, the caveats.
function ComparisonsDisclosure({ parts, render }) {
  const desk = useDesk();
  const cur = desk.currency;
  const n = desk.askRows.length + desk.soldRows.length;
  const delivered = desk.askRows.filter((r) => r.shipping != null).map((r) => ({ ...r, price: r.price + r.shipping }));
  const dBench = benchmark(delivered, "ask", cur);
  const med = dBench.median != null ? ` · median ${deskMoney(dBench.median, cur)} delivered` : "";
  const rows = (desk.listRows || []).filter((row) => row.title.toLowerCase().includes(desk.rowQuery.trim().toLowerCase()));
  const usable = new Set(desk.askRows.filter((r) => r.currency === cur).map((r) => r.id));
  const summary = n === 0 ? "Comparisons · none included" : `${n} comparison${n === 1 ? "" : "s"}${med}`;
  return (
    <details className="bd-disc bd-comps mk-part">
      <summary>{summary}</summary>
      <div className="bd-disc-body">
        <div className="mk-sheet">
          {parts.map((part, i) => <div key={i} className="mk-part">{render(part)}</div>)}
        </div>
        {usable.size > 0 && (
          <p className="mk-note">Pick an offer to use its figures.</p>
        )}
        <input
          type="search"
          value={desk.rowQuery}
          onChange={(e) => desk.setRowQuery(e.target.value)}
          placeholder="Filter by style code or title"
          aria-label="Filter comparison rows by style code or title"
          className="bd-row-filter"
        />
        <ul className="mk-offer-list">
          {rows.map((row) => (
            <li key={row.id} className="mk-offer">
              {!row.synthetic && (
                <input id={`row-${row.id}`} type="checkbox" checked={!desk.excludedIds.has(row.id)}
                  onChange={() => desk.toggleRow(row.id)} className="bd-row-check"
                  aria-label={`Include ${row.title}`} />
              )}
              <label htmlFor={`row-${row.id}`} className="mk-offer-title">
                {row.title}
                {row.url && <> · <a href={row.url} target="_blank" rel="noopener noreferrer" className="mk-offer-link" onClick={(e) => e.stopPropagation()}>listing</a></>}
                <span className="bd-row-meta">
                  {compRowLabel(row)}{row.date ? ` · ${row.date}` : ""}{row.condition ? ` · ${row.condition}` : ""}{row.merchant ? ` · ${row.merchant}` : ""}
                  {row.synthetic ? " · illustrative" : ""}
                </span>
              </label>
              <span className="mk-offer-nums">
                <b>{deskMoney(row.price, row.currency)}</b>
                {" + "}{row.shipping == null ? "postage?" : deskMoney(row.shipping, row.currency)}
                {" = "}<b>{row.shipping == null ? "—" : deskMoney(row.price + row.shipping, row.currency)}</b>
              </span>
              {usable.has(row.id) && (
                <button type="button" aria-pressed={desk.scenario.offerId === row.id}
                  aria-label={`Use this offer, ${deskMoney(row.price, row.currency)}${row.shipping == null ? " plus unknown postage" : ` delivered ${deskMoney(row.price + row.shipping, row.currency)}`}`}
                  onClick={() => desk.updateScenario({ price: row.price, shipping: row.shipping ?? null, offerId: row.id, stage: 1 })}
                  className="mk-offer-pick">
                  use
                </button>
              )}
            </li>
          ))}
        </ul>
        {desk.piece?.source === "snapshot" && (
          <p className="bd-caveat">
            New, title-matched offers via Monid / eBay UK. Availability and authenticity not verified. Delivery may vary.
          </p>
        )}
        {desk.reviewCount > 0 && (
          <p className="bd-caveat bd-caveat-stamp">
            {desk.reviewCount} undated sale record{desk.reviewCount === 1 ? "" : "s"} kept for reference — they cannot affect medians, history or resale assumptions.
          </p>
        )}
        {desk.importedRows.some((r) => r.synthetic) && (
          <p className="bd-caveat">Illustrative rows are marked as such — not real listings or sales.</p>
        )}
      </div>
    </details>
  );
}

// Cost-per-wear curve on ruled paper: the piece's falling line against the
// alternative's flat rate, break-even marked at the first matching wear.
function WearChart({ s, cost, d, rate, cur, clipId, altCostText, altEdited, onAltEdit }) {
  const maxY = Math.max(rate, cost.adjusted / s.wears) * 1.55;
  const x = (n) => 44 + (340 * (n - 1)) / 199;
  const y = (v) => 108 - (90 * v) / maxY;
  const points = Array.from({ length: 200 }, (_, i) => `${x(i + 1)},${y(cost.adjusted / (i + 1))}`).join(" ");
  const curDot = { cx: x(s.wears), cy: y(cost.adjusted / s.wears) };
  const gbp = (v) => `£${(v / 100).toFixed(v >= 10000 ? 0 : 2)}`;
  const flagX = Math.min(Math.max(x(d.threshold), 58), 370);
  return (
    <figure className="fd-chart">
      <svg viewBox="0 0 400 134" role="img"
        aria-label={`Cost per wear: this piece matches or beats the alternative at ${d.threshold} wears`}>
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
          <line x1="44" x2="384" y1={y(rate)} y2={y(rate)} className="fd-alt" />
          {d.threshold <= 200 && (
            <line x1={x(d.threshold)} x2={x(d.threshold)} y1="16" y2="110" className="fd-threshold" />
          )}
          <circle cx={curDot.cx} cy={curDot.cy} r="4" className="fd-dot" />
        </g>
        {d.threshold <= 200 && (
          <g className="fd-flag" transform={`translate(${flagX} 12)`}>
            <path d="M0 0 h-24 v-11 h24 Z" className="fd-flag-paper" />
            <text x="-12" y="-2.5" textAnchor="middle" className="fd-axis fd-flag-num">{d.threshold}</text>
          </g>
        )}
      </svg>
      <figcaption className="fd-legend">
        <span className="fd-legend-entry">
          <i className="fd-key fd-key-piece" /> this one{" "}
          <span className="bd-fig"><AnimatedFigure value={cost.perWear} format={(v) => `${deskMoney(Math.round(v), cur)}/wear`} /></span>
          {d.cheaper === "piece" ? <span className="fd-stamp">Lower</span> : null}
        </span>
        <span className="fd-legend-entry">
          <i className="fd-key fd-key-alt" /> {altCostText} alternative{" "}
          <span className="bd-fig"><AnimatedFigure value={rate == null ? null : Math.round(rate)} format={(v) => `${deskMoney(Math.round(v), cur)}/wear`} /></span>
          {d.cheaper === "alternative" ? <span className="fd-stamp">Lower</span> : null}
          <button type="button" className="bd-alt-edit" onClick={onAltEdit}>
            {altEdited ? "change" : "my example · change"}
          </button>
        </span>
      </figcaption>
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
      const rest = props.parts.filter((p) => p?.typeName !== "TrueCost" && p?.typeName !== "EvidenceGap");
      return (
        <div className="mk-sheet">
          {tc.map((part) => <div key="tc" className="mk-part">{render(part)}</div>)}
          {(rest.length > 0 || (desk.listRows || []).length > 0) && <ComparisonsDisclosure key="comps" parts={rest} render={render} />}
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
