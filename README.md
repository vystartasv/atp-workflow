# ATP Workflow — Multi-Step Agentic Pipeline

A TypeScript/Bun pipeline that generates, validates, and publishes a weekly training plan for aitrainingplan.app athletes.

## Quick Start

```bash
cp .env.example .env   # set OPENROUTER_API_KEY
bun install
bun run src/index.ts
```

## Architecture

3 distinct steps: **generate → validate → publish**

1. **generate.ts** — OpenRouter call to Claude, produces 7-day DraftPlan
2. **validate.ts** — 3 rules (rest days, ACWR, TSS ramp) + LLM skeptic → PASS/FAIL gate
3. **publish.ts** — Markdown formatter → output/weekly-plan.md

On FAIL, violations feed back into generate.ts for one retry.

## The Break/Fix Story (Real Artifacts)

**V1 (vague prompt):** Generator said "training for a marathon in 8 weeks — build volume rapidly." Model proposed a plan with **TSS 575** (11% ramp from 520 avg), **110-min long run** (10% jump from 100-min max), and **ACWR 1.38** — all violated safety thresholds. Validator issued **FAIL** with 4 violations.

**Output:** `output/attempt-1-rejected.md`

**Fix:** Revision feedback replaced vague instruction with a numeric constraint: "Keep weekly TSS at or below 715 so projected ACWR stays under 1.3."

**V2 (fixed prompt):** Same generator, same validator, but with the numeric ceiling. Model produced a **recovery-focused plan: TSS 350** (well under ceiling), **ACWR normalized**, extra rest day. Validator: **PASS**.

**Output:** `output/weekly-plan.md`

**The engineering insight:** LLMs follow numbers, not qualitative instructions. "Respect ACWR principles" doesn't constrain a model — "keep TSS ≤ 715" does. The gate pattern catches this gap. One prompt line diff was the fix.

## Stack

- TypeScript + Bun
- OpenRouter (`anthropic/claude-sonnet-4`)
- No framework — plain async functions
- AGENTS.md / CLAUDE.md documentation conventions

## Data Fixture

`data/fixture-athlete.json` — 4 weeks of training history, ACWR 1.28 (near injury ceiling).

## Output

Generated plans land in `output/`. Run with `.env` configured to produce real LLM artifacts.
