import React, { useId } from "react";

// Hand-authored two- and three-ink screenprint plates for the stamp album —
// category illustrations only, keyed by HS code. Each <g> draws inside a
// ~100×116 stamp face: ivory inset, ink engraving, chunky filled silhouette.
const IVORY = "#f7f1e2";

const hoodie = ({ ink }) => (
  <g>
    {/* hood behind the shoulders */}
    <path d="M34 36 Q33 13 50 14 Q67 13 66 36 L50 42 Z" fill={ink} />
    <path d="M39 33 Q40 21 50 21 Q60 21 61 33 L50 37 Z" fill={IVORY} stroke={ink} strokeWidth="1.1" />
    {/* body with both sleeves */}
    <path d="M34 36 Q50 43 66 36 L77 43 L85 75 L73 78 L68 57 L68 83 H32 V57 L27 78 L15 75 L23 43 Z" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    {/* cuffs + hem ribbing */}
    <path d="M16 71 L26 74 M74 74 L84 71" stroke={ink} strokeWidth="2.4" />
    <path d="M32 80 H68" stroke={ink} strokeWidth="2.4" strokeDasharray="3 2" />
    {/* drawstrings + kangaroo pocket */}
    <path d="M45 42 q-2 8 -3 12 M55 42 q2 8 3 12" fill="none" stroke={ink} strokeWidth="1.3" />
    <circle cx="42" cy="55" r="1.3" fill={ink} />
    <circle cx="58" cy="55" r="1.3" fill={ink} />
    <path d="M38 62 L62 62 L66 76 L34 76 Z" fill="none" stroke={ink} strokeWidth="1.4" strokeDasharray="3 2" />
  </g>
);

const trainers = ({ ink }) => (
  <g>
    {/* side profile: heel, quarter, toe */}
    <path d="M18 65 L21 42 Q26 39 32 46 Q40 54 46 38 L53 37 Q65 54 80 56 Q89 58 87 66 Q61 74 18 68 Z" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    {/* heel counter + toe cap panels */}
    <path d="M18 65 L21 42 Q26 39 31 45 L28 66 Z" fill={ink} opacity="0.85" />
    <path d="M74 57 Q85 57 85 65 Q79 68 71 66 Q76 62 74 57 Z" fill="none" stroke={ink} strokeWidth="1.1" />
    {/* laces */}
    <path d="M38 52 l12 -6 M42 58 l12 -6 M46 64 l12 -6" stroke={ink} strokeWidth="1.4" />
    {/* midsole + tread sole */}
    <path d="M16 68 Q50 75 87 66 L88 71 Q50 80 16 74 Z" fill={ink} />
    <path d="M17 71 Q50 77 87 68" fill="none" stroke={IVORY} strokeWidth="1" />
    <path d="M22 75 v3 M32 76.5 v3 M42 77.5 v3 M52 77.5 v3 M62 76.5 v3 M72 75 v3" stroke={ink} strokeWidth="1.4" />
  </g>
);

const dress = ({ ink }) => (
  <g>
    <path d="M44 28 L56 28 L59 46 L41 46 Z" fill={ink} />
    <path d="M47 28 L50 34 L53 28" fill="none" stroke={IVORY} strokeWidth="1.2" />
    <rect x="40" y="44" width="20" height="5" fill={ink} />
    <rect x="47" y="42.5" width="6" height="7" rx="1" fill={ink} stroke={IVORY} strokeWidth="1" />
    <path d="M40 49 Q50 53 60 49 L73 84 Q50 92 27 84 Z" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    <path d="M44 52 Q40 66 38 82 M50 53 L50 84 M56 52 Q60 66 62 82" fill="none" stroke={ink} strokeWidth="1" opacity="0.8" />
    <path d="M30 84 Q50 90 70 84" fill="none" stroke={ink} strokeWidth="1.2" strokeDasharray="3 2" />
  </g>
);

