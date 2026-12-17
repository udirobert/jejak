import { createServer } from "vite";
import { FIELD_BRIEF_FACTS, FIELD_BRIEF_FIXTURE } from "../src/openui/fixtures.js";

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});

try {
  const { inspectFieldBriefProgram } = await server.ssrLoadModule("/src/openui/validate.js");
  const { errors } = inspectFieldBriefProgram(FIELD_BRIEF_FIXTURE, FIELD_BRIEF_FACTS);
  if (errors.length) {
    console.error(errors.map((error) => `- ${error}`).join("\n"));
    process.exitCode = 1;
  } else {
    console.log("OpenUI field brief fixture passes parser and contract validation");
  }

  // The curated featured brief is a labelled local example: same parser and
  // exact-facts contract, plus tamper checks on price and market handoff.
  const { featuredProgram, featuredFacts } = await server.ssrLoadModule("/src/openui/featuredBrief.js");
  const featured = inspectFieldBriefProgram(featuredProgram, featuredFacts);
  if (featured.errors.length) {
    console.error(featured.errors.map((error) => `- ${error}`).join("\n"));
    process.exitCode = 1;
  } else {
    const wrongPrice = inspectFieldBriefProgram(featuredProgram, { ...featuredFacts, priceLabel: "£1" });
    const wrongAction = inspectFieldBriefProgram(featuredProgram, { ...featuredFacts, poolUrl: "/atlas" });
    if (!wrongPrice.errors.length) {
      console.error("- featured example accepted a wrong price");
      process.exitCode = 1;
    }
    if (!wrongAction.errors.length) {
      console.error("- featured example accepted a wrong market action");
      process.exitCode = 1;
    }
    if (!process.exitCode) {
      console.log("Featured field brief example passes parser, contract and tamper checks");
    }
  }
} finally {
  await server.close();
}
