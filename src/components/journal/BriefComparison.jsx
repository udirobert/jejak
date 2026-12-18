import React from "react";
import { useApp } from "@/lib/AppContext";
import { featuredDungarees as item } from "@/data/featuredDungarees";
import { defaultScenario, trueCost, wearDecision } from "@/lib/priceDesk";
import { formatMoney } from "@/lib/money";
import PairComparison from "./PairComparison";
import "./featured-lenses.css";

const money = (pence) => formatMoney(pence / 100, item.currency);
const wearsLabel = (n) => `${n} ${n === 1 ? "wear" : "wears"}`;

// Host-slot component for the curated field-brief reveal: after the guess is
// revealed, dragging a stamped alternative is the natural next step. All maths
// reuses the shared Buy scenario, so nothing here asserts market data.
export default function BriefComparison() {
  const { featuredBuy } = useApp();
  const s = { ...defaultScenario(item, null), ...featuredBuy };
  const cost = trueCost(s);
  const decision = cost?.adjusted != null && cost.adjusted >= 0 ? wearDecision(s) : null;
  return (
    <section
      className="mt-6 rounded-sm border border-journal-rule bg-journal-paper px-4 py-4 sm:px-5"
      aria-label="My price comparison"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-journal-rule/60 pb-3">
        <div>
          <p className="font-plexmono text-[11px] uppercase tracking-[0.18em] text-journal-ink/55">My estimates</p>
          <h3 className="font-serif-display mt-1 text-[22px] leading-tight text-journal-ink">What if I buy a different pair?</h3>
        </div>
        <PairComparison />
      </div>
      <div className="pt-3 text-[14px] leading-relaxed text-journal-ink/85" aria-live="polite" aria-atomic="true">
        {decision ? (
          <p>
            <strong>This pair</strong> · {money(cost.perWear)}/wear · {wearsLabel(s.wears)}.{" "}
            <strong>Alternative</strong> · {money(s.alternativeCost)} over {wearsLabel(s.alternativeWears)} · {money(decision.alternativePerWear)}/wear.{" "}
            <span className="font-serif-display italic text-[#b34429]">This pair matches or beats it at {wearsLabel(decision.threshold)}.</span>
          </p>
        ) : (
          <p>Check delivery and resale assumptions on the Price Desk before comparing.</p>
        )}
        <p className="mt-1 text-[12px] text-journal-ink/55">The alternative total is my own estimate, not a market check.</p>
      </div>
    </section>
  );
}
