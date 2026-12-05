export interface ChallengeStatsFilters {
  type?: string;
  missionId?: string;
  from?: string;
  to?: string;
  availableEntries?: any[];
  dateData?: Record<string, any>;
}
export function calculateChallengeStats(
  missions: any[],
  activityLog: any[],
  filters?: ChallengeStatsFilters
): {
  assignedUnique: number; assignedTotal: number; missionComplete: number;
  missionInProgress: number; missionUnassigned: number;
  objectiveTotal: number; objectiveComplete: number; objectivePending: number;
  passed: number; pending: number; failed: number; automatic: number;
  manual: number; mixed: number; activity: any[];
};
