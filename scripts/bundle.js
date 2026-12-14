// Concatenates shared sources exactly like build_and_upload.py does for n8n Code nodes.
const fs = require("fs");
const path = require("path");
const LIBS = ["data.js", "heldout_signals.js", "heldout_labels.js", "mock_fixtures.js", "lib.js", "report.js"];
function libSource() {
  return LIBS.map((f) => fs.readFileSync(path.join(__dirname, f), "utf8").replace(/\nmodule\.exports\s*=\s*\{[\s\S]*?\};?\s*$/, "\n")).join("\n");
}
function nodeSource(name) { return libSource() + "\n" + fs.readFileSync(path.join(__dirname, "nodes", name), "utf8"); }
// Runs a node script with n8n-like globals. `nodes` maps node name -> array of items.
function runNode(name, input, nodes) {
  const fn = new Function("$input", "$", "$now", nodeSource(name));
  const $ = (n) => { if (!nodes[n]) throw new Error("no node " + n); return { first: () => nodes[n][0], all: () => nodes[n], item: nodes[n][0] }; };
  const $input = { first: () => input[0], all: () => input };
  return fn($input, $, undefined);
}
// Library functions in a sandbox for unit tests.
function loadLib() {
  const names = [];
  for (const f of LIBS) {
    const m = fs.readFileSync(path.join(__dirname, f), "utf8").match(/\nmodule\.exports\s*=\s*\{([\s\S]*?)\};?\s*$/);
    if (m) names.push(...m[1].split(",").map((x) => x.trim()).filter(Boolean));
  }
  return new Function(libSource() + "\nreturn {" + names.join(",") + "};")();
}
module.exports = { libSource, nodeSource, runNode, loadLib, LIBS };
