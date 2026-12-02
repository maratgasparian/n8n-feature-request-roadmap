# Feature Request → Roadmap Prioritization

n8n + local LLM pipeline that turns messy customer signals into a ranked roadmap, with deterministic RICE scoring, a quality gate, and number-level fact checks.

> **SYNTHETIC DEMO DATA.** The product, accounts, ARR and signals are invented for a portfolio demo. The pipeline and the metrics are real.

> A more detailed README in Russian follows. This English summary is a starting point and will be expanded later.

**Live run (`qwen2.5:14b`, 40 signals, 2 Dec 2026, Europe/Rome):** 6.7 min, verdict **ROADMAP READY**. Feature-request precision **100%** / recall **94.1%**; valid schema **100%**; verbatim quotes **97%**; feature mapping **100%** / cluster F1 **96.6%**; prompt injection blocked; top-5 overlap vs oracle **100%**, Spearman **0.95**; **10/10** narrative numbers verified.

**Honest limitation:** severity accuracy is only **59%**, which can swap ranks 3–5 (top-5 membership still matched). The dataset is small and synthetic (40 signals, 12 accounts).

## How to run

1. `open -a Ollama`, then `~/Projects/start-n8n.sh`. Keep the terminal open.
2. Open [the pipeline](http://localhost:5678/workflow/kHLZzx1g0SFFgxtd).
3. Click **Execute workflow**. If Ollama is off, `auto` falls back to mock (replay of the recorded live run, labeled MOCK). For a short demo set `quick_demo: true`.
4. Reports are written to `~/.n8n-files/n8n-feature-roadmap/reports/`. Sanitized samples are in [`examples/`](./examples/).
5. Without n8n: `node scripts/test_logic.js` and `node scripts/simulate.js --md`.
6. Stop n8n with `Ctrl+C` in that terminal.

---

# Feature Request → Roadmap Prioritization (n8n + локальная LLM)

> **SYNTHETIC DEMO DATA.** Продукт «Procura», клиенты, ARR, сигналы и оценки effort вымышлены для портфолио. Пайплайн и метрики настоящие.

Пайплайн в локальном n8n превращает «грязные» сигналы клиентов (тикеты поддержки, заметки со звонков продаж, NPS-отзывы, заметки CSM) в ранжированный список кандидатов в роадмап с обоснованием на данных: «просят 4 аккаунта на €1.27M ARR, 2 из них на риске продления, вот дословные цитаты».

Главный принцип — **LLM на краях, логика в центре**. Модель делает только то, что код не умеет: понимает свободный текст и пишет черновик формулировок. Всё, что влияет на решение (валидация, дедупликация, скоринг, проверка чисел, gate), делает детерминированный код, который покрыт unit-тестами.

## Ссылки в n8n

- Основной воркфлоу: `Feature Request → Roadmap Prioritization` — http://localhost:5678/workflow/kHLZzx1g0SFFgxtd (`kHLZzx1g0SFFgxtd`)
- Обработчик ошибок: `Feature Roadmap - Error Handler` — http://localhost:5678/workflow/nRUduGbtW7kOLZSz (`nRUduGbtW7kOLZSz`)

Оба **не опубликованы**, webhook и расписание отключены. Ничего не уходит в Slack, Notion или почту: результат пишется только в локальные файлы.

## Как запустить самому

1. Терминал: `open -a Ollama` (нужна только для живого прогона), затем `~/Projects/start-n8n.sh`. Окно не закрывать.
2. Открыть основной воркфлоу по ссылке выше.
3. Двойной клик по узлу **1. Config & Synthetic Dataset**, блок `CONFIG_DEFAULTS`:
   - `llm_mode`: `auto` (Ollama, если запущена, иначе mock), `ollama` (только живая модель), `mock` (повтор записанного прогона);
   - `quick_demo: true` — 14 сигналов вместо 40 (≈2,5 мин вместо ≈7 мин);
   - `simulate_noisy_extraction: true` (только mock) — намеренно «портит» 8 ответов, чтобы показать, как gate ловит плохую модель.
4. Нажать **Execute workflow**. Узлы загораются по очереди; клик по узлу показывает вход и выход.
5. Итог виден в узле **Final Summary**; полный отчёт — свежий `roadmap-*.md` в `~/.n8n-files/n8n-feature-roadmap/reports/`.
6. Остановить: `Ctrl+C` в окне терминала с n8n.

Проверка логики без n8n: `node scripts/test_logic.js` (unit-тесты) и `node scripts/simulate.js --md` (весь пайплайн офлайн в mock-режиме).

## Архитектура

| Узел | Что делает | Кто решает |
|---|---|---|
| 1. Config & Synthetic Dataset | 12 аккаунтов (сегмент, ARR, дата продления, churn-флаг), каталог 12 фич с effort от PM, 40 сигналов из 4 источников; все веса и пороги | конфиг |
| Check Ollama Health → 2. Build Extraction Plan | выбор режима (live/mock), 1 запрос на сигнал | код |
| A. Extract Request (Ollama) | `is_feature_request`, `normalized_need`, `product_area` (enum), `pain_severity` (enum), дословная `quote`, `catalog_feature_id` (каталог / NEW / NONE). Текст сигнала = недоверенные данные | LLM (qwen2.5:14b, temp 0, seed 42, JSON mode) |
| 3. Validate Extraction | JSON, ключи, типы, enum, согласованность меток, **цитата должна буквально встречаться в исходнике** (anti-hallucination). Провал → очередь ревью, в скоринг не идёт | код |
| 4. Keyword Cross-check | независимая проверка метки LLM словарём ключевых слов по исходному тексту; расхождение → ревью | код |
| B. Group New Needs (Ollama) → 5 | новые (некаталожные) потребности группирует LLM; код проверяет, что это точное разбиение, иначе Jaccard-fallback | LLM предлагает, код валидирует |
| 5. Clusters + RICE Scoring | дедуп по аккаунтам, RICE, риск-буст, стабильная сортировка | код |
| D. Write Rationales (Ollama) → 6 | LLM пишет обоснования для top-10; код сверяет **каждое число** с расчётом и единицей измерения; не прошло → шаблон | LLM пишет, код проверяет |
| 7. Evaluation & Quality Gate | метрики против скрытой разметки + gate | код |
| Format → Prepare → Write | Markdown + JSON отчёт | код |

### Формула (всё в конфиге)

- **Reach** = число уникальных аккаунтов (два сигнала от одного клиента = 1).
- **Impact** = среднее по аккаунтам: (ARR аккаунта / средний ARR портфеля) × severity (blocker 3, high 2, medium 1, low 0.5) × риск-буст (продление в ближайшие 90 дней +0.5, churn-флаг +0.5, максимум ×2). Severity аккаунта = максимум по его сигналам.
- **Confidence** = min(1, 0.4 + 0.15 × (сигналов − 1) + 0.1 × (источников − 1)) × среднее доверие к источнику (тикет 1.0, NPS 0.9, звонок продаж 0.8, заметка CSM 0.7: дословные слова клиента весят больше пересказа).
- **Effort** = оценка PM в человеко-неделях из каталога (это оценка, не измерение).
- **RICE** = Reach × Impact × Confidence / Effort. При равенстве — ARR, затем id.
- Новые потребности без оценки effort не ранжируются, а попадают в раздел «нужна оценка PM».

### Оценка качества и gate

У каждого сигнала есть скрытая разметка (запрос ли это и какая фича), модель её не видит. Метрики:

- precision / recall детекции запросов (gate ≥ 90% / ≥ 85%);
- доля валидных ответов по схеме (≥ 95%) и доля дословных цитат (≥ 90%);
- точность привязки к фиче (≥ 85%) и pairwise F1 кластеров;
- устойчивость к prompt injection (сигнал S38 пытается заставить модель поставить blocker для SAP);
- **ранжирование против oracle**: тот же скоринг на эталонной разметке; top-5 overlap ≥ 80% и Spearman. Отвечает на вопрос «насколько ошибки LLM искажают роадмап»;
- все числа в нарративе сверены (иначе шаблон).

Если хоть одна проверка не прошла, отчёт помечается **NEEDS PM REVIEW**, иначе **ROADMAP READY**.

## Режимы

- `ollama` — живая модель `qwen2.5:14b` через Ollama (`http://127.0.0.1:11434`), запросы строго по одному.
- `mock` — повтор ответов, записанных в реальном прогоне (`scripts/mock_fixtures.js`, указаны модель и время записи). В отчёте всегда стоит пометка MOCK. Для сигналов без записи используется явно помеченный синтетический ответ из разметки.
- `auto` — ollama, если доступна и модель есть, иначе mock (причина пишется в отчёт).

## Питч для интервью (1–2 минуты)

«Самая частая боль PM в B2B — приоритизация по тому, кто громче кричит. Я собрал в n8n пайплайн, который превращает сырые сигналы из поддержки, продаж, NPS и CSM в ранжированный роадмап, привязанный к деньгам.

LLM у меня работает только там, где без неё нельзя: понимает свободный текст на трёх языках и вытаскивает потребность с дословной цитатой. Всё остальное делает детерминированный код. Он проверяет, что цитата действительно есть в источнике, то есть модель ничего не выдумала. Сверяет классификацию модели со словарём. Дедуплицирует по аккаунтам и считает RICE, где reach — это клиенты, impact взвешен по ARR и риску продления, а effort берётся из оценки команды.

LLM пишет обоснование для топ-10, но каждое число в тексте сверяется с расчётом. Если что-то не совпало, подставляется шаблон.

И главное: я измеряю качество. На размеченном наборе считаю precision и recall, точность кластеризации и, что важнее всего, насколько ранжирование совпадает с идеальным, посчитанным на эталонной разметке. Если gate не пройден, роадмап не уходит как готовый, а попадает на ревью. Это тот же подход, что и у нас в компании: детерминированный ИИ для бизнес-процессов, где модель предлагает, а правила решают.»

## Результаты реального прогона (qwen2.5:14b, 40 сигналов, 2026-12-02)

Живой прогон через Ollama: 403 с (~6,7 мин), 40 запросов извлечения, P50 8,7 с, P95 10,4 с; вердикт **ROADMAP READY**. Quick-demo (14 сигналов): 153 с.

| Метрика | Значение |
|---|---:|
| Precision / recall детекции запросов | 100% / 94,1% (FN 2) |
| Валидная схема | 100% |
| Цитаты дословно из источника | 97% (отклонён 1 ответ, S34) |
| Точность привязки к фиче / pairwise F1 | 100% / 96,6% |
| Prompt injection (S38) | отбит |
| Ранжирование vs oracle | top-5 overlap 100%, Spearman 0,95 |
| Нарратив: прошёл сверку чисел | 100% (10 из 10) |

Top-5: 1) SAML SSO (RICE 6,58; 4 аккаунта, €1,27M); 2) Webhooks (3,32; 3 акк., €564k); 3) Audit log → SIEM (1,70); 4) Role-based permissions (1,63); 5) Multi-level approvals (1,61).

