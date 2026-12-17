import React from "react";
import { useReducedMotion } from "framer-motion";
import ScreenShell from "@/components/ScreenShell";
import Specimen from "@/components/journal/Specimen";
import JournalButton from "@/components/journal/JournalButton";
import { formatMoney } from "@/lib/money";
import { featuredDungarees as item, featuredPaths } from "@/data/featuredDungarees";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

// A hard-linked, curated specimen page — no scan, no writes, no invented
// evidence. The same variant carries through to the field brief and the desk.
export default function FeaturedTrace() {
  const reduce = useReducedMotion();
  return (
    <ScreenShell section="Trace" showCurrency={false} showHelp={false}>
      <div className="mx-auto w-full max-w-[1100px] flex-1 scroll-pb-24 px-4 pb-24 pt-6 md:px-8 lg:pt-10">
        <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-10">
          <section aria-label="Specimen" className="relative">
            <div className="relative border border-journal-rule bg-journal-paper-deep/40 p-5 shadow-[0_14px_34px_-16px_rgba(30,27,22,0.4)]">
              <p className="font-plexmono text-[10px] uppercase tracking-[0.18em] text-journal-stamp">
                Trace · specimen
              </p>
              <div className="relative mx-auto mt-3 w-[62%] max-w-[240px]">
                <Specimen id={item.specimen} className="w-full" title="Line drawing of dungarees" drawIn={!reduce} />
                <div className="pointer-events-none absolute inset-y-2 -left-3 flex flex-col justify-between" aria-hidden="true">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <span key={i} className="h-px w-3 bg-journal-ink" />
                  ))}
                </div>
              </div>
              <p className="mt-4 font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">
                {item.id} · checked {item.checked}
              </p>
            </div>
          </section>

          <section aria-label="About this piece" className="min-w-0">
            <h1
              className="font-serif-display font-medium leading-[0.95] text-journal-ink"
              style={{ ...displayFont, fontSize: "clamp(38px, 5vw, 64px)", overflowWrap: "anywhere" }}
            >
              How many wears make it worth <em className="italic text-journal-stamp">buying</em>?
            </h1>
            <p className="mt-4 break-words font-grotesk text-xl text-journal-ink">
              {item.name}
            </p>
            <p className="mt-1 break-words font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-ink-soft">
              {item.detail} · {formatMoney(item.price / 100, item.currency, { minDigits: 0, maxDigits: 2 })}
            </p>
            <p className="mt-3 inline-block border-[1.5px] border-journal-stamp px-2 py-0.5 font-plexmono text-[9px] uppercase tracking-[0.12em] text-journal-stamp">
              Curated UK example · not a photo scan
            </p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-journal-ink-soft">
              Lucy &amp; Yak lists 100% organic cotton. I haven&rsquo;t seen this pair&rsquo;s care label, so I can&rsquo;t confirm where it was sewn.
              {" "}
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="text-journal-ink underline decoration-journal-stamp underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
              >
                Product listing
              </a>
            </p>
            <div className="mt-6 flex min-h-[44px] flex-wrap items-center gap-x-6 gap-y-3">
              <JournalButton to={featuredPaths.field}>Open field brief</JournalButton>
              <JournalButton to={featuredPaths.market} variant="secondary">Check cost per wear</JournalButton>
            </div>
          </section>
        </div>
      </div>
    </ScreenShell>
  );
}
