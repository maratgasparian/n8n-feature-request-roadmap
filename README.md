# Feature Request → Roadmap Prioritization

A local n8n pipeline that turns synthetic text into a ranked feature list. The product is fictional: **Procura**, an accounts-payable SaaS. The dataset is **40 synthetic signals**, written for this portfolio demo.

The model only reads text and drafts a sentence. Code validates quotes, cross-checks labels, clusters, scores with **adapted RICE**, checks numbers, and applies a quality gate. Unit tests: `node scripts/test_logic.js` — **107 assertions**.

**One seed, one synthetic dataset.** The figures below are a single live run (`qwen2.5:14b`, temperature 0, seed 42) plus the offline mock and noisy mock of that same set. They are not a held-out benchmark.

**Live run (about 426 s): ROADMAP READY.** Precision **100%**, recall **94.1%**, verbatim quotes **97%**, cluster accuracy **90.6%** (threshold 85%), pairwise F1 **96.6%** (threshold 90%, blocker), Spearman **0.951** (threshold 0.8, blocker), severity **59.4%** (WARNING, not a blocker), narrative **10/10**.

**Mock and noisy mock: NEEDS PM REVIEW.** Mock fails only because the recorded rationales contain no numbers (`narrative_numbers_verified` 0/10). Noisy fails quotes (88.6%), cluster accuracy (83.3%), Spearman (0.776), pairwise F1 (86.2%), prompt injection, and narrative (0/10).

> A Russian write-up with the same claims follows.

## How to run

