import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { marketPrompt, validateSheet, type Context, type Mode } from "../../shared/marketSheet.ts";

const MODES: Mode[] = ["buy", "resell", "stock"];

function readContext(body: any): Context | null {
  if (!body || typeof body !== "object" || Object.keys(body).length !== 4) return null;
  const mode = body.mode;
  const asks = body.asks;
  const sold = body.sold;
  const basket = body.basket;
  if (!MODES.includes(mode) || typeof asks !== "boolean" || typeof sold !== "boolean" || typeof basket !== "boolean") {
    return null;
  }
  return { mode, asks, sold, basket };
}

export default async function (req: Request) {
  try {
    if (req.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405 });
    }
    const base44 = createClientFromRequest(req);
    let user: any = null;
    try {
      user = await base44.auth.me();
    } catch {
      // auth.me() throws "Authentication required" when signed out.
    }
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    let body: any;
    try { body = await req.json(); } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const context = readContext(body);
    if (!context) {
      return Response.json({ error: "mode, asks, sold and basket are required" }, { status: 400 });
    }

    const text = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: marketPrompt(context),
    });
    const program = validateSheet(String(text).trim(), context);
    if (!program) {
      // Log the rejected output (no user data — the prompt is context flags only)
      // so composition failures are diagnosable in production logs.
      console.error("openuiMarket rejected model output:", String(text).slice(0, 500));
      return Response.json({ error: "Composition failed validation" }, { status: 422 });
    }
    return Response.json({ ok: true, program });
  } catch {
    return Response.json({ error: "Composition unavailable" }, { status: 500 });
  }
}
