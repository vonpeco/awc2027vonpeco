function withoutIdentity(rule) {
  const copy = JSON.parse(JSON.stringify(rule));
  delete copy.id;
  delete copy.templateId;
  return copy;
}

export function hasLinkedTemplateDrift(rule, template) {
  if (!template?.rule) return true;
  return JSON.stringify(withoutIdentity(rule)) !== JSON.stringify(withoutIdentity(template.rule));
}

export function createRuleTemplateSnapshot(rule) {
  const copy = JSON.parse(JSON.stringify(rule));
  delete copy.templateId;
  return copy;
}
