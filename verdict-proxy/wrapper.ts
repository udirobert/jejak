// Netlify function wrapper around the Base44 breakTheFeed handler — the
// handler is bundled verbatim by build.mjs; this file only gates origin,
// method, action and body size, and adapts the request.

import handler from "../base44/functions/breakTheFeed/entry.ts";

globalThis.Deno = { env: { get: (k: string) => process.env[k] } };

const ALLOWED_ORIGINS = ["https://jejak.base44.app"];
const MAX_BODY = 2048;
const ALLOWED_ACTIONS = new Set(["verdict", "track"]);

function cors(origin: string | null) {
  return {
    "access-control-allow-origin": origin ?? "null",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    vary: "origin",
  };
}

function originAllowed(origin: string | null): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (process.env.ALLOW_LOCAL === "1" && /^http:\/\/localhost(:\d+)?$/.test(origin)) return true;
  return false;
}

export default async function (req: Request): Promise<Response> {
  const origin = req.headers.get("origin");

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors(originAllowed(origin) ? origin : null) });
  }
  if (req.method !== "POST") {
    return new Response("method not allowed", { status: 405 });
  }
  if (!originAllowed(origin)) {
    return Response.json({ error: "forbidden origin" }, { status: 403 });
  }

  let text: string;
  try {
    text = await req.text();
  } catch {
    return Response.json({ error: "unreadable body" }, { status: 400 });
  }
  if (text.length > MAX_BODY) {
    return Response.json({ error: "body too large" }, { status: 413 });
  }
  let action: string | null = null;
  try {
    action = JSON.parse(text)?.action ?? null;
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400 });
  }
  if (!ALLOWED_ACTIONS.has(action)) {
    return Response.json({ error: "unknown action" }, { status: 400 });
  }

  const inner = new Request(req.url, {
    method: "POST",
    headers: req.headers,
    body: text,
  });
  const res = await handler(inner);
  const out = new Response(res.body, res);
  const c = cors(origin);
  for (const [k, v] of Object.entries(c)) out.headers.set(k, v);
  return out;
}

export const config = { path: "/api/verdict" };
