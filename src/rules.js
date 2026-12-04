function hasCondition(group) {
  return !!group && Array.isArray(group.conditions) && group.conditions.some(item =>
    item && Array.isArray(item.conditions) ? hasCondition(item) :
      item && (item.operator === "is_present" || String(item.value ?? "").trim().length > 0)
  );
}

function testGroup(group, entry, dateData) {
  const values = group.conditions.map(item => {
    if (Array.isArray(item.conditions)) return testGroup(item, entry, dateData);
    let actual;
    if (item.field === "title") actual = entry.node?.title;
    if (item.field === "titleEnglish") actual = entry.node?.alternative_titles?.en;
    if (item.field === "animeType") actual = entry.node?.type ?? entry.node?.media_type;
    if (item.field === "animeYear") {
      const rawDate = entry.node?.start_date;
      const year = Number(String(rawDate ?? "").slice(0, 4));
      actual = Number.isInteger(year) && year > 0 ? year : entry.node?.start_season?.year;
    }
    if (item.field === "animeSeason") actual = entry.node?.start_season?.season;
    if (item.field === "animeStatus") actual = entry.node?.status;
    if (item.field === "contentRating") actual = entry.node?.rating;
    if (item.field === "nsfw") actual = entry.node?.nsfw;
    if (item.field === "episodeCount") actual = entry.node?.num_episodes;
    if (item.field === "genre") actual = entry.node?.genres?.map(item => item?.name).filter(Boolean);
    if (item.field === "studio") actual = entry.node?.studios?.map(item => item?.name).filter(Boolean);
    if (item.field === "source") actual = entry.node?.source;
    if (item.field === "malRating") actual = entry.node?.mean;
    if (item.field === "malMembers") actual = entry.node?.num_list_users;
    if (item.field === "malPopularity") actual = entry.node?.popularity;
    if (item.field === "malRank") actual = entry.node?.rank;
    if (item.field === "malScoringUsers") actual = entry.node?.num_scoring_users;
    if (item.field === "averageDurationMinutes") actual = Number.isFinite(entry.node?.average_episode_duration) ? entry.node.average_episode_duration / 60 : undefined;
    if (item.field === "malId") actual = entry.node?.id;
    if (item.field === "malStatus") actual = entry.list_status?.status;
    if (item.field === "malScore") actual = (entry.list_status?.score ?? 0) > 0 ? entry.list_status.score : undefined;
    if (item.field === "episodesWatched") actual = entry.list_status?.num_episodes_watched;
    const override = dateData[String(entry.node?.id ?? "")];
    if (item.field === "startDate") actual = override && Object.prototype.hasOwnProperty.call(override, "startDateEdited") ? override.startDateEdited ?? undefined : entry.list_status?.start_date;
    if (item.field === "finishDate") actual = override && Object.prototype.hasOwnProperty.call(override, "finishDateEdited") ? override.finishDateEdited ?? undefined : entry.list_status?.finish_date;
    if (item.operator === "is_present") return actual !== undefined && actual !== null && actual !== "";
    if (actual === undefined || actual === null || actual === "") return null;
    const expected = String(item.value ?? "").toLowerCase();
    const actualValues = Array.isArray(actual) ? actual.map(value => String(value).toLowerCase()) : [String(actual).toLowerCase()];
    const value = actualValues.join(", ");
    if (item.operator === "contains") return actualValues.some(value => value.includes(expected));
    if (item.operator === "not_equals") return actualValues.every(value => value !== expected);
    if (item.operator === "greater_than") return Number(actual) > Number(item.value);
    if (item.operator === "less_than") return Number(actual) < Number(item.value);
    if (item.operator === "after") return String(actual) > String(item.value);
    if (item.operator === "before") return String(actual) < String(item.value);
    return value === expected;
  });
  const known = values.filter(value => value !== null);
  if (group.combinator === "OR") {
    if (known.some(Boolean)) return true;
    if (known.length === values.length) return false;
    return null;
  }
  if (known.some(value => !value)) return false;
  if (known.length === values.length) return true;
  return null;
}

export function evaluateAutomaticRule(rule, animeIds, availableEntries = [], dateData = {}) {
  const legacy = rule.logic ?? { id: "legacy", combinator: "AND", conditions: rule.condition ? [rule.condition] : [] };
  if (!hasCondition(legacy) || !animeIds.length) {
    return { ruleId: rule.id, status: "pending", message: "Agregá condiciones y asigná al menos un anime para comprobar este requisito.", checkedAt: new Date().toISOString() };
  }
  let matched = false, checked = 0, unknown = false;
  for (const id of animeIds) {
    const entry = availableEntries.find(item => item.node?.id === id);
    if (!entry?.node) { unknown = true; continue; }
    const result = testGroup(legacy, entry, dateData);
    if (result === true) { matched = true; break; }
    if (result === null) unknown = true;
    else checked++;
  }
  const checkedAt = new Date().toISOString();
  if (matched) return { ruleId: rule.id, status: "passed", message: "Un anime asignado cumple la estructura de condiciones.", checkedAt };
  if (unknown || !checked) return { ruleId: rule.id, status: "pending", message: "Faltan datos de MAL para comprobar todos los grupos.", checkedAt };
  return { ruleId: rule.id, status: "failed", message: "Ningún anime asignado cumple la estructura de condiciones.", checkedAt };
}

export function evaluateMixedRule(rule, animeIds, previous, availableEntries = [], dateData = {}) {
  const automatic = evaluateAutomaticRule(rule, animeIds, availableEntries, dateData);
  if (automatic.status === "failed") return { ...automatic, manualConfirmed: previous?.manualConfirmed ?? false };
  if (automatic.status !== "passed") return { ...automatic, status: "pending", manualConfirmed: previous?.manualConfirmed ?? false, message: "La parte automática todavía no está cumplida o necesita datos de MAL." };
  if (!previous?.manualConfirmed) return { ...automatic, status: "pending", manualConfirmed: false, message: "La parte automática está cumplida. Falta la confirmación manual." };
  return { ...automatic, status: "passed", manualConfirmed: true, message: "Validación automática y confirmación manual completas." };
}

export function isValidRuleNumericValue(field, value) {
  const raw = String(value ?? "").trim();
  if (field === "malId") return /^\d+$/.test(raw) && Number(raw) > 0;
  if (["malScore", "malRating", "episodesWatched", "animeYear", "episodeCount", "malMembers", "malPopularity", "malRank", "malScoringUsers", "averageDurationMinutes"].includes(field)) {
    return raw.length > 0 && Number.isFinite(Number(raw)) && Number(raw) >= 0;
  }
  return true;
}
