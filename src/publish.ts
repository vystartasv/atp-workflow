import type { DraftPlan, ValidationGate } from "./types";

export function planMarkdown(plan: DraftPlan, gate: ValidationGate): string {
  const rows = plan.sessions.map((session) => `| ${session.day} | ${session.sport} | ${session.sessionType} | ${session.durationMin} | ${session.tss} | ${session.description} |`).join("\n");
  return `# Weekly Training Plan\n\n${gate.reportCard}\n\n| Day | Sport | Session | Minutes | TSS | Description |\n| --- | --- | --- | ---: | ---: | --- |\n${rows}\n\n## Rationale\n\n${plan.rationale}\n\n## Validation\n\n${gate.violations.length ? gate.violations.map((violation) => `- ${violation}`).join("\n") : "- All deterministic and skeptic checks passed."}\n`;
}

export async function publishPlan(path: string, plan: DraftPlan, gate: ValidationGate): Promise<void> {
  await Bun.write(path, planMarkdown(plan, gate));
}
