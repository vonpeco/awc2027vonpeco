import type { Challenge, ChallengeCategory, Mission } from "./types";
export const DEFAULT_CHALLENGES: Array<Pick<Challenge, "id" | "name" | "kind" | "status"> & Partial<Challenge>>;
export function createChallengeRecord(input: { name: string; kind?: "annual" | "permanent"; year?: number | string }, now?: string): Challenge;
export function migrateWorkspaceChallenges<T extends Record<string, any>>(workspace: T): T & {
  challenges: Challenge[]; activeChallengeId: string; categories: ChallengeCategory[];
  missions: Mission[]; activityLog: any[];
};
export function archiveChallenge(challenges: Challenge[], challengeId: string, status?: "completed" | "abandoned" | "archived", now?: string): Challenge[];
export function restoreChallenge(challenges: Challenge[], challengeId: string, now?: string): Challenge[];
