import React from "react";
import { Link, NavLink } from "react-router-dom";
import { useApp } from "@/lib/AppContext";
import CurrencySwitch from "./CurrencySwitch";
import PaperGrain from "./journal/PaperGrain";
import { HelpCircle } from "lucide-react";

// Consumer jobs only (docs/consumer-feel.md §1): /demo and /field keep their
// routes but leave primary nav — an event surface and a proof surface are not
// tabs a shopper opens.
// One order everywhere — the same as the mobile TabBar, always. Wayfinding
// is a promise: the verbs never reshuffle depending on how you arrived.
const NAV = [
  { to: "/trace", label: "Scan" },
  { to: "/market", label: "Prices" },
  { to: "/atlas", label: "Atlas" },
  { to: "/journal", label: "Journal" },
];

const desktopLinkClass = (isActive) =>
  `pressable inline-flex items-center gap-1.5 font-plexmono text-[11px] uppercase tracking-[0.12em] underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${
    isActive
      ? "text-journal-ink underline decoration-journal-stamp"
      : "text-journal-ink-soft hover:text-journal-ink hover:underline"
  }`;

const mapLinkClass = (isActive) =>
  `pressable inline-flex items-center gap-1.5 font-plexmono text-[11px] uppercase tracking-[0.12em] underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${
    isActive
      ? "text-journal-ink underline decoration-journal-stamp"
      : "text-journal-ink-soft hover:text-journal-ink hover:underline"
  }`;

// Journal shell — warm paper, grain, editorial header. `variant="map"` and
// `variant="host-bank"` keep their legacy full-bleed behaviour for Phase 1b.
export default function ScreenShell({
  children,
  variant = "soft",
  header = true,
  showCurrency = variant !== "map",
  showHelp = true,
  section = null,
}) {
  const { setShowHowTo } = useApp();
  const isMap = variant === "map";
  const isHostBank = variant === "host-bank";

  if (isMap || isHostBank) {
    return (
      <div
        className={`relative w-full ${
          isMap ? "h-[100dvh] overflow-hidden bg-journal-paper" : "safe-bottom min-h-screen bg-[#F5F7FA] text-slate-900"
        }`}
      >
        {header && !isHostBank && (
          <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 pb-2 pt-3.5">
            <Link to="/" className="pointer-events-auto font-serif-display text-lg italic text-journal-ink">
              Jejak
            </Link>
            <nav className="pointer-events-auto absolute left-1/2 hidden -translate-x-1/2 items-center gap-5 lg:flex" aria-label="Primary">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} className={({ isActive }) => mapLinkClass(isActive)}>
                  {n.label}
                </NavLink>
              ))}
            </nav>
            <div className="pointer-events-auto flex items-center gap-1.5">
              {showCurrency && <CurrencySwitch />}
              {showHelp && <button
                type="button"
                onClick={() => setShowHowTo(true)}
                aria-label="How we work it out"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-journal-ink/30 bg-journal-card/60 text-journal-ink no-tap focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
              >
                <HelpCircle size={17} />
              </button>}
            </div>
          </header>
        )}
        <main className={isMap ? "relative h-full w-full overflow-hidden" : "flex-1 flex flex-col"}>{children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-journal-paper font-grotesk text-journal-ink">
      <PaperGrain />
      <div className="mx-auto flex min-h-screen w-full max-w-[1200px] flex-col">
        {header && (
          <header className="flex items-center justify-between px-5 pb-3 pt-4 lg:px-10">
            <div className="flex items-baseline gap-3">
              <Link
                to="/"
                className="font-serif-display text-xl italic text-journal-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
                style={{ fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' }}
              >
                Jejak
              </Link>
              {section && (
                <span className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">
                  {section}
                </span>
              )}
            </div>
            <div className="flex items-center gap-4">
              <nav className="hidden items-center gap-5 lg:flex" aria-label="Primary">
                {NAV.map((n) => (
                  <NavLink key={n.to} to={n.to} className={({ isActive }) => desktopLinkClass(isActive)}>
                    {n.label}
                  </NavLink>
                ))}
              </nav>
              {showCurrency && <CurrencySwitch />}
              {showHelp && <button
                type="button"
                onClick={() => setShowHowTo(true)}
                aria-label="How we work it out"
                className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-journal-rule text-journal-ink no-tap hover:bg-journal-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
              >
                <HelpCircle size={16} />
              </button>}
            </div>
          </header>
        )}
        <main className="flex flex-1 flex-col pb-[calc(5rem+env(safe-area-inset-bottom,0px))] lg:pb-10">
          {children}
        </main>
      </div>
    </div>
  );
}
