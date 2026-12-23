import { useEffect, useRef, useState } from "react";

// Pull-to-refresh on window scroll (docs/consumer-feel.md §7): drag down from
// the very top past `threshold` px, release to refresh. Returns {pull,
// refreshing} for an indicator: pull is the (resisted) drag distance in px.
// Desktop unaffected (touch only — mouse drags don't fire touch events the
// same way, and scrollY guard keeps it at the top only).
export function usePullToRefresh(onRefresh, threshold = 72) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(null);
  const pullRef = useRef(0);
  const refreshingRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  useEffect(() => {
    const setPullBoth = (v) => { pullRef.current = v; setPull(v); };
    const onStart = (e) => {
      if (refreshingRef.current || window.scrollY > 0) return;
      startY.current = e.touches[0].clientY;
    };
    const onMove = (e) => {
      if (startY.current == null || refreshingRef.current || window.scrollY > 0) return;
      const dy = e.touches[0].clientY - startY.current;
      // resisted pull: grows fast then asymptotically
      setPullBoth(dy <= 0 ? 0 : Math.min(96, dy * 0.55));
    };
    const onEnd = async () => {
      const should = pullRef.current >= threshold && !refreshingRef.current;
      startY.current = null;
      setPullBoth(0);
      if (!should) return;
      refreshingRef.current = true;
      setRefreshing(true);
      try {
        await onRefreshRef.current?.();
      } finally {
        refreshingRef.current = false;
        setRefreshing(false);
      }
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [threshold]);

  return { pull, refreshing };
}
