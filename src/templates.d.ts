import type { ValidationRule } from "./types";
export function hasLinkedTemplateDrift(rule: ValidationRule, template?: { rule: ValidationRule }): boolean;
export function createRuleTemplateSnapshot(rule: ValidationRule): ValidationRule;
