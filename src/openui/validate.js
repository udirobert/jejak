import { createParser } from "@openuidev/lang-core";
import { fieldBriefLibrary } from "./library.jsx";

let parser = null;

function getParser() {
  if (!parser) parser = createParser(fieldBriefLibrary.toJSONSchema());
  return parser;
}

function actionSteps(value) {
  if (!value) return [];
  if (value.name === "Action") {
    const steps = value.args?.[0]?.els;
    return Array.isArray(steps) ? steps.flatMap((step) => actionSteps(step)) : [];
  }
  return [value];
}

function findAction(value, expected) {
  return actionSteps(value).find((step) => step.name === expected) ?? null;
}

function requireAction(value, expected, path, errors) {
  if (!value) {
    errors.push(`${path} missing @${expected}`);
    return null;
  }
  const found = findAction(value, expected);
  if (!found) errors.push(`${path} must use @${expected}`);
  return found;
}

function actionFirstArg(action) {
  return action?.mappedProps?.url?.v ?? action?.args?.[0]?.v ?? null;
}

function sameExact(value, expected, path, errors) {
  if (value !== expected) errors.push(`${path} must be exactly ${JSON.stringify(expected)}`);
}

function validateFacts(root, facts, errors) {
  if (!facts || !root?.props) return;
  const props = root.props;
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
    facts.routeStages.forEach((expected, index) => {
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
    const actualByKey = Object.fromEntries(costLines.map((line) => [line.key, line]));
    for (const expected of facts.costLines) {
      const actual = actualByKey[expected.key];
      if (!actual) {
        errors.push(`money.lines missing ${expected.key}`);
        continue;
      }
      sameExact(actual.pct, expected.pct, `money.lines.${expected.key}.pct`, errors);
      sameExact(actual.confidence, expected.confidence, `money.lines.${expected.key}.confidence`, errors);
    }
    sameExact(costLines.reduce((sum, line) => sum + (line.pct || 0), 0), 100, "money.lines total pct", errors);
  }

  const challenge = props.challenge?.props ?? {};
  sameExact(challenge.actualPct, facts.labourActualPct, "challenge.actualPct", errors);

  const handoff = props.handoff?.props ?? {};
  const primary = findAction(handoff.primary, "OpenUrl");
  if (!primary) errors.push("handoff.primary must use @OpenUrl");
  else sameExact(actionFirstArg(primary), facts.poolUrl, "handoff.primary.url", errors);
}

function validateContract(root, errors) {
  const props = root?.props;
  if (!props) return;
  if (!["money", "route", "guess", "evidence"].includes(props.emphasis)) errors.push("root.emphasis must be money, route, guess or evidence");
  const challenge = props.challenge?.props ?? {};
  requireAction(challenge.lock, "LockGuess", "challenge.lock", errors);
  if (typeof challenge.initialPct === "number" && typeof challenge.actualPct === "number" && challenge.initialPct === challenge.actualPct) {
    errors.push("challenge.initialPct must differ from actualPct so the reveal means something");
  }
  const evidenceNotes = props.evidence?.props?.notes;
  if (Array.isArray(evidenceNotes) && !evidenceNotes.some((note) => note.tone === "limit")) {
    errors.push("evidence.notes must include at least one limit note");
  }
}

export function inspectFieldBriefProgram(source, facts = null) {
  const result = getParser().parse(String(source ?? ""));
  const errors = [];
  if (!result.root) errors.push("no rendered root");
  if (result.meta.incomplete) errors.push("incomplete program");
  for (const error of result.meta.errors) errors.push(`${error.code} ${error.path || ""}: ${error.message}`);
  for (const name of result.meta.unresolved) errors.push(`unresolved reference: ${name}`);
  for (const name of result.meta.orphaned) errors.push(`orphaned statement: ${name}`);
  validateContract(result.root, errors);
  validateFacts(result.root, facts, errors);
  return { result, errors };
}