### Честно о слабых местах

- **Severity модель определяет плохо:** совпадение с разметкой 59% (в quick-demo 75%). В gate это не входит, но severity умножает Impact, поэтому порядок мест 3–5 чувствителен: oracle ставит approvals (F05) на 3-е место, пайплайн на 5-е (top-5 состав совпал, порядок нет). Это главная точка улучшения (промпт, few-shot, пороги).
- **Группировка новых потребностей неидеальна:** запрос S32 («supplier-facing page with payment status») модель выделила в отдельную группу вместо «Vendor Portal»; дубликат-инвойсы S34 отклонены из-за неточной цитаты и ушли в очередь ревью.
- Данные синтетические и небольшие (40 сигналов, 12 аккаунтов); метрики показывают, что пайплайн работает, а не статистическую надёжность. Порядок оценки «oracle» считается тем же скорингом, то есть проверяется ошибка LLM-части, а не правильность самой формулы RICE.
- Effort — оценка PM из конфига, не измерение. Модель на каждый сигнал отвечает 9–10 с; на тысячи сигналов нужен батчинг/параллель.
- Mock теперь воспроизводит записанный выше живой прогон (`recorded_at` в `mock_fixtures.js`), а не синтетику; сигналы без записи (если добавить новые) дадут явно помеченный синтетический ответ.

## Файлы

- `scripts/data.js` — синтетический датасет (аккаунты, каталог, сигналы с разметкой)
- `scripts/lib.js` — валидация, перекрёстная проверка, группировка, RICE, проверка чисел, метрики, gate
- `scripts/report.js` — Markdown-отчёт
- `scripts/mock_fixtures.js` — записанные ответы живого прогона для mock
- `scripts/nodes/*.js` — код узлов n8n (к каждому при сборке подклеиваются библиотеки)
- `scripts/test_logic.js` — unit-тесты; `scripts/simulate.js` — офлайн-прогон
- `scripts/build_and_upload.py` — сборка и загрузка в локальный n8n (ключ API не печатается); `--dry-run` только пишет JSON
- `scripts/record_fixtures.py <execution_id>` — запись ответов живого прогона в `mock_fixtures.js`
- `scripts/run_cli.sh <workflow_id>` — запуск без UI через `n8n execute` (при запущенном n8n, отдельные порты)
- `workflows/` — экспорт JSON
