export type AnimeStatus = "watching" | "completed" | "on_hold" | "dropped" | "plan_to_watch";

export interface AnimeRecord {
  malId: number;
  title: string;
  titleJapanese?: string;
  titleSynonyms?: string[];
  posterUrl?: string;
  type?: string;
  episodes?: number;
  year?: number;
  season?: string;
  studios?: string[];
  genres?: string[];
  malStatus?: AnimeStatus;
  source: "myanimelist" | "manual";
  lastSyncedAt?: string;
}

export type ReusePolicyMode = "unrestricted" | "unique_per_challenge" | "same_category_only" | "custom";

export interface ReusePolicy {
  mode: ReusePolicyMode;
  /** Category pairs that may share anime when mode is custom. */
  allowedCategoryPairs?: Array<[string, string]>;
}

export interface Challenge {
  id: string;
  name: string;
  kind: "annual" | "permanent";
  year?: number;
  description?: string;
  status: "active" | "completed" | "abandoned" | "archived";
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
  originalRulesText?: string;
  startDate?: string;
  endDate?: string;
  reusePolicy?: ReusePolicy;
}

export interface ChallengeCategory {
  challengeId: string;
  id: string;
  name: string;
  kind: "official" | "custom";
  order: number;
  description?: string;
}

export interface MissionObjective {
  id: string;
  name: string;
  description?: string;
  targetCount: number;
  unit: "anime" | "episodes";
  scope?: "assigned" | "completed";
  criteria?: RuleGroup;
}

export interface Mission {
  id: string;
  challengeId: string;
  categoryId: string;
  isOfficial?: boolean;
  officialSnapshot?: { categoryId: string; title: string; description: string; requirements: ValidationRule[] };
  title: string;
  description: string;
  requirements: ValidationRule[];
  objectives?: MissionObjective[];
  validationResults?: ValidationResult[];
  assignedAnimeIds: number[];
  assignmentHistory?: Array<{ animeId: number; action: "assigned" | "removed"; at: string; relatedMissionIds?: string[] }>;
  status: "unassigned" | "in_progress" | "completed" | "pending_validation" | "needs_attention";
  order: number;
  createdAt: string;
  updatedAt: string;
}

export type RuleOperator = "equals" | "not_equals" | "contains" | "greater_than" | "less_than" | "after" | "before" | "is_present";

export interface RuleCondition {
  id: string;
  field: string;
  operator: RuleOperator;
  value?: string | number | boolean;
}

export interface RuleGroup {
  id: string;
  combinator: "AND" | "OR";
  conditions: Array<RuleCondition | RuleGroup>;
}

export interface ValidationRule {
  id: string;
  name: string;
  mode: "automatic" | "manual" | "mixed";
  logic?: RuleGroup;
  condition?: RuleCondition;
  manualConfirmationRequired?: boolean;
  allowComment?: boolean;
  templateId?: string;
}

export interface ValidationResult {
  ruleId: string;
  status: "passed" | "failed" | "pending" | "needs_review";
  message?: string;
  checkedAt?: string;
  manualConfirmed?: boolean;
  comment?: string;
}

export interface Evidence {
  id: string;
  kind: "image" | "document" | "link" | "comment";
  name: string;
  url?: string;
  note?: string;
  linkedAnimeIds?: number[];
  linkedMissionIds?: string[];
  createdAt: string;
}

export interface CriteriaPack {
  id: string;
  challengeId: string;
  title: string;
  source?: string;
  originalText: string;
  criteria: Array<{
    id: string;
    order: number;
    sourceText: string;
    title: string;
    group: string;
    /** @deprecated Legacy backup field. Difficulty belongs to the challenge mode, not an individual criterion. */
    difficulty: Array<"easy" | "medium" | "hard">;
    validationMode: "automatic" | "manual" | "mixed";
    automaticRule: RuleGroup | null;
    manualInstructions: string;
    status: "not_started" | "in_progress" | "completed" | "pending_validation";
    validationResult?: ValidationResult | null;
    assignedAnimeIds: number[];
    notes: string;
    evidenceIds: string[];
    retired?: boolean;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface AppData {
  schemaVersion: 2;
  challenges: Challenge[];
  activeChallengeId: string;
  criteriaPacks: CriteriaPack[];
  categories: ChallengeCategory[];
  missions: Mission[];
  anime: AnimeRecord[];
  validations: ValidationResult[];
  evidence: Evidence[];
  updatedAt: string;
}
