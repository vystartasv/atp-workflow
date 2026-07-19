export interface AthleteData {
  profile: {
    athleteId: string;
    sports: ("run" | "bike" | "gym")[];
    weeklyAvailabilityHrs: number;
  };
  history: { date: string; sport: string; tss: number; durationMin: number }[];
  currentAcwr: number;
}

export interface PlannedSession {
  day: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
  sport: "run" | "bike" | "gym" | "rest";
  sessionType: string;
  durationMin: number;
  description: string;
  tss: number;
}

export interface DraftPlan {
  sessions: PlannedSession[];
  rationale: string;
}

export interface ValidationGate {
  passed: boolean;
  violations: string[];
  reportCard: string;
  revisionFeedback?: string;
}
