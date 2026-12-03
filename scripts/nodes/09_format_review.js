// Format: Needs PM Review — the gate failed, so the automatic ranking is not ready to trust yet.
const input = $input.first().json;
const failed = input.report.gate.failed.join(", ");
const markdown = renderMarkdown(input.report, "NEEDS PM REVIEW", `quality gate NOT passed (${failed}). The ranking is not published as ready: clear the review queue first.`);
return [{ json: { ...input, verdict: "needs_pm_review", headline: `Needs PM review: ${failed}`, markdown } }];
