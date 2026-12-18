import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});

const failures = [];
const expect = (cond, label) => { if (!cond) failures.push(label); };

try {
  const sheetMod = await server.ssrLoadModule("/base44/shared/marketSheet.ts");
  const { inspectMarketProgram } = await server.ssrLoadModule("/src/openui/market.jsx");
  const { localSheet, validateSheet, sheet } = sheetMod;

  const modes = ["buy", "resell", "stock"];
  const caps = [];
  for (const asks of [false, true]) {
    for (const sold of [false, true]) {
      for (const basket of [false, true]) caps.push({ asks, sold, basket });
    }
  }

  for (const mode of modes) {
    for (const cap of caps) {
      const c = { mode, ...cap };
      const label = `${mode} asks=${cap.asks} sold=${cap.sold} basket=${cap.basket}`;
      const program = localSheet(c);
      expect(validateSheet(program, c) === program, `${label}: canonical sheet rejected`);
      const { errors } = inspectMarketProgram(program);
      expect(!errors.length, `${label}: parser errors — ${errors.join("; ")}`);
      // Tampered sheets must be rejected.
      expect(validateSheet(`${program} Extra("x")`, c) === null, `${label}: trailing junk accepted`);
      expect(validateSheet(program.replace("MarketSheet", "Other"), c) === null, `${label}: wrong root accepted`);
      const withDup = program.replace("])", `, PriceRail("ask")])`);
      if (withDup !== program) expect(validateSheet(withDup, c) === null, `${label}: duplicate call accepted`);
      const bogus = program.replace("])", `, FooBar("x")])`);
      expect(validateSheet(bogus, c) === null, `${label}: unknown call accepted`);
      const reordered = program.replace("])", `, PriceRail("sold")])`);
      if (cap.sold) expect(validateSheet(reordered, c) === null, `${label}: duplicate sold rail accepted`);
    }
  }

  // Missing required instruments.
  expect(validateSheet(sheet(['MarginTicket("stock")']), { mode: "stock", asks: false, sold: false, basket: false }) === null,
    "stock sheet without StockRun accepted");
  expect(validateSheet(sheet(['MarginTicket("resell")', 'PriceRail("sold")']), { mode: "resell", asks: false, sold: true, basket: false }) === null,
    "resell sheet without SaleTrail accepted");
  expect(validateSheet(sheet(['BasketMix("brands")']), { mode: "buy", asks: true, sold: false, basket: true }) === null,
    "buy sheet without a rail accepted");
  expect(validateSheet(sheet(['MarginTicket("resell")', 'PriceRail("sold")', 'SaleTrail("history")']), { mode: "buy", asks: false, sold: true, basket: false }) === null,
    "resell-shaped sheet accepted in buy mode");
  expect(validateSheet(sheet(['PriceRail("sold")', 'MarginTicket("resell")', 'SaleTrail("history")']), { mode: "resell", asks: false, sold: true, basket: false }) === null,
    "resell sheet not led by ticket accepted");
  // A bare root expression without the assignment canonicalizes to the same sheet.
  const bareCtx = { mode: "buy", asks: true, sold: false, basket: false };
  expect(validateSheet('MarketSheet([TrueCost("wear"), PriceRail("ask")])', bareCtx) === localSheet(bareCtx),
    "bare root expression not canonicalized");
  expect(validateSheet('Other([TrueCost("wear")])', bareCtx) === null, "bare wrong root accepted");
  expect(validateSheet(sheet(['PriceRail("ask")']), { mode: "buy", asks: true, sold: false, basket: false }) === null,
    "buy without TrueCost");
  expect(validateSheet(sheet(['TrueCost("wear",42)']), { mode: "buy", asks: false, sold: false, basket: false }) === null,
    "TrueCost with numeric argument accepted");
  expect(validateSheet(sheet(['MarginTicket("stock")', 'StockRun("batch")', 'TrueCost("wear")']), { mode: "stock", asks: false, sold: false, basket: false }) === null,
    "TrueCost accepted in stock");

  // Focused wear decision — the recorded comparison and its checked seam.
  const { checkedWearProgram, recordedWearProgram, requestWearProgram } =
    await server.ssrLoadModule("/src/openui/wearProgram.js");
  expect(checkedWearProgram(recordedWearProgram) === recordedWearProgram, "recorded decision rejected");
  const live = await requestWearProgram(async (name, ctx) => {
    expect(name === "openuiMarket" && JSON.stringify(ctx) === JSON.stringify({ mode: "buy", asks: false, sold: false, basket: false }),
      "decision sent unexpected data");
    return { data: { ok: true, program: recordedWearProgram.slice(7) } };
  });
  expect(live === recordedWearProgram, "bare response not canonicalized");
  for (const program of [
    null, 42,
    'root = MarketSheet([TrueCost("wear")])',
    recordedWearProgram.replace('"wear"', '"wear",25'),
    recordedWearProgram.replace('EvidenceGap("listings")', 'PriceRail("sold")'),
    recordedWearProgram + " junk",
  ]) expect(checkedWearProgram(program) === null, "invalid decision accepted");
  // ok:false, malformed ok:true and thrown rejections must all reject.
  for (const bad of [
    async () => ({ data: { ok: false, program: recordedWearProgram } }),
    async () => ({ data: { ok: true, program: "nonsense" } }),
    async () => { throw new Error("network down"); },
  ]) {
    let threw = false;
    try { await requestWearProgram(bad); } catch { threw = true; }
    expect(threw, "requestWearProgram accepted a bad response");
  }
} finally {
  await server.close();
}

if (failures.length) {
  console.error(failures.map((f) => `- ${f}`).join("\n"));
  process.exit(1);
}
console.log("Market sheet validation passed: 3 modes x 8 capabilities, parser clean, tamper cases rejected");
