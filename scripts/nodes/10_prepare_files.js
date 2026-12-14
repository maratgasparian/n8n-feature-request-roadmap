const input = $input.first().json;
const report = input.report;
// An external report_dir must not escape the reports directory (including via "..").
function confinedReportDir(dir) {
  const fallback = defaultReportDir();
  if (typeof dir !== "string" || !dir.trim()) return fallback;
  const norm = dir.replace(/\\/g, "/");
  if (norm.split("/").includes("..")) return fallback;
  const root = fallback.replace(/\\/g, "/").replace(/\/+$/, "");
  const candidate = norm.replace(/\/+$/, "");
  if (candidate === root || candidate.startsWith(root + "/")) return candidate;
  return fallback;
}
const dir = confinedReportDir(input.config && input.config.report_dir);
const datasetName = report.dataset && report.dataset.name ? report.dataset.name : "main";
const seedPart = report.seed == null ? "" : `-seed${report.seed}`;
const quickPart = report.quick_demo ? "-quick" : "";
const dataPart = datasetName !== "main" ? `-${datasetName}` : "";
const base = `${dir}/roadmap-${report.stamp}${seedPart}-${report.mode}${quickPart}${dataPart}-${input.verdict}`;
const report_paths = { json: `${base}.json`, markdown: `${base}.md` };
return [{ json: { report, config: input.config, headline: input.headline, markdown: input.markdown, verdict: input.verdict, report_paths,
  report_json_text: JSON.stringify({ headline: input.headline, verdict: input.verdict, ...report }, null, 2) } }];
