const allowedFields = ["title","malId","malStatus","malScore","episodesWatched","startDate","finishDate"];
const allowedOperators = ["equals","not_equals","contains","greater_than","less_than","after","before","is_present"];

function validCondition(condition, checks) {
  if (!checks.isRuleCondition(condition) || !allowedFields.includes(condition.field) ||
      !allowedOperators.includes(condition.operator)) return false;
  const options = condition.field === "title" ? ["contains","equals","not_equals","is_present"] :
    condition.field === "malStatus" ? ["equals","not_equals","is_present"] :
    condition.field === "startDate" || condition.field === "finishDate" ? ["equals","not_equals","after","before","is_present"] :
    ["equals","not_equals","greater_than","less_than","is_present"];
  if (!options.includes(condition.operator)) return false;
  if (condition.operator === "is_present") return true;
  if (condition.value === undefined || condition.value === null || String(condition.value).trim() === "") return false;
  if (condition.field === "malId") return /^[0-9]+$/.test(String(condition.value)) && Number(condition.value) > 0;
  if (condition.field === "malScore" || condition.field === "episodesWatched") {
    return Number.isFinite(Number(condition.value)) && Number(condition.value) >= 0;
  }
  if (condition.field === "startDate" || condition.field === "finishDate") {
    return typeof condition.value === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(condition.value) && !Number.isNaN(Date.parse(condition.value));
  }
  return typeof condition.value === "string";
}

function validRule(rule, checks) {
  if (!checks.isValidationRule(rule) || rule.templateId !== undefined) return false;
  if (rule.mode === "manual") return true;
  const validGroup = group => checks.isRuleGroup(group) &&
    group.conditions.every(item => Array.isArray(item.conditions) ? validGroup(item) : validCondition(item, checks));
  return rule.logic ? validGroup(rule.logic) : validCondition(rule.condition, checks);
}

export function validateOfficialPack(data, checks, existingCategories = [], existingMissions = []) {
  const fail = error => ({ ok: false, error });
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      data.format !== "awc2027-official-pack" || data.version !== 1 ||
      !Array.isArray(data.categories) || !Array.isArray(data.missions) || data.categories.length === 0) {
    return fail("El archivo no es un paquete oficial AWC 2027 válido.");
  }
  const categories = data.categories;
  const missions = data.missions;
  const nonempty = value => typeof value === "string" && value.trim().length > 0;
  if (!categories.every(category => category && nonempty(category.id) && nonempty(category.name) &&
      (category.description === undefined || typeof category.description === "string") &&
      (category.order === undefined || Number.isInteger(category.order) && category.order >= 0))) {
    return fail("El paquete contiene categorías incompletas o con datos inválidos.");
  }
  const unique = items => new Set(items.map(item => item.id)).size === items.length;
  if (!unique(categories) || new Set(categories.map(item => item.name.trim().toLowerCase())).size !== categories.length) {
    return fail("El paquete contiene IDs o nombres de categorías duplicados.");
  }
  const customCategoryIds = new Set(existingCategories.filter(item => item.kind !== "official").map(item => item.id));
  if (categories.some(item => customCategoryIds.has(item.id))) {
    return fail("Una categoría oficial usa un ID que ya pertenece a una categoría personalizada.");
  }
  if (!missions.every(mission => mission && nonempty(mission.id) && nonempty(mission.categoryId) &&
      nonempty(mission.title) && (mission.description === undefined || typeof mission.description === "string") &&
      (mission.order === undefined || Number.isInteger(mission.order) && mission.order >= 0) &&
      Array.isArray(mission.requirements) && categories.some(category => category.id === mission.categoryId) &&
      mission.requirements.every(rule => validRule(rule, checks)) && unique(mission.requirements) &&
      mission.assignedAnimeIds === undefined && mission.assignmentHistory === undefined)) {
    return fail("El paquete contiene misiones incompletas, reglas inválidas o categorías inexistentes.");
  }
  if (!unique(missions)) return fail("El paquete contiene IDs de misión duplicados.");
  const customMissionIds = new Set(existingMissions.filter(item => !item.isOfficial).map(item => item.id));
  if (missions.some(item => customMissionIds.has(item.id))) {
    return fail("Una misión oficial usa un ID que ya pertenece a una misión personalizada.");
  }
  return { ok: true, error: "", categories, missions };
}
