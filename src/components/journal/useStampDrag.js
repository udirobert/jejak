import { useCallback, useEffect, useRef, useState } from "react";

function hits(ref, event) {
  const r = ref?.current?.getBoundingClientRect();
  return Boolean(r && event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom);
}

// Shared pointer drag for outfit/comparison stamps. A ~6px threshold starts a
// real drag on the primary pointer; anything shorter stays an ordinary click,
// and the first click after a completed drag is suppressed — keyboard clicks
// (detail 0) are never suppressed. The drop target is a ref hit-tested on
// release so dragged ghosts can live in a document.body portal.
export function useStampDrag(targetRef, onDrop) {
  const [ghost, setGhost] = useState(null); // { key, x, y } for a portal ghost
  const [over, setOver] = useState(false);
  const enabled = Boolean(onDrop);
  const st = useRef({ key: null, id: null, x0: 0, y0: 0, active: false, suppress: false });

  const cancel = useCallback(() => {
    if (st.current.active) st.current.suppress = true;
    st.current.key = null;
    st.current.id = null;
    st.current.active = false;
    setGhost(null);
    setOver(false);
  }, []);

  const finish = useCallback((e) => {
    const drop = st.current.active && hits(targetRef, e);
    const key = st.current.key;
    cancel();
    if (drop) onDrop?.(key);
  }, [cancel, onDrop, targetRef]);

  // Disabled drag (e.g. lens switch) or unmount must clear any live ghost.
  useEffect(() => {
    if (!enabled) cancel();
    return cancel;
  }, [enabled, cancel]);

  // Escape cancels an in-flight drag only — unrelated modals keep their Esc.
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && st.current.active) cancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cancel]);

  const bind = useCallback((key) => ({
    onPointerDown: (e) => {
      if (!e.isPrimary || e.button !== 0 || st.current.id != null) return;
      st.current.suppress = false;
      st.current.key = key;
      st.current.id = e.pointerId;
      st.current.x0 = e.clientX;
      st.current.y0 = e.clientY;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e) => {
      if (st.current.key !== key || st.current.id !== e.pointerId) return;
      if (!st.current.active && Math.hypot(e.clientX - st.current.x0, e.clientY - st.current.y0) < 6) return;
      st.current.active = true;
      const inside = hits(targetRef, e);
      setOver(inside);
      setGhost({ key, x: e.clientX, y: e.clientY });
    },
    onPointerUp: (e) => { if (st.current.key === key && st.current.id === e.pointerId) finish(e); },
    onPointerCancel: (e) => { if (st.current.id === e.pointerId) cancel(); },
    onLostPointerCapture: (e) => { if (st.current.id === e.pointerId) cancel(); },
    onClickCapture: (e) => {
      if (!st.current.suppress || e.detail === 0) return;
      st.current.suppress = false;
      e.preventDefault();
      e.stopPropagation();
    },
    style: { touchAction: "none" },
  }), [cancel, finish, targetRef]);

  return { bind, dragging: ghost?.key ?? null, over, ghost };
}
