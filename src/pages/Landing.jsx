import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion, useInView } from "framer-motion";
import { PaperGrain, Stamp, MarginNote, JournalButton, RouteMap, Receipt } from "@/components/journal";
import SocialLoopSection from "@/components/journal/SocialLoopSection";
import LandingDecision from "@/components/journal/LandingDecision";
import { hoodie } from "@/data/hoodie";
import { PRODUCTS } from "@/data";
import { getRoute, computeSplit, formatMoney } from "@/lib/money";
import { haversine } from "@/lib/metrics";

const MARKET = "GB";
const route = getRoute(hoodie, MARKET);
const split = computeSplit(hoodie, MARKET);
const market = hoodie.markets[MARKET];

const RECEIPT_LABELS = {
  materials: "Materials",
  labour: "The people who made it",
  freight: "Freight & duties",
  brand: "Brand",
  retail: "Shop",
};
const CAT_INK = {
  materials: "var(--j-materials)",
  labour: "var(--j-labour)",
  freight: "var(--j-freight)",
  brand: "var(--j-brand)",
  retail: "var(--j-retail)",
};

function TypeOnView({ text, className = "", style, speed = 32, delay = 0 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? text.length : 0);
  useEffect(() => {
    if (!inView || reduce) { if (inView) setN(text.length); return; }
    let i = 0;
    const t0 = setTimeout(() => {
      const id = setInterval(() => {
        i += 2;
        setN(Math.min(i, text.length));
        if (i >= text.length) clearInterval(id);
      }, speed * 2);
    }, delay);
    return () => { clearTimeout(t0); };
  }, [inView, reduce]);
  return (
    <span ref={ref} className={className} style={style}>
      {text.slice(0, n)}
      {inView && n < text.length && <span className="inline-block w-[0.5em] animate-pulse text-journal-stamp">▍</span>}
    </span>
  );
}

function LegworkReceipt() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const reduce = useReducedMotion();
  const lines = [
    ["Merino jumper", "45.00"],
    ["Running socks", "12.00"],
    ["Coffee beans 250g", "9.00"],
    ["Phone charger", "19.00"],
  ];
  return (
    <div ref={ref} className="flex-1 border border-journal-rule bg-journal-card p-4 font-plexmono text-[12px] text-journal-ink" style={{ backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 0px, transparent 100%)" }}>
      <p className="font-plexmono text-[9px] uppercase tracking-[0.16em] text-journal-ink-soft">Shop receipt · traced</p>
      <div className="mt-2 space-y-2.5">
        {lines.map(([name, amt], i) => (
          <div key={name} className="flex items-center gap-2">
            <span className="flex-1 truncate">{name}<span className="mx-1 tracking-[0.2em] text-journal-rule">.............</span></span>
            <span>{amt}</span>
            <motion.span
              initial={{ opacity: 0, scale: 1.5, rotate: -14 }}
              animate={inView ? { opacity: 1, scale: 1, rotate: -6 } : {}}
              transition={reduce ? { duration: 0 } : { delay: 0.4 + i * 0.5, duration: 0.28, ease: "easeOut" }}
              className="inline-block border border-journal-stamp px-1 py-px font-plexmono text-[8px] uppercase tracking-[0.08em] text-journal-stamp"
            >
              Traced
            </motion.span>
          </div>
        ))}
        <div className="border-t border-dashed border-journal-rule pt-2 flex justify-between">
          <span>Total</span><span>85.00</span>
        </div>
      </div>
    </div>
  );
}

function LegworkLetter() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const reduce = useReducedMotion();
  return (
    <div ref={ref} className="flex-1 border border-journal-rule bg-journal-card p-4 font-plexmono text-[12px] text-journal-ink">
      <p className="font-plexmono text-[9px] uppercase tracking-[0.16em] text-journal-ink-soft">Drafted for you · send it yourself</p>
      <div className="mt-2 space-y-1.5 text-[11px] leading-relaxed">
        <p>Dear Outdoor Brands Ltd,</p>
        <p className="text-journal-ink-soft">
          Your Everyday Hoodie label says "Made in Bangladesh" — can you share the factory, and how the rest of the journey breaks down?
        </p>
        <p className="text-journal-ink-soft">— a customer, via Jejak</p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <motion.span
          initial={{ opacity: 0, scale: 1.5, rotate: -14 }}
          animate={inView ? { opacity: 1, scale: 1, rotate: -6 } : {}}
          transition={reduce ? { duration: 0 } : { delay: 0.5, duration: 0.28, ease: "easeOut" }}
          className="inline-block border border-journal-stamp px-1 py-px font-plexmono text-[8px] uppercase tracking-[0.08em] text-journal-stamp"
        >
          Sent
        </motion.span>
        <motion.span
          initial={{ opacity: 0 }}
          animate={inView ? { opacity: 1 } : {}}
          transition={reduce ? { duration: 0 } : { delay: 1.1, duration: 0.3 }}
          className="inline-block border border-journal-rule px-1 py-px font-plexmono text-[8px] uppercase tracking-[0.08em] text-journal-ink-soft"
        >
          Reminder if quiet · day 14
        </motion.span>
      </div>
    </div>
  );
}

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

