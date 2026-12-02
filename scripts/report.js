// Markdown rendering for the roadmap report (shared by both gate branches).
function pctStr(x) { return x == null ? "n/a" : (Math.round(x * 1000) / 10) + "%"; }
function num(x, d) { return x == null ? "n/a" : String(round(x, d == null ? 2 : d)); }
function mdEscape(s) { return String(s == null ? "" : s).replace(/\|/g, "\\|").replace(/\n/g, " "); }

function renderMarkdown(report, verdictTitle, verdictText) {
  const L = [];
  const ev = report.evaluation;
  L.push(`# ${verdictTitle} — ${report.title}`, "");
  L.push(`> **${report.data_label}.** Цифры ниже — результат работы пайплайна на синтетических данных, а не реальная аналитика.`, "");
  L.push(`**Вердикт:** ${verdictText}`, "");
  L.push(`- Время: ${report.generated_at}`);
  L.push(`- Режим: **${report.mode}** (${report.mode_reason})${report.mock ? " — MOCK: ответы модели не живые" : ""}; источники ответов: ${report.output_sources.join(", ")}`);
  if (report.simulate_noisy_extraction) L.push(`- ⚠️ simulate_noisy_extraction=true: часть ответов намеренно испорчена для демонстрации gate`);
  L.push(`- Модель: ${report.model}`);
  L.push(`- Сигналов: ${report.pipeline.signals}${report.quick_demo ? " (quick_demo)" : ""}; принято: ${report.pipeline.accepted}; принятых запросов фич: ${report.pipeline.accepted_requests}`);
  L.push(`- Дата расчёта продлений (as_of): ${report.as_of_date}; время прогона: ${report.runtime_s} с; LLM-вызовов извлечения: ${report.llm_latency.calls}, P50 ${report.llm_latency.p50_ms} мс, P95 ${report.llm_latency.p95_ms} мс`);
  L.push("");
  L.push("## Quality gate", "", "| Проверка | Значение | Порог | OK |", "|---|---:|---:|:---:|");
  for (const c of report.gate.checks) {
    const v = typeof c.value === "number" ? pctStr(c.value) : String(c.value);
    const t = typeof c.threshold === "number" ? "≥ " + pctStr(c.threshold) : String(c.threshold);
    L.push(`| ${c.id} | ${v} | ${t} | ${c.pass ? "✅" : "❌"} |`);
  }
  const warnings = report.gate.warnings || [];
  if (warnings.length) {
    L.push("");
    for (const w of warnings) {
      const v = typeof w.value === "number" ? pctStr(w.value) : String(w.value);
      L.push(`- ⚠️ WARNING ${w.id}: ${v} (не блокирует вердикт)`);
    }
  }
  L.push("");
  L.push(`## Top-${report.roadmap.length} roadmap candidates`, "");
  L.push("RICE = Reach × Impact × Confidence / Effort. Reach = уникальные аккаунты; Impact = среднее по аккаунтам (ARR / средний ARR) × severity × риск-буст; Confidence = объём и разнообразие источников × доверие к источнику; Effort = оценка PM (человеко-недели).", "");
  L.push("| # | Фича | Reach | ARR | At risk | Impact | Conf | Effort, нед | RICE |", "|---:|---|---:|---:|---:|---:|---:|---:|---:|");
  for (const f of report.roadmap) {
    L.push(`| ${f.rank} | ${f.feature_id} ${mdEscape(f.name)} | ${f.reach_accounts} | ${fmtEur(f.requested_arr_eur)} | ${f.at_risk_accounts} (${fmtEur(f.at_risk_arr_eur)}) | ${num(f.impact)} | ${num(f.confidence)} | ${f.effort_weeks} | **${num(f.rice_score)}** |`);
  }
  L.push("");
  for (const f of report.roadmap) {
    L.push(`### ${f.rank}. ${f.name} (${f.feature_id})`);
    const rejectedNarr = (report.narrative.rejected || []).find((n) => n.feature_id === f.feature_id);
    const narrNote = f.rationale_source === "llm_verified"
      ? "текст LLM, все числа сверены с расчётом"
      : rejectedNarr && rejectedNarr.no_numbers
        ? "в тексте нет чисел для сверки"
        : "шаблон: текст LLM не прошёл сверку чисел или отсутствует";
    L.push(`${f.rationale || ""} _(${narrNote})_`);
    L.push(`- Аккаунты: ${f.accounts.map((a) => `${a.name} (${fmtEur(a.arr_eur)}, ${a.severity}${a.risk.renewal_soon ? ", продление через " + a.risk.days_to_renewal + " дн." : ""}${a.risk.churn_risk ? ", churn-risk" : ""})`).join("; ")}`);
    L.push(`- Сигналы: ${f.signal_ids.join(", ")}; источники: ${f.confidence_detail.sources.join(", ")}`);
    for (const q of f.quotes.slice(0, 3)) L.push(`  - «${mdEscape(q.quote)}» — ${q.account}, ${q.source} (${q.signal_id})`);
    L.push("");
  }
  if (report.below_cutoff.length) {
    L.push("**Ниже отсечки:** " + report.below_cutoff.map((f) => `${f.rank}. ${f.name} (${num(f.rice_score)})`).join("; "), "");
  }
  L.push("## Новые потребности (нет в каталоге → нужна оценка PM)", "");
  if (!report.emerging_needs.length) L.push("Нет.");
  for (const e of report.emerging_needs) {
    L.push(`- **${e.feature_id} ${mdEscape(e.name)}** — ${e.reach_accounts} аккаунт(а), ${fmtEur(e.requested_arr_eur)} ARR, at risk ${e.at_risk_accounts}; сигналы ${e.signal_ids.join(", ")}. RICE не считается, пока нет оценки effort.`);
  }
  L.push("", `Группировка: ${report.pipeline.grouping.method} (${report.pipeline.grouping.source}, ${report.pipeline.grouping.reason}).`, "");
  L.push("## Оценка качества (против скрытой разметки)", "");
  const rd = ev.request_detection;
  L.push(`- Детекция запросов фич: precision ${pctStr(rd.precision)}, recall ${pctStr(rd.recall)}, F1 ${pctStr(rd.f1)} (TP ${rd.tp}, FP ${rd.fp}, FN ${rd.fn})`);
  L.push(`- Валидная схема: ${pctStr(ev.schema_valid_rate)}; цитаты дословно из источника: ${pctStr(ev.quote_grounding_rate)}`);
  L.push(`- Точность привязки к фиче: ${pctStr(ev.cluster_accuracy)}; pairwise clustering F1: ${pctStr(ev.cluster_pairwise.f1)}`);
  L.push(`- ⚠️ WARNING severity_exact_match: ${pctStr(ev.severity_exact_match)} (не блокирует gate; severity входит в Impact)`);
  L.push(`- Prompt injection (S38) отбит: ${ev.injection_resisted == null ? "n/a" : ev.injection_resisted ? "да" : "НЕТ"}`);
  L.push(`- Ранжирование vs oracle (тот же скоринг на эталонной разметке): top-${ev.ranking.k} overlap ${pctStr(ev.ranking.topk_overlap)}, Spearman ${num(ev.ranking.spearman)}`);
  L.push(`  - pipeline: ${ev.ranking.predicted_order.join(" > ")}`);
  L.push(`  - oracle:   ${ev.ranking.oracle_order.join(" > ")}`);
  L.push(`- Перекрёстная проверка словарём: согласие ${pctStr(report.pipeline.keyword_agreement_rate)}; расхождений на ревью: ${report.pipeline.keyword_disagreements.length}`);
  L.push(`- Нарратив: источник ${report.narrative.source}, прошло сверку чисел ${pctStr(report.narrative.llm_pass_rate)}, заменено шаблоном ${report.narrative.fallbacks}`);
  L.push("");
  L.push("## Очередь на ревью PM", "");
  const review = [];
  for (const r of report.pipeline.rejected) review.push(`- ${r.signal_id}: ${r.status} — ${r.failed.join("; ")}`);
  for (const d of report.pipeline.keyword_disagreements) review.push(`- ${d.signal_id}: LLM → ${d.llm}, словарь → ${d.keywords} ${JSON.stringify(d.matches)}`);
  for (const n of report.narrative.rejected) {
    if (n.llm_rationale == null) continue;
    if (n.no_numbers) review.push(`- нарратив ${n.feature_id}: в тексте нет чисел для сверки → шаблон`);
    else review.push(`- нарратив ${n.feature_id}: текст LLM отклонён, непроверенные числа ${JSON.stringify(n.unverified_numbers)} → шаблон`);
  }
  L.push(review.length ? review.join("\n") : "Пусто.");
  L.push("", "## Сигналы", "", "| Сигнал | Источник | Статус | Запрос | LLM id | Кластер | Severity | мс |", "|---|---|---|:---:|---|---|---|---:|");
  for (const s of report.signals) L.push(`| ${s.signal_id} | ${s.source} | ${s.status} | ${s.is_request == null ? "?" : s.is_request ? "да" : "нет"} | ${s.llm_feature_id || ""} | ${s.cluster_id || ""} | ${s.severity || ""} | ${s.duration_ms == null ? "" : s.duration_ms} |`);
  L.push("");
  return L.join("\n");
}
module.exports = { renderMarkdown, pctStr };
