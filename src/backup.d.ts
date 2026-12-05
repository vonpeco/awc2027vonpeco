export interface BackupValidationChecks {
  isCategory(value: unknown): boolean;
  isMission(value: unknown): boolean;
  isEntry(value: unknown): boolean;
  isRuleTemplate(value: unknown): boolean;
  isActivityEntry(value: unknown): boolean;
  isDateOverride(value: unknown): boolean;
  isCommandProfile(value: unknown): boolean;
  isQuickCommand(value: unknown): boolean;
  isCriteriaPack?(value: unknown): boolean;
  sections: Array<{ name: string }>;
}
export function validateBackup(data: unknown, checks: BackupValidationChecks): { ok: boolean; error: string };
export function validateStoredWorkspace(data: unknown, checks: BackupValidationChecks): { ok: boolean; error: string };
export function createBackupPayload(workspace: {
  categories?: unknown[]; missions?: unknown[]; externalEntries?: unknown[];
  cachedEntries?: unknown[]; ruleTemplates?: unknown[]; activityLog?: unknown[];
  dateOverrides?: Record<string, unknown>; profiles?: unknown[];
  activeProfileId?: string; commands?: unknown[]; criteriaPacks?: unknown[];
  challenges?: unknown[]; activeChallengeId?: string; feedPosts?: unknown[];
}, metadata?: { exportedAt?: string; username?: string }): Record<string, unknown>;
export function restoreBackupPayload(data: {
  categories: unknown[]; missions: unknown[]; externalEntries: unknown[];
  cachedEntries?: unknown[]; ruleTemplates?: unknown[]; activityLog?: unknown[];
  dateOverrides?: Record<string, unknown>; profiles?: unknown[];
  activeProfileId?: string; commands?: unknown[]; criteriaPacks?: unknown[];
  challenges?: unknown[]; activeChallengeId?: string; feedPosts?: unknown[];
}): {
  categories: unknown[]; missions: unknown[]; externalEntries: unknown[];
  cachedEntries: unknown[]; ruleTemplates: unknown[]; activityLog: unknown[];
  dateOverrides: Record<string, unknown>; profiles?: unknown[];
  activeProfileId?: string; commands?: unknown[]; criteriaPacks: unknown[];
  challenges: unknown[]; activeChallengeId?: string; feedPosts: unknown[];
};
export function isValidDateOnly(value: unknown): boolean;
