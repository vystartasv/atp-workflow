# Agents

## generate.ts (Step 1 — LLM Agent)
- **Role:** Training plan proposer ("the coach")
- **Tool:** OpenRouter call to `anthropic/claude-sonnet-4` with structured JSON response
- **Input:** `AthleteData` (fixture) + optional `revisionFeedback` from validator
- **Output:** `DraftPlan` with 7 sessions + rationale
- **Failure mode:** Vague prompts produce plans that violate ACWR thresholds

## validate.ts (Step 2 — LLM + Rules Agent)
- **Role:** Training safety skeptic ("the gate")
- **Tools:** 3 deterministic rules (rest days, ACWR ≤1.3, TSS ramp ≤10%) + LLM skeptic pass
- **Input:** `DraftPlan` from generator
- **Output:** `ValidationGate` with PASS/FAIL report card + violation list
- **On FAIL:** Revision feedback fed back to generate.ts for one retry

## publish.ts (Step 3 — Deterministic)
- **Role:** Output formatter
- **Tool:** Markdown string templating, no LLM call
- **Input:** `DraftPlan` + `ValidationGate`
- **Output:** `output/weekly-plan.md`
