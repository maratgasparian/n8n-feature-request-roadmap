function from(name) { try { return $(name).first().json; } catch (e) { return null; } }
const p = from("Prepare Report Files") || $input.first().json;
const r = p.report;
const sources = r.output_sources || [];
const groupingSource = r.pipeline && r.pipeline.grouping ? r.pipeline.grouping.source : null;
const synthetic = sources.includes("synthetic_from_ground_truth") || groupingSource === "synthetic_from_ground_truth";
return [{ json: {
  verdict: p.verdict, headline: p.headline, mode: r.mode, mock: r.mock, model: r.model, data_label: r.data_label,
  runtime_s: r.runtime_s,
  output_sources: sources,
  grouping_source: groupingSource,
  mock_note: r.mock
    ? (synthetic
      ? "MOCK uses synthetic_from_ground_truth for some answers. This is not a recorded LLM replay."
      : "MOCK: recorded live-run answers, not a live model.")
    : null,
  top5: r.roadmap.slice(0, 5).map((f) => `${f.rank}. ${f.name}: RICE ${f.rice_score}, ${f.reach_accounts} acc, ${fmtEur(f.requested_arr_eur)}`),
  gate: r.gate.checks.map((c) => `${c.pass ? "PASS" : "FAIL"} ${c.id}=${typeof c.value === "number" ? (c.id === "spearman_vs_oracle" ? String(round(c.value, 3)) : Math.round(c.value * 1000) / 10 + "%") : c.value}`),
} }];
