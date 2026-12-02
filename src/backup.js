export function validateBackup(data, checks) {
  const fail = message => ({ ok: false, error: message });
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      data.format !== "awc2027-backup" || data.version !== 1 ||
      !Array.isArray(data.categories) || !Array.isArray(data.missions) ||
      !Array.isArray(data.externalEntries)) {
    return fail("El archivo no tiene el formato de respaldo AWC 2027.");
  }
  const { isCategory, isMission, isEntry, isRuleTemplate, isActivityEntry,
    isDateOverride, isCommandProfile, isQuickCommand, sections } = checks;
  if (!data.categories.every(isCategory) || !data.missions.every(isMission) ||
      !data.externalEntries.every(isEntry)) {
    return fail("El respaldo contiene categorías, misiones o anime con datos incompletos.");
  }
  const optionalArrays = [
    ["cachedEntries", isEntry, "La copia de la lista MAL está incompleta o dañada."],
    ["ruleTemplates", isRuleTemplate, "El respaldo contiene plantillas de reglas inválidas."],
    ["activityLog", isActivityEntry, "El historial de actividad del respaldo está incompleto o dañado."],
    ["profiles", isCommandProfile, "Los perfiles de comandos del respaldo son inválidos."],
    ["commands", isQuickCommand, "Los comandos del respaldo son inválidos."]
  ];
  for (const [key, validator, message] of optionalArrays) {
    if (data[key] !== undefined && (!Array.isArray(data[key]) || !data[key].every(validator))) return fail(message);
  }
  if (data.dateOverrides !== undefined &&
      (!data.dateOverrides || typeof data.dateOverrides !== "object" || Array.isArray(data.dateOverrides) ||
       Object.entries(data.dateOverrides).some(([id, value]) => !/^\\d+$/.test(id) || !isDateOverride(value)))) {
    return fail("Las fechas editadas del respaldo están incompletas o dañadas.");
  }

  const unique = (items, key = "id") => new Set(items.map(item => item[key])).size === items.length;
  if (!unique(data.categories) || !unique(data.missions) ||
      data.missions.some(mission => !data.categories.some(category => category.id === mission.categoryId) ||
        !unique(mission.requirements))) {
    return fail("El respaldo contiene IDs duplicados o misiones sin una categoría válida.");
  }
  const templates = data.ruleTemplates ?? [];
  if (!unique(templates) || data.missions.some(mission =>
      mission.requirements.some(rule => rule.templateId && !templates.some(template => template.id === rule.templateId)))) {
    return fail("El respaldo contiene plantillas duplicadas o reglas vinculadas a plantillas inexistentes.");
  }
  const profiles = data.profiles ?? [];
  const commands = data.commands ?? [];
  if (!unique(profiles) || !unique(commands) ||
      (data.activeProfileId !== undefined && !profiles.some(profile => profile.id === data.activeProfileId)) ||
      commands.some(command =>
        (command.scope === "profile" && !profiles.some(profile => profile.id === command.profileId)) ||
        (command.action === "navigate" && !sections.some(section => section.name === command.target)))) {
    return fail("El respaldo contiene perfiles o comandos duplicados, o referencias inexistentes.");
  }
  return { ok: true, error: "" };
}
