import React, { useId } from "react";

// Jaya — an original hand-drawn fashion companion. Pure inline SVG, no remote
// assets: reuse at any size (e.g. film frames via outerHTML). Fabric and
// outfit switch with the same stamps as the album; she illustrates outfits,
// never fit.
const TONES = {
  cotton: ["#1c1e23", "#2e3035", "#3e4047", "#17191e"],
  green: ["#1f4a3c", "#295747", "#437464", "#16382b"],
  cord: ["#26282d", "#33353b", "#43454c", "#1d1f24"],
  denim: ["#33475c", "#415971", "#5d7b96", "#293e50"],
};

const INK = "#241d15";
const SKIN = "#8a5638";
const SKIN_HI = "#a66b45";
const BLUSH = "#c06a4a";
const HAIR = "#241811";
const GOLD = "#c8944a";
const CREAM = "#f2e9d5";
const VERMIL = "#b34429";
const RUST = "#a5492f";
const SAGE = "#8ba383";

export default function Jaya({
  className = "",
  top = "6109",
  feet = "6404",
  bag = false,
  fabric = "cotton",
  mood = "smile",
  pose = "rest",
  speaking = false,
}) {
  const uid = useId().replace(/:/g, "");
  const t = TONES[fabric] || TONES.cotton;
  const hoodie = top === "6110";
  const boots = feet === "6403";
  const sleeve = hoodie ? RUST : CREAM;
  const sleeveInk = hoodie ? "#5e2a1c" : "#4a3b28";
  const present = pose === "present";
  const curious = mood === "curious";

  return (
    <svg viewBox="0 -14 260 474" className={className} role="img" data-jaya=""
      aria-label={`Jaya wearing ${fabric} dungarees${hoodie ? " and a hoodie" : " and a striped tee"}${boots ? ", boots" : ", trainers"}${bag ? " and a bag" : ""}`}>
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          [data-jaya] [data-eyes] { animation: jaya-blink 4.8s ease-in-out infinite; transform-origin: 130px 88px; }
        }
        @keyframes jaya-blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(0.08); } }
      `}</style>
      <defs>
        <linearGradient id={`jg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={t[1]} /><stop offset=".45" stopColor={t[0]} /><stop offset="1" stopColor={t[3]} />
        </linearGradient>
        <pattern id={`jr-${uid}`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform={fabric === "green" || fabric === "cord" ? "rotate(0)" : "rotate(27)"}>
          <path d="M0 0V4" stroke="#fff9e5" strokeOpacity={fabric === "green" || fabric === "cord" ? ".22" : ".12"} strokeWidth=".7" />
        </pattern>
      </defs>

      {/* ── ground shadow ── */}
      <ellipse cx="128" cy="446" rx="86" ry="10" fill={INK} opacity=".14" />

      {/* ── legs in dungaree fabric ── */}
      <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
        <path d="M91 252 Q86 328 81 404 L119 404 Q118 328 131 266 L131 252 Z" fill={`url(#jg-${uid})`} />
        <path d="M91 252 Q86 328 81 404 L119 404 Q118 328 131 266 L131 252 Z" fill={`url(#jr-${uid})`} />
        <path d="M131 252 L131 266 Q140 328 145 404 L183 404 Q179 328 171 252 Z" fill={`url(#jg-${uid})`} />
        <path d="M131 252 L131 266 Q140 328 145 404 L183 404 Q179 328 171 252 Z" fill={`url(#jr-${uid})`} />
      </g>
      {/* rolled cuffs + seam hatching */}
      <g stroke={CREAM} strokeWidth="1" strokeDasharray="2.5 2" fill="none" opacity=".85">
        <path d="M83 398 L119 398 M147 398 L183 398" />
      </g>
      <rect x="80" y="396" width="40" height="9" rx="3" fill={t[2]} stroke={INK} strokeWidth="1.3" />
      <rect x="144" y="396" width="40" height="9" rx="3" fill={t[2]} stroke={INK} strokeWidth="1.3" />

      {/* ── shoes ── */}
      {boots ? (
        <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
          <path d="M86 404 L118 404 L120 428 L124 434 L88 434 C82 424 84 412 86 404 Z" fill="#c08b3e" />
          <path d="M84 430 L126 430 L128 440 L82 440 Z" fill="#6d5526" />
          <path d="M92 408 L92 426 M98 407 L98 427 M104 408 L104 426" fill="none" stroke="#8a5f28" strokeWidth="1.4" />
          <path d="M146 404 L178 404 C180 412 182 424 176 434 L140 434 L144 428 Z" fill="#c08b3e" />
          <path d="M138 430 L180 430 L182 440 L136 440 Z" fill="#6d5526" />
          <path d="M156 408 L156 426 M162 407 L162 427 M168 408 L168 426" fill="none" stroke="#8a5f28" strokeWidth="1.4" />
        </g>
      ) : (
        <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          <path d="M84 414 C84 406 92 402 102 403 L116 405 C124 407 128 412 128 418 L128 424 L84 424 Z" fill="#f2ede0" />
          <path d="M84 421 L128 421 L128 430 L84 430 Z" fill="#d8cfba" />
          <path d="M146 405 L160 403 C170 402 178 406 178 414 L178 424 L134 424 L134 418 C134 412 138 407 146 405 Z" fill="#f2ede0" />
          <path d="M134 421 L178 421 L178 430 L134 430 Z" fill="#d8cfba" />
          <path d="M94 409 L112 411 M94 414 L114 415 M166 409 L148 411 M166 414 L146 415" stroke={INK} strokeWidth="1" fill="none" />
        </g>
      )}

      {/* ── torso: shirt or hoodie peeking out ── */}
      <g stroke={sleeveInk} strokeWidth="1.6" strokeLinejoin="round">
        {hoodie ? (
          <>
            <path d="M84 156 C74 138 78 122 96 116 L164 116 C182 122 186 138 176 156 L168 200 L92 200 Z" fill={sleeve} />
            <path d="M96 116 Q130 96 164 116 L158 132 Q130 116 102 132 Z" fill={sleeve} />
            <path d="M118 128 C118 142 117 150 116 158 M142 128 C142 142 143 150 144 158" fill="none" stroke="#f0ead8" strokeWidth="1.8" />
          </>
        ) : (
          <>
            <path d="M84 156 C74 138 80 122 98 116 L162 116 C180 122 186 138 176 156 L168 200 L92 200 Z" fill={sleeve} />
            <path d="M104 118 Q130 132 156 118" fill="none" stroke={sleeveInk} strokeWidth="2.4" />
            {[134, 146, 158, 170, 182].map((y) => (
              <path key={y} d={`M86 ${y} L174 ${y}`} stroke={VERMIL} strokeWidth="3" fill="none" opacity=".65" />
            ))}
          </>
        )}
      </g>

      {/* ── arms: left hand on hip, right presents or rests ── */}
      <g stroke={sleeveInk} strokeWidth="1.6" strokeLinejoin="round">
        {/* left arm bent to hip */}
        <path d="M90 130 C68 142 58 168 62 196 L76 226 C80 234 90 236 94 230 L80 202 C78 180 84 158 96 146 Z" fill={sleeve} />
        <path d="M76 224 C72 232 74 240 82 243 C92 246 100 242 102 234 L94 226 C86 231 82 230 76 224 Z" fill={SKIN} stroke={INK} />
        {/* right arm */}
        {present ? (
          <>
            <path d="M170 130 C192 142 206 164 212 190 L222 212 L204 220 L192 196 C188 176 180 158 168 146 Z" fill={sleeve} />
            {/* open presenting palm */}
            <g fill={SKIN} stroke={INK} strokeWidth="1.4">
              <path d="M206 214 C214 206 228 202 240 206 C248 208 252 214 250 221 C246 229 236 233 226 231 C218 229 210 224 206 214 Z" />
              <path d="M236 205 C241 203 247 205 248 209 M228 203 C233 200 240 200 243 205 M219 208 C224 204 232 203 236 206" fill="none" stroke={INK} strokeWidth="1.2" />
            </g>
          </>
        ) : (
          <>
            <path d="M170 130 C190 142 198 168 196 196 L188 232 C186 240 176 242 172 236 L180 200 C182 180 178 158 166 146 Z" fill={sleeve} />
            <path d="M188 230 C192 238 190 246 182 248 C174 250 166 246 166 238 L172 232 C178 237 182 236 188 230 Z" fill={SKIN} stroke={INK} />
          </>
        )}
      </g>

      {/* ── dungarees: bib + straps over the torso ── */}
      <g stroke={INK} strokeWidth="1.7" strokeLinejoin="round">
        <path d="M101 157 L159 157 Q158 185 170 200 Q177 235 171 273 L91 273 Q85 232 92 200 Q103 180 101 157 Z" fill={`url(#jg-${uid})`} />
        <path d="M101 157 L159 157 Q158 185 170 200 Q177 235 171 273 L91 273 Q85 232 92 200 Q103 180 101 157 Z" fill={`url(#jr-${uid})`} />
        {/* bib */}
        <path d="M104 132 L156 132 L160 168 Q130 178 100 168 Z" fill={t[1]} />
        <path d="M104 132 L156 132 L160 168 Q130 178 100 168 Z" fill={`url(#jr-${uid})`} />
        {/* straps */}
        <path d="M106 132 C104 118 106 108 112 100 L122 104 C116 112 116 122 118 132 Z" fill={t[0]} />
        <path d="M154 132 C156 118 154 108 148 100 L138 104 C144 112 144 122 142 132 Z" fill={t[0]} />
        {/* buttons, label, patch pockets */}
        <circle cx="112" cy="136" r="3.2" fill={GOLD} />
        <circle cx="148" cy="136" r="3.2" fill={GOLD} />
        <rect x="122" y="146" width="16" height="9" rx="1.5" fill={CREAM} stroke={INK} strokeWidth="1" />
        <path d="M112 162 L150 162 L148 178 L114 178 Z" fill="none" stroke={CREAM} strokeWidth="1" strokeDasharray="2.5 2" opacity=".85" />
        <path d="M104 226 L124 226 L122 246 L102 246 Z M140 226 L160 226 L162 246 L142 246 Z" fill={t[0]} opacity=".8" />
        <path d="M97 204 Q130 212 165 204 M99 216 Q130 224 163 216" fill="none" stroke={CREAM} strokeWidth="1" strokeDasharray="2.5 2" opacity=".8" />
      </g>
      {/* fabric highlights */}
      <path d="M100 182 Q110 198 108 226 Q100 216 98 194 Z M164 182 Q154 198 156 226 Q164 216 166 194 Z" fill={t[2]} opacity=".5" />

      {/* ── bag over everything ── */}
      {bag ? (
        <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          <path d="M100 118 L176 250" stroke="#5d6b4f" strokeWidth="7" fill="none" />
          <rect x="158" y="238" width="52" height="40" rx="5" fill={SAGE} />
          <path d="M158 252 L210 252" fill="none" stroke="#3c4a35" strokeWidth="1.6" />
          <circle cx="184" cy="246" r="2.6" fill="#3c4a35" />
        </g>
      ) : null}

      {/* ── neck + head ── */}
      <path d="M118 108 L142 108 L140 128 Q130 134 120 128 Z" fill={SKIN} stroke={INK} strokeWidth="1.4" />
      <path d="M120 116 Q130 122 140 116 L140 124 Q130 130 120 124 Z" fill="#6d3f27" opacity=".5" />

      {/* hair mass behind head: espresso curly bun + wisps */}
      <g fill={HAIR} stroke="#120b06" strokeWidth="1.4">
        <circle cx="130" cy="52" r="42" />
        <circle cx="96" cy="62" r="20" />
        <circle cx="164" cy="62" r="20" />
        <circle cx="130" cy="18" r="26" />
        <circle cx="104" cy="26" r="16" />
        <circle cx="156" cy="26" r="16" />
        <path d="M88 70 C80 92 82 108 90 118 C84 96 88 82 94 72 Z" />
        <path d="M172 70 C180 92 178 108 170 118 C176 96 172 82 166 72 Z" />
      </g>
      {/* curl texture */}
      <g fill="none" stroke="#4a3120" strokeWidth="1.3" strokeLinecap="round">
        <path d="M112 22 C120 16 132 16 138 22 M102 40 C110 34 120 34 126 40 M138 36 C146 30 156 32 160 38 M96 56 C100 50 108 48 114 52 M146 56 C152 50 160 50 164 56" />
      </g>
      {/* ochre tied headband */}
      <path d="M92 60 Q130 42 168 60 L166 74 Q130 56 94 74 Z" fill="#c9862e" stroke={INK} strokeWidth="1.4" />
      <path d="M104 62 L110 52 M120 58 L126 48 M138 56 L144 48 M154 60 L160 52" stroke="#8a5f1c" strokeWidth="1.4" fill="none" />
      <path d="M166 62 L182 54 L178 68 L186 66 L172 76 Z" fill="#c9862e" stroke={INK} strokeWidth="1.3" />

      {/* face */}
      <path d="M96 72 C92 96 96 116 110 128 C122 138 140 138 152 128 C164 116 168 96 164 72 C158 60 146 54 130 54 C114 54 102 60 96 72 Z"
        fill={SKIN} stroke={INK} strokeWidth="1.6" />
      {/* blush */}
      <ellipse cx="106" cy="102" rx="9" ry="5" fill={BLUSH} opacity=".5" />
      <ellipse cx="154" cy="102" rx="9" ry="5" fill={BLUSH} opacity=".5" />
      {/* ears + gold hoops */}
      <circle cx="92" cy="94" r="6" fill={SKIN} stroke={INK} strokeWidth="1.3" />
      <circle cx="168" cy="94" r="6" fill={SKIN} stroke={INK} strokeWidth="1.3" />
      <circle cx="92" cy="103" r="4.5" fill="none" stroke={GOLD} strokeWidth="2" />
      <circle cx="168" cy="103" r="4.5" fill="none" stroke={GOLD} strokeWidth="2" />

      {/* brows — data-brow for expression; curious raises the right one */}
      <g data-brow="" stroke={HAIR} strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M106 78 Q114 72 122 77" />
        <path d={curious ? "M138 74 Q146 66 154 71" : "M138 77 Q146 72 154 77"} />
      </g>
      {/* eyes */}
      <g data-eyes="">
        <path d="M104 88 Q113 82 122 88 Q113 93 104 88 Z" fill={CREAM} stroke={INK} strokeWidth="1.2" />
        <path d="M138 88 Q147 82 156 88 Q147 93 138 88 Z" fill={CREAM} stroke={INK} strokeWidth="1.2" />
        <circle cx="113" cy="87.5" r="3" fill="#1c120c" />
        <circle cx="147" cy="87.5" r="3" fill="#1c120c" />
        <circle cx="114.2" cy="86.4" r="1" fill="#fff" />
        <circle cx="148.2" cy="86.4" r="1" fill="#fff" />
        <path d="M102 86 Q112 80 124 85 M136 85 Q148 80 158 86" fill="none" stroke={INK} strokeWidth="1.4" />
      </g>
      {/* nose + freckles */}
      <path d="M128 92 C126 98 124 102 127 105 Q130 107 133 105" fill="none" stroke="#5e3520" strokeWidth="1.5" strokeLinecap="round" />
      <g fill="#5e3520" opacity=".6">
        <circle cx="112" cy="97" r="1" /><circle cx="118" cy="99" r=".9" /><circle cx="124" cy="97" r="1" />
        <circle cx="136" cy="97" r="1" /><circle cx="142" cy="99" r=".9" /><circle cx="148" cy="97" r="1" />
      </g>
      {/* mouth — data-mouth can be morphed for speech */}
      <g data-mouth="">
        {speaking ? (
          <g>
            <path d="M116 112 Q130 108 144 112 Q142 122 130 123 Q118 122 116 112 Z" fill="#6d2c1c" stroke={INK} strokeWidth="1.4" />
            <path d="M120 112 Q130 110 140 112" fill="none" stroke="#fff" strokeWidth="1.4" />
          </g>
        ) : (
          <path d="M114 111 Q130 124 146 111 Q140 118 130 118 Q120 118 114 111 Z" fill="#7d3b28" stroke={INK} strokeWidth="1.4" />
        )}
      </g>
      {/* jaw highlight */}
      <path d="M108 124 Q130 136 152 124" fill="none" stroke={SKIN_HI} strokeWidth="1.6" opacity=".7" strokeLinecap="round" />
    </svg>
  );
}
