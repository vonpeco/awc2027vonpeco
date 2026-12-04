import { evaluateAutomaticRule } from "./rules.js";

const unique = values => [...new Set((values ?? []).filter(Number.isInteger))];

/**
 * Counts cumulative goals without conflating them with per-mission validation rules.
 * Missing MAL data is reported separately and never counted as a match.
 */
export function calculateObjectiveProgress(objective, mission, availableEntries = [], dateData = {}) {
  if (!objective || !Number.isInteger(objective.targetCount) || objective.targetCount < 1 || !["anime", "episodes"].includes(objective.unit)) {
    throw new Error("El objetivo necesita una cantidad válida.");
  }
  const animeIds = unique(mission?.assignedAnimeIds);
  const entries = new Map(availableEntries.map(entry => [entry?.node?.id, entry]).filter(([id]) => Number.isInteger(id)));
  const matchedAnimeIds = [];
  const unknownAnimeIds = [];

  for (const animeId of animeIds) {
    const entry = entries.get(animeId);
    if (!entry?.node) {
      if (objective.unit === "anime" && objective.scope !== "completed" && !objective.criteria) matchedAnimeIds.push(animeId);
      else unknownAnimeIds.push(animeId);
      continue;
    }
    if (objective.scope === "completed" && entry.list_status?.status === undefined) { unknownAnimeIds.push(animeId); continue; }
    if (objective.scope === "completed" && entry.list_status.status !== "completed") continue;

    if (objective.criteria) {
      const rule = { id: objective.id, name: objective.name ?? "Criterio del objetivo", mode: "automatic", logic: objective.criteria };
      const result = evaluateAutomaticRule(rule, [animeId], [entry], dateData);
      if (result.status === "passed") matchedAnimeIds.push(animeId);
      else if (result.status === "pending") unknownAnimeIds.push(animeId);
      continue;
    }
    matchedAnimeIds.push(animeId);
  }

  let currentCount = matchedAnimeIds.length;
  if (objective.unit === "episodes") {
    currentCount = matchedAnimeIds.reduce((sum, animeId) => {
      const count = entries.get(animeId)?.list_status?.num_episodes_watched;
      return sum + (Number.isFinite(count) && count > 0 ? count : 0);
    }, 0);
    for (const animeId of matchedAnimeIds) {
      const count = entries.get(animeId)?.list_status?.num_episodes_watched;
      if (!Number.isFinite(count)) unknownAnimeIds.push(animeId);
    }
  }

  const completed = currentCount >= objective.targetCount;
  return {
    objectiveId: objective.id,
    currentCount,
    targetCount: objective.targetCount,
    remaining: Math.max(0, objective.targetCount - currentCount),
    percent: Math.min(100, Math.round(currentCount / objective.targetCount * 100)),
    matchedAnimeIds,
    unknownAnimeIds: unique(unknownAnimeIds),
    completed
  };
}

export function calculateMissionProgress(mission, availableEntries = [], dateData = {}) {
  const objectives = Array.isArray(mission?.objectives) ? mission.objectives : [];
  const progress = objectives.map(objective =>
    calculateObjectiveProgress(objective, mission, availableEntries, dateData)
  );
  const completedObjectives = progress.filter(item => item.completed).length;
  return {
    objectives: progress,
    totalObjectives: progress.length,
    completedObjectives,
    completed: progress.length > 0 && completedObjectives === progress.length,
    percent: progress.length
      ? Math.round(progress.reduce((sum, item) => sum + item.percent, 0) / progress.length)
      : 0
  };
}

function pairKey(a, b) {
  return [String(a), String(b)].sort().join("::");
}

/**
 * Reuse policy defaults to unrestricted for compatibility with existing workspaces.
 * Custom cross-category reuse is granted only to explicitly listed category pairs.
 */
export function checkAnimeReuse({ animeId, targetMission, missions = [], policy = { mode: "unrestricted" } }) {
  if (!Number.isInteger(animeId) || animeId <= 0 || !targetMission?.id) {
    throw new Error("Faltan datos para comprobar la reutilización del anime.");
  }
  const mode = policy?.mode ?? "unrestricted";
  if (!["unrestricted", "unique_per_challenge", "same_category_only", "custom"].includes(mode)) {
    throw new Error("La política de reutilización no es válida.");
  }

  const conflicts = missions
    .filter(mission => mission.id !== targetMission.id && (mission.assignedAnimeIds ?? []).includes(animeId))
    .map(mission => ({ missionId: mission.id, categoryId: mission.categoryId, title: mission.title }));

  if (mode === "unrestricted" || conflicts.length === 0) {
    return { allowed: true, conflicts, reason: "" };
  }
  if (mode === "unique_per_challenge") {
    return { allowed: false, conflicts, reason: "Este desafío no permite reutilizar anime entre misiones." };
  }
  if (mode === "same_category_only") {
    const blocked = conflicts.some(item => item.categoryId !== targetMission.categoryId);
    return {
      allowed: !blocked,
      conflicts,
      reason: blocked ? "Este desafío solo permite reutilizar anime dentro de la misma categoría." : ""
    };
  }

  const allowedPairs = new Set((policy.allowedCategoryPairs ?? [])
    .filter(pair => Array.isArray(pair) && pair.length === 2)
    .map(pair => pairKey(pair[0], pair[1])));
  const blocked = conflicts.some(item =>
    item.categoryId !== targetMission.categoryId &&
    !allowedPairs.has(pairKey(item.categoryId, targetMission.categoryId))
  );
  return {
    allowed: !blocked,
    conflicts,
    reason: blocked ? "La reutilización entre estas categorías no está permitida por la configuración personalizada." : ""
  };
}
