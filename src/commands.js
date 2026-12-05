const allowedActions = ["navigate","sync","new-mission","new-category","backup","copy-text","cloud-sync"];
export function validateCommandBundle(data, sections) {
  const fail = error => ({ ok: false, error });
  if (!data || typeof data !== "object" || Array.isArray(data) || data.format !== "awc2027-commands" || data.version !== 1 || !Array.isArray(data.profiles) || !Array.isArray(data.commands)) return fail("El archivo de comandos no es válido.");
  if (!data.profiles.length || !data.profiles.every(profile => profile && typeof profile.id === "string" && typeof profile.name === "string") ||
      !data.commands.every(command => command && typeof command.id === "string" && typeof command.name === "string" && allowedActions.includes(command.action) && ["global","profile"].includes(command.scope) && typeof command.favorite === "boolean" && (command.action !== "copy-text" || typeof command.payload === "string"))) return fail("El archivo de comandos no es válido.");
  const unique = items => new Set(items.map(item => item.id)).size === items.length;
  if (!unique(data.profiles) || !unique(data.commands) || data.commands.some(command =>
    (command.scope === "profile" && !data.profiles.some(profile => profile.id === command.profileId)) ||
    (command.action === "navigate" && !sections.some(section => section.name === command.target)))) return fail("El archivo contiene perfiles duplicados o comandos con destinos/perfiles inexistentes.");
  return { ok: true, error: "" };
}
