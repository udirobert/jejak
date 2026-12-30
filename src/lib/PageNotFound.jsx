import React from "react";
import { Link } from "react-router-dom";
import ScreenShell from "@/components/ScreenShell";

// A missing page is a missing leaf, not a system error. Journal skin,
// journal voice, and the same wayfinding every other surface carries —
// a stranger who lands here should still know where they are.
export default function PageNotFound() {
  return (
    <ScreenShell section="Missing leaf">
      <div className="mx-auto flex max-w-xl flex-col items-center px-6 pb-24 pt-20 text-center">
        <div className="relative inline-block">
          <span className="font-serif-display text-7xl text-journal-ink/25">404</span>
          <span
            className="absolute -right-24 top-3 inline-block rotate-6 px-2 py-1 font-plexmono text-[9px] uppercase tracking-[0.1em] text-journal-stamp"
            style={{ border: "1.5px solid var(--j-stamp)", boxShadow: "inset 0 0 0 1.5px var(--j-card), inset 0 0 0 2.5px var(--j-stamp)" }}
          >
            not in the journal
          </span>
        </div>
        <h1 className="mt-8 font-serif-display text-3xl text-journal-ink">
          This leaf is missing.
        </h1>
        <p className="mt-3 max-w-sm font-grotesk text-sm leading-relaxed text-journal-ink-soft">
          Whatever was filed here isn&rsquo;t — the link is stale or the page
          never existed. The rest of the journal is intact.
        </p>
        <div className="mt-10 grid w-full max-w-md grid-cols-2 gap-3">
          {[
            { to: "/trace", label: "Scan", note: "check a thing in your hand" },
            { to: "/market", label: "Prices", note: "what it's really worth" },
            { to: "/atlas", label: "Atlas", note: "every traced origin" },
            { to: "/journal", label: "Journal", note: "your pressed pages" },
          ].map((v) => (
            <Link
              key={v.to}
              to={v.to}
              className="pressable group border border-journal-rule bg-journal-card px-4 py-3.5 text-left shadow-[2px_2px_0_rgba(30,27,22,0.08)] transition-colors hover:border-journal-ink/40"
            >
              <span className="font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-ink underline decoration-journal-stamp underline-offset-4">
                {v.label}
              </span>
              <span className="mt-1 block font-grotesk text-xs text-journal-ink-soft">
                {v.note}
              </span>
            </Link>
          ))}
        </div>
        <Link
          to="/"
          className="mt-8 font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-ink-soft underline underline-offset-4 hover:text-journal-ink"
        >
          Back to the front door
        </Link>
      </div>
    </ScreenShell>
  );
}
