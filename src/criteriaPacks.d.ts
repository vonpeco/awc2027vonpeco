import type { CriteriaPack, RuleGroup } from "./types";
export function parseCriteriaText(sourceText: string, options?: {
  title?: string; defaultGroup?: string; difficulty?: "easy" | "medium" | "hard";
  challengeId?: string; source?: string;
}): CriteriaPack;
export function createCriteriaPack(input?: Partial<CriteriaPack>): CriteriaPack;
export function mergeCriteriaPack(existingPack: CriteriaPack, importedPack: CriteriaPack): CriteriaPack;
export function classifyCriterionValidation(mode: "automatic" | "manual" | "mixed", automaticRule?: RuleGroup | null): {
  validationMode: "automatic" | "manual" | "mixed"; automaticRule: RuleGroup | null;
};
export function normalizeCandidateAnimeIds(value: unknown, assigned?: unknown): number[];
export function validCandidateAnimeIds(value: unknown, assigned?: unknown): boolean;
