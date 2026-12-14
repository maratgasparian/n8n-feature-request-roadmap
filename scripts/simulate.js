// Offline simulation of the n8n workflow wiring (mock mode only). Usage: node simulate.js [--quick] [--noisy] [--md]
const { runNode } = require("./bundle");
const args = process.argv.slice(2);
function flagValue(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
const body = { llm_mode: flagValue("--llm-mode") || "mock", quick_demo: args.includes("--quick"), simulate_noisy_extraction: args.includes("--noisy") };
if (flagValue("--dataset")) body.dataset = flagValue("--dataset");
if (flagValue("--seed") != null) body.seed = Number(flagValue("--seed"));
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
console.log(JSON.stringify(fin[0].json, null, 2));
module.exports = { nodes };
