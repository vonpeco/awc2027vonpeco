import type { Mission, MissionObjective, ReusePolicy } from "./types";
export function calculateObjectiveProgress(objective: MissionObjective, mission: Mission, availableEntries?: any[], dateData?: Record<string, any>): {
  objectiveId: string; currentCount: number; targetCount: number; remaining: number;
  percent: number; matchedAnimeIds: number[]; unknownAnimeIds: number[]; completed: boolean;
};
export function calculateMissionProgress(mission: Mission, availableEntries?: any[], dateData?: Record<string, any>): {
  objectives: Array<ReturnType<typeof calculateObjectiveProgress>>;
  totalObjectives: number; completedObjectives: number; completed: boolean; percent: number;
};
export function checkAnimeReuse(input: {
  animeId: number; targetMission: Pick<Mission, "id" | "categoryId">; missions?: Mission[]; policy?: ReusePolicy;
}): { allowed: boolean; conflicts: Array<{ missionId: string; categoryId: string; title: string }>; reason: string };
