export interface OfficialPackValidation {
  ok: boolean;
  error: string;
  categories?: any[];
  missions?: any[];
}
export function validateOfficialPack(
  data: unknown,
  checks: { isValidationRule(value:unknown):boolean; isRuleCondition(value:unknown):boolean; isRuleGroup(value:unknown):boolean },
  existingCategories?: any[],
  existingMissions?: any[]
): OfficialPackValidation;