const bag = ({ ink }) => (
  <g>
    <path d="M40 46 Q40 30 50 30 Q60 30 60 46" fill="none" stroke={ink} strokeWidth="2.4" />
    <path d="M44 46 Q44 36 50 36 Q56 36 56 46" fill="none" stroke={ink} strokeWidth="1.4" />
    <path d="M30 48 L70 48 L74 80 L26 80 Z" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    <path d="M30 48 L70 48 L66 62 L34 62 Z" fill={ink} />
    <circle cx="50" cy="60" r="3" fill={IVORY} stroke={ink} strokeWidth="1.2" />
    <path d="M33 76 h34 M33 72 h34" stroke={ink} strokeWidth="0.8" strokeDasharray="2 2" opacity="0.7" />
  </g>
);

const coffee = ({ ink }) => (
  <g>
    <path d="M34 46 Q50 54 66 46 L68 82 L32 82 Z" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    <path d="M34 46 Q50 38 66 46" fill="none" stroke={ink} strokeWidth="1.6" />
    <path d="M38 48 Q50 54 62 48" fill={ink} />
    <path d="M32 82 L68 82" stroke={ink} strokeWidth="1.4" />
    <path d="M36 60 h0 M40 56 h0" stroke={ink} />
    <ellipse cx="45" cy="62" rx="5" ry="3.4" fill={ink} transform="rotate(-18 45 62)" />
    <ellipse cx="56" cy="66" rx="5" ry="3.4" fill={ink} transform="rotate(14 56 66)" />
    <ellipse cx="47" cy="73" rx="5" ry="3.4" fill={ink} transform="rotate(-8 47 73)" />
    <path d="M42 61 q3 2 6 0 M53 65 q3 2 6 0 M44 72 q3 2 6 0" fill="none" stroke={IVORY} strokeWidth="1" />
    <path d="M66 74 q6 2 7 6" fill="none" stroke={ink} strokeWidth="1.2" />
    <ellipse cx="75" cy="83" rx="4.4" ry="3" fill={ink} />
  </g>
);

const jeans = ({ ink }) => (
  <g>
    <rect x="35" y="30" width="30" height="8" fill={ink} />
    <circle cx="50" cy="34" r="1.6" fill={IVORY} />
    <path d="M35 38 L33 82 L46 82 L49 50 L51 50 L54 82 L67 82 L65 38 Z" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    <path d="M50 38 L50 47" stroke={ink} strokeWidth="1.4" />
    <path d="M38 42 q4 3 8 1 M54 43 q4 2 8 -1" fill="none" stroke={ink} strokeWidth="1.1" />
    <path d="M37 40 L35 78 M63 40 L65 78" fill="none" stroke={ink} strokeWidth="0.9" strokeDasharray="2.5 2" />
    <path d="M33 75 L46 75 M54 75 L67 75" stroke={ink} strokeWidth="2.6" />
  </g>
);

const toyBear = ({ ink }) => (
  <g>
    <circle cx="40" cy="36" r="5" fill={ink} />
    <circle cx="60" cy="36" r="5" fill={ink} />
    <circle cx="40" cy="36" r="2.2" fill={IVORY} />
    <circle cx="60" cy="36" r="2.2" fill={IVORY} />
    <circle cx="50" cy="46" r="13" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    <ellipse cx="50" cy="50" rx="5" ry="3.6" fill="none" stroke={ink} strokeWidth="1.2" />
    <circle cx="45" cy="43" r="1.5" fill={ink} />
    <circle cx="55" cy="43" r="1.5" fill={ink} />
    <path d="M48 49 h4 l-2 2.4 z" fill={ink} />
    <path d="M36 62 Q50 55 64 62 L66 80 Q50 87 34 80 Z" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    <ellipse cx="50" cy="72" rx="7" ry="5" fill="none" stroke={ink} strokeWidth="1.1" strokeDasharray="2.5 2" />
    <ellipse cx="36" cy="66" rx="4" ry="7" fill={IVORY} stroke={ink} strokeWidth="1.4" transform="rotate(18 36 66)" />
    <ellipse cx="64" cy="66" rx="4" ry="7" fill={IVORY} stroke={ink} strokeWidth="1.4" transform="rotate(-18 64 66)" />
  </g>
);

