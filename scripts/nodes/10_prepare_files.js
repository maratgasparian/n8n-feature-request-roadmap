const input = $input.first().json;
const report = input.report;
const dir = (input.config && input.config.report_dir) || (process.env.HOME || process.env.USERPROFILE || ".") + "/.n8n-files/n8n-feature-roadmap/reports";
const base = `${dir}/roadmap-${report.stamp}-${report.mode}${report.quick_demo ? "-quick" : ""}-${input.verdict}`;
const report_paths = { json: `${base}.json`, markdown: `${base}.md` };
return [{ json: { report, config: input.config, headline: input.headline, markdown: input.markdown, verdict: input.verdict, report_paths,
  report_json_text: JSON.stringify({ headline: input.headline, verdict: input.verdict, ...report }, null, 2) } }];