function JournalFilm() {
  const ref = useRef(null);
  const videoRef = useRef(null);
  const inView = useInView(ref, { margin: "-12% 0px -12% 0px" });
  const reduce = useReducedMotion();
  const userPaused = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (inView && !reduce && !userPaused.current) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [inView, reduce]);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      userPaused.current = false;
      video.play().catch(() => {});
    } else {
      userPaused.current = true;
      video.pause();
    }
  };

  return (
    <figure ref={ref} className="relative overflow-hidden border border-journal-rule bg-journal-card shadow-[0_20px_46px_-22px_rgba(30,27,22,0.38)]">
      <video
        ref={videoRef}
        src="/assets/adobe/field-journal-loop.mp4"
        poster="/assets/adobe/key-art.jpg"
        className="aspect-video h-auto w-full object-cover"
        muted
        loop
        playsInline
        preload="metadata"
        aria-label="A hand-drawn field journal opens to a blank specimen page"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-journal-ink/45 to-transparent" />
      <figcaption className="pointer-events-none absolute bottom-3 left-4 font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-paper/95">
        specimen film · the journal opens
      </figcaption>
      <button
        type="button"
        onClick={toggle}
        className="absolute bottom-3 right-3 min-h-[36px] border border-journal-paper/60 bg-journal-ink/45 px-2.5 py-1 font-plexmono text-[9px] uppercase tracking-[0.12em] text-journal-paper backdrop-blur-sm transition-colors no-tap hover:bg-journal-ink/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
      >
        {playing ? "Pause film" : "Play film"}
      </button>
    </figure>
  );
}

