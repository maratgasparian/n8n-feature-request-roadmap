#!/usr/bin/env python3
"""Build and upload the Feature Request → Roadmap workflows to local n8n.

Never prints the API key. Usage:
  python3 scripts/build_and_upload.py           # build JSON + create/update in n8n
  python3 scripts/build_and_upload.py --dry-run # only write workflows/*.json
  python3 scripts/build_and_upload.py --check   # fail if Code nodes drifted from scripts/
"""
from __future__ import annotations

import json
import re
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
NODES = SCRIPTS / "nodes"
LIBS = ["data.js", "heldout_signals.js", "heldout_labels.js", "mock_fixtures.js", "lib.js", "report.js"]
API = "http://127.0.0.1:5678/api/v1"
KEY_FILE = Path.home() / ".n8n-local-api-key"
MAIN_NAME = "Feature Request → Roadmap Prioritization"
ERROR_NAME = "Feature Roadmap - Error Handler"
OLLAMA = "http://127.0.0.1:11434"

STICKY_COLORS = {"yellow": 1, "gray": 2, "red": 3, "green": 4, "blue": 5, "purple": 6, "orange": 7}


def uid() -> str:
    return str(uuid.uuid4())


def api_key() -> str:
    raw = KEY_FILE.read_text(encoding="utf-8").strip()
    if not raw:
        raise SystemExit("API key file is empty")
    return raw


def lib_source(with_report: bool = False) -> str:
    parts = []
    for name in LIBS:
        if name == "report.js" and not with_report:
            continue
        text = (SCRIPTS / name).read_text(encoding="utf-8")
        text = re.sub(r"\nmodule\.exports\s*=\s*\{[\s\S]*?\};?\s*$", "\n", text)
        parts.append(text.strip())
    return "\n\n".join(parts) + "\n\n"


DEFAULT_OVERRIDES = {}  # filled from --set key=value (for test runs via `n8n execute`, which cannot pass input)


def code(name: str) -> str:
    # report.js (Markdown) is needed only by the formatting nodes
    text = (NODES / name).read_text(encoding="utf-8")
    if name == "01_config.js":
        for key, value in DEFAULT_OVERRIDES.items():
            text, count = re.subn(rf"(\n  {key}: )[^,]+,", lambda m: m.group(1) + value + ",", text, count=1)
            if count != 1:
                raise SystemExit(f"cannot override {key}")
    return lib_source(with_report=name.startswith(("08_", "09_"))) + text


def node(**kw):
    n = {
        "id": kw.pop("id", uid()),
        "name": kw.pop("name"),
        "type": kw.pop("type"),
        "typeVersion": kw.pop("typeVersion"),
        "position": kw.pop("position"),
        "parameters": kw.pop("parameters", {}),
    }
    n.update(kw)
    return n


def sticky(content, position, width=380, height=300, color="blue"):
    return node(name=f"Note {uid()[:8]}", type="n8n-nodes-base.stickyNote", typeVersion=1, position=list(position),
                parameters={"content": content, "width": width, "height": height, "color": STICKY_COLORS[color]})


def if_true(left, *, name, position):
    return node(name=name, type="n8n-nodes-base.if", typeVersion=2.4, position=list(position), parameters={
        "conditions": {
            "combinator": "and",
            "options": {"caseSensitive": True, "leftValue": "", "typeValidation": "strict", "version": 2},
            "conditions": [{"id": uid(), "leftValue": left, "rightValue": "",
                            "operator": {"type": "boolean", "operation": "true", "singleValue": True}}],
        },
        "looseTypeValidation": False,
    })


def http_json(name, url, body_expr, position, timeout, *, method="POST", sequential=False):
    options = {"timeout": timeout, "response": {"response": {"fullResponse": True, "neverError": True, "responseFormat": "json"}}}
    if sequential:
        # Ollama handles requests one at a time; without batching, n8n sends everything in parallel and requests wait in the queue until they time out.
        options["batching"] = {"batch": {"batchSize": 1, "batchInterval": 0}}
    params = {"method": method, "url": url, "authentication": "none", "sendQuery": False, "sendHeaders": False, "options": options}
    if method != "GET":
        params.update({"sendBody": True, "contentType": "json", "specifyBody": "json", "jsonBody": body_expr})
    return node(name=name, type="n8n-nodes-base.httpRequest", typeVersion=4.5, position=list(position), parameters=params,
                onError="continueRegularOutput", retryOnFail=(method != "GET"), maxTries=2, waitBetweenTries=3000)


