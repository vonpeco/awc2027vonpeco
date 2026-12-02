import type { BackupValidationChecks } from "./backup.js";

export function preserveRecoveryCopy(
  storage: Pick<Storage, "getItem" | "setItem">,
  storageKey: string,
  raw: string
): boolean;

export function validateRecoveryPayload(
  raw: string | null,
  checks: BackupValidationChecks
):
  | { ok: true; error: string; workspace: Record<string, any> }
  | { ok: false; error: string };

export function getRecoveryExport(raw: string | null): string | null;

export function getRecoverySyncMetadata(workspace: Record<string, any>): {
  syncCode: string;
  cloudVersion: number;
  lastSyncedSnapshot: string;
};
