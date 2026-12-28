import { useEffect } from "react";
import { BREAK_THE_FEED_BADGE_SRC, BREAK_THE_FEED_KEY } from "@/lib/breakTheFeed";

/**
 * Loads the Mindcase Break the Feed badge on the verdict surface — the
 * contest tool. The badge renders its own fixed bottom-right iframe and
 * exposes window.mindcase.start/finish, which the verdict loop calls when
 * a lookup starts and the call lands.
 *
 * Renders nothing until the entry key is filled in — see lib/breakTheFeed.js.
 */
export default function MindcaseBadge() {
  useEffect(() => {
    if (!BREAK_THE_FEED_KEY) return;
    if (document.querySelector(`script[src="${BREAK_THE_FEED_BADGE_SRC}"]`)) return;
    const script = document.createElement("script");
    script.src = BREAK_THE_FEED_BADGE_SRC;
    script.dataset.key = BREAK_THE_FEED_KEY;
    script.defer = true;
    document.body.appendChild(script);
  }, []);
  return null;
}