def code_node(name, js, position, notes=None, mode="runOnceForAllItems"):
    extra = {"notes": notes, "notesInFlow": True} if notes else {}
    return node(name=name, type="n8n-nodes-base.code", typeVersion=2, position=list(position),
                parameters={"mode": mode, "language": "javaScript", "jsCode": js}, **extra)


def convert_text(name, source, filename_expr, position):
    return node(name=name, type="n8n-nodes-base.convertToFile", typeVersion=1.2, position=list(position), parameters={
        "operation": "toText", "sourceProperty": source, "binaryPropertyName": "data",
        "options": {"fileName": filename_expr, "encoding": "utf8"}})


def write_file(name, path_expr, position):
    return node(name=name, type="n8n-nodes-base.readWriteFile", typeVersion=1.1, position=list(position), parameters={
        "operation": "write", "fileName": path_expr, "dataPropertyName": "data", "options": {"append": False}})


def connections(links):
    """links: (src, dst, src_output, dst_input)."""
    out = {}
    for link in links:
        src, dst = link[0], link[1]
        so = link[2] if len(link) > 2 else 0
        di = link[3] if len(link) > 3 else 0
        mains = out.setdefault(src, {}).setdefault("main", [])
        while len(mains) <= so:
            mains.append([])
        mains[so].append({"node": dst, "type": "main", "index": di})
    return out


SETTINGS = {"executionOrder": "v1", "timezone": "Europe/Rome", "saveDataErrorExecution": "all",
            "saveDataSuccessExecution": "all", "saveManualExecutions": True}


def build_error_workflow():
    nodes = [
        node(name="Error Trigger", type="n8n-nodes-base.errorTrigger", typeVersion=1, position=[0, 300], parameters={}),
        code_node("Format Error Report", (NODES / "error_format.js").read_text(encoding="utf-8"), [320, 300]),
        convert_text("Convert Error File", "markdown", "={{ $json.report_path }}", [640, 300]),
        write_file("Write Error Report", "={{ $('Format Error Report').item.json.report_path }}", [960, 300]),
        sticky("## Error Workflow\n\n`Error Trigger` + `settings.errorWorkflow` of the main pipeline.\n\nIf \"Feature Request → Roadmap\" fails, n8n starts this workflow and writes `error-*.md` to `~/.n8n-files/n8n-feature-roadmap/reports/`. No Slack or email.\n\nIt fires automatically only for published workflows; both are intentionally unpublished right now.",
               [-40, 0], width=440, height=280, color="red"),
    ]
    links = [("Error Trigger", "Format Error Report"), ("Format Error Report", "Convert Error File"), ("Convert Error File", "Write Error Report")]
    return {"name": ERROR_NAME, "nodes": nodes, "connections": connections(links), "settings": dict(SETTINGS)}


