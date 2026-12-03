// Format: Roadmap Ready — the gate passed.
const input = $input.first().json;
const markdown = renderMarkdown(input.report, "ROADMAP READY", "quality gate passed — candidates can go to a roadmap review.");
return [{ json: { ...input, verdict: "roadmap_ready", headline: `Roadmap ready: top-1 ${input.report.roadmap[0] ? input.report.roadmap[0].name : "n/a"}`, markdown } }];
