import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Heart } from "lucide-react";
import { toggleWatch, useWatchlist } from "@/lib/watchlist";
import { selectHaptic, tapHaptic } from "@/lib/haptics";

// Wishlist heart in journal dress (docs/consumer-feel.md §7): spring pop on
// press, stamp-red fill when watching. `item` = {key, name, priceMinor,
// currency, url}. Toggling on = select haptic; off = tap.
export default function WatchButton({ item, className = "", label = null }) {
  const reduce = useReducedMotion();
  const items = useWatchlist();
  const watching = items.some((i) => i.key === item.key);
  return (
    <motion.button
      type="button"
      aria-pressed={watching}
      aria-label={watching ? `Stop watching ${item.name}` : `Watch price of ${item.name}`}
      whileTap={reduce ? undefined : { scale: 0.82 }}
      transition={{ type: "spring", stiffness: 500, damping: 18 }}
      onClick={() => {
        const on = toggleWatch(item);
        if (on) selectHaptic(); else tapHaptic();
      }}
      className={`pressable inline-flex min-h-[40px] items-center gap-1.5 border border-journal-rule bg-journal-card px-3 font-plexmono text-[11px] uppercase tracking-[0.12em] no-tap focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${watching ? "text-journal-stamp" : "text-journal-ink"} ${className}`}
    >
      <Heart size={15} strokeWidth={1.8} fill={watching ? "var(--j-stamp)" : "none"} color="var(--j-stamp)" aria-hidden="true" />
      {watching ? "Watching" : label ?? "Watch"}
    </motion.button>
  );
}