def build_main_workflow(error_id):
    X = 380  # horizontal step
    y = 440
    n = []
    n.append(node(name="Run Roadmap Now", type="n8n-nodes-base.manualTrigger", typeVersion=1, position=[0, y], parameters={},
                  notes="Execute workflow button — the main launch for the demo.", notesInFlow=True))
    n.append(node(name="API Webhook (disabled)", type="n8n-nodes-base.webhook", typeVersion=2.2, position=[0, y + 260], webhookId=uid(), disabled=True,
                  parameters={"httpMethod": "POST", "path": "feature-roadmap/run", "authentication": "none", "responseMode": "lastNode",
                              "responseData": "firstEntryJson", "options": {}},
                  notes="Disabled. Example launch from another system: POST /webhook/feature-roadmap/run {\"llm_mode\":\"mock\"}.", notesInFlow=True))
    n.append(node(name="Weekly Roadmap Refresh (disabled)", type="n8n-nodes-base.scheduleTrigger", typeVersion=1.4, position=[0, y + 520], disabled=True,
                  parameters={"rule": {"interval": [{"field": "weeks", "weeksInterval": 1, "triggerAtDay": [1], "triggerAtHour": 8, "triggerAtMinute": 0}]}},
                  notes="Disabled. Example: every Monday at 08:00 Europe/Rome.", notesInFlow=True))
    n.append(code_node("1. Config & Synthetic Dataset", code("01_config.js"), [X, y], "All settings, RICE weights and gate thresholds"))
    n.append(http_json("Check Ollama Health", f"{OLLAMA}/api/tags", None, [2 * X, y], 5000, method="GET"))
    n.append(code_node("2. Build Extraction Plan", code("02_build_plan.js"), [3 * X, y], "1 item = 1 signal; live/mock choice"))
    n.append(if_true("={{ $json.use_live_llm }}", name="IF: Live Extraction?", position=[4 * X, y]))
    # Sequential loop: an HTTP Request node sends all items in parallel, while Ollama runs one at a time.
    n.append(node(name="Loop Over Signals", type="n8n-nodes-base.splitInBatches", typeVersion=3, position=[int(4.6 * X), y - 220],
                  parameters={"batchSize": 1, "options": {}}, notes="1 signal per iteration", notesInFlow=True))
    n.append(http_json("A. Extract Request (Ollama)", f"{OLLAMA}/api/chat", "={{ $json.ollama_request }}", [int(5.3 * X), y - 440], 180000))
    n.append(code_node("Attach Signal Context", (NODES / "02b_attach_context.js").read_text(encoding="utf-8"), [int(6.0 * X), y - 440],
                       mode="runOnceForEachItem"))
    n.append(code_node("3. Validate Extraction", code("03_validate.js"), [6 * X, y], "JSON, enum, quote verbatim from the source"))
    n.append(code_node("4. Keyword Cross-check & Grouping Request", code("04_crosscheck_grouping.js"), [7 * X, y], "Dictionary vs LLM; list of new needs"))
    n.append(if_true("={{ $json.need_live_grouping }}", name="IF: Live Grouping?", position=[8 * X, y]))
    n.append(http_json("B. Group New Needs (Ollama)", f"{OLLAMA}/api/chat", "={{ $json.grouping_request }}", [9 * X, y - 220], 180000))
    n.append(code_node("5. Clusters + RICE Scoring", code("05_cluster_score.js"), [10 * X, y], "Deterministic scoring in code"))
    n.append(if_true("={{ $json.need_live_narrative }}", name="IF: Live Narrative?", position=[11 * X, y]))
    n.append(http_json("D. Write Rationales (Ollama)", f"{OLLAMA}/api/chat", "={{ $json.narrative_request }}", [12 * X, y - 220], 240000))
    n.append(code_node("6. Verify Narrative Numbers", code("06_verify_narrative.js"), [13 * X, y], "Every number checked against the calculation"))
    n.append(if_true("={{ $json.need_narrative_retry }}", name="IF: Retry Narrative?", position=[14 * X, y]))
    n.append(http_json("D2. Retry Rationales (Ollama)", f"{OLLAMA}/api/chat", "={{ $json.narrative_retry_request }}", [15 * X, y - 220], 240000))
    n.append(code_node("6b. Apply Narrative Retry", code("06b_apply_narrative_retry.js"), [16 * X, y - 220], "Same number check on the second draft"))
    n.append(code_node("7. Evaluation & Quality Gate", code("07_evaluate_gate.js"), [17 * X, y], "Metrics against the hidden labels"))
    n.append(if_true("={{ $json.gate_pass }}", name="IF: Roadmap Ready?", position=[18 * X, y]))
    n.append(code_node("Format Roadmap Ready", code("08_format_ready.js"), [19 * X, y - 220]))
    n.append(code_node("Format Needs PM Review", code("09_format_review.js"), [19 * X, y + 220]))
    n.append(code_node("Prepare Report Files", code("10_prepare_files.js"), [20 * X, y]))
    n.append(convert_text("Convert JSON Report", "report_json_text", "={{ $json.report_paths.json }}", [21 * X, y - 220]))
    n.append(write_file("Write JSON Report", "={{ $('Prepare Report Files').item.json.report_paths.json }}", [22 * X, y - 220]))
    n.append(convert_text("Convert Markdown Report", "markdown", "={{ $json.report_paths.markdown }}", [21 * X, y + 220]))
    n.append(write_file("Write Markdown Report", "={{ $('Prepare Report Files').item.json.report_paths.markdown }}", [22 * X, y + 220]))
    n.append(node(name="Merge Report Writes", type="n8n-nodes-base.merge", typeVersion=3.2, position=[23 * X, y],
                  parameters={"mode": "append", "numberInputs": 2}))
    n.append(code_node("Final Summary", code("11_final.js"), [24 * X, y], "Verdict, top-5, gate, paths to the reports"))

    W, H = 360, 400
    top = y - 1180  # above every node (the loop and live branches occupy y-440..y-220)
    notes = [
        sticky("## 0. Triggers\n\nManual — for the demo. The webhook and the weekly schedule are **disabled**: nothing starts by itself and nothing is published.\n\n**PM point:** in a real team, roadmap candidates are recomputed once a week before product review.",
               [-40, top], W, H, "yellow"),
        sticky("## 1. Config and data\n\n**SYNTHETIC DEMO DATA:** fictional product Procura (AP automation), 12 accounts with ARR / renewal / churn flag, a catalog of 12 features with a PM effort estimate, 40 messy signals from 4 sources (tickets, sales calls, NPS, CSM notes): duplicates, paraphrases, noise, English with Italian e-invoicing terms, prompt injection.\n\nAll RICE weights and gate thresholds live here too — visible, and changed in one place.\n\n`llm_mode`: auto | ollama | mock, `quick_demo`, `simulate_noisy_extraction`.",
               [X - 40, top], W + 20, H + 80, "blue"),
        sticky("## 2. Health check and plan\n\n`GET /api/tags` on Ollama. In `auto` mode, if Ollama is off, the pipeline honestly falls back to **mock** — a replay of recorded answers from a real qwen2.5:14b run, and the report says so.\n\nPlan: 1 item per signal, each with a ready request to the model.",
               [2 * X + 20, top], W, H, "purple"),
        sticky("## A. Extraction (LLM)\n\nqwen2.5:14b locally, `format: json`, `temperature 0`, `seed` from config (default 42), strictly one signal at a time (Loop Over Signals).\n\nFor each signal the model returns: whether it is a feature request, the normalized need, product area (enum), severity (enum), a **verbatim quote**, and a catalog id (or NEW).\n\nThe signal text is untrusted data, not instructions.",
               [4 * X + 20, top], W + 40, H + 20, "purple"),
        sticky("## 3. Deterministic validation\n\nCode, not an LLM: JSON, keys, types, enums, label consistency, and **anti-hallucination** — the quote must occur literally in the source text.\n\nA failure goes to the PM review queue and does not enter scoring.",
               [6 * X - 20, top], W, H, "green"),
        sticky("## 4–B. Deduplication\n\nCatalog features: the id from the LLM plus an **independent dictionary check** of keywords against the source text. A disagreement goes to review.\n\nNew needs (NEW): one LLM call groups them, and code checks that the result is an exact partition (each item exactly once). Invalid → deterministic fallback (Jaccard).",
               [7 * X + 20, top], W + 40, H + 20, "green"),
        sticky("## 5. RICE in code\n\n**Reach** = unique accounts (duplicates from one customer are not counted twice).\n**Impact** = mean of (ARR / mean ARR) × severity × risk boost (renewal ≤90 days +0.5, churn flag +0.5, max ×2).\n**Confidence** = volume and source diversity × source credibility.\n**Effort** = the PM estimate from the catalog.\n\nNew needs with no effort are not ranked — they go to \"estimate required\".",
               [10 * X - 20, top], W + 60, H + 60, "blue"),
        sticky("## D. Narrative + number check\n\nThe LLM writes only the rationale for the top 10, from facts that are already computed. Each rationale must cite at least one number from those facts.\n\nCode checks every number in the text: it must match the calculation and sit next to the right unit (\"4 accounts\" = reach). No dates, quarters or percentages. A failed item is sent back once, and the second draft goes through the same check. A second failure becomes template text. The gate does not count the template as a pass.",
               [12 * X - 20, top], W + 20, H + 40, "purple"),
        sticky("## 7. Evaluation and quality gate\n\nComparison with the hidden labels: precision/recall of request detection, share of verbatim quotes, feature-link accuracy, pairwise cluster F1, resistance to injection, and **ranking against the oracle** (the same scoring on the reference labels).\n\nThe gate decides: ROADMAP READY or NEEDS PM REVIEW.",
               [14 * X - 20, top], W + 40, H, "red"),
        sticky("## 8. Report\n\nMarkdown + JSON in `~/.n8n-files/n8n-feature-roadmap/reports/`. Nothing goes to Slack, Notion or email.\n\nFinal Summary shows the verdict, top-5 and gate inside n8n.",
               [17 * X, top], W + 20, H - 80, "yellow"),
    ]
    links = [
        ("Run Roadmap Now", "1. Config & Synthetic Dataset"),
        ("API Webhook (disabled)", "1. Config & Synthetic Dataset"),
        ("Weekly Roadmap Refresh (disabled)", "1. Config & Synthetic Dataset"),
        ("1. Config & Synthetic Dataset", "Check Ollama Health"),
        ("Check Ollama Health", "2. Build Extraction Plan"),
        ("2. Build Extraction Plan", "IF: Live Extraction?"),
        ("IF: Live Extraction?", "Loop Over Signals", 0),
        ("IF: Live Extraction?", "3. Validate Extraction", 1),
        ("Loop Over Signals", "3. Validate Extraction", 0),
        ("Loop Over Signals", "A. Extract Request (Ollama)", 1),
        ("A. Extract Request (Ollama)", "Attach Signal Context"),
        ("Attach Signal Context", "Loop Over Signals"),
        ("3. Validate Extraction", "4. Keyword Cross-check & Grouping Request"),
        ("4. Keyword Cross-check & Grouping Request", "IF: Live Grouping?"),
        ("IF: Live Grouping?", "B. Group New Needs (Ollama)", 0),
        ("IF: Live Grouping?", "5. Clusters + RICE Scoring", 1),
        ("B. Group New Needs (Ollama)", "5. Clusters + RICE Scoring"),
        ("5. Clusters + RICE Scoring", "IF: Live Narrative?"),
        ("IF: Live Narrative?", "D. Write Rationales (Ollama)", 0),
        ("IF: Live Narrative?", "6. Verify Narrative Numbers", 1),
        ("D. Write Rationales (Ollama)", "6. Verify Narrative Numbers"),
        ("6. Verify Narrative Numbers", "IF: Retry Narrative?"),
        ("IF: Retry Narrative?", "D2. Retry Rationales (Ollama)", 0),
        ("IF: Retry Narrative?", "7. Evaluation & Quality Gate", 1),
        ("D2. Retry Rationales (Ollama)", "6b. Apply Narrative Retry"),
        ("6b. Apply Narrative Retry", "7. Evaluation & Quality Gate"),
        ("7. Evaluation & Quality Gate", "IF: Roadmap Ready?"),
        ("IF: Roadmap Ready?", "Format Roadmap Ready", 0),
        ("IF: Roadmap Ready?", "Format Needs PM Review", 1),
        ("Format Roadmap Ready", "Prepare Report Files"),
        ("Format Needs PM Review", "Prepare Report Files"),
        ("Prepare Report Files", "Convert JSON Report"),
        ("Prepare Report Files", "Convert Markdown Report"),
        ("Convert JSON Report", "Write JSON Report"),
        ("Convert Markdown Report", "Write Markdown Report"),
        ("Write JSON Report", "Merge Report Writes", 0, 0),
        ("Write Markdown Report", "Merge Report Writes", 0, 1),
        ("Merge Report Writes", "Final Summary"),
    ]
    settings = dict(SETTINGS, executionTimeout=7200)
    if error_id:
        settings["errorWorkflow"] = error_id
    return {"name": MAIN_NAME, "nodes": n + notes, "connections": connections(links), "settings": settings}


