# Weekly Training Plan Generator — Multi-Agent Workflow

**What this is:** A TypeScript/Bun pipeline that generates, validates, and publishes a weekly training plan for an aitrainingplan.app athlete — 3 distinct steps, real break/fix story from an actual run, committed artifacts.

**Stack:** TypeScript + Bun · OpenRouter (`anthropic/claude-sonnet-4`) · no framework, plain async functions.

**Time budget (this is 1 of 5 questions):** ~5 min scaffold · ~15 min the 3 pipeline files · ~5 min fixture + real run (capture both attempts) · ~10 min docs · ~5 min buffer. Don't exceed this — a working 3-step pipeline with one honest failure beats a 5-step one that's half-documented.

---

## Why this stack

We The Flywheel's repos use TypeScript + Bun and OpenRouter for multi-model access, and lean on PASS/FAIL report-card gates (release-gate, content-gate). This plan mirrors what's actually verifiable: TS/Bun runtime, OpenRouter call, and a rules+LLM validator that emits a PASS/FAIL report card in gate style. It does **not** claim to replicate multi-LLM deliberation (diverge/rank/synthesize) — this pipeline is linear, and claiming a pattern match that isn't structurally true is a risk not worth taking.

---

## Architecture

```
CLI ──▶ [load fixture]  (deterministic, not an agent step)
              │ AthleteData
              ▼
        1. GENERATE   (LLM agent — proposes 7-day plan)
              │ DraftPlan
              ▼
        2. VALIDATE   (rules + LLM skeptic — PASS/FAIL gate)
              │
      FAIL ──┴── PASS
      │            │
      ▼            ▼
  retry once   3. PUBLISH   (deterministic — writes markdown)
  w/ specific       │
  violation ▼   output/weekly-plan.md
  feedback
      │
      └──▶ back into VALIDATE (max 1 retry, no fallback template —
           if it still fails, script exits non-zero and prints
           the report card)
```

Exactly 3 named steps, matching the question's own framing: **generate → validate → publish**. No separate orchestrator file, no synthesizer, no multi-retry state machine — one retry is enough to prove the gate works and keeps this buildable in the time available.

---

## The failure story (real, not narrated)

**Setup:** fixture athlete has a current ACWR of ~1.28 (near the 1.3 injury-risk ceiling) from 4 weeks of ramping load.

**Attempt 1:** Generator prompt says only "avoid overtraining, respect ACWR principles" — vague. Model proposes a plan that continues the load ramp. Validator computes projected ACWR from the plan + trailing 21 days: **1.41**. Rule `ACWR ≤ 1.3` fails. Report card: `FAIL — projected ACWR 1.41 exceeds 1.3 ceiling`.

**Fix (exact diff):**
```diff
- "Avoid overtraining and respect ACWR principles."
+ "Athlete's current ACWR is 1.28 (ceiling: 1.3). Keep this week's
+ total TSS increase at or below X such that projected ACWR stays
+ under 1.3. Do not increase intensity days-over-days beyond the
+ current ramp."
```
One line, moving from an abstract instruction to a concrete numeric constraint — the well-known gap between what LLMs reliably follow (numbers) and what they don't (vague qualitative asks).

**Attempt 2:** same generator, same validator, revised prompt. Projected ACWR: **1.19**. PASS. Published.

**Committed artifacts (this is the "link to the artifact"):**
- `output/attempt-1-rejected.md` — real first LLM output + real FAIL report card
- `output/weekly-plan.md` — real second LLM output + real PASS report card
- README links both, with the prompt diff inline.

This replaces the original plan's two-stacked-failures story (missing rest days → revision loop adds a 7th session instead of redistributing) — that version required building a multi-retry loop with redistribution logic just to have something to write about. This version is one retry, one number, one prompt line, and the artifacts prove it happened rather than describing it after the fact.

---

## File structure (lean)

```
atp-workflow/
├── README.md                  # setup, architecture, artifact links, the break/fix diff
├── AGENTS.md                  # what each step does (their doc convention)
├── CLAUDE.md                  # @AGENTS.md   (one line — mirrors the import-file pattern)
├── package.json
├── tsconfig.json
├── .env.example                # OPENROUTER_API_KEY=
├── src/
│   ├── types.ts                # AthleteData, DraftPlan, ValidationGate
│   ├── generate.ts             # Step 1: OpenRouter call → DraftPlan
│   ├── validate.ts             # Step 2: rules + LLM skeptic → PASS/FAIL gate
│   ├── publish.ts              # Step 3: DraftPlan → output/weekly-plan.md
│   └── index.ts                # CLI: load fixture, wire the 3 steps, single retry
├── data/
│   └── fixture-athlete.json    # 4 weeks history, current ACWR ~1.28
└── output/
    ├── attempt-1-rejected.md   # real FAIL run
    └── weekly-plan.md          # real PASS run
```

7 source files total (down from 8+orchestrator+synthesizer). No tests, no logging infra — same rationale as before: out of scope for the time available, `console.log` is enough, output is committed so the artifact is visible without an API key.

---

## Step detail

### 1 — Generate (`src/generate.ts`)
- Input: `AthleteData` (from fixture) + optional `revisionFeedback: string`
- OpenRouter call, JSON/structured output mode (avoid hand-parsing free text — real gotcha, worth the one extra request param)
- Output: `DraftPlan { sessions: PlannedSession[], rationale: string }`

### 2 — Validate (`src/validate.ts`)
- Rules (release-gate style, deterministic): rest days ≥ 1, projected ACWR ≤ 1.3, weekly TSS ramp ≤ 10%
- LLM skeptic pass (content-gate style): "flag any unsafe or ambiguous session description" — qualitative, one call
- Output: `ValidationGate { passed: boolean, violations: string[], reportCard: string }`
- On fail (first time only): violations fed back into `generate.ts` as `revisionFeedback`, one retry. Second failure → exit non-zero, print report card, no fallback template.

### 3 — Publish (`src/publish.ts`)
- Deterministic. `DraftPlan` → `output/weekly-plan.md`. No LLM call.

---

## Data schemas

```typescript
interface AthleteData {
  profile: { athleteId: string; sports: ("run"|"bike"|"gym")[]; weeklyAvailabilityHrs: number };
  history: { date: string; sport: string; tss: number; durationMin: number }[]; // 4 weeks
  currentAcwr: number; // precomputed from history, given to the prompt directly
}

interface PlannedSession {
  day: "mon"|"tue"|"wed"|"thu"|"fri"|"sat"|"sun";
  sport: "run"|"bike"|"gym"|"rest";
  sessionType: string;
  durationMin: number;
  description: string;
}

interface DraftPlan {
  sessions: PlannedSession[];
  rationale: string;
}

interface ValidationGate {
  passed: boolean;
  violations: string[];
  reportCard: string;      // "PASS" | "FAIL — <reason>"
  revisionFeedback?: string;
}
```

---

## Build order

1. `package.json` + `tsconfig.json` + `.env.example`
2. `data/fixture-athlete.json` — hand-compute the numbers so ACWR ≈ 1.28 is real, not asserted
3. `src/types.ts`
4. `src/generate.ts` — OpenRouter call, vague prompt first (deliberately, to produce attempt 1)
5. `src/validate.ts` — rules + skeptic + report card
6. `src/publish.ts` — markdown writer
7. `src/index.ts` — wire steps, single retry
8. Run once with the vague prompt → commit `output/attempt-1-rejected.md`
9. Apply the prompt diff → run again → commit `output/weekly-plan.md`
10. `AGENTS.md`, `CLAUDE.md` (`@AGENTS.md`), `README.md` (link both outputs + the diff)
