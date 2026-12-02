// Format: Needs PM Review — gate не пройден, автоматическому ранжированию пока нельзя доверять.
const input = $input.first().json;
const failed = input.report.gate.failed.join(", ");
const markdown = renderMarkdown(input.report, "NEEDS PM REVIEW", `quality gate НЕ пройден (${failed}). Ранжирование не публикуется как готовое: сначала разобрать очередь ревью.`);
return [{ json: { ...input, verdict: "needs_pm_review", headline: `Needs PM review: ${failed}`, markdown } }];
