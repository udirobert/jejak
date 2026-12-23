import { useCallback, useRef } from "react";
import { tickHaptic } from "@/lib/haptics";

// Slider detent feedback, one pattern everywhere (docs/consumer-feel.md §4):
// call the returned handler with each new value; a 2ms tick fires only when
// crossing a `step` boundary — never continuously while dragging. No-ops on
// iOS (no vibration API), where the spring figures carry the feel.
export function useSliderTick(step = 10) {
  const prev = useRef(null);
  return useCallback(
    (next) => {
      tickHaptic(prev.current, next, step);
      prev.current = next;
    },
    [step],
  );
}
