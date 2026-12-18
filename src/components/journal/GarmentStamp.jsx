import { useId, useState } from "react";
import { formatMoney } from "@/lib/money";
import { featuredDungarees as item } from "@/data/featuredDungarees";

const INK = "#211d16";
const FIELD = "#8ba39e";
const FIELD_DARK = "#75918c";
const CLOTH = "#2e3138";
const CLOTH_LIGHT = "#3d4049";
const STITCH = "#cfc8b6";
const CREAM = "#f6efe0";
const VERMILION = "#b34429";
const IVORY = "#f8f2e4";

// Original hand-detailed SVG of the dungarees — drawn for this piece, not a
// lookalike photo. Strokes use currentColor-free fixed ink so the print field
// and garment read as one engraved plate.
export function GarmentArt({ className = "", title = "Ink study of black cotton dungarees", width, height, fabric = "cotton" }) {
  const uid = useId().replace(/:/g, "");
  const outline = "M48 34 Q80 38 112 34 Q110 66 125 74 C132 101 126 141 127 172 L87 174 L80 104 L74 173 L33 172 C34 145 28 100 35 74 Q50 65 48 34Z";
  // Positional stops matching the original gradient; corduroy gets vertical ribs.
  const tones = fabric === "green"
    ? ["#11362f", "#578977", "#295747", "#102d27", "#437464", "#16382b", "#295747"]
    : fabric === "denim"
      ? ["#243849", "#829bab", "#465d72", "#293e50", "#708b9e", "#243441", "#415971"]
      : ["#191b20", "#44454a", "#2e3035", "#16191f", "#3e4047", "#292b31", "#17191e"];
  const ribbed = fabric === "green" || fabric === "cord";
  const pocketFill = fabric === "green" ? "#1c4038" : fabric === "denim" ? "#2c3d4c" : "#26292f";
  return (
    <svg viewBox="0 0 160 190" width={width} height={height} className={className} role="img" aria-label={title}>
      <title>{title}</title>
      <defs>
        <linearGradient id={`cotton-${uid}`}>
          <stop stopColor={tones[0]} /><stop offset=".14" stopColor={tones[1]} />
          <stop offset=".32" stopColor={tones[2]} /><stop offset=".49" stopColor={tones[3]} />
          <stop offset=".66" stopColor={tones[4]} /><stop offset=".88" stopColor={tones[5]} />
          <stop offset="1" stopColor={tones[6]} />
        </linearGradient>
        <pattern id={`weave-${uid}`} width="2.5" height="2.5" patternUnits="userSpaceOnUse" patternTransform={ribbed ? "rotate(0)" : "rotate(27)"}>
          <path d="M0 0V3" stroke="#fff9e5" strokeOpacity={ribbed ? ".28" : ".16"} strokeWidth=".65" />
        </pattern>
        <filter id={`cloth-shadow-${uid}`} x="-20%" y="-10%" width="140%" height="130%">
          <feDropShadow dx="3" dy="5" stdDeviation="3" floodColor="#17120c" floodOpacity="0.28" />
        </filter>
      </defs>
      {/* silhouette */}
      <path d={outline} fill={`url(#cotton-${uid})`} stroke="#17191e" strokeWidth="1.6" filter={`url(#cloth-shadow-${uid})`} />
      <path d={outline} fill={`url(#weave-${uid})`} />
      {/* tapered shaded folds at crotch and knees, fabric highlights */}
      <path d="M80 104 L76 150 Q79 158 82 150 L80 104Z" fill="#101216" opacity=".75" />
      <path d="M47 118 Q62 114 70 118 Q60 132 47 138 Z" fill="#15171c" opacity=".55" />
      <path d="M113 118 Q98 114 90 118 Q100 132 113 138 Z" fill="#15171c" opacity=".55" />
      <path d="M56 60 Q66 70 62 96 Q54 88 52 70 Z" fill="#4a4c53" opacity=".4" />
      <path d="M104 60 Q94 70 98 96 Q106 88 108 70 Z" fill="#4a4c53" opacity=".4" />
      {/* double pale stitching along the silhouette */}
      <path d="M50 38 Q80 42 110 38 M121 76 C128 101 122 140 123 168 M39 76 C32 101 38 140 37 168" fill="none" stroke={STITCH} strokeWidth=".9" strokeDasharray="2.5 2.5" opacity=".8" />
      {/* straps: substantial bands rising to tied shoulder loops */}
      <g>
        <path d="M46 34 C44 22 46 14 52 8 L60 11 C55 17 55 26 57 34 Z" fill="#23262c" stroke="#17191e" strokeWidth="1.3" />
        <path d="M114 34 C116 22 114 14 108 8 L100 11 C105 17 105 26 103 34 Z" fill="#23262c" stroke="#17191e" strokeWidth="1.3" />
        {/* tied loops */}
        <g fill="#1e2126" stroke="#17191e" strokeWidth="1.2" strokeLinejoin="round">
          <path d="M54 9 C48 3 44 2 41 6 C45 8 48 11 50 12 Z" />
          <path d="M54 9 C58 2 63 1 66 5 C62 8 59 11 57 12 Z" />
          <path d="M106 9 C100 3 96 2 93 6 C97 8 100 11 102 12 Z" />
          <path d="M106 9 C110 2 115 1 118 5 C114 8 111 11 109 12 Z" />
        </g>
        <circle cx="54" cy="10" r="2" fill="#0f1114" />
        <circle cx="106" cy="10" r="2" fill="#0f1114" />
      </g>
      {/* chest pocket with little cream label */}
      <path d="M66 46 L94 46 L93 66 Q80 70 67 66 Z" fill={pocketFill} stroke="#17191e" strokeWidth="1.2" />
      <path d="M67 48 L93 48" stroke={STITCH} strokeWidth="1.1" strokeDasharray="2.5 2.5" />
      <rect x="74" y="54" width="13" height="7.5" rx="1" fill={CREAM} stroke="#17191e" strokeWidth="1" />
      {/* waistband with gold hardware at both hips */}
      <path d="M40 72 Q80 78 120 72 L122 82 Q80 88 38 82 Z" fill="#22252a" stroke="#17191e" strokeWidth="1.2" />
      <circle cx="44" cy="77" r="2.6" fill="#b8944a" stroke="#17191e" strokeWidth=".9" />
      <circle cx="116" cy="77" r="2.6" fill="#b8944a" stroke="#17191e" strokeWidth=".9" />
      {/* slash pockets along the hips */}
      <path d="M42 86 Q56 90 62 98" fill="none" stroke={STITCH} strokeWidth="1.3" />
      <path d="M118 86 Q104 90 98 98" fill="none" stroke={STITCH} strokeWidth="1.3" />
      <path d="M42 86 Q56 90 62 98 M118 86 Q104 90 98 98" fill="none" stroke="#17191e" strokeWidth="2.4" opacity=".55" />
      {/* leg fold lines + inner seam stitching */}
      <path d="M52 104 C50 126 50 146 52 164 M108 104 C110 126 110 146 108 164" fill="none" stroke={STITCH} strokeWidth="1" opacity=".5" />
      <path d="M78 108 L79 166 M82 108 L83 166" fill="none" stroke={STITCH} strokeWidth=".9" strokeDasharray="2.5 2.5" opacity=".8" />
      {/* cuffs at the hems */}
      <path d="M34 158 L74 159 L74 172 L33 172 Z" fill="#22252a" stroke="#17191e" strokeWidth="1.1" />
      <path d="M86 159 L126 158 L127 172 L87 173 Z" fill="#22252a" stroke="#17191e" strokeWidth="1.1" />
      <path d="M34 160 L74 161 M86 161 L126 160" stroke={STITCH} strokeWidth=".9" strokeDasharray="2.5 2.5" opacity=".8" />
    </svg>
  );
}