const tee = ({ ink }) => (
  <g>
    <path d="M38 32 L46 27 Q50 31 54 27 L62 32 L72 40 L66 48 L62 45 L62 80 L38 80 L38 45 L34 48 L28 40 Z" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    <path d="M46 28 Q50 33 54 28" fill="none" stroke={ink} strokeWidth="1.4" />
    <path d="M38 48 L62 48 M38 56 L62 56 M38 64 L62 64 M38 72 L62 72" stroke={ink} strokeWidth="2.4" />
    <path d="M30 41 L36 47 M70 41 L64 47" stroke={ink} strokeWidth="1.2" />
  </g>
);

const chocolate = ({ ink }) => (
  <g>
    <rect x="34" y="30" width="28" height="34" fill={ink} />
    <path d="M41.3 30 L41.3 64 M48.6 30 L48.6 64 M55.9 30 L55.9 64 M34 41.3 L62 41.3 M34 52.6 L62 52.6" stroke={IVORY} strokeWidth="1.1" />
    <path d="M62 64 L82 76 L68 84 L56 72 Z" fill={IVORY} stroke={ink} strokeWidth="1.5" />
    <path d="M62 70 L74 78 M58 66 L70 76" stroke={ink} strokeWidth="0.9" strokeDasharray="2 2" />
    <path d="M30 66 L62 64 L56 72 L30 74 Z" fill={ink} />
  </g>
);

const boots = ({ ink }) => (
  <g>
    <path d="M54 30 L70 30 L70 62 L54 62 Z" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    <path d="M54 62 L70 62 Q82 64 82 72 L82 76 L28 76 L32 68 L54 62 Z" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    <rect x="28" y="74" width="54" height="4.5" fill={ink} />
    <path d="M56 36 l8 5 M64 36 l-8 5 M56 44 l8 5 M64 44 l-8 5 M56 52 l8 5 M64 52 l-8 5" stroke={ink} strokeWidth="1.3" />
    <circle cx="56" cy="36" r="1" fill={ink} /><circle cx="64" cy="36" r="1" fill={ink} />
    <circle cx="56" cy="44" r="1" fill={ink} /><circle cx="64" cy="44" r="1" fill={ink} />
    <circle cx="56" cy="52" r="1" fill={ink} /><circle cx="64" cy="52" r="1" fill={ink} />
    <path d="M40 68 Q52 66 60 66" fill="none" stroke={ink} strokeWidth="1.1" />
  </g>
);

const tea = ({ ink }) => (
  <g>
    <ellipse cx="46" cy="62" rx="18" ry="14" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    <path d="M36 50 Q46 44 56 50" fill="none" stroke={ink} strokeWidth="1.5" />
    <circle cx="46" cy="47" r="2" fill={ink} />
    <path d="M62 56 Q74 52 78 42 L80 44 Q76 58 62 66 Z" fill={IVORY} stroke={ink} strokeWidth="1.4" />
    <path d="M28 56 Q20 60 28 70" fill="none" stroke={ink} strokeWidth="1.8" />
    <path d="M44 36 Q52 28 60 33 Q52 40 44 36 Z" fill={ink} />
    <path d="M52 34 q4 -4 8 -3" fill="none" stroke={ink} strokeWidth="1" />
    <path d="M36 70 q10 4 20 0" fill="none" stroke={ink} strokeWidth="1" opacity="0.8" />
  </g>
);

const laptop = ({ ink }) => (
  <g>
    <rect x="30" y="30" width="40" height="30" rx="1" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    <rect x="34" y="34" width="32" height="22" fill={ink} />
    <path d="M38 40 h14 M38 44 h20 M38 48 h10 M38 52 h16" stroke={IVORY} strokeWidth="1.3" />
    <path d="M26 64 L74 64 L80 78 L20 78 Z" fill={IVORY} stroke={ink} strokeWidth="1.6" />
    <path d="M30 68 h40 M32 72 h36 M34 76 h32" stroke={ink} strokeWidth="0.9" strokeDasharray="2.4 2" />
    <rect x="46" y="70" width="8" height="4" fill="none" stroke={ink} strokeWidth="1" />
  </g>
);

