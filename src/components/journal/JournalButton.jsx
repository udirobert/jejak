import React from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { TAP, SPRING } from "@/lib/motion";

// Primary: ink fill, paper text, radius 2px. Press feel comes from a spring
// scale (whileTap) — on touch, hover does not exist, so hover-lift alone was
// feedback for a mouse nobody has. Secondary: underlined text link with arrow.
const MotionLink = motion.create(Link);

export default function JournalButton({
  children,
  to = null,
  href = null,
  variant = "primary",
  className = "",
  onClick = null,
  type = "button",
  disabled = false,
  ...rest
}) {
  const reduce = useReducedMotion();
  const press = reduce ? {} : { whileTap: TAP, transition: SPRING };
  const base =
    "font-grotesk font-medium text-sm transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp focus-visible:outline-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer";
  const styles =
    variant === "primary"
      ? "inline-flex items-center justify-center gap-2 rounded-[2px] bg-journal-ink px-5 py-2.5 text-journal-paper shadow-[3px_3px_0_0_var(--j-stamp)] hover:-translate-y-px"
      : "inline-flex items-center justify-center gap-1 text-journal-ink underline decoration-journal-stamp decoration-1 underline-offset-4 hover:text-journal-stamp";
  const cls = `${base} ${styles} ${className}`;
  const inner =
    variant === "secondary" ? (
      <>
        {children}
        <span aria-hidden="true"> →</span>
      </>
    ) : (
      children
    );

  if (to) return <MotionLink to={to} onClick={onClick} className={cls} {...press} {...rest}>{inner}</MotionLink>;
  if (href) return <motion.a href={href} onClick={onClick} className={cls} {...press} {...rest}>{inner}</motion.a>;
  return (
    <motion.button type={type} onClick={onClick} disabled={disabled} className={cls} {...press} {...rest}>
      {inner}
    </motion.button>
  );
}
