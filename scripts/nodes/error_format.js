function nowRome() {
  try { if (typeof $now !== "undefined") { const n = $now.setZone("Europe/Rome"); return { iso: n.toFormat("yyyy-MM-dd'T'HH:mm:ss") + " Europe/Rome", stamp: n.toFormat("yyyyMMdd-HHmmss") }; } } catch (e) {}
  const d = new Date(); return { iso: d.toISOString(), stamp: d.toISOString().replace(/[-:]/g, "").slice(0, 15) };
}
const input = ($input.first() && $input.first().json) || {};
const execution = input.execution || input;
const workflow = input.workflow || {};
const err = execution.error || input.error || {};
const clock = nowRome();
const headline = `Feature Roadmap failed: ${(err.message || "unknown error").toString().slice(0, 200)}`;
const markdown = [
  "# Feature request to roadmap prioritization. Error", "",
  `- Time: ${clock.iso}`, `- Workflow: ${workflow.name || "unknown"} (${workflow.id || "n/a"})`,
  `- Execution: ${execution.id || "n/a"}`, `- Last node: ${execution.lastNodeExecuted || "n/a"}`,
  `- Message: ${err.message || JSON.stringify(err) || "unknown"}`, "", "```",
  (err.stack || JSON.stringify(input, null, 2)).toString().slice(0, 4000), "```", "",
].join("\n");
function reportsDir() {
  const suffix = "/.n8n-files/n8n-feature-roadmap/reports";
  let home = null;
  if (typeof process !== "undefined" && process.env) home = process.env.HOME || process.env.USERPROFILE || null;
  if (!home) {
    try {
      if (typeof $env !== "undefined" && $env) home = $env.HOME || $env.USERPROFILE || null;
    } catch (err) {}
  }
  if (!home) throw new Error("HOME is not set; cannot resolve the reports directory");
  return home + suffix;
}
const path = `${reportsDir()}/error-${clock.stamp}.md`;
return [{ json: { headline, markdown, report_path: path, workflow, execution_id: execution.id } }];