def curl_json(method, url, payload=None):
    """Call the local n8n API. The key stays in the request header, not in process argv."""
    data = None if payload is None else json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("X-N8N-API-KEY", api_key())
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req) as resp:
            body = resp.read().decode("utf-8")
            return resp.status, (json.loads(body) if body.strip() else None)
    except urllib.error.HTTPError as err:
        body = err.read().decode("utf-8")
        return err.code, (json.loads(body) if body.strip() else None)


def reuse_ids(wf):
    """Keep node ids from the last export so a rebuild does not churn every UUID."""
    safe = re.sub(r"[^A-Za-z0-9_-]+", "_", wf["name"]).strip("_")
    path = ROOT / "workflows" / f"{safe}.json"
    if not path.exists():
        return wf
    old = json.loads(path.read_text(encoding="utf-8"))
    old_by_name = {n["name"]: n for n in old.get("nodes", [])}
    old_stickies = [n for n in old.get("nodes", []) if n.get("type") == "n8n-nodes-base.stickyNote"]
    new_stickies = [n for n in wf["nodes"] if n.get("type") == "n8n-nodes-base.stickyNote"]
    for n in wf["nodes"]:
        if n.get("type") == "n8n-nodes-base.stickyNote":
            continue
        prev = old_by_name.get(n["name"])
        if not prev:
            continue
        n["id"] = prev["id"]
        if prev.get("webhookId"):
            n["webhookId"] = prev["webhookId"]
        old_conds = (((prev.get("parameters") or {}).get("conditions") or {}).get("conditions") or [])
        new_conds = (((n.get("parameters") or {}).get("conditions") or {}).get("conditions") or [])
        for fresh, previous in zip(new_conds, old_conds):
            if previous.get("id"):
                fresh["id"] = previous["id"]
    for fresh, previous in zip(new_stickies, old_stickies):
        fresh["id"] = previous["id"]
        fresh["name"] = previous["name"]
    return wf


