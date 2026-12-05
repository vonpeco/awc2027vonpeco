const VALID_MODES = new Set(["automatic", "manual", "mixed"]);
const VALID_DIFFICULTIES = new Set(["easy", "medium", "hard"]);
const VALID_STATUSES = new Set(["not_started", "in_progress", "completed", "pending_validation"]);

const clone = value => JSON.parse(JSON.stringify(value));

function cleanText(value) {
  return String(value ?? "").trim();
}

function makeId(value, index) {
  const slug = cleanText(value).toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    .slice(0, 48) || "criterion";
  return `criterion-${String(index + 1).padStart(2, "0")}-${slug}`;
}

/**
 * Converts pasted source text into editable criterion records.
 * Every imported line starts as manual: no official requirement is guessed
 * to be automatically verifiable.
 */
export function parseCriteriaText(sourceText, options = {}) {
  const originalText = String(sourceText ?? "");
  const lines = originalText.split(/\r?\n/)
    .map(line => line.replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+)/, "").trim())
    .filter(Boolean);
  const title = cleanText(options.title) || "Imported criteria";
  const criteria = lines.map((text, index) => ({
    id: makeId(text, index),
    order: index,
    sourceText: text,
    title: text,
    group: cleanText(options.defaultGroup) || "Unsorted",
    difficulty: options.difficulty && VALID_DIFFICULTIES.has(options.difficulty) ? [options.difficulty] : [...VALID_DIFFICULTIES],
    validationMode: "manual",
    automaticRule: null,
    manualInstructions: "",
    status: "not_started",
    assignedAnimeIds: [],
    notes: "",
    evidenceIds: []
  }));
  return createCriteriaPack({
    title,
    challengeId: options.challengeId || "90s-decade",
    source: options.source || "user_import",
    originalText,
    criteria
  });
}

export function createCriteriaPack(input = {}) {
  const title = cleanText(input.title);
  if (!title) throw new Error("El paquete necesita un título.");
  const criteria = Array.isArray(input.criteria) ? input.criteria.map((item, index) => normalizeCriterion(item, index)) : [];
  const ids = new Set();
  for (const item of criteria) {
    if (ids.has(item.id)) throw new Error(`ID de criterio duplicado: ${item.id}`);
    ids.add(item.id);
  }
  return {
    id: cleanText(input.id) || "criteria-pack-" + Math.random().toString(36).slice(2, 10),
    challengeId: cleanText(input.challengeId) || "90s-decade",
    title,
    source: cleanText(input.source) || "user_created",
    originalText: String(input.originalText ?? ""),
    criteria,
    createdAt: input.createdAt || new Date().toISOString(),
    updatedAt: input.updatedAt || new Date().toISOString()
  };
}

function normalizeCriterion(item = {}, index = 0) {
  const title = cleanText(item.title || item.sourceText);
  if (!title) throw new Error("Cada criterio necesita un texto o título.");
  const mode = VALID_MODES.has(item.validationMode) ? item.validationMode : "manual";
  const difficulty = Array.isArray(item.difficulty)
    ? [...new Set(item.difficulty.filter(value => VALID_DIFFICULTIES.has(value)))]
    : [...VALID_DIFFICULTIES];
  const status = VALID_STATUSES.has(item.status) ? item.status : "not_started";
  return {
    id: cleanText(item.id) || makeId(title, index),
    order: Number.isInteger(item.order) ? item.order : index,
    sourceText: String(item.sourceText ?? title),
    title,
    group: cleanText(item.group) || "Unsorted",
    difficulty,
    validationMode: mode,
    automaticRule: item.automaticRule ? clone(item.automaticRule) : null,
    manualInstructions: String(item.manualInstructions ?? ""),
    status,
    validationResult: item.validationResult && typeof item.validationResult === "object" ? clone(item.validationResult) : null,
    assignedAnimeIds: Array.isArray(item.assignedAnimeIds) ? [...new Set(item.assignedAnimeIds.filter(Number.isFinite))] : [],
    ...(item.candidateAnimeIds ? {candidateAnimeIds: normalizeCandidateAnimeIds(item.candidateAnimeIds, item.assignedAnimeIds)} : {}),
    notes: String(item.notes ?? ""),
    evidenceIds: Array.isArray(item.evidenceIds) ? [...new Set(item.evidenceIds.filter(value => typeof value === "string"))] : []
  };
}

