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
} finally {
  await server.close();
}
