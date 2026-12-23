import fs from "node:fs";
import path from "node:path";
import base44 from "@base44/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Shared pool links need to preview properly in chat apps, which do not run
// JavaScript. Before any JS loads, a crawler fetching /pool/<category> gets a
// static HTML file with that room's title, description and URL already in the
// head. The browser gets the same SPA boot as every other route.
const ROOM_PREVIEWS = {
  "6110": {
    name: "Jumpers, sweatshirts & hoodies",
    description:
      "Call it first — buy, wait or pass — then guess how much of the price reached the people who made it. Compare with the crowd. No account needed.",
  },
  "6404": {
    name: "Trainers & sneakers",
    description:
      "Call it first — buy, wait or pass — then guess how much of the price reached the people who made it. Compare with the crowd. No account needed.",
  },
  "090111": {
    name: "Coffee",
    description:
      "Call it first — buy, wait or pass — then guess how much of the price reached the people who made it. Compare with the crowd. No account needed.",
  },
  "392690": {
    name: "Phone cases & accessories",
    description:
      "Call it first — buy, wait or pass — then guess how much of the price reached the people who made it. Compare with the crowd. No account needed.",
  },
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function replaceMeta(html, pattern, content) {
  const safe = escapeHtml(content);
  return new RegExp(pattern).test(html)
    ? html.replace(new RegExp(pattern), (match) => match.replace(/content="[^"]*"/, `content="${safe}"`))
    : html;
}

function roomPreviewPlugin() {
  return {
    name: "jejak-room-previews",
    apply: "build",
    closeBundle() {
      const dist = path.resolve(process.cwd(), "dist");
      const rootHtmlPath = path.join(dist, "index.html");
      if (!fs.existsSync(rootHtmlPath)) return;
      const base = fs.readFileSync(rootHtmlPath, "utf8");
      for (const [category, info] of Object.entries(ROOM_PREVIEWS)) {
        const title = `Jejak — ${info.name} guessing room`;
        const url = `https://jejak.base44.app/pool/${category}`;
        let page = base.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
        page = replaceMeta(page, '<meta name="description"[^>]*>', info.description);
        page = replaceMeta(page, '<meta property="og:title"[^>]*>', title);
        page = replaceMeta(page, '<meta property="og:description"[^>]*>', info.description);
        page = replaceMeta(page, '<meta property="og:url"[^>]*>', url);
        page = replaceMeta(page, '<meta name="twitter:title"[^>]*>', title);
        page = replaceMeta(page, '<meta name="twitter:description"[^>]*>', info.description);
        // The shared URL ends in .html so the host serves this file instead of
        // the SPA fallback. Once the browser boots, tidy the address back to
        // the app's own /pool/<category> route before React reads it.
        const tidyRoute = `<script>(function(){try{var p=location.pathname.replace(/\\/index\\.html$/,"").replace(/\\.html$/,"");if(p!==location.pathname)history.replaceState(null,"",p+location.search+location.hash)}catch(e){}})();</script>`;
        page = page.replace("</head>", `${tidyRoute}</head>`);
        const dir = path.join(dist, "pool", category);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "index.html"), page);
        fs.writeFileSync(path.join(dist, "pool", `${category}.html`), page);
      }
    },
  };
}

function verdictPreviewPlugin() {
  return {
    name: "jejak-verdict-previews",
    apply: "build",
    closeBundle() {
      const dist = path.resolve(process.cwd(), "dist");
      const rootHtmlPath = path.join(dist, "index.html");
      const featuresPath = path.resolve(process.cwd(), "src/data/verdictFeatures.json");
      if (!fs.existsSync(rootHtmlPath) || !fs.existsSync(featuresPath)) return;
      const base = fs.readFileSync(rootHtmlPath, "utf8");
      const features = JSON.parse(fs.readFileSync(featuresPath, "utf8"));
      for (const feature of features) {
        const title = `Jejak — ${feature.label}: should you buy it?`;
        const description = feature.preview;
        const url = `https://jejak.base44.app/verdict/${feature.slug}`;
        let page = base.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
        page = replaceMeta(page, '<meta name="description"[^>]*>', description);
        page = replaceMeta(page, '<meta property="og:title"[^>]*>', title);
        page = replaceMeta(page, '<meta property="og:description"[^>]*>', description);
        page = replaceMeta(page, '<meta property="og:url"[^>]*>', url);
        page = replaceMeta(page, '<meta name="twitter:title"[^>]*>', title);
        page = replaceMeta(page, '<meta name="twitter:description"[^>]*>', description);
        const tidyRoute = `<script>(function(){try{var p=location.pathname.replace(/\\/index\\.html$/,"").replace(/\\.html$/,"");if(p!==location.pathname)history.replaceState(null,"",p+location.search+location.hash)}catch(e){}})();</script>`;
        page = page.replace("</head>", `${tidyRoute}</head>`);
        const dir = path.join(dist, "verdict", feature.slug);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "index.html"), page);
        fs.writeFileSync(path.join(dist, "verdict", `${feature.slug}.html`), page);
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    base44({
      // Support for legacy code that imports the base44 SDK with @/integrations, @/entities, etc.
      // can be removed if the code has been updated to use the new SDK imports from @base44/sdk
      legacySDKImports: process.env.BASE44_LEGACY_SDK_IMPORTS === "true",
      hmrNotifier: true,
      navigationNotifier: true,
      analyticsTracker: true,
      visualEditAgent: true,
    }),
    react(),
    roomPreviewPlugin(),
    verdictPreviewPlugin(),
  ],
});
