// 4. Keyword Cross-check & Grouping Request — independent dictionary check of the LLM label, plus a grouping request for new needs.
const cfg = $("1. Config & Synthetic Dataset").first().json.config;
const byIdSig = Object.fromEntries(allSignals().map((s) => [s.id, s]));
const rows = $input.all().map((i) => i.json).sort((a, b) => a.idx - b.idx);
for (const r of rows) {
  if (r.status === "accepted" && r.is_request) {
    const kv = keywordVerdict(byIdSig[r.signal_id].text, r.llm_feature_id);
    r.keyword_check = kv;
  } else r.keyword_check = null;
}
const live = rows.length ? rows[0].use_live_llm : false;
// Live grouping sees only the number and the need. Labels are attached for the mock fallback.
const newItems = rows.filter((r) => r.status === "accepted" && r.is_request && r.llm_feature_id === "NEW")
  .map((r, k) => {
    const item = { idx: k + 1, signal_id: r.signal_id, need: r.need };
    if (!live) item.gt_feature = (labelFor(byIdSig[r.signal_id]) || {}).feature;
    return item;
  });
const need_live_grouping = live && newItems.length > 0;
let grouping_mock = null;
if (!live && newItems.length) grouping_mock = mockGrouping(newItems);
// The model request gets only the number and the normalized need (no ground truth).
const grouping_request = newItems.length ? ollamaRequest(cfg, buildGroupingMessages(newItems.map(({ idx, need }) => ({ idx, need }))), 400) : null;
return [{ json: { rows, new_items: newItems, need_live_grouping, grouping_request, grouping_mock, mode: rows[0] && rows[0].mode } }];
