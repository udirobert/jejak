import React from "react";
import { Link } from "react-router-dom";
import JournalButton from "@/components/journal/JournalButton";
import MarginNote from "@/components/journal/MarginNote";
import GuessField from "@/components/journal/GuessField";
import { featuredPaths } from "@/data/featuredDungarees";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

const STEPS = [
  ["01", "Call it first", "Buy, wait or pass — and how much of the price do you reckon reached the people who made it? Locked in before the reveal."],
  ["02", "See the whole field", "Where you stood, where everyone else stood, and what the evidence says — on one axis."],
  ["03", "Challenge a friend", "Send them the room. Their call lands in the same field as yours."],
];

// Illustrative field for the example graphic — labelled as such below; the
// live rooms show each pool's real guesses.
const SAMPLE_FIELD = [2, 3, 3, 4, 5, 5, 6, 6, 7, 8, 9, 11, 14, 18, 24];

const PRIMITIVES = [
  ["Snap it live", "/trace"],
  ["Drag the wears", featuredPaths.decision],
  ["Watch it in your journal", "/journal"],
  ["Seal your call", featuredPaths.market],
];

export default function SocialLoopSection() {
  return (
    <section className="border-t border-journal-rule">
      <div className="mx-auto max-w-7xl px-5 py-16 md:px-10 md:py-24">
        <div className="max-w-2xl">
          <p className="font-plexmono text-[11px] uppercase tracking-[0.18em] text-journal-stamp">
            The second opinion · call → reveal → compare
          </p>
          <h2 className="mt-3 font-serif-display text-4xl leading-[1.02] text-journal-ink md:text-6xl" style={displayFont}>
            Should I get it? <em className="italic">Ask the field.</em>
          </h2>
          <p className="mt-4 max-w-xl font-grotesk text-[15px] leading-relaxed text-journal-ink-soft">
            People already photograph outfits, scan tags and ask a friend &ldquo;should I get it?&rdquo;
            Call buy, wait or pass before the reveal — then see where your call sits beside everyone
            else&rsquo;s, with the evidence on the same axis. Not a judgement of the person wearing it.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-[1.15fr_0.85fr]">
          <div className="border border-journal-rule bg-journal-card p-5 shadow-[0_10px_24px_-18px_rgba(30,27,22,0.35)]">
            <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">
              Example field · hoodie room
            </p>
            <div className="mt-3">
              <GuessField fieldPcts={SAMPLE_FIELD} yourPct={8} actualPct={null} estimate={{ low: 0.5, high: 4 }} />
            </div>
            <p className="mt-3 border-t border-dashed border-journal-rule pt-2 font-plexmono text-[9px] uppercase tracking-[0.12em] text-journal-ink-soft">
              Illustrative sample guesses · your diamond, everyone else&rsquo;s marks, the estimate band
            </p>
          </div>

          <div className="flex flex-col justify-center gap-4">
            {STEPS.map(([num, title, body]) => (
              <div key={num} className="flex gap-3">
                <span className="mt-1 font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-stamp">{num}</span>
                <div>
                  <p className="font-serif-display text-xl text-journal-ink" style={displayFont}>{title}</p>
                  <p className="mt-1 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-5">
          <JournalButton to="/pool/6110">Guess in the hoodie room</JournalButton>
          <JournalButton to="/pool/6110" variant="secondary">Challenge a friend</JournalButton>
          <Link to="/trace" className="font-grotesk text-sm text-journal-ink-soft underline decoration-journal-stamp underline-offset-4 hover:text-journal-ink">
            or scan something first
          </Link>
          <MarginNote className="-rotate-1">no rankings of people — just where everyone stood</MarginNote>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-dashed border-journal-rule pt-4">
          <span className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">Try the moves:</span>
          {PRIMITIVES.map(([label, to]) => (
            <Link key={label} to={to}
              className="font-grotesk text-sm text-journal-ink underline decoration-journal-stamp underline-offset-4 hover:text-journal-stamp">
              {label} →
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
