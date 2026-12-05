import type { ValidationRule, ValidationResult } from "./types";
export function evaluateAutomaticRule(rule:ValidationRule,animeIds:number[],availableEntries:any[],dateData:Record<string,any>):ValidationResult;
export function evaluateMixedRule(rule:ValidationRule,animeIds:number[],previous:ValidationResult|undefined,availableEntries:any[],dateData:Record<string,any>):ValidationResult;

export function isValidRuleNumericValue(field:string,value:unknown):boolean;
