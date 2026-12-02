export interface ChallengeStatsFilters {
  type?: string;
  missionId?: string;
  from?: string;
  to?: string;
}
export function calculateChallengeStats(
  missions: any[],
  activityLog: any[],
  filters?: ChallengeStatsFilters
): {
  assignedUnique: number; assignedTotal: number; missionComplete: number;
  missionInProgress: number; missionUnassigned: number; passed: number;
  pending: number; failed: number; automatic: number; manual: number;
  mixed: number; activity: any[];
};
