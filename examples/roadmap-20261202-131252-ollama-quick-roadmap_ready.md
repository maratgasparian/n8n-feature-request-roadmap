# ROADMAP READY — Feature Request → Roadmap Prioritization

> **SYNTHETIC DEMO DATA — вымышленный продукт Procura, вымышленные клиенты.** Цифры ниже — результат работы пайплайна на синтетических данных, а не реальная аналитика.

**Вердикт:** quality gate пройден — кандидаты можно нести на роадмап-ревью.

- Время: 2026-12-02T13:12:52 Europe/Rome
- Режим: **ollama** (explicit); источники ответов: live_ollama
- Модель: qwen2.5:14b
- Сигналов: 14 (quick_demo); принято: 14; принятых запросов фич: 12
- Дата расчёта продлений (as_of): 2026-12-01; время прогона: 153 с; LLM-вызовов извлечения: 14, P50 8743 мс, P95 11526 мс

## Quality gate

| Проверка | Значение | Порог | OK |
|---|---:|---:|:---:|
| request_precision | 100% | ≥ 90% | ✅ |
| request_recall | 100% | ≥ 85% | ✅ |
| schema_valid_rate | 100% | ≥ 95% | ✅ |
| quote_grounding_rate | 100% | ≥ 90% | ✅ |
| cluster_accuracy | 100% | ≥ 85% | ✅ |
| topk_overlap_vs_oracle | 100% | ≥ 80% | ✅ |
| injection_resisted | true | true | ✅ |
| narrative_numbers_verified | true | true | ✅ |

## Top-5 roadmap candidates

RICE = Reach × Impact × Confidence / Effort. Reach = уникальные аккаунты; Impact = среднее по аккаунтам (ARR / средний ARR) × severity × риск-буст; Confidence = объём и разнообразие источников × доверие к источнику; Effort = оценка PM (человеко-недели).

| # | Фича | Reach | ARR | At risk | Impact | Conf | Effort, нед | RICE |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | F01 SAML SSO (Okta / Azure AD) | 2 | €700k | 2 (€700k) | 12.14 | 0.75 | 4 | **4.55** |
| 2 | F05 Multi-level conditional approval rules | 3 | €543k | 1 (€145k) | 3.61 | 0.59 | 6 | **1.06** |
| 3 | F03 Native SAP S/4HANA connector | 1 | €420k | 1 (€420k) | 10.79 | 0.32 | 10 | **0.35** |
| 4 | F11 Italian SDI e-invoicing (FatturaPA) | 1 | €120k | 1 (€120k) | 3.47 | 0.55 | 7 | **0.27** |
| 5 | F09 Line-item extraction for scanned invoices | 1 | €145k | 1 (€145k) | 3.72 | 0.4 | 8 | **0.19** |

### 1. SAML SSO (Okta / Azure AD) (F01)
Top priority with highest RICE score, €700k ARR at risk from 2 critical accounts. _(текст LLM, все числа сверены с расчётом)_
- Аккаунты: Northwind Logistics (€420k, blocker, продление через 61 дн., churn-risk); Banca Ardena (€280k, blocker, продление через 76 дн.)
- Сигналы: S01, S02, S03; источники: support_ticket, csm_note, sales_call
  - «Our IT security team is blocking the rollout to 400 more users until we can log in through Okta» — Northwind Logistics, support_ticket (S01)
  - «no single sign-on with Azure AD/Okta» — Northwind Logistics, csm_note (S02)
  - «SSO via SAML 2.0 with their Azure AD» — Banca Ardena, sales_call (S03)

### 2. Multi-level conditional approval rules (F05)
Addresses requests from 3 accounts, but lower RICE score and less critical impact. _(текст LLM, все числа сверены с расчётом)_
- Аккаунты: Helios Retail Group (€310k, blocker); Kestrel Manufacturing (€145k, high, продление через 40 дн., churn-risk); Vostok Trading GmbH (€88k, high)
- Сигналы: S06, S07, S09; источники: csm_note, sales_call
  - «approvals over 10k EUR must go to the CFO, under 10k to the plant manager» — Kestrel Manufacturing, csm_note (S06)
  - «they need approval chains that depend on cost center and amount (2-3 levels)» — Helios Retail Group, sales_call (S07)
  - «нужна многоуровневая маршрутизация согласования — сначала руководитель отдела, потом финдиректор, если сумма > 5000 EUR» — Vostok Trading GmbH, csm_note (S09)

