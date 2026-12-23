import { useEffect, useState } from "react";
import { Tag, Truck, Factory } from "lucide-react";
import { useApp } from "@/lib/AppContext";
import { formatMoney } from "@/lib/money";
import { featuredDungarees as item } from "@/data/featuredDungarees";
import { useSliderTick } from "@/hooks/useSliderTick";

const OCCASIONS = ["Everyday", "Work", "Weekends", "One event"];
const FREQUENCIES = [
  { label: "Monthly", perYear: 12 },
  { label: "2× monthly", perYear: 24 },
  { label: "5× monthly", perYear: 60 },
  { label: "Weekly", perYear: 52 },
];
const YEARS = [1, 2];

// How many times might this pair actually get worn? Occasion × frequency ×
// horizon derives an expected-wears estimate; typing or dragging a number
// directly overrides it. The scenario stays in session state only and is
// never sent to the model.
export function WearPlanner() {
  const { featuredBuy, setFeaturedBuy } = useApp();
  const { occasion, frequency, years } = featuredBuy;
  const wears = featuredBuy.wears ?? 20;
  const update = (patch) => setFeaturedBuy((prev) => ({ ...prev, ...patch }));

  const pickOccasion = (o) =>
    update(o === "One event" ? { occasion: o, frequency: null, years: null, wears: 1 } : { occasion: o || null });

  const pickFrequency = (perYear) =>
    update(perYear == null
      ? { frequency: null, years: null }
      : { frequency: perYear, years: years || 1, wears: perYear * (years || 1), occasion: occasion === "One event" ? null : occasion });

  const pickYears = (y) => {
    if (frequency && YEARS.includes(y)) update({ years: y, wears: frequency * y });
  };

  // A direct number overrides the derivation entirely.
  const setWears = (w) =>
    update({ wears: w, frequency: null, years: null, ...(w !== 1 && occasion === "One event" ? { occasion: null } : {}) });

  const tickWears = useSliderTick(10);
  const derived = frequency ? `${frequency} per year × ${years || 1}y` : null;

  return (
    <fieldset className="fjt-planner border border-journal-rule bg-journal-card p-4">
      <legend className="px-1 font-plexmono text-[10px] font-bold uppercase tracking-[0.16em] text-journal-stamp">
        Expected wears · estimate
      </legend>
      <div className="fjt-selects">
        <label className="fjt-select">
          <span>Where?</span>
          <select aria-label="Occasion" value={occasion ?? ""} onChange={(e) => pickOccasion(e.target.value || null)}>
            <option value="">Anywhere</option>
            {OCCASIONS.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </label>
        <label className="fjt-select">
          <span>How often?</span>
          <select aria-label="Frequency" value={frequency ?? ""} onChange={(e) => pickFrequency(e.target.value ? Number(e.target.value) : null)}>
            <option value="">—</option>
            {FREQUENCIES.map((f) => <option key={f.perYear} value={f.perYear}>{f.label}</option>)}
          </select>
        </label>
        <label className="fjt-select">
          <span>For how long?</span>
          <select aria-label="Years" value={years ?? ""} disabled={!frequency} onChange={(e) => pickYears(Number(e.target.value))}>
            <option value="" disabled>—</option>
            {YEARS.map((y) => <option key={y} value={y}>{y} year{y === 1 ? "" : "s"}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <input
          type="range"
          min="1"
          max="200"
          value={wears}
          onChange={(e) => { const v = Number(e.target.value); tickWears(v); setWears(v); }}
          className="fjt-range min-w-[180px] flex-1"
          aria-label="Expected wears, 1 to 200"
        />
        <p className="font-serif-display text-2xl text-journal-ink">
          {wears}
          <span className="ml-2 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
            wears · estimate{derived ? ` (${derived})` : ""}
          </span>
        </p>
      </div>
      <p className="mt-1 font-grotesk text-[11px] text-journal-ink-soft">
        I&rsquo;ll carry this estimate to the Price Desk. Refresh to clear it.
      </p>
    </fieldset>
  );
}

const SOURCES = [
  {
    icon: Tag,
    num: "01",
    headline: `${formatMoney(item.price / 100, item.currency, { minDigits: 0, maxDigits: 2 })} listed`,
    label: "Brand listing",
    caption: "The brand's own selling page",
    url: item.url,
    limit: `A selling page, not evidence about this pair's journey. Material listed as ${item.material} — as described, not verified.`,
  },
  {
    icon: Truck,
    num: "02",
    headline: `${formatMoney(item.deliveryOptions[0].cost / 100, item.currency)} standard`,
    label: "Delivery options",
    caption: "Quoted delivery for this order",
    url: item.deliveryUrl,
    limit: `${item.deliveryOptions.map((d) => `${d.label} ${formatMoney(d.cost / 100, item.currency)}`).join(" · ")} for this under-£99 order. Return costs are separate.`,
  },
  {
    icon: Factory,
    num: "03",
    headline: "Supplier list",
    label: "Supplier list",
    caption: "Factories the brand names for woven clothing",
    url: item.suppliersUrl,
    limit: "A supplier list doesn't tie this garment to a factory.",
  },
];

const GAPS = [
  { label: "Possible assembly · India", detail: "A supplier list suggests a possible route. I have no care label for this pair." },
  { label: "Wages", detail: "No factory payroll — only an illustrative industry split." },
  { label: "Variant-matched completed sales", detail: "None imported — no verified sold price for this variant." },
];

// Pending-state workbench: a print-shop evidence desk. The dated sources land
// as staggered paper slips while the request genuinely runs. No invented
// progress, retries or server stages — just what we know, what's missing and
// real elapsed time.
export default function TraceWorkbench({ pending }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!pending) return;
    const start = performance.now();
    const tick = () => setElapsed((performance.now() - start) / 1000);
    const id = setInterval(tick, 100);
    tick();
    return () => clearInterval(id);
  }, [pending]);

  return (
    <div className="fjt-bench border border-journal-rule bg-journal-paper-deep/30 p-4">
      <div className="flex items-center gap-4">
        <div className="fjt-wave" aria-hidden="true">
          {Array.from({ length: 9 }).map((_, i) => (
            <span key={i} className="fjt-square" style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-4">
            <p role="status" className="fjt-shimmer font-serif-display text-2xl leading-none text-journal-ink">
              Composing field brief…
            </p>
            <p className="shrink-0 font-plexmono text-[12px] tabular-nums text-journal-ink-soft" aria-hidden="true">{elapsed.toFixed(1)}s</p>
          </div>
          <p className="mt-2 border-t border-dashed border-journal-rule pt-1.5 font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">
            On file · checked {item.checked}
          </p>
        </div>
      </div>

      <div className="fjt-slips">
        {SOURCES.map((r, i) => (
          <details key={r.label} className="fjt-slip" style={{ animationDelay: `${i * 110}ms` }}>
            <summary className="fjt-slip-head">
              <r.icon size={15} strokeWidth={1.6} aria-hidden="true" className="shrink-0 text-journal-stamp" />
              <span className="fjt-slip-num">{r.num}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-serif-display text-[15px] leading-tight text-journal-ink">{r.headline}</span>
                <span className="block font-plexmono text-[9px] uppercase tracking-[0.12em] text-journal-ink-soft">{r.caption}</span>
              </span>
              <span className="fjt-slip-toggle" aria-hidden="true" />
            </summary>
            <p className="mt-2 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
              {r.limit}{" "}
              <a href={r.url} target="_blank" rel="noreferrer" className="underline decoration-journal-stamp underline-offset-2">
                {r.label}
              </a>
            </p>
          </details>
        ))}
      </div>

      <div className="mt-4">
        <p className="font-plexmono text-[10px] font-bold uppercase tracking-[0.16em] text-journal-stamp">Still unknown</p>
        <ul className="mt-2 space-y-1.5">
          {GAPS.map((r, i) => (
            <li key={r.label} className="fjt-row border-l-2 border-journal-stamp pl-3" style={{ animationDelay: `${(SOURCES.length + i) * 110}ms` }}>
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-plexmono text-[11px] uppercase tracking-[0.1em] text-journal-ink">{r.label}</span>
                <span className="text-right font-grotesk text-[11px] text-journal-ink-soft">{r.detail}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
