import React from "react";

// Small hand-drawn tally: one mark per wear, gates of five, wrapping to the
// width available (four gates a row) up to 100 wears. Shared by the landing
// ticket and the journal's garment cards. The newest mark draws itself in —
// off under reduced motion (the stroke is simply complete).
const MARKS_PER_ROW = 20;

export default function Tally({ wears, className = "" }) {
  const marks = Math.min(Math.max(0, Math.floor(wears)), 100);
  if (marks === 0) return null;
  const rows = Math.ceil(marks / MARKS_PER_ROW);
  const isNewest = (i) => i === marks - 1;
  return (
    <svg
      className={`j-tally ${className}`}
      viewBox={`0 0 ${Math.min(marks, MARKS_PER_ROW) === MARKS_PER_ROW ? 4 * 16 : Math.ceil(Math.min(marks, MARKS_PER_ROW) / 5) * 16} ${rows * 20}`}
      aria-hidden="true"
      width={Math.min(marks, MARKS_PER_ROW) === MARKS_PER_ROW ? 4 * 8 : Math.ceil(Math.min(marks, MARKS_PER_ROW) / 5) * 8}
      height={rows * 10}
    >
      {Array.from({ length: marks }).map((_, i) => {
        const row = Math.floor(i / MARKS_PER_ROW);
        const inRow = i % MARKS_PER_ROW;
        const g = Math.floor(inRow / 5);
        const k = inRow % 5;
        const y = row * 20;
        return k < 4 ? (
          <line
            key={i}
            className={isNewest(i) ? "j-tally-new" : undefined}
            x1={g * 16 + 3 + k * 3.4} y1={y + 3} x2={g * 16 + 3 + k * 3.4} y2={y + 17}
          />
        ) : (
          <line
            key={i}
            className={isNewest(i) ? "j-tally-new" : undefined}
            x1={g * 16 + 1} y1={y + 16.5} x2={g * 16 + 14.5} y2={y + 3.5}
          />
        );
      })}
    </svg>
  );
}
