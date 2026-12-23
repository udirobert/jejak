import React, { useEffect } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "framer-motion";

// A figure that springs toward its value instead of snapping — the number
// visibly *moves* while you drag a slider toward a verdict flip.
// `format` receives the current (possibly fractional, mid-spring) value and
// returns display text; keep it rounding-friendly. Reduced motion settles
// instantly. See docs/consumer-feel.md §3.
export default function AnimatedFigure({ value, format, fallback = "—" }) {
  const reduce = useReducedMotion();
  const spring = useSpring(value ?? 0, { stiffness: 170, damping: 26, mass: 0.8 });
  useEffect(() => {
    if (value != null) spring.set(value);
  }, [value, spring]);
  const text = useTransform(spring, (v) => format(v));
  if (value == null) return <>{fallback}</>;
  if (reduce) return <>{format(value)}</>;
  return <motion.span>{text}</motion.span>;
}