/**
 * Re-importing an updated official list refreshes source wording while retaining
 * user progress for matching criterion IDs. Unmatched criteria are kept at the
 * end as retired entries instead of being silently deleted.
 */
export function mergeCriteriaPack(existingPack, importedPack) {
  if (!existingPack || !Array.isArray(existingPack.criteria)) throw new Error("Paquete existente inválido.");
  if (!importedPack || !Array.isArray(importedPack.criteria)) throw new Error("Paquete importado inválido.");
  const oldById = new Map(existingPack.criteria.map(item => [item.id, item]));
  const hasStableIdMatch = importedPack.criteria.some(item => oldById.has(item.id));
  const usedOldIds = new Set();
  const merged = importedPack.criteria.map((fresh, index) => {
    let old = oldById.get(fresh.id);
    if (!old) old = existingPack.criteria.find(item => !usedOldIds.has(item.id) && item.sourceText === fresh.sourceText);
    // If wording changed but the list length stayed the same, retain progress by position.
    if (!old && !hasStableIdMatch && existingPack.criteria.length === importedPack.criteria.length) {
      old = existingPack.criteria.find(item => !usedOldIds.has(item.id) && item.order === index);
    }
    if (!old) return { ...clone(fresh), order: index };
    usedOldIds.add(old.id);
    return {
      ...clone(fresh),
      order: index,
      status: old.status ?? fresh.status,
      validationMode: old.validationMode ?? fresh.validationMode,
      difficulty: clone(old.difficulty ?? fresh.difficulty),
      validationResult: clone(old.validationResult ?? fresh.validationResult ?? null),
      assignedAnimeIds: clone(old.assignedAnimeIds ?? fresh.assignedAnimeIds),
      candidateAnimeIds: normalizeCandidateAnimeIds(old.candidateAnimeIds ?? fresh.candidateAnimeIds, old.assignedAnimeIds ?? fresh.assignedAnimeIds),
      notes: old.notes ?? fresh.notes,
      evidenceIds: clone(old.evidenceIds ?? fresh.evidenceIds),
      automaticRule: old.automaticRule ?? fresh.automaticRule,
      manualInstructions: old.manualInstructions ?? fresh.manualInstructions
    };
  });
  const retired = existingPack.criteria
    .filter(item => !usedOldIds.has(item.id))
    .map((item, index) => ({ ...clone(item), retired: true, order: merged.length + index }));
  return {
    ...clone(importedPack),
    id: existingPack.id,
    createdAt: existingPack.createdAt,
    updatedAt: new Date().toISOString(),
    criteria: [...merged, ...retired]
  };
}

export function classifyCriterionValidation(mode, automaticRule) {
  if (!VALID_MODES.has(mode)) throw new Error("Modo de validación inválido.");
  if (mode === "automatic" && !automaticRule) throw new Error("Un criterio automático necesita una regla.");
  return { validationMode: mode, automaticRule: automaticRule ? clone(automaticRule) : null };
}


export function normalizeCandidateAnimeIds(value, assigned = []) {
  if (!Array.isArray(value)) return [];
  const assignedIds = new Set(Array.isArray(assigned) ? assigned : []);
  return [...new Set(value.filter(id => Number.isSafeInteger(id) && id > 0 && !assignedIds.has(id)))];
}

export function validCandidateAnimeIds(value, assigned) {
  return value === undefined || (Array.isArray(value) && normalizeCandidateAnimeIds(value, assigned).length === value.length);
}
