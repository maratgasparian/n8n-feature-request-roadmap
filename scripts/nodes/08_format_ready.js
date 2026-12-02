// Format: Roadmap Ready — gate пройден.
const input = $input.first().json;
const markdown = renderMarkdown(input.report, "ROADMAP READY", "quality gate пройден — кандидаты можно нести на роадмап-ревью.");
return [{ json: { ...input, verdict: "roadmap_ready", headline: `Roadmap ready: top-1 ${input.report.roadmap[0] ? input.report.roadmap[0].name : "n/a"}`, markdown } }];
