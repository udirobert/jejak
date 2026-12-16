import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createParser } from "npm:@openuidev/lang-core@1.2.1";
import { traceItem } from "../../shared/trace.ts";
import { fieldBriefFacts, sanitizeFieldBriefProduct } from "../../shared/fieldBrief.ts";
import { FIELD_BRIEF_SYSTEM_PROMPT } from "../../shared/openuiSystemPrompt.ts";
import { FIELD_BRIEF_JSON_SCHEMA } from "../../shared/openuiSchema.ts";

function descriptionMatchesProduct(description: string, product: any): boolean {
  const name = String(product?.name ?? "").trim().toLowerCase();
  return Boolean(name) && description.trim().toLowerCase().startsWith(name);
}

function unwrapProgram(text: unknown): string {
  let program = String(text ?? "").trim();
  if (program.startsWith("```")) {
    program = program.replace(/^```(?:openui|text)?\s*/i, "").replace(/\s*```$/i, "").trim();
  }
  return program;
}

function actionSteps(value: any): any[] {
  if (!value) return [];
  if (value.name === "Action") {
    const steps = value.args?.[0]?.els;
    return Array.isArray(steps) ? steps.flatMap((step) => actionSteps(step)) : [];
  }
  return [value];
}

function findAction(value: any, expected: string) {
  return actionSteps(value).find((step) => step.name === expected) ?? null;
}

function actionFirstArg(action: any) {
  return action?.mappedProps?.url?.v ?? action?.args?.[0]?.v ?? null;
}

function sameExact(value: unknown, expected: unknown, path: string, errors: string[]) {
  if (value !== expected) errors.push(`${path} must be exactly ${JSON.stringify(expected)}`);
}

function validateFacts(root: any, facts: any, errors: string[]) {
  const props = root?.props;
  if (!props) return;
  const hero = props.hero?.props ?? {};
  sameExact(hero.productName, facts.productName, "hero.productName", errors);
  sameExact(hero.category, facts.category, "hero.category", errors);
  sameExact(hero.priceLabel, facts.priceLabel, "hero.priceLabel", errors);
  sameExact(hero.confidenceLabel, facts.confidenceLabel, "hero.confidenceLabel", errors);

  const routeStages = props.route?.props?.stages;
  if (!Array.isArray(routeStages)) {
    errors.push("route.stages must be an array");
  } else {
    sameExact(routeStages.length, facts.routeStages.length, "route.stages.length", errors);
    facts.routeStages.forEach((expected: any, index: number) => {
      const actual = routeStages[index] ?? {};
      for (const key of ["kind", "country", "code", "basis", "confidence"]) {
        sameExact(actual[key], expected[key], `route.stages.${index}.${key}`, errors);
      }
    });
  }

  const costLines = props.money?.props?.lines;
  if (!Array.isArray(costLines)) {
    errors.push("money.lines must be an array");
  } else {
    const actualByKey = Object.fromEntries(costLines.map((line: any) => [line.key, line]));
    for (const expected of facts.costLines) {
      const actual = (actualByKey as any)[expected.key];
      if (!actual) {
        errors.push(`money.lines missing ${expected.key}`);
        continue;
      }
      sameExact(actual.pct, expected.pct, `money.lines.${expected.key}.pct`, errors);
      sameExact(actual.confidence, expected.confidence, `money.lines.${expected.key}.confidence`, errors);
    }
  }

  const challenge = props.challenge?.props ?? {};
  sameExact(challenge.actualPct, facts.labourActualPct, "challenge.actualPct", errors);
  if (!findAction(challenge.lock, "LockGuess")) errors.push("challenge.lock must use @LockGuess");

  const handoff = props.handoff?.props ?? {};
  const primary = findAction(handoff.primary, "OpenUrl");
  if (!primary) errors.push("handoff.primary must use @OpenUrl");
  else sameExact(actionFirstArg(primary), facts.poolUrl, "handoff.primary.url", errors);

  const notes = props.evidence?.props?.notes;
  if (Array.isArray(notes) && !notes.some((note: any) => note.tone === "limit")) {
    errors.push("evidence.notes must include at least one limit note");
  }
}

function validateProgram(program: string, facts: any) {
  const parser = createParser(FIELD_BRIEF_JSON_SCHEMA as any);
  const result = parser.parse(program);
  const errors: string[] = [];
  if (!result.root) errors.push("no rendered root");
  if (result.meta.incomplete) errors.push("incomplete program");
  for (const error of result.meta.errors) errors.push(`${error.code} ${error.path || ""}: ${error.message}`);
  for (const name of result.meta.unresolved) errors.push(`unresolved reference: ${name}`);
  for (const name of result.meta.orphaned) errors.push(`orphaned statement: ${name}`);
  validateFacts(result.root, facts, errors);
  return errors;
}

function buildPrompt(facts: any, repairErrors: string[] = []) {
  const repair = repairErrors.length
    ? `\n\nThe previous generated program failed validation. Generate a fresh complete program that fixes every one of these errors:\n${repairErrors.map((error) => `- ${error}`).join("\n")}`
    : "";
  return `${FIELD_BRIEF_SYSTEM_PROMPT}\n\nNORMALIZED FACTS JSON — the only facts you may use:\n${JSON.stringify(facts, null, 2)}\n\nGenerate the complete FieldBrief program now.${repair}`;
}

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    let body: any;
    try { body = await req.json(); } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const description = typeof body?.description === "string" ? body.description.trim().slice(0, 200) : "";
    if (!description) {
      return Response.json({ error: "description is required" }, { status: 400 });
    }

    const market = body.market === "SG" ? "SG" : "GB";
    const price = typeof body.price === "number" && body.price > 0 ? Math.min(body.price, 10000) : null;
    const suppliedProduct = sanitizeFieldBriefProduct(body.product, market);
    const seedProduct = suppliedProduct && descriptionMatchesProduct(description, suppliedProduct) ? suppliedProduct : null;
    if (seedProduct && price) seedProduct.markets[market].price = price;
    const traced: any = seedProduct
      ? { ok: true, product: seedProduct }
      : await traceItem(base44, {
        description,
        market,
        price,
        brand: typeof body.brand === "string" ? body.brand.slice(0, 80) : undefined,
        labelCountry: typeof body.labelCountry === "string" ? body.labelCountry.slice(0, 80) : undefined,
        labelMaterials: typeof body.labelMaterials === "string" ? body.labelMaterials.slice(0, 120) : undefined,
      });
    if (!traced.ok) {
      return Response.json({ ok: false, reason: traced.reason }, { status: 200 });
    }

    const facts = fieldBriefFacts(traced.product);
    let program = "";
    let errors: string[] = [];
    let attempts = 0;
    for (; attempts < 2; attempts++) {
      const text = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: buildPrompt(facts, attempts === 0 ? [] : errors),
      });
      program = unwrapProgram(text);
      errors = validateProgram(program, facts);
      if (!errors.length) break;
    }

    if (errors.length) {
      return Response.json({
        ok: false,
        reason: "invalid_generation",
        errors: errors.slice(0, 12),
        attempts,
        product: traced.product,
        facts,
      });
    }

    return Response.json({
      ok: true,
      program,
      product: traced.product,
      facts,
      generation: { status: "live", attempts: attempts + 1, factsSource: seedProduct ? "scan_context" : "traceAnything" },
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}
