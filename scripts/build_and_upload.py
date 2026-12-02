#!/usr/bin/env python3
"""Build and upload the Feature Request → Roadmap workflows to local n8n.

Never prints the API key. Usage:
  python3 scripts/build_and_upload.py           # build JSON + create/update in n8n
  python3 scripts/build_and_upload.py --dry-run # only write workflows/*.json
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
NODES = SCRIPTS / "nodes"
LIBS = ["data.js", "mock_fixtures.js", "lib.js", "report.js"]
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
    # report.js (Markdown) нужен только узлам форматирования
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
        # Ollama обрабатывает запросы по очереди; без батчинга n8n шлёт всё параллельно и запросы ждут в очереди до таймаута.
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
        sticky("## Error Workflow\n\n`Error Trigger` + `settings.errorWorkflow` основного пайплайна.\n\nЕсли «Feature Request → Roadmap» падает, n8n запускает этот воркфлоу и пишет `error-*.md` в `~/.n8n-files/n8n-feature-roadmap/reports/`. Никаких Slack/почты.\n\nСрабатывает автоматически только у опубликованных воркфлоу; сейчас оба специально не опубликованы.",
               [-40, 0], width=440, height=280, color="red"),
    ]
    links = [("Error Trigger", "Format Error Report"), ("Format Error Report", "Convert Error File"), ("Convert Error File", "Write Error Report")]
    return {"name": ERROR_NAME, "nodes": nodes, "connections": connections(links), "settings": dict(SETTINGS)}


def build_main_workflow(error_id):
    X = 380  # horizontal step
    y = 440
    n = []
    n.append(node(name="Run Roadmap Now", type="n8n-nodes-base.manualTrigger", typeVersion=1, position=[0, y], parameters={},
                  notes="Кнопка Execute workflow — основной запуск для демо.", notesInFlow=True))
    n.append(node(name="API Webhook (disabled)", type="n8n-nodes-base.webhook", typeVersion=2.2, position=[0, y + 260], webhookId=uid(), disabled=True,
                  parameters={"httpMethod": "POST", "path": "feature-roadmap/run", "authentication": "none", "responseMode": "lastNode",
                              "responseData": "firstEntryJson", "options": {}},
                  notes="Отключён. Пример запуска из другой системы: POST /webhook/feature-roadmap/run {\"llm_mode\":\"mock\"}.", notesInFlow=True))
    n.append(node(name="Weekly Roadmap Refresh (disabled)", type="n8n-nodes-base.scheduleTrigger", typeVersion=1.4, position=[0, y + 520], disabled=True,
                  parameters={"rule": {"interval": [{"field": "weeks", "weeksInterval": 1, "triggerAtDay": [1], "triggerAtHour": 8, "triggerAtMinute": 0}]}},
                  notes="Отключён. Пример: каждый понедельник 08:00 Europe/Rome.", notesInFlow=True))
    n.append(code_node("1. Config & Synthetic Dataset", code("01_config.js"), [X, y], "Все настройки, веса RICE и пороги gate"))
    n.append(http_json("Check Ollama Health", f"{OLLAMA}/api/tags", None, [2 * X, y], 5000, method="GET"))
    n.append(code_node("2. Build Extraction Plan", code("02_build_plan.js"), [3 * X, y], "1 item = 1 сигнал; выбор live/mock"))
    n.append(if_true("={{ $json.use_live_llm }}", name="IF: Live Extraction?", position=[4 * X, y]))
    # Последовательный цикл: HTTP Request сам по себе шлёт все items параллельно, а Ollama считает по одному.
    n.append(node(name="Loop Over Signals", type="n8n-nodes-base.splitInBatches", typeVersion=3, position=[int(4.6 * X), y - 220],
                  parameters={"batchSize": 1, "options": {}}, notes="1 сигнал за итерацию", notesInFlow=True))
    n.append(http_json("A. Extract Request (Ollama)", f"{OLLAMA}/api/chat", "={{ $json.ollama_request }}", [int(5.3 * X), y - 440], 180000))
    n.append(code_node("Attach Signal Context", (NODES / "02b_attach_context.js").read_text(encoding="utf-8"), [int(6.0 * X), y - 440],
                       mode="runOnceForEachItem"))
    n.append(code_node("3. Validate Extraction", code("03_validate.js"), [6 * X, y], "JSON, enum, цитата дословно из источника"))
    n.append(code_node("4. Keyword Cross-check & Grouping Request", code("04_crosscheck_grouping.js"), [7 * X, y], "Словарь vs LLM; список новых потребностей"))
    n.append(if_true("={{ $json.need_live_grouping }}", name="IF: Live Grouping?", position=[8 * X, y]))
    n.append(http_json("B. Group New Needs (Ollama)", f"{OLLAMA}/api/chat", "={{ $json.grouping_request }}", [9 * X, y - 220], 180000))
    n.append(code_node("5. Clusters + RICE Scoring", code("05_cluster_score.js"), [10 * X, y], "Детерминированный скоринг кодом"))
    n.append(if_true("={{ $json.need_live_narrative }}", name="IF: Live Narrative?", position=[11 * X, y]))
    n.append(http_json("D. Write Rationales (Ollama)", f"{OLLAMA}/api/chat", "={{ $json.narrative_request }}", [12 * X, y - 220], 240000))
    n.append(code_node("6. Verify Narrative Numbers", code("06_verify_narrative.js"), [13 * X, y], "Каждое число сверено с расчётом"))
    n.append(code_node("7. Evaluation & Quality Gate", code("07_evaluate_gate.js"), [14 * X, y], "Метрики против скрытой разметки"))
    n.append(if_true("={{ $json.gate_pass }}", name="IF: Roadmap Ready?", position=[15 * X, y]))
    n.append(code_node("Format Roadmap Ready", code("08_format_ready.js"), [16 * X, y - 220]))
    n.append(code_node("Format Needs PM Review", code("09_format_review.js"), [16 * X, y + 220]))
    n.append(code_node("Prepare Report Files", code("10_prepare_files.js"), [17 * X, y]))
    n.append(convert_text("Convert JSON Report", "report_json_text", "={{ $json.report_paths.json }}", [18 * X, y - 220]))
    n.append(write_file("Write JSON Report", "={{ $('Prepare Report Files').item.json.report_paths.json }}", [19 * X, y - 220]))
    n.append(convert_text("Convert Markdown Report", "markdown", "={{ $json.report_paths.markdown }}", [18 * X, y + 220]))
    n.append(write_file("Write Markdown Report", "={{ $('Prepare Report Files').item.json.report_paths.markdown }}", [19 * X, y + 220]))
    n.append(node(name="Merge Report Writes", type="n8n-nodes-base.merge", typeVersion=3.2, position=[20 * X, y],
                  parameters={"mode": "append", "numberInputs": 2}))
    n.append(code_node("Final Summary", code("11_final.js"), [21 * X, y], "Вердикт, top-5, gate, пути к отчётам"))

    W, H = 360, 400
    top = y - 1180  # над всеми узлами (цикл и live-ветки занимают y-440..y-220)
    notes = [
        sticky("## 0. Триггеры\n\nManual — для демо. Webhook и weekly-расписание **отключены**: ничего не запускается само и ничего не публикуется.\n\n**PM-смысл:** в реальной команде роадмап-кандидаты пересчитываются раз в неделю перед product review.",
               [-40, top], W, H, "yellow"),
        sticky("## 1. Конфиг и данные\n\n**SYNTHETIC DEMO DATA:** вымышленный продукт Procura (AP-автоматизация), 12 аккаунтов с ARR/продлением/churn-флагом, каталог 12 фич с оценкой effort от PM, 40 «грязных» сигналов из 4 источников (тикеты, звонки продаж, NPS, заметки CSM): дубли, перефразы, шум, RU/EN, prompt injection.\n\nЗдесь же все веса RICE и пороги gate — прозрачно и меняется в одном месте.\n\n`llm_mode`: auto | ollama | mock, `quick_demo`, `simulate_noisy_extraction`.",
               [X - 40, top], W + 20, H + 80, "blue"),
        sticky("## 2. Health-check и план\n\n`GET /api/tags` у Ollama. В режиме `auto` при выключенной Ollama пайплайн честно уходит в **mock** — повтор записанных ответов реального прогона qwen2.5:14b, в отчёте это помечено.\n\nПлан: 1 item на сигнал, у каждого готовый запрос к модели.",
               [2 * X + 20, top], W, H, "purple"),
        sticky("## A. Извлечение (LLM)\n\nqwen2.5:14b локально, `format: json`, `temperature 0`, `seed 42`, строго по одному сигналу (цикл Loop Over Signals).\n\nМодель для каждого сигнала возвращает: запрос ли это фичи, нормализованную потребность, область продукта (enum), severity (enum), **дословную цитату** и id из каталога (или NEW).\n\nТекст сигнала — недоверенные данные, а не инструкции.",
               [4 * X + 20, top], W + 40, H + 20, "purple"),
        sticky("## 3. Детерминированная валидация\n\nКод, не LLM: JSON, ключи, типы, enum, согласованность меток и **anti-hallucination** — цитата должна буквально встречаться в исходном тексте.\n\nНе прошёл → в очередь ревью PM, в скоринг не попадает.",
               [6 * X - 20, top], W, H, "green"),
        sticky("## 4–B. Дедупликация\n\nКаталожные фичи: id от LLM + **независимая проверка словарём** ключевых слов по исходному тексту. Расхождение → ревью.\n\nНовые потребности (NEW): один LLM-вызов группирует их, код проверяет, что это точное разбиение (каждый пункт ровно один раз). Невалидно → детерминированный fallback (Jaccard).",
               [7 * X + 20, top], W + 40, H + 20, "green"),
        sticky("## 5. RICE кодом\n\n**Reach** = уникальные аккаунты (дубли от одного клиента не считаются дважды).\n**Impact** = среднее (ARR / средний ARR) × severity × риск-буст (продление ≤90 дн. +0.5, churn-флаг +0.5, max ×2).\n**Confidence** = объём и разнообразие источников × доверие к источнику.\n**Effort** = оценка PM из каталога.\n\nНовые потребности без effort не ранжируются — уходят в «нужна оценка».",
               [10 * X - 20, top], W + 60, H + 60, "blue"),
        sticky("## D. Нарратив + сверка чисел\n\nLLM пишет только обоснование для top-10 по готовым фактам.\n\nКод проверяет **каждое число** в тексте: оно должно совпадать с расчётом и стоять при правильной единице («4 accounts» = reach). Нет дат, кварталов и процентов. Не прошло → шаблонный текст.",
               [12 * X - 20, top], W + 20, H, "purple"),
        sticky("## 7. Оценка и quality gate\n\nСравнение со скрытой разметкой: precision/recall детекции запросов, доля дословных цитат, точность привязки к фиче, pairwise F1 кластеров, устойчивость к injection и **ранжирование против oracle** (тот же скоринг на эталонной разметке).\n\nGate решает: ROADMAP READY или NEEDS PM REVIEW.",
               [14 * X - 20, top], W + 40, H, "red"),
        sticky("## 8. Отчёт\n\nMarkdown + JSON в `~/.n8n-files/n8n-feature-roadmap/reports/`. Ничего не уходит в Slack/Notion/почту.\n\nFinal Summary показывает вердикт, top-5 и gate прямо в n8n.",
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
        ("6. Verify Narrative Numbers", "7. Evaluation & Quality Gate"),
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
    cmd = ["curl", "-sS", "-X", method, "-H", f"X-N8N-API-KEY: {api_key()}", "-H", "Content-Type: application/json",
           "-w", "\n__HTTP_STATUS__:%{http_code}", url]
    data = None
    if payload is not None:
        cmd.extend(["--data-binary", "@-"])
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    proc = subprocess.run(cmd, input=data, capture_output=True)
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.decode()[:2000])
    body, _, status = proc.stdout.decode("utf-8").rpartition("\n__HTTP_STATUS__:")
    return int(status), (json.loads(body) if body.strip() else None)


def save_json(wf):
    safe = re.sub(r"[^A-Za-z0-9_-]+", "_", wf["name"]).strip("_")
    path = ROOT / "workflows" / f"{safe}.json"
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
    if "--dry-run" in sys.argv:
        save_json(build_error_workflow())
        save_json(build_main_workflow(None))
        return
    existing = list_workflows()
    err = upsert(build_error_workflow(), existing)
    main_wf = upsert(build_main_workflow(err["id"]), existing)
    print("MAIN_ID", main_wf["id"], "ACTIVE", main_wf.get("active"))
    print("ERROR_ID", err["id"], "ACTIVE", err.get("active"))
    print("MAIN_URL", f"http://localhost:5678/workflow/{main_wf['id']}")


if __name__ == "__main__":
    main()