const PLATE_ART = {
  "6110": hoodie, "6404": trainers, "6204": dress, "4202": bag,
  "090111": coffee, "6203": jeans, "9503": toyBear, "6109": tee,
  "1806": chocolate, "6403": boots, "0902": tea, "847130": laptop,
};

// One stamp face: perforated cream edge (mask with unique id), pastel inked
// field, double keyline, engraved lines, the plate art, plate number and name.
export default function StampArt({ plate, index = 0, postmarkCode = null, className = "" }) {
  const uid = useId().replace(/:/g, "");
  const Art = PLATE_ART[plate.hs];
  const num = String(index + 1).padStart(2, "0");
  return (
    <svg viewBox="0 0 100 116" className={className} aria-hidden="true">
      <defs>
        <mask id={`perf-${uid}`}>
          <rect width="100" height="116" fill="#fff" />
          {Array.from({ length: 11 }, (_, i) => (
            <circle key={`t${i}`} cx={4.6 + i * 9.1} cy="0" r="2.2" fill="#000" />
          ))}
          {Array.from({ length: 11 }, (_, i) => (
            <circle key={`b${i}`} cx={4.6 + i * 9.1} cy="116" r="2.2" fill="#000" />
          ))}
          {Array.from({ length: 13 }, (_, i) => (
            <circle key={`l${i}`} cx="0" cy={4.4 + i * 8.9} r="2.2" fill="#000" />
          ))}
          {Array.from({ length: 13 }, (_, i) => (
            <circle key={`r${i}`} cx="100" cy={4.4 + i * 8.9} r="2.2" fill="#000" />
          ))}
        </mask>
      </defs>
      <g mask={`url(#perf-${uid})`}>
        <rect width="100" height="116" fill="#f6efe0" />
        <rect x="5" y="5" width="90" height="106" fill={plate.field} />
        {Array.from({ length: 10 }, (_, i) => (
          <line key={i} x1="8" x2="92" y1={16 + i * 8.4} y2={16 + i * 8.4} stroke={plate.ink} strokeWidth="0.5" opacity="0.16" />
        ))}
        <rect x="7" y="7" width="86" height="102" fill="none" stroke={plate.ink} strokeWidth="1" />
        <rect x="9" y="9" width="82" height="98" fill="none" stroke={plate.ink} strokeWidth="0.5" />
        {Art ? <Art ink={plate.ink} /> : null}
        <text x="12" y="17" fontFamily="'IBM Plex Mono', monospace" fontSize="7.5" fill={plate.ink}>{num}</text>
        <text x="50" y="103" textAnchor="middle" fontFamily="'IBM Plex Mono', monospace" fontSize="10" fontWeight="600"
          fill={plate.ink} textLength={Math.min(plate.name.length * 6.6, 76)} lengthAdjust="spacingAndGlyphs">
          {plate.name.toUpperCase()}
        </text>
        {postmarkCode ? (
          <g key={postmarkCode} className="sa-cancel" opacity="0.85">
            <path d="M8 34 Q18 26 28 34 T48 34 T68 34 T88 34" fill="none" stroke={plate.ink} strokeWidth="1.6" />
            <path d="M8 42 Q18 34 28 42 T48 42 T68 42 T88 42" fill="none" stroke={plate.ink} strokeWidth="1.4" />
            <circle cx="77" cy="30" r="11" fill="none" stroke={plate.ink} strokeWidth="1.6" />
            <circle cx="77" cy="30" r="8.6" fill="none" stroke={plate.ink} strokeWidth="0.8" />
            <text x="77" y="33" textAnchor="middle" fontFamily="'IBM Plex Mono', monospace" fontSize="8" fontWeight="700" fill={plate.ink}>{postmarkCode}</text>
          </g>
        ) : null}
      </g>
    </svg>
  );
}
