// Thin re-export so Node tooling can import the receipt primitives through a
// single extensionful path (esbuild/vite resolve extensionless internally;
// plain Node does not). Not used by the app itself.
export { buildDecisionRecord, buildEnvelope, stableStringify, sha256Hex } from "./decisionReceipt.js";
