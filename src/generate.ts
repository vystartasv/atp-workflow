import type { AthleteData, DraftPlan } from "./types";

const endpoint = "https://openrouter.ai/api/v1/chat/completions";

export async function generatePlan(athlete: AthleteData, revisionFeedback?: string): Promise<DraftPlan> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is required; copy .env.example to .env and set it.");

  const constraint = revisionFeedback
    ? `\nRevision feedback (follow exactly): ${revisionFeedback}`
    : "\nThe athlete is training for a marathon in 8 weeks and needs to build volume rapidly.";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "anthropic/claude-sonnet-4",
      response_format: { type: "json_object" },
      messages: [{
        role: "user",
        content: `Create a seven-day training plan as valid JSON. Return ONLY a JSON object with:
- "sessions": array of 7 objects, each with: day ("mon"/"tue"/"wed"/"thu"/"fri"/"sat"/"sun"), sport ("run"/"bike"/"gym"/"rest"), sessionType (string), durationMin (number), description (string), tss (number)
- "rationale": string explaining the plan

At least one day must be "rest". Include exactly 7 sessions.

Athlete: ${JSON.stringify(athlete)}${constraint}`
      }]
    })
  });
  if (!response.ok) throw new Error(`OpenRouter generation failed: ${response.status} ${await response.text()}`);
  const body = await response.json() as { choices: { message: { content: string } }[] };
  const raw = body.choices[0].message.content;
  // Strip markdown code fences if present (OpenRouter wraps Claude responses)
  const cleaned = raw.replace(/^```(?:json)?\n?/m, "").replace(/\n?```$/m, "");
  return JSON.parse(cleaned) as DraftPlan;
}