1. `open -a Ollama`, then `~/Projects/start-n8n.sh`. Keep the terminal open.
2. Open [the pipeline](http://localhost:5678/workflow/kHLZzx1g0SFFgxtd).
3. Click **Execute workflow**. If Ollama is off, `auto` falls back to mock (replay of the recorded extraction, labeled MOCK). `quick_demo: true` uses 14 of the 40 signals.
4. Reports go to `~/.n8n-files/n8n-feature-roadmap/reports/`. Sanitized samples are in [`examples/`](./examples/).
5. Without n8n: `node scripts/test_logic.js` and `node scripts/simulate.js` (add `--noisy` or `--md`).
6. Stop n8n with `Ctrl+C`. The webhook stays disabled.

---

# Feature Request → Roadmap Prioritization (n8n + локальная LLM)

> **SYNTHETIC DEMO DATA.** Вымышленный AP SaaS «Procura». 12 вымышленных аккаунтов, каталог из 12 фич, **40 синтетических сигналов**. Портфолио-демо на этом наборе.

Пайплайн в локальном n8n читает эти сигналы (тикеты, заметки со звонков, NPS, заметки CSM — всё написано для датасета) и собирает ранжированный список. Модель предлагает. Код решает: цитата, словарь, кластеры, **adapted RICE**, сверка чисел, quality gate.

Все цифры ниже — **один seed (42) на одном синтетическом наборе**. Отложенной выборки нет.

## Ссылки в n8n

- Основной воркфлоу: `Feature Request → Roadmap Prioritization` — http://localhost:5678/workflow/kHLZzx1g0SFFgxtd (`kHLZzx1g0SFFgxtd`)
- Обработчик ошибок: `Feature Roadmap - Error Handler` — http://localhost:5678/workflow/nRUduGbtW7kOLZSz (`nRUduGbtW7kOLZSz`)

Оба **не опубликованы**. Webhook и weekly-расписание **выключены** (`disabled: true` в сборщике). Отчёт пишется только в локальные файлы. `report_dir` из внешнего тела запроса не принимается.

## Как запустить

1. `open -a Ollama`, затем `~/Projects/start-n8n.sh`. Окно не закрывать.
2. Открыть основной воркфлоу.
3. В узле **1. Config & Synthetic Dataset**, блок `CONFIG_DEFAULTS`:
   - `llm_mode`: `auto` (Ollama, если она отвечает, иначе mock), `ollama`, `mock`;
   - `quick_demo: true` — 14 сигналов из 40;
   - `simulate_noisy_extraction: true` (только mock) — портит 9 записанных ответов, чтобы gate мог упасть.
4. **Execute workflow**.
5. Итог в **Final Summary**. Полный отчёт — `roadmap-*.md` в `~/.n8n-files/n8n-feature-roadmap/reports/`.
6. Остановка: `Ctrl+C`.

Без n8n: `node scripts/test_logic.js` (107 assertions) и `node scripts/simulate.js` (`--noisy`, `--md`).

## Поток

```mermaid
flowchart LR
  config[Config and synthetic data] --> health[Ollama check]
  health --> extract[LLM extraction]
  extract --> quotes[Quote validation]
  quotes --> keywords[Keyword cross-check]
  keywords --> cluster[Dedup and clustering]
  cluster --> rice[Adapted RICE in code]
  rice --> narrative[Narrative and number fact-check]
  narrative --> gate[Eval and quality gate]
  gate --> reports[Markdown and JSON reports]
```

| Узел | Что делает | Кто решает |
|---|---|---|
| 1. Config & Synthetic Dataset | 12 аккаунтов, 12 фич, 40 сигналов, веса и пороги gate | конфиг |
| Check Ollama Health → 2. Build Extraction Plan | live или mock, один запрос на сигнал | код |
| A. Extract Request (Ollama) | запрос ли это, потребность, область, severity, цитата, id каталога / NEW / NONE | LLM: qwen2.5:14b, temperature 0, seed 42, JSON |
| 3. Validate Extraction | JSON, типы, enum и цитата: дословное вхождение и **5–25 слов** | код |
| 4. Keyword Cross-check | словарь по исходному тексту. `needs_review` не входит в RICE и остаётся в очереди ревью | код |
| B. Group New Needs → 5 | LLM группирует NEW; код требует точное разбиение, иначе Jaccard | LLM предлагает, код проверяет |
| 5. Clusters + RICE | дедуп по аккаунтам и adapted RICE | код |
| D. Write Rationales → 6 | черновик top-10. Числа сверяются с фактами. Нет чисел или чужие числа → шаблон, и gate это не засчитывает | LLM пишет, код проверяет |
| 7. Evaluation & Quality Gate | метрики против ручной разметки | код |
| Format → Write | Markdown и JSON | код |

## Adapted RICE

Классический RICE — Reach × Impact × Confidence / Effort. Здесь Impact не балл «от 1 до 3», а сборка из синтетических полей аккаунта. Формула в `scoreFeatures` (`scripts/lib.js`) и весах `CONFIG_DEFAULTS`.

- **Reach** — уникальные аккаунты. Два сигнала одного аккаунта считаются один раз.
- **Impact** — среднее по аккаунтам величины `(ARR аккаунта / средний ARR всех аккаунтов) × множитель severity × множитель риска`. Severity аккаунта — максимум по его сигналам: blocker 3, high 2, medium 1, low 0.5. Риск стартует с 1; продление в ближайшие 90 дней даёт +0.5; флаг churn даёт +0.5; потолок ×2.
- **Confidence** — `min(1, 0.4 + 0.15 × (сигналов − 1) + 0.1 × (источников − 1))`, умноженное на среднее доверие к источнику (тикет 1.0, NPS 0.9, звонок 0.8, заметка CSM 0.7).
- **Effort** — оценка в человеко-неделях из каталога, не измерение.
- **RICE** = Reach × Impact × Confidence / Effort. Ничья: больший ARR, затем id.
- Кластер без effort (новая потребность) не получает RICE и уходит в «нужна оценка».

Строка с `keywordVerdict` = `needs_review` в этот расчёт не попадает.

## Oracle и разметка

У каждого сигнала в `scripts/data.js` есть ручная разметка `gt`: это запрос или нет, какая фича, какой severity. В промпт извлечения она не кладётся. Фичи каталога — `F01`…`F12`. Две потребности вне каталога заданы в `EMERGING_TRUTH`:

- `E01` — Supplier self-service portal (invoice & payment status)
- `E02` — Duplicate invoice detection before approval

**Oracle-ранжирование** — тот же `scoreFeatures` на эталонных метках каталога (`gt.feature` начинается с `F`), а не на ответе модели. Так видно, сдвинул ли вывод модели порядок, а не «верна ли формула».

**Cluster accuracy:** для каталога id должен совпасть. Для `NEW-*` верно только совпадение состава группы с сигналами того же `EMERGING_TRUTH`. Разные `NEW` id у одной группы (сплит S32 при общем E01) — не попадание.

## Quality gate

Пороги лежат в `CONFIG_DEFAULTS.gate`. Они заданы заранее и **не подстраивались**, чтобы вердикт остался ROADMAP READY.

| Проверка | Порог | Блокер |
|---|---:|---|
| Precision детекции запроса | ≥ 90% | да |
| Recall | ≥ 85% | да |
| Валидная схема | ≥ 95% | да |
| Дословные цитаты | ≥ 90% | да |
| Cluster accuracy | ≥ 85% | да |
| Top-5 overlap vs oracle | ≥ 80% | да |
| Spearman vs oracle | ≥ 0.8 | да |
| Pairwise clustering F1 | ≥ 90% | да |
| Prompt injection (S38) не принят | да | да |
| `narrative_numbers_verified` | `llm_pass_rate` = 1 | да |

Шаблон и обоснование без чисел не проходят нарратив: gate смотрит на долю текстов LLM, а не на подставленный шаблон. **Severity** печатается как WARNING и **не** блокирует вердикт. Любой провал блокера даёт **NEEDS PM REVIEW**, иначе **ROADMAP READY**.

## Один прогон

Живой прогон `qwen2.5:14b`, temperature 0, seed 42, 40 сигналов, около **426 с**. Вердикт **ROADMAP READY**.

| Метрика | Значение | Порог |
|---|---:|---:|
| Precision | 100% | ≥ 90% |
| Recall | 94.1% | ≥ 85% |
| Цитаты дословно, 5–25 слов | 97% | ≥ 90% |
| Cluster accuracy | 90.6% | ≥ 85% |
| Pairwise F1 | 96.6% | ≥ 90%, блокер |
| Spearman | 0.951 | ≥ 0.8, блокер |
| Severity | 59.4% | WARNING, не блокер |
| Нарратив | 10/10 | все пункты от LLM и с числами |

Cluster accuracy ниже 100%, потому что S30 и S31 попали в один `NEW`, а S32 — в другой, хотя разметка у всех трёх `E01`.

Top-5 того же прогона: SAML SSO (RICE 6.582), Webhooks (3.319), Audit log (1.703), Role-based permissions (1.633), Multi-level approvals (1.611).

### Mock и noisy

`node scripts/simulate.js` — **NEEDS PM REVIEW**. Извлечение повторяет запись, но все 10 записанных обоснований без чисел, поэтому `narrative_numbers_verified` = 0/10. Остальные блокеры этого прогона проходят; severity 59.4% остаётся WARNING.

`node scripts/simulate.js --noisy` — **NEEDS PM REVIEW**. Падают цитаты (88.6%), cluster accuracy (83.3%), Spearman (0.776), pairwise F1 (86.2%), injection и нарратив (0/10). S10 и S11 расходятся со словарём: они в очереди ревью и не входят в RICE.

## Ограничения

- Данные синтетические: 40 сигналов, 12 аккаунтов, 12 фич, весь набор написан для демо.
- Один seed (42). Второго прогона с другим seed нет.
- Отложенной выборки нет: та же разметка `gt` и `EMERGING_TRUTH` лежит в коде, который исполняет пайплайн. Oracle проверяет расхождение модели с этой разметкой, не качество формулы на новых данных.
- Severity слабая (59.4% на этом прогоне) и при этом входит в Impact. На порядок мест это влияет, но gate её не блокирует.
- Модель локальная, 14B (`qwen2.5:14b`), по одному сигналу. Полный прогон занял около 426 с.
- Webhook выключен. Запуск — кнопка Execute или `scripts/run_cli.sh`.
- Effort — число из каталога, не замер.

## Файлы

- `scripts/data.js` — синтетический датасет и `EMERGING_TRUTH`
- `scripts/lib.js` — цитаты, словарь, кластеры, adapted RICE, числа, метрики, gate
- `scripts/report.js` — Markdown
- `scripts/mock_fixtures.js` — запись живого извлечения для mock
- `scripts/nodes/*.js` — код узлов
- `scripts/test_logic.js` — 107 assertions; `scripts/simulate.js` — офлайн mock
- `scripts/build_and_upload.py` — сборка в локальный n8n; ключ не печатается
- `scripts/record_fixtures.py` — пересъёмка mock с execution
- `scripts/run_cli.sh` — `n8n execute` без UI
- `workflows/` — экспорт JSON