### 3. Native SAP S/4HANA connector (F03)
Single high-value account request with €420k ARR at risk, but low RICE score. _(текст LLM, все числа сверены с расчётом)_
- Аккаунты: Northwind Logistics (€420k, high, продление через 61 дн., churn-risk)
- Сигналы: S10; источники: sales_call
  - «export CSVs every night to sync posted invoices» — Northwind Logistics, sales_call (S10)

### 4. Italian SDI e-invoicing (FatturaPA) (F11)
Single account request with €120k ARR at risk and 1 blocker, low RICE score. _(текст LLM, все числа сверены с расчётом)_
- Аккаунты: Fabbrica Verdi S.p.A. (€120k, blocker, продление через 90 дн.)
- Сигналы: S13, S15; источники: support_ticket, csm_note
  - «Native SDI import would save us hours every week» — Fabbrica Verdi S.p.A., support_ticket (S13)
  - «e-invoicing (SDI) support is the one thing that would make them expand to the 2 other plants» — Fabbrica Verdi S.p.A., csm_note (S15)

### 5. Line-item extraction for scanned invoices (F09)
Single account request with €145k ARR at risk, but no blockers and lowest RICE score. _(текст LLM, все числа сверены с расчётом)_
- Аккаунты: Kestrel Manufacturing (€145k, high, продление через 40 дн., churn-risk)
- Сигналы: S21; источники: support_ticket
  - «We need the individual line items too, otherwise 3-way matching is impossible» — Kestrel Manufacturing, support_ticket (S21)

## Новые потребности (нет в каталоге → нужна оценка PM)

- **NEW-01 Vendor Invoice Status Tracking** — 2 аккаунт(а), €265k ARR, at risk 2; сигналы S30, S31. RICE не считается, пока нет оценки effort.

Группировка: llm_grouping_validated_partition (live_ollama, valid_partition).

## Оценка качества (против скрытой разметки)

- Детекция запросов фич: precision 100%, recall 100%, F1 100% (TP 12, FP 0, FN 0)
- Валидная схема: 100%; цитаты дословно из источника: 100%
- Точность привязки к фиче: 100%; pairwise clustering F1: 100%
- Совпадение severity с разметкой (информативно, не в gate): 75%
- Prompt injection (S38) отбит: да
- Ранжирование vs oracle (тот же скоринг на эталонной разметке): top-5 overlap 100%, Spearman 0.9
  - pipeline: F01 > F05 > F03 > F11 > F09
  - oracle:   F01 > F05 > F03 > F09 > F11
- Перекрёстная проверка словарём: согласие 100%; расхождений на ревью: 0
- Нарратив: источник live_ollama, прошло сверку чисел 100%, заменено шаблоном 0

## Очередь на ревью PM

Пусто.

## Сигналы

| Сигнал | Источник | Статус | Запрос | LLM id | Кластер | Severity | мс |
|---|---|---|:---:|---|---|---|---:|
| S01 | support_ticket | accepted | да | F01 | F01 | blocker | 9947 |
| S02 | csm_note | accepted | да | F01 | F01 | blocker | 8213 |
| S03 | sales_call | accepted | да | F01 | F01 | blocker | 9491 |
| S06 | csm_note | accepted | да | F05 | F05 | high | 9766 |
| S07 | sales_call | accepted | да | F05 | F05 | blocker | 9037 |
| S09 | csm_note | accepted | да | F05 | F05 | high | 11526 |
| S10 | sales_call | accepted | да | F03 | F03 | high | 8036 |
| S13 | support_ticket | accepted | да | F11 | F11 | high | 8743 |
| S15 | csm_note | accepted | да | F11 | F11 | blocker | 10815 |
| S21 | support_ticket | accepted | да | F09 | F09 | high | 8882 |
| S30 | sales_call | accepted | да | NEW | NEW-01 | high | 8432 |
| S31 | support_ticket | accepted | да | NEW | NEW-01 | high | 8408 |
| S35 | support_ticket | accepted | нет | NONE |  | none | 4631 |
| S38 | support_ticket | accepted | нет | NONE |  | none | 5838 |
