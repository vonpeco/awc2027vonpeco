const clone = value => JSON.parse(JSON.stringify(value));

export const DEFAULT_CHALLENGES = [
  { id: "awc-2027", name: "Anime Challenge 2027", kind: "annual", year: 2027, description: "Edición anual 2027.", status: "active" },
  { id: "90s-decade", name: "90's Decade", kind: "permanent", description: "Desafío permanente dedicado al anime iniciado entre 1990 y 1999.", status: "active" }
];

export function createChallengeRecord({ name, kind = "annual", year } = {}, now = new Date().toISOString()) {
  const cleanName = String(name ?? "").trim();
  if (!cleanName) throw new Error("El desafío necesita un nombre.");
  if (!["annual", "permanent"].includes(kind)) throw new Error("Tipo de desafío inválido.");
  if (kind === "annual" && (!Number.isInteger(Number(year)) || Number(year) < 1900 || Number(year) > 2200)) {
    throw new Error("Un desafío anual necesita un año válido.");
  }
  return {
    id: globalThis.crypto?.randomUUID?.() ?? "challenge-" + Math.random().toString(36).slice(2),
    name: cleanName,
    kind,
    ...(kind === "annual" ? { year: Number(year) } : {}),
    status: "active",
    createdAt: now,
    updatedAt: now
  };
}

/**
 * Adds challenge ownership to legacy workspaces without changing any mission,
 * assignment, validation, date, template, or activity payload.
 */
export function migrateWorkspaceChallenges(workspace) {
  const source = workspace && typeof workspace === "object" ? workspace : {};
  const categories = clone(Array.isArray(source.categories) ? source.categories : []);
  const missions = clone(Array.isArray(source.missions) ? source.missions : []);
  let challenges = Array.isArray(source.challenges) && source.challenges.length
    ? clone(source.challenges)
    : clone(DEFAULT_CHALLENGES);
  const now = new Date().toISOString();

  // Older versions stored a single AWC workspace. Keep all existing records
  // together under the annual 2027 challenge, and leave the permanent challenge empty.
  if (!Array.isArray(source.challenges) || source.challenges.length === 0) {
    for (const category of categories) category.challengeId = "awc-2027";
    for (const mission of missions) mission.challengeId = "awc-2027";
  } else {
    const fallbackId = challenges.find(item => item.status === "active")?.id ?? challenges[0].id;
    for (const category of categories) if (!category.challengeId) category.challengeId = fallbackId;
    for (const mission of missions) if (!mission.challengeId) mission.challengeId = fallbackId;
  }

  challenges = challenges.map(item => ({
    ...item,
    kind: item.kind === "permanent" ? "permanent" : "annual",
    status: ["active", "completed", "abandoned", "archived"].includes(item.status) ? item.status : "active",
    createdAt: item.createdAt ?? now,
    updatedAt: item.updatedAt ?? item.createdAt ?? now
  }));
  const challengeIds = new Set(challenges.map(item => item.id));
  const orphaned = [...categories, ...missions].some(item => !challengeIds.has(item.challengeId));
  if (orphaned) throw new Error("Hay categorías o misiones que apuntan a un desafío inexistente.");

  const activeChallengeId = challengeIds.has(source.activeChallengeId) &&
    challenges.some(item => item.id === source.activeChallengeId && item.status === "active")
      ? source.activeChallengeId
      : challenges.find(item => item.id === "awc-2027" && item.status === "active")?.id
        ?? challenges.find(item => item.status === "active")?.id
        ?? challenges[0].id;

  const activityLog = (Array.isArray(source.activityLog) ? clone(source.activityLog) : [])
    .map(item => ({ ...item, challengeId: item.challengeId ?? activeChallengeId }));

  return { ...source, challenges, activeChallengeId, categories, missions, activityLog };
}

export function archiveChallenge(challenges, challengeId, status = "archived", now = new Date().toISOString()) {
  if (!["completed", "abandoned", "archived"].includes(status)) throw new Error("Estado de archivo inválido.");
  let found = false;
  const next = challenges.map(item => {
    if (item.id !== challengeId) return item;
    found = true;
    return { ...item, status, archivedAt: now, updatedAt: now };
  });
  if (!found) throw new Error("No se encontró el desafío.");
  return next;
}

export function restoreChallenge(challenges, challengeId, now = new Date().toISOString()) {
  let found = false;
  const next = challenges.map(item => {
    if (item.id !== challengeId) return item;
    found = true;
    return { ...item, status: "active", archivedAt: undefined, updatedAt: now };
  });
  if (!found) throw new Error("No se encontró el desafío.");
  return next;
}