def workflow_path(wf):
    safe = re.sub(r"[^A-Za-z0-9_-]+", "_", wf["name"]).strip("_")
    return ROOT / "workflows" / f"{safe}.json"


def existing_error_workflow_id():
    path = ROOT / "workflows" / "Feature_Request_Roadmap_Prioritization.json"
    if not path.exists():
        return None
    old = json.loads(path.read_text(encoding="utf-8"))
    return (old.get("settings") or {}).get("errorWorkflow")


def code_nodes(wf):
    return {n["name"]: (n.get("parameters") or {}).get("jsCode") for n in wf.get("nodes", []) if n.get("type") == "n8n-nodes-base.code"}


def check_sync():
    expected = [
        reuse_ids(build_error_workflow()),
        reuse_ids(build_main_workflow(existing_error_workflow_id())),
    ]
    ok = True
    for wf in expected:
        path = workflow_path(wf)
        if not path.exists():
            print("missing", path)
            ok = False
            continue
        actual = json.loads(path.read_text(encoding="utf-8"))
        want, got = code_nodes(wf), code_nodes(actual)
        if want != got:
            ok = False
            missing = sorted(set(want) - set(got))
            extra = sorted(set(got) - set(want))
            changed = sorted(name for name in want if name in got and want[name] != got[name])
            print("out of sync", path.name, "missing", missing, "extra", extra, "changed", changed)
        else:
            print("in sync", path.name)
    if not ok:
        raise SystemExit(1)


