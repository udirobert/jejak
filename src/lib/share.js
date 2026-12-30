// Sharing a trace.
//
// The point of a shared link is that it IS the thing. "Challenge a friend"
// used to share the app's root URL, so the person you sent it to landed on the
// landing page with nothing to do. Shared links now point at the entry itself,
// and challenges point at the guess-first category room when one exists.

import { CATEGORY_LABOUR_MID } from "../../base44/shared/guess.ts";

export const APP_URL = "https://jejak.base44.app";

// Where the app is actually served.
//
// Derived from the browser at runtime, with the deployed domain as the
// fallback. Hardcoding it in two places is how the share links ended up
// pointing at a dead host in the first place — there is now one constant,
// and it is only used if there is no window to read.
export function appOrigin() {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return APP_URL;
}

// The public route for one trace. Short, because it goes into a text message.
export function traceUrl(scanId) {
  if (!scanId) return appOrigin();
  return `${appOrigin()}/t/${scanId}`;
}

// A guess-first pool room. Shared like a trace's /t link: the recipient
// opens one category's field (a pool), guesses with no account, and either
// way stands against the same answer. Falsy → the app root.

// Public category rooms currently exist only where the app has a stable
// category estimate and label. Other HS categories can still gather guesses
// inside a trace, but their shared challenge should fall back to the trace
// link rather than sending someone to an empty room.
export function canSharePool(categoryId) {
  return typeof CATEGORY_LABOUR_MID[categoryId] === "number";
}

export function poolPath(categoryId) {
  return categoryId ? `/pool/${encodeURIComponent(categoryId)}` : "/trace";
}

export function poolUrl(categoryId) {
  if (!categoryId) return appOrigin();
  // The .html path lets the host serve the crawler-visible preview file (see
  // the room-preview plugin in vite.config.js); the browser tidies the address
  // to the app's own /pool/<category> route on boot.
  return `${appOrigin()}/pool/${encodeURIComponent(categoryId)}.html`;
}

export function tracePath(scanId) {
  return scanId ? `/t/${scanId}` : "/trace";
}

// Client-side page metadata.
//
// Honest limitation: social crawlers don't run JavaScript, so they won't see
// these tags. What carries the preview is the share card image the app
// renders itself (the field receipt and the story postcard). A real
// server-rendered OG card would need a prerender step this stack doesn't
// have yet.
export function setPageMeta({ title, description, url, image }) {
  if (typeof document === "undefined") return;
  if (title) document.title = title;

  const set = (selector, attr, value) => {
    if (!value) return;
    let el = document.head.querySelector(selector);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attr, selector.includes("property=") ? "property" : "name");
      document.head.appendChild(el);
    }
    el.setAttribute("content", value);
  };

  set('meta[name="description"]', "name", description);
  set('meta[property="og:title"]', "property", title);
  set('meta[property="og:description"]', "property", description);
  set('meta[property="og:url"]', "property", url);
  set('meta[property="og:type"]', "property", "article");
  set('meta[name="twitter:title"]', "name", title);
  set('meta[name="twitter:description"]', "name", description);
  set('meta[name="twitter:image"]', "name", image);

  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (url) {
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", url);
  }
}

// Reset the metadata when leaving a shared trace, so the next page doesn't
// inherit the last trace's title.
export function resetPageMeta() {
  setPageMeta({
    title: "Jejak — buy it, wear it, pass it on",
    description:
      "Scan something before you buy it, guess what the label does not tell you, then compare the evidence-backed reveal with the crowd.",
    url: appOrigin(),
  });
}

// Copy helper with the clipboard fallback chain, shared so every copy
// affordance behaves identically.
export async function copyTextToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}
