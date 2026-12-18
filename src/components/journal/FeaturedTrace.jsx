import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import ScreenShell from "@/components/ScreenShell";
import GarmentStamp from "@/components/journal/GarmentStamp";
import StampAlbum from "@/components/journal/StampAlbum";
import FeaturedLenses from "@/components/journal/FeaturedLenses";
import { formatMoney } from "@/lib/money";
import { featuredDungarees as item } from "@/data/featuredDungarees";
import { outfitSlot } from "@/components/journal/stampPlates";
import "./featured-lenses.css";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

// A hard-linked, curated specimen page — no scan, no writes, no invented
// evidence. The same variant carries through to the field brief and the desk.
export default function FeaturedTrace() {
  const [lens, setLens] = useState("value");
  const [outfit, setOutfit] = useState({ top: "6109", feet: "6404" });
  const outfitRef = useRef(null);
  const addToLook = (hs) => {
    const slot = outfitSlot[hs];
    if (slot) setOutfit((prev) => ({ ...prev, [slot]: hs }));
  };
  return (
    <ScreenShell section="Trace" showCurrency={false} showHelp={false}>
      <div className="mx-auto w-full max-w-[1100px] flex-1 scroll-pb-24 px-4 pb-24 pt-2 md:px-8 lg:pt-6">
        <div className="grid gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-10">
          <section aria-label="Specimen" className="relative">
            <div className="relative border border-journal-rule bg-journal-paper-deep/40 p-3 shadow-[0_14px_34px_-16px_rgba(30,27,22,0.4)] md:p-4">
              <p className="font-plexmono text-[10px] uppercase tracking-[0.18em] text-journal-stamp">
                Trace · specimen
              </p>
              <div className="ft-stamp mx-auto mt-2 w-full max-w-[300px] md:max-w-[260px]">
                <GarmentStamp />
              </div>
              <h2 className="ft-name" style={displayFont}>{item.name}</h2>
              <p className="ft-detail">
                {item.detail} · {formatMoney(item.price / 100, item.currency, { minDigits: 0, maxDigits: 2 })}
              </p>
              <div className="ft-meta">
                <span className="inline-block border-[1.5px] border-journal-stamp px-2 py-0.5 font-plexmono text-[9px] uppercase tracking-[0.12em] text-journal-stamp">
                  Curated UK example · not a photo scan
                </span>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
                >
                  Product listing ↗
                </a>
                <Link to="/shop?sample=lucy-yak-original">Style with Jaya</Link>
              </div>
            </div>
          </section>

          <FeaturedLenses lens={lens} setLens={setLens} outfit={outfit} setOutfit={setOutfit} outfitRef={outfitRef} />
        </div>
        <div className="mt-6 md:mt-5">
          <StampAlbum wide outfit={lens === "style" ? outfit : null} outfitRef={outfitRef} onStyle={lens === "style" ? addToLook : null} />
        </div>
      </div>
    </ScreenShell>
  );
}
