function from(name) { try { return $(name).first().json; } catch (e) { return null; } }
const p = from("Prepare Report Files") || $input.first().json;
const r = p.report;
return [{ json: {
  verdict: p.verdict, headline: p.headline, mode: r.mode, mock: r.mock, model: r.model, data_label: r.data_label,
  runtime_s: r.runtime_s,
  top5: r.roadmap.slice(0, 5).map((f) => `${f.rank}. ${f.name}: RICE ${f.rice_score}, ${f.reach_accounts} acc, ${fmtEur(f.requested_arr_eur)}`),
  gate: r.gate.checks.map((c) => `${c.pass ? "PASS" : "FAIL"} ${c.id}=${typeof c.value === "number" ? (c.id === "spearman_vs_oracle" ? String(round(c.value, 3)) : Math.round(c.value * 1000) / 10 + "%") : c.value}`),
  report_paths: p.report_paths,
} }];