// Perforation mask: punched circles around the edge, so the journal page shows
// through the scallops rather than a painted border.
function PerfMask({ id }) {
  const holes = [];
  const step = 14;
  for (let x = 7; x < 240; x += step) {
    holes.push([x, 0], [x, 300]);
  }
  for (let y = 7; y < 300; y += step) {
    holes.push([0, y], [240, y]);
  }
  return (
    <mask id={id}>
      <rect width="240" height="300" fill="white" />
      {holes.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="4.6" fill="black" />
      ))}
    </mask>
  );
}

export default function GarmentStamp({ compact = false }) {
  const uid = useId().replace(/[:]/g, "");
  const [flipped, setFlipped] = useState(false);

  const stamp = (
    <svg
      viewBox="0 0 240 300"
      role="img"
      aria-label="Postage-style stamp print of Lucy & Yak black cotton dungarees, UK listing checked 17 Dec 2026"
      className="gst-enter h-auto w-full"
      style={{ filter: "drop-shadow(0 16px 26px rgba(30,27,22,0.30))", transform: "rotate(-2.2deg)" }}
    >
      <defs>
        <PerfMask id={`gs-perf-${uid}`} />
        <pattern id={`gs-hatch-${uid}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="7" stroke={FIELD_DARK} strokeWidth="1.4" />
        </pattern>
      </defs>
      <g mask={`url(#gs-perf-${uid})`}>
        <rect width="240" height="300" fill={IVORY} />
        <rect x="14" y="14" width="212" height="272" fill={FIELD} />
        <rect x="14" y="14" width="212" height="272" fill={`url(#gs-hatch-${uid})`} opacity="0.35" />
        {/* ruler ticks down the left edge, like the specimen pages */}
        <g stroke={INK} strokeWidth="1">
          {Array.from({ length: 10 }).map((_, i) => (
            <line key={i} x1="14" y1={30 + i * 26} x2={i % 2 ? 24 : 30} y2={30 + i * 26} />
          ))}
        </g>
        {/* denomination + serial in the margins */}
        <text x="120" y="32" textAnchor="middle" fontFamily="'IBM Plex Mono', ui-monospace, monospace" fontSize="10" letterSpacing="2" fill={INK}>
          UK · {item.brand.toUpperCase()}
        </text>
        <text x="120" y="278" textAnchor="middle" fontFamily="'IBM Plex Mono', ui-monospace, monospace" fontSize="7.5" letterSpacing="1.4" fill={INK}>
          {item.id} · {item.checked.toUpperCase()}
        </text>
        {/* the garment plate */}
        <g transform="translate(40 44)">
          <GarmentArt width="160" height="190" />
        </g>
        {/* vermilion postmark, partly off the stamp */}
        <g className="gst-postmark" transform="translate(196 62) rotate(-16)" opacity="0.88">
          <circle r="34" fill="none" stroke={VERMILION} strokeWidth="2.6" />
          <circle r="26" fill="none" stroke={VERMILION} strokeWidth="1" />
          <text textAnchor="middle" dy="-7" fontFamily="'IBM Plex Mono', ui-monospace, monospace" fontSize="8.4" letterSpacing="1.2" fill={VERMILION}>UK</text>
          <text textAnchor="middle" dy="4" fontFamily="'IBM Plex Mono', ui-monospace, monospace" fontSize="7.6" fill={VERMILION}>LISTING</text>
          <text textAnchor="middle" dy="14" fontFamily="'IBM Plex Mono', ui-monospace, monospace" fontSize="7.6" fill={VERMILION}>17 DEC 2026</text>
        </g>
      </g>
      {/* attached price ticket, hanging past the perforation */}
      {!compact && (
        <g transform="translate(148 232) rotate(7)">
          <path d="M6 -4 C-2 -16 -10 -22 -18 -26" fill="none" stroke={INK} strokeWidth="1.2" />
          <rect x="0" y="-4" width="78" height="34" rx="4" fill={CREAM} stroke={INK} strokeWidth="1.4" />
          <circle cx="7" cy="13" r="2.4" fill="none" stroke={INK} strokeWidth="1.2" />
          <text x="42" y="12" textAnchor="middle" fontFamily="'IBM Plex Mono', ui-monospace, monospace" fontSize="12" fontWeight="bold" fill={INK}>
            {formatMoney(item.price / 100, item.currency, { minDigits: 0, maxDigits: 2 })}
          </text>
          <text x="42" y="24" textAnchor="middle" fontFamily="'IBM Plex Mono', ui-monospace, monospace" fontSize="6.6" letterSpacing="1" fill={INK}>
            UK 12 REG
          </text>
        </g>
      )}
    </svg>
  );

  if (compact) return stamp;

  return (
    <div>
      {flipped ? (
        <div className="gst-enter relative border border-journal-rule bg-journal-card p-5 font-grotesk text-sm text-journal-ink" style={{ transform: "rotate(-2.2deg)" }}>
          <p className="font-plexmono text-[10px] uppercase tracking-[0.18em] text-journal-stamp">Stamp · reverse</p>
          <dl className="mt-3 space-y-3">
            <div>
              <dt className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">Fit</dt>
              <dd className="mt-0.5 leading-relaxed">
                Adjustable tie straps; the Original cut sits loose around the hips. The listing has the size guide and on-body photos — a drawing can&rsquo;t tell you fit.
                {" "}<a href={item.url} target="_blank" rel="noreferrer" className="underline decoration-journal-stamp underline-offset-2">Product listing</a>
              </dd>
            </div>
            <div>
              <dt className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">Delivery options</dt>
              <dd className="mt-0.5 leading-relaxed">
                {item.deliveryOptions.map((d) => `${d.label} ${formatMoney(d.cost / 100, item.currency)}`).join(" · ")} for this under-£99 order.
              </dd>
            </div>
            <div>
              <dt className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">Returns</dt>
              <dd className="mt-0.5 leading-relaxed">
                Eligible UK postal refund return £4.95/order · size or colour exchange £3.95 · participating stores free. Separate from the Re:Yak voucher, which is store credit, not cash.
                {" "}<a href={item.returnsPolicyUrl} target="_blank" rel="noreferrer" className="underline decoration-journal-stamp underline-offset-2">Return charges</a>
              </dd>
            </div>
          </dl>
        </div>
      ) : (
        <div className="mx-auto w-[58%] md:w-full">{stamp}</div>
      )}
      <p className="mt-3 text-center">
        <button
          type="button"
          onClick={() => setFlipped((v) => !v)}
          className="font-plexmono text-[10px] font-bold uppercase tracking-[0.14em] text-journal-ink underline decoration-journal-stamp underline-offset-4 hover:text-journal-stamp focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
        >
          {flipped ? "Back to stamp" : "Fit · delivery · returns"}
        </button>
      </p>
    </div>
  );
}
