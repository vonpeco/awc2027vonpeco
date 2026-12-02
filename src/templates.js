function normalizeRule(value) {
  if (Array.isArray(value)) return value.map(normalizeRule);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value)
    .filter(key => key !== "id" && key !== "templateId")
    .sort()
    .map(key => [key, normalizeRule(value[key])]));
}

export function hasLinkedTemplateDrift(rule, template) {
  if (!template?.rule) return true;
  return JSON.stringify(normalizeRule(rule)) !== JSON.stringify(normalizeRule(template.rule));
}

export function createRuleTemplateSnapshot(rule) {
  const copy = JSON.parse(JSON.stringify(rule));
  delete copy.templateId;
  return copy;
}
