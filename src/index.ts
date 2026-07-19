import { mkdir } from "node:fs/promises";
import { generatePlan } from "./generate";
import { publishPlan } from "./publish";
import type { AthleteData } from "./types";
import { validatePlan } from "./validate";

const athlete = await Bun.file("data/fixture-athlete.json").json() as AthleteData;
await mkdir("output", { recursive: true });

const firstPlan = await generatePlan(athlete);
const firstGate = await validatePlan(athlete, firstPlan);

if (!firstGate.passed) {
  await publishPlan("output/attempt-1-rejected.md", firstPlan, firstGate);
  const secondPlan = await generatePlan(athlete, firstGate.revisionFeedback);
  const secondGate = await validatePlan(athlete, secondPlan);
  if (!secondGate.passed) {
    console.error(secondGate.reportCard);
    process.exitCode = 1;
  } else {
    await publishPlan("output/weekly-plan.md", secondPlan, secondGate);
    console.log(secondGate.reportCard);
  }
} else {
  await publishPlan("output/weekly-plan.md", firstPlan, firstGate);
  console.log(firstGate.reportCard);
}
