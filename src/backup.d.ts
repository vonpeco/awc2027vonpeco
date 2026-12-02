export interface BackupValidationChecks {
  isCategory(value: unknown): boolean;
  isMission(value: unknown): boolean;
  isEntry(value: unknown): boolean;
  isRuleTemplate(value: unknown): boolean;
  isActivityEntry(value: unknown): boolean;
  isDateOverride(value: unknown): boolean;
  isCommandProfile(value: unknown): boolean;
  isQuickCommand(value: unknown): boolean;
  sections: Array<{ name: string }>;
}
export function validateBackup(data: unknown, checks: BackupValidationChecks): {
  ok: boolean;
  error: string;
};
export function validateStoredWorkspace(data: unknown, checks: BackupValidationChecks): {
  ok: boolean;
  error: string;
};
