import React from "react";
import JournalButton from "@/components/journal/JournalButton";
import MarginNote from "@/components/journal/MarginNote";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

const STEPS = [
  ["01", "Scan it", "Before you buy it, or straight from your wardrobe. The product is the object of the game."],
  ["02", "Guess first", "Out of the price, how much do you think reached the people who made it?"],
  ["03", "Reveal the evidence", "Open the route, the money split and the confidence behind every claim."],
  ["04", "Compare + challenge", "See where your guess sits in the crowd, then challenge a friend to scan something better."],
];

export default function SocialLoopSection() {
  return (
    <section className="border-t border-journal-rule">
      <div className="mx-auto max-w-7xl px-5 py-16 md:px-10 md:py-24">
        <div className="max-w-2xl">
          <p className="font-plexmono text-[11px] uppercase tracking-[0.18em] text-journal-stamp">The game · scan → guess → reveal → compare</p>
          <h2 className="mt-3 font-serif-display text-4xl leading-[1.02] text-journal-ink md:text-6xl" style={displayFont}>
            The fit check <em className="italic">with receipts</em>
          </h2>
          <p className="mt-4 max-w-xl font-grotesk text-[15px] leading-relaxed text-journal-ink-soft">
            People already photograph outfits, scan products and ask where things are from. Jejak turns that habit into a game with evidence behind it — not a judgement of the person wearing it.
          </p>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-4">
          {STEPS.map(([num, title, body]) => (
            <div key={num} className="border border-journal-rule bg-journal-card p-4 shadow-[0_10px_24px_-18px_rgba(30,27,22,0.35)]">
              <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-stamp">{num}</p>
              <p className="mt-3 font-serif-display text-2xl text-journal-ink" style={displayFont}>{title}</p>
              <p className="mt-2 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">{body}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-5">
          <JournalButton to="/trace">Scan something</JournalButton>
          <JournalButton to="/pool/6110" variant="secondary">Guess in the hoodie room</JournalButton>
          <MarginNote className="-rotate-1">not outfit rating — the hidden evidence is the game</MarginNote>
        </div>
      </div>
    </section>
  );
}
