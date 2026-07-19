import type { AthleteData, DraftPlan, ValidationGate } from "./types";

const endpoint = "https://openrouter.ai/api/v1/chat/completions";

function projectedAcwr(athlete: AthleteData, plan: DraftPlan) {
  const proposed = plan.sessions.reduce((total, session) => total + session.tss, 0);
  const trailing21 = athlete.history.slice(-21).reduce((total, session) => total + session.tss, 0);
  return { proposed, value: proposed / ((trailing21 + proposed) / 4) };
}

async function skeptic(plan: DraftPlan): Promise<string[]> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is required; copy .env.example to .env and set it.");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "anthropic/claude-sonnet-4",
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: `Act as a training safety skeptic. Flag unsafe or ambiguous session descriptions only. Return JSON {"violations": string[]}.\n${JSON.stringify(plan)}` }]
    })
  });
  if (!response.ok) throw new Error(`OpenRouter validation failed: ${response.status} ${await response.text()}`);
  const body = await response.json() as { choices: { message: { content: string } }[] };
  const raw = body.choices[0].message.content;
  const cleaned = raw.replace(/^```(?:json)?\n?/m, "").replace(/\n?```$/m, "");
  return (JSON.parse(cleaned) as { violations: string[] }).violations;
}

export async function validatePlan(athlete: AthleteData, plan: DraftPlan): Promise<ValidationGate> {
  const violations: string[] = [];
  const restDays = plan.sessions.filter((session) => session.sport === "rest").length;
  const { proposed, value } = projectedAcwr(athlete, plan);
  const previousWeek = athlete.history.slice(-7).reduce((total, session) => total + session.tss, 0);
  if (restDays < 1) violations.push("at least one rest day is required");
  if (value > 1.3) violations.push(`projected ACWR ${value.toFixed(2)} exceeds 1.3 ceiling`);
  if (proposed > previousWeek * 1.1) violations.push(`weekly TSS ${proposed} exceeds 10% ramp from ${previousWeek}`);
  violations.push(...await skeptic(plan));
  const passed = violations.length === 0;
  return {
    passed,
    violations,
    reportCard: passed ? "PASS" : `FAIL — ${violations.join("; ")}`,
    revisionFeedback: passed ? undefined : `Resolve these validation failures: ${violations.join("; ")}. Athlete's current ACWR is ${athlete.currentAcwr} (ceiling: 1.3). Keep this week's total TSS at or below ${Math.floor(previousWeek * 1.1)} so projected ACWR stays under 1.3. Do not increase intensity days-over-days beyond the current ramp.`
  };
}