// One scrolling entry in the "Follow one hoodie" story.
function StopEntry({ stop, index, total, onActive }) {
  const ref = useRef(null);
  const inView = useInView(ref, { margin: "-48% 0px -48% 0px" });
  useEffect(() => {
    if (inView) onActive(index);
  }, [inView, index, onActive]);
  const isLabel = stop.code === "BD";
  return (
    <div ref={ref} className="flex min-h-[55vh] flex-col justify-center border-b border-journal-rule/70 py-10 last:border-b-0 md:min-h-[70vh]">
      <div className="font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-ink-soft">
        Stop {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")} · {stop.country}
      </div>
      <h3 className="mt-2 font-serif-display text-4xl text-journal-ink md:text-[48px] md:leading-[1.05]" style={displayFont}>
        {stop.stage}
      </h3>
      <p className="mt-3 max-w-sm font-grotesk text-[15px] leading-relaxed text-journal-ink-soft">{stop.note}.</p>
      <p className="mt-3 font-plexmono text-[11px] uppercase tracking-[0.12em] text-journal-ink-soft">
        {index === 0
          ? `Origin · ${stop.value}% of price ≈ ${formatMoney((market.price * stop.value) / 100, market.currency)}`
          : `+${Math.round(haversine(route[index - 1], stop)).toLocaleString()} km from ${route[index - 1].country} · ${stop.value}% ≈ ${formatMoney((market.price * stop.value) / 100, market.currency)}`}
      </p>
      <div className="mt-4">
        {isLabel ? (
          <MarginNote tone="stamp">read from the label</MarginNote>
        ) : (
          <MarginNote>estimated</MarginNote>
        )}
      </div>
    </div>
  );
}

function LegacyRow({ id, title, note, children }) {
  return (
    <details id={id} className="group border-b border-journal-rule last:border-b-0">
      <summary className="flex min-h-[56px] cursor-pointer list-none items-baseline justify-between gap-4 py-4 marker:hidden [&::-webkit-details-marker]:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp">
        <span>
          <span className="font-serif-display text-2xl text-journal-ink md:text-3xl" style={displayFont}>{title}</span>
          {note && (
            <span className="mt-0.5 block font-grotesk text-[13px] text-journal-ink-soft">{note}</span>
          )}
        </span>
        <span aria-hidden="true" className="font-plexmono text-lg text-journal-stamp transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="pb-8">
        {children}
      </div>
    </details>
  );
}

export default function Landing() {
  const reduce = useReducedMotion();
  const [storyProgress, setStoryProgress] = useState(0);
  const labour = split.find((s) => s.key === "labour");
  const labourNote = `${formatMoney(labour.amount, market.currency)} to the people who sewed it`;
  const hoodieStory = `Your hoodie probably began as cotton in India, then crossed to China to be spun and dyed. The label says it was sewn in Bangladesh — that part we know. From there it likely sailed via Singapore and the Netherlands before reaching a UK high street, about 21,000 km later. Of your ${formatMoney(market.price, market.currency, { minDigits: 0, maxDigits: 0 })}, I estimate ${formatMoney(labour.amount, market.currency)} for the people who made it — somewhere between ${formatMoney(labour.amountLow, market.currency)} and ${formatMoney(labour.amountHigh, market.currency)}.`;

  const receiptLines = split.map((s) => ({
    key: s.key,
    label: RECEIPT_LABELS[s.key],
    amount: s.amount,
    color: CAT_INK[s.key],
  }));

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
              const receipt = document.getElementById("ld-receipt");
              if (receipt) receipt.open = true;
              document.getElementById("how")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
              receipt?.querySelector("summary")?.focus({ preventScroll: true });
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

      {/* ── Field notes: opt-in evidence, folded away ────────── */}
      <section id="evidence" className="border-t border-journal-rule bg-journal-paper-deep/40">
        <div className="mx-auto max-w-7xl px-5 py-12 md:px-10 md:py-16">
          <p className="font-plexmono text-[11px] uppercase tracking-[0.18em] text-journal-stamp">
            Field notes · open what interests you
          </p>
          <h2 className="mt-3 font-serif-display text-3xl leading-[1.05] text-journal-ink md:text-5xl" style={displayFont}>
            The evidence, <em className="italic">when you want it.</em>
          </h2>

          <div className="mt-8 border-t border-journal-rule">
            <LegacyRow
              id="follow"
              title="Follow a hoodie from cotton to checkout"
              note="Six stops, one scroll — the route fills in as you read."
            >
              <div className="md:grid md:grid-cols-[1.4fr_1fr] md:gap-12">
                {/* Sticky map — top on mobile, left column on desktop */}
                <div className="sticky top-0 z-10 -mx-5 bg-journal-paper-deep/95 px-5 py-4 md:top-[8vh] md:mx-0 md:h-[80vh] md:self-start md:bg-transparent md:px-0 md:py-0">
                  <div className="flex h-full flex-col border border-journal-rule bg-journal-card p-3 shadow-[0_10px_30px_-14px_rgba(30,27,22,0.25)]">
                    <div className="relative max-h-[42vh] min-h-[200px] flex-1 md:max-h-none">
                      <RouteMap
                        stops={route}
                        progress={Math.max(storyProgress, 0.001)}
                        padDegrees={8}
                        fill
                        reducedMotion={reduce}
                        aria-label="Route map that fills in as you scroll the entries"
                        className="absolute inset-0"
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                      <span>route sketch</span>
                      <span>{Math.round(Math.min(storyProgress, 1) * (route.length - 1)) + 1} / {route.length} stops</span>
                    </div>
                  </div>
                </div>

                <div>
                  {route.map((stop, i) => (
                    <StopEntry
                      key={i}
                      stop={stop}
                      index={i}
                      total={route.length}
                      onActive={(idx) => setStoryProgress(idx / (route.length - 1))}
                    />
                  ))}
                  <div className="py-10">
                    <JournalButton to="/trace?sample=hoodie" variant="secondary">
                      Trace this hoodie yourself
                    </JournalButton>
                  </div>
                </div>
              </div>
            </LegacyRow>

            <LegacyRow
              title="Compare guesses with other shoppers"
              note="Compare estimates of the maker’s share."
            >
              <SocialLoopSection />
            </LegacyRow>

            <LegacyRow
              id="legwork"
              title="Trace a receipt or ask a brand"
              note="Receipt, story, letter — Jejak does the legwork."
            >
              <div className="grid gap-6 md:grid-cols-3">
                {/* receipt panel */}
                <div className="flex flex-col border border-journal-rule bg-journal-card p-5">
                  <div className="flex-1">
                    <LegworkReceipt />
                  </div>
                  <p className="mt-4 font-serif-display text-xl text-journal-ink" style={displayFont}>Snap a receipt. Every item, traced.</p>
                  <JournalButton to="/trace" variant="secondary" className="mt-2">Trace a receipt</JournalButton>
                </div>
                {/* story panel */}
                <div className="flex flex-col border border-journal-rule bg-journal-card p-5">
                  <div className="flex-1 border border-journal-rule bg-journal-paper p-4">
                    <p className="font-serif-display text-lg italic text-journal-ink" style={displayFont}><TypeOnView text="Six countries in one hoodie" speed={45} /></p>
                    <p className="mt-2 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
                      <TypeOnView delay={900} speed={12} text={hoodieStory} />
                    </p>
                  </div>
                  <p className="mt-4 font-serif-display text-xl text-journal-ink" style={displayFont}>A story, written for every entry.</p>
                  <JournalButton to="/trace" variant="secondary" className="mt-2">Start an entry</JournalButton>
                </div>
                {/* letter panel */}
                <div className="flex flex-col border border-journal-rule bg-journal-card p-5">
                  <LegworkLetter />
                  <p className="mt-4 font-serif-display text-xl text-journal-ink" style={displayFont}>Ask the brand, without the awkwardness.</p>
                  <p className="mt-1 font-grotesk text-[13px] text-journal-ink-soft">We draft a polite letter, you send it, we remind you if they go quiet.</p>
                  <JournalButton to="/journal" variant="secondary" className="mt-2">See your letters</JournalButton>
                </div>
              </div>
            </LegacyRow>

            <LegacyRow
              id="receipt"
              title={`See where your ${formatMoney(market.price, market.currency, { minDigits: 0, maxDigits: 0 })} went`}
              note="An estimated split — each line says how sure it is."
            >
              <div className="grid gap-12 md:grid-cols-[1fr_1.1fr]">
                <div className="flex flex-col justify-center">
                  <blockquote className="border-l-2 border-journal-stamp pl-5 font-serif-display text-2xl italic leading-snug text-journal-ink md:text-3xl" style={displayFont}>
                    “Not a verdict. A starting point.”
                  </blockquote>
                  <p className="mt-5 max-w-sm font-grotesk text-[15px] leading-relaxed text-journal-ink-soft">
                    Some read from the label, some estimated from trade data and published disclosure. Jejak always says which is which.
                  </p>
                  <div className="mt-6">
                    <Stamp country="United Kingdom" code="GB" date="TILL NO. 4" rotation={4} animate={!reduce} shape="rect" />
                  </div>
                </div>
                <div className="relative flex items-center">
                  <Receipt
                    title="Jejak field receipt"
                    lines={receiptLines}
                    total={market.price}
                    currency={market.currency}
                    highlightKey="labour"
                    highlightNote={labourNote}
                    className="w-full max-w-md shadow-[0_16px_36px_-16px_rgba(30,27,22,0.3)]"
                  />
                </div>
              </div>
            </LegacyRow>

            <LegacyRow
              title="Watch the journal open"
              note="A short specimen film."
            >
              <JournalFilm />
            </LegacyRow>

            <LegacyRow
              title="See where things come from"
              note="Explore public entries on the Atlas."
            >
              <div className="grid gap-10 md:grid-cols-2">
                <div className="flex flex-col justify-center">
                  <p className="max-w-md font-grotesk text-[15px] leading-relaxed text-journal-ink-soft">
                    Every public entry lands on a shared map of where things come from.
                  </p>
                  <div className="mt-6"><JournalButton to="/atlas">Open the Atlas</JournalButton></div>
                </div>
                <div className="border border-journal-rule bg-journal-card p-3 shadow-[0_10px_30px_-14px_rgba(30,27,22,0.25)]">
                  <div className="relative h-[320px] md:h-[380px]">
                    <RouteMap
                      stops={route}
                      progress={1}
                      fill
                      reducedMotion
                      stampAt={[]}
                      extraRoutes={PRODUCTS.filter((p) => p.id !== "hoodie").map((p) => [...p.route, p.finalStop.GB])}
                      aria-label="Shared map of product journeys"
                    />
                  </div>
                  <p className="mt-2 font-plexmono text-[9px] uppercase tracking-[0.12em] text-journal-ink-soft">Illustrative routes</p>
                </div>
              </div>
            </LegacyRow>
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
