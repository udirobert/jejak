import React, { Suspense, useRef, useState } from "react";
import { useLocation, useOutlet } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

// Persistent layout for the tabbed routes — keeps the TabBar mounted across
// route changes. Transitions are directional (tab order decides forward/back)
// and overlapping (popLayout): serial exit-then-enter read as a blank beat.
// See docs/consumer-feel.md §3.
const TAB_ORDER = ["/trace", "/market", "/atlas", "/journal", "/field", "/demo", "/impact", "/embedded"];
const tabIndex = (path) =>
  TAB_ORDER.findIndex((t) => path === t || path.startsWith(`${t}/`));

const pageVariants = {
  enter: (dir) => ({ opacity: 0, x: dir * 28 }),
  center: { opacity: 1, x: 0 },
  exit: (dir) => ({ opacity: 0, x: dir * -28 }),
};

// The exiting page must keep rendering its own route: a live <Outlet /> there
// would mount the incoming page a second time.
function FrozenOutlet() {
  const outlet = useOutlet();
  const [frozen] = useState(outlet);
  return frozen;
}

export default function AppLayout() {
  const location = useLocation();
  const reduce = useReducedMotion();
  const prevPath = useRef(location.pathname);
  const [[dir], setDir] = useState([1]);
  if (prevPath.current !== location.pathname) {
    const from = tabIndex(prevPath.current);
    const to = tabIndex(location.pathname);
    // Compute during render (idempotent per path change) so the exiting page
    // gets the same custom value as the entering one.
    const next = from >= 0 && to >= 0 && to < from ? -1 : 1;
    if (next !== dir) setDir([next]);
    prevPath.current = location.pathname;
  }

  return (
    <>
      <AnimatePresence mode="popLayout" custom={dir} initial={false}>
        <motion.div
          key={location.pathname}
          custom={dir}
          variants={reduce ? undefined : pageVariants}
          initial={reduce ? false : "enter"}
          animate="center"
          exit={reduce ? undefined : "exit"}
          transition={{ type: "spring", stiffness: 300, damping: 32, mass: 0.9 }}
          onAnimationStart={() => {
            window.scrollTo({ top: 0, left: 0, behavior: "instant" });
          }}
          className="flex flex-1 min-h-screen h-full w-full flex-col"
        >
          {/* Lazy pages must suspend inside the wrapper; suspending above it
              drops the exit animation and leaves the old page mounted. */}
          <Suspense fallback={<div className="min-h-screen" />}>
            <FrozenOutlet />
          </Suspense>
        </motion.div>
      </AnimatePresence>
    </>
  );
}
