// Parse flags for scripts/run_cli.sh. The shell exports only ROADMAP_* variables.
// The n8n API key is not read here.
const DEFAULT_WORKFLOW_ID = "kHLZzx1g0SFFgxtd";

function parseCliArgs(argv) {
  const out = { workflowId: DEFAULT_WORKFLOW_ID, quick_demo: false, seed: null, dataset: null, llm_mode: null, help: false };
  const args = argv.slice();
  while (args.length) {
    const a = args.shift();
    if (a === "--help" || a === "-h") out.help = true;
    else if (a === "--quick" || a === "--quick-demo" || a === "--quick_demo") out.quick_demo = true;
    else if (a === "--seed" || a.startsWith("--seed=")) {
      const v = a.startsWith("--seed=") ? a.slice("--seed=".length) : args.shift();
      if (!/^-?\d+$/.test(String(v))) throw new Error("seed must be an integer");
      out.seed = Number(v);
    } else if (a === "--dataset" || a.startsWith("--dataset=")) {
      const v = a.startsWith("--dataset=") ? a.slice("--dataset=".length) : args.shift();
      if (v !== "main" && v !== "heldout") throw new Error("dataset must be main or heldout");
      out.dataset = v;
    } else if (a === "--llm-mode" || a.startsWith("--llm-mode=")) {
      const v = a.startsWith("--llm-mode=") ? a.slice("--llm-mode=".length) : args.shift();
      if (!["auto", "ollama", "mock"].includes(v)) throw new Error("llm_mode must be auto, ollama or mock");
      out.llm_mode = v;
    } else if (a.startsWith("-")) throw new Error("unknown option " + a);
    else out.workflowId = a;
  }
  if (out.quick_demo && out.dataset === "heldout") throw new Error("quick_demo applies only to the main dataset");
  return out;
}

function shSingle(s) {
  return "'" + String(s).replace(/'/g, "'\\''") + "'";
}

function shellExports(opts) {
  const lines = [`export WORKFLOW_ID=${shSingle(opts.workflowId)}`];
  if (opts.quick_demo) lines.push("export ROADMAP_QUICK_DEMO=true");
  if (opts.seed != null) lines.push(`export ROADMAP_SEED=${opts.seed}`);
  if (opts.dataset) lines.push(`export ROADMAP_DATASET=${shSingle(opts.dataset)}`);
  if (opts.llm_mode) lines.push(`export ROADMAP_LLM_MODE=${shSingle(opts.llm_mode)}`);
  return lines.join("\n");
}

const USAGE = [
  "Usage: scripts/run_cli.sh [--quick] [--seed N] [--dataset main|heldout] [--llm-mode auto|ollama|mock] [workflow_id]",
  "Defaults: full main set, seed 42, llm_mode auto, workflow kHLZzx1g0SFFgxtd.",
  "quick_demo is the 14-signal main subset. It cannot be combined with --dataset heldout.",
].join("\n");

if (require.main === module) {
  const shell = process.argv.includes("--shell");
  const argv = process.argv.slice(2).filter((a) => a !== "--shell");
  try {
    const opts = parseCliArgs(argv);
    if (opts.help) {
      console.log(USAGE);
      process.exit(0);
    }
    console.log(shell ? shellExports(opts) : JSON.stringify(opts));
  } catch (e) {
    console.error(e.message || e);
    process.exit(2);
  }
}

module.exports = { parseCliArgs, shellExports, USAGE, DEFAULT_WORKFLOW_ID };
