// Bundles wrapper.ts + the Base44 breakTheFeed handler into
// functions/verdict.mjs. An esbuild plugin redirects the handler's
// `npm:@base44/sdk@*` import to shim.ts.

import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

const sdkShim = {
  name: "base44-sdk-shim",
  setup(b) {
    b.onResolve({ filter: /^npm:@base44\/sdk(@.*)?$/ }, () => ({
      path: path.join(here, "shim.ts"),
    }));
  },
};

await mkdir(path.join(here, "functions"), { recursive: true });
await build({
  entryPoints: [path.join(here, "wrapper.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node20",
  outfile: path.join(here, "functions", "verdict.mjs"),
  plugins: [sdkShim],
  // entry.ts is TypeScript with Deno-style npm: specifiers elsewhere; only the
  // sdk import is redirected — every other npm: specifier should error loudly.
  logLevel: "info",
});
console.log("built functions/verdict.mjs");