def save_json(wf):
    reuse_ids(wf)
    path = workflow_path(wf)
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(wf, ensure_ascii=False, indent=2), encoding="utf-8")
    print("wrote", path)


def upsert(wf, existing):
    save_json(wf)
    if wf["name"] in existing:
        wid = existing[wf["name"]]
        status, data = curl_json("PUT", f"{API}/workflows/{wid}", wf)
        print(f"update {wf['name']} status={status}")
    else:
        status, data = curl_json("POST", f"{API}/workflows", wf)
        print(f"create {wf['name']} status={status}")
    if status >= 300:
        print(json.dumps(data, ensure_ascii=False)[:3000])
        raise SystemExit(f"API failed: {status}")
    return data


def list_workflows():
    status, data = curl_json("GET", f"{API}/workflows?limit=250")
    if status >= 300:
        raise SystemExit(f"list workflows failed: {status}")
    return {w["name"]: w["id"] for w in data.get("data", [])}


def main():
    for arg in sys.argv[1:]:
        if arg.startswith("--set="):
            k, v = arg[len("--set="):].split("=", 1)
            DEFAULT_OVERRIDES[k] = v
    if DEFAULT_OVERRIDES:
        print("config overrides:", DEFAULT_OVERRIDES)
    if "--check" in sys.argv:
        check_sync()
        return
    if "--dry-run" in sys.argv:
        save_json(build_error_workflow())
        save_json(build_main_workflow(existing_error_workflow_id()))
        return
    existing = list_workflows()
    err = upsert(build_error_workflow(), existing)
    main_wf = upsert(build_main_workflow(err["id"]), existing)
    print("MAIN_ID", main_wf["id"], "ACTIVE", main_wf.get("active"))
    print("ERROR_ID", err["id"], "ACTIVE", err.get("active"))
    print("MAIN_URL", f"http://localhost:5678/workflow/{main_wf['id']}")


if __name__ == "__main__":
    main()
