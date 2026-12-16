import { mkdir, writeFile } from "node:fs/promises";
import { generateSystemPrompt } from "@openuidev/lang-core";
import { createServer } from "vite";
import { FIELD_BRIEF_GENERATION_INSTRUCTIONS } from "../src/openui/generation-instructions.js";

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});

try {
  const { fieldBriefLibrary } = await server.ssrLoadModule("/src/openui/library.jsx");
  const spec = fieldBriefLibrary.toSpec();
  const schema = fieldBriefLibrary.toJSONSchema();
  const systemPrompt = generateSystemPrompt({
    cloud: false,
    library: spec,
    promptOptions: {
      additionalRules: FIELD_BRIEF_GENERATION_INSTRUCTIONS.split("\n").filter(Boolean),
    },
  });
  await mkdir("base44/shared", { recursive: true });
  await writeFile("base44/shared/openui.spec.json", `${JSON.stringify(spec, null, 2)}\n`);
  await writeFile(
    "base44/shared/openuiSystemPrompt.ts",
    `export const FIELD_BRIEF_SYSTEM_PROMPT = ${JSON.stringify(systemPrompt)};\n`,
  );
  await writeFile(
    "base44/shared/openuiSchema.ts",
    `export const FIELD_BRIEF_JSON_SCHEMA = ${JSON.stringify(schema, null, 2)} as const;\n`,
  );
  console.log(`Generated field brief spec (${JSON.stringify(spec).length} bytes), parser schema (${JSON.stringify(schema).length} bytes) and system prompt (${systemPrompt.length} chars)`);
} finally {
  await server.close();
}
