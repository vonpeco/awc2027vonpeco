export function calculateChallengeStats(missions, activityLog, filters = {}) {
  const type = filters.type ?? "all";
  const missionId = filters.missionId ?? "all";
  const from = filters.from ?? "";
  const to = filters.to ?? "";
  const requirements = missions.flatMap(mission =>
    mission.requirements.map(rule => ({
      rule,
      result: mission.validationResults?.find(item => item.ruleId === rule.id)
    }))
  );
  const assignedIds = new Set(missions.flatMap(mission => mission.assignedAnimeIds));
  const isComplete = mission =>
    mission.requirements.length > 0 &&
    mission.requirements.every(rule =>
      mission.validationResults?.find(item => item.ruleId === rule.id)?.status === "passed"
    );
  const activity = activityLog.filter(item =>
    (type === "all" || item.type === type) &&
    (missionId === "all" || item.missionId === missionId) &&
    (!from || item.at.slice(0, 10) >= from) &&
    (!to || item.at.slice(0, 10) <= to)
  ).slice(0, 100);

  return {
    assignedUnique: assignedIds.size,
    assignedTotal: missions.reduce((sum, mission) => sum + mission.assignedAnimeIds.length, 0),
    missionComplete: missions.filter(isComplete).length,
    missionInProgress: missions.filter(mission => mission.assignedAnimeIds.length > 0 && !isComplete(mission)).length,
    missionUnassigned: missions.filter(mission => mission.assignedAnimeIds.length === 0).length,
    passed: requirements.filter(item => item.result?.status === "passed").length,
    pending: requirements.filter(item => !item.result || item.result.status === "pending" || item.result.status === "needs_review").length,
    failed: requirements.filter(item => item.result?.status === "failed").length,
    automatic: requirements.filter(item => item.rule.mode === "automatic").length,
    manual: requirements.filter(item => item.rule.mode === "manual").length,
    mixed: requirements.filter(item => item.rule.mode === "mixed").length,
    activity
  };
}
