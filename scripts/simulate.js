// Offline simulation of the n8n workflow wiring (mock mode only).
// Usage: node scripts/simulate.js [--quick] [--noisy] [--md] [--seed N] [--dataset main|heldout]
const { runNode } = require("./bundle");
const args = process.argv.slice(2);

const USAGE = [
  "Usage: node scripts/simulate.js [--quick] [--noisy] [--md] [--seed N] [--dataset main|heldout]",
  "Mock mode only. Main-set extraction replays the 2 Dec recording.",
  "Held-out mock, and grouping when the recorded NEW set does not match, use synthetic_from_ground_truth.",
  "That fallback is built from hand labels. It is not a recorded LLM replay.",
  "This command prints the verdict. It does not write report files.",
].join("\n");

function fail(message) {
  console.error(message);
  process.exit(2);
}

if (args.includes("--help") || args.includes("-h")) {
  console.log(USAGE);
  process.exit(0);
}

function flagValue(name) {
  const eq = args.find((a) => a.startsWith(name + "="));
  if (eq) return eq.slice(name.length + 1);
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  if (i + 1 >= args.length || String(args[i + 1]).startsWith("-")) fail(name + " needs a value");
  return args[i + 1];
}

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--quick" || a === "--noisy" || a === "--md" || a === "--help" || a === "-h") continue;
  if (a === "--seed" || a === "--dataset" || a === "--llm-mode") {
    i += 1;
    continue;
  }
  if (a.startsWith("--seed=") || a.startsWith("--dataset=") || a.startsWith("--llm-mode=")) continue;
  fail("unknown option " + a);
}

const llmMode = flagValue("--llm-mode") || "mock";
if (llmMode !== "mock") fail("simulate.js is mock-only. Use n8n for ollama or auto.");

const body = {
  llm_mode: "mock",
  quick_demo: args.includes("--quick"),
  simulate_noisy_extraction: args.includes("--noisy"),
};
if (flagValue("--dataset")) body.dataset = flagValue("--dataset");
if (flagValue("--seed") != null) body.seed = flagValue("--seed");

const nodes = {};
const put = (n, items) => (nodes[n] = items);
put("Run Now", [{ json: {} }]);
put("1. Config & Synthetic Dataset", runNode("01_config.js", [{ json: { body } }], nodes));
put("Check Ollama Health", [{ json: { error: "ECONNREFUSED (simulated)" } }]);
put("2. Build Extraction Plan", runNode("02_build_plan.js", nodes["Check Ollama Health"], nodes));
put("3. Validate Extraction", runNode("03_validate.js", nodes["2. Build Extraction Plan"], nodes));
put("4. Keyword Cross-check & Grouping Request", runNode("04_crosscheck_grouping.js", nodes["3. Validate Extraction"], nodes));
put("5. Clusters + RICE Scoring", runNode("05_cluster_score.js", nodes["4. Keyword Cross-check & Grouping Request"], nodes));
put("6. Verify Narrative Numbers", runNode("06_verify_narrative.js", nodes["5. Clusters + RICE Scoring"], nodes));
put("7. Evaluation & Quality Gate", runNode("07_evaluate_gate.js", nodes["6. Verify Narrative Numbers"], nodes));
const g = nodes["7. Evaluation & Quality Gate"][0].json;
const fmt = runNode(g.gate_pass ? "08_format_ready.js" : "09_format_review.js", nodes["7. Evaluation & Quality Gate"], nodes);
put("Prepare Report Files", runNode("10_prepare_files.js", fmt, nodes));
const fin = runNode("11_final.js", nodes["Prepare Report Files"], nodes);
if (args.includes("--md")) console.log(fmt[0].json.markdown);
const summary = Object.assign({}, fin[0].json);
delete summary.report_paths;
console.log(JSON.stringify(summary, null, 2));
module.exports = { nodes };
