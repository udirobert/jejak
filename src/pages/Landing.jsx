import { Link } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { PaperGrain } from "@/components/journal";
import LandingDecision from "@/components/journal/LandingDecision";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

export default function Landing() {
  const reduce = useReducedMotion();

  return (
    <div className="min-h-screen overflow-x-clip bg-journal-paper font-grotesk text-journal-ink">
      <PaperGrain />

      {/* ── Top bar ─────────────────────────────────────────── */}
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-2 md:px-10 md:py-4">
        <span className="font-serif-display text-2xl italic text-journal-ink" style={displayFont}>Jejak</span>
        <nav className="flex items-center gap-4 sm:gap-6">
          <a
            href="#how"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById("how")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
              document.getElementById("ld-receipt")?.focus({ preventScroll: true });
            }}
            className="inline-flex min-h-[44px] items-center font-grotesk text-sm text-journal-ink underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
          >
            How it works
          </a>
          <Link to="/journal" className="inline-flex min-h-[44px] items-center font-grotesk text-sm text-journal-ink underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp">
            My journal
          </Link>
        </nav>
      </header>

      <LandingDecision />

      {/* ── What others found ──────────────────────────────── */}
      <section className="border-t border-journal-rule bg-journal-paper-deep/40">
        <div className="mx-auto max-w-7xl px-5 py-12 md:px-10 md:py-16">
          <h2 className="font-serif-display text-3xl leading-[1.05] text-journal-ink md:text-5xl" style={displayFont}>
            See what others found.
          </h2>
          <div className="mt-8 border-t border-journal-rule">
            <Link
              to="/pool/6110"
              className="flex min-h-[56px] items-baseline justify-between gap-4 border-b border-journal-rule py-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
            >
              <span>
                <span className="font-serif-display text-2xl text-journal-ink md:text-3xl" style={displayFont}>Guess what the maker gets</span>
                <span className="mt-0.5 block font-grotesk text-[13px] text-journal-ink-soft">Then compare with everyone else.</span>
              </span>
              <span aria-hidden="true" className="font-plexmono text-lg text-journal-stamp">→</span>
            </Link>
            <Link
              to="/atlas"
              className="flex min-h-[56px] items-baseline justify-between gap-4 border-b border-journal-rule py-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
            >
              <span>
                <span className="font-serif-display text-2xl text-journal-ink md:text-3xl" style={displayFont}>Open the Atlas</span>
                <span className="mt-0.5 block font-grotesk text-[13px] text-journal-ink-soft">Public entries, on a map.</span>
              </span>
              <span aria-hidden="true" className="font-plexmono text-lg text-journal-stamp">→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────── */}
      <footer className="border-t border-journal-rule">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 md:flex-row md:items-center md:justify-between md:px-10">
          <div>
            <span className="font-serif-display text-xl italic text-journal-ink" style={displayFont}>Jejak</span>
            <p className="mt-1 max-w-xs font-grotesk text-[12px] leading-relaxed text-journal-ink-soft">
              <span className="font-serif-display italic text-journal-ink">jejak</span>{" "}
              <span className="font-plexmono text-[10px]">/jə·dʒak/</span> (n.) Malay &amp; Indonesian — a trace; a footprint left behind.
            </p>
          </div>
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">
            <Link to="/atlas" className="underline decoration-journal-stamp underline-offset-4 hover:text-journal-ink">The Atlas</Link>
            <Link to="/trace" className="underline decoration-journal-stamp underline-offset-4 hover:text-journal-ink">Trace something</Link>
            <Link to="/demo" className="underline decoration-journal-stamp underline-offset-4 hover:text-journal-ink">For brands — live demo</Link>
            <span>Made with Base44 · 2026</span>
          </nav>
        </div>
      </footer>
    </div>
  );
}
