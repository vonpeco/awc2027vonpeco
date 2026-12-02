import { validateStoredWorkspace } from "./backup.js";

export function preserveRecoveryCopy(storage, storageKey, raw) {
  if (typeof raw !== "string") return false;
  const key = storageKey + ".recovery";
  try {
    if (storage.getItem(key) !== null) return false;
    storage.setItem(key, raw);
    return true;
  } catch {
    return false;
  }
}

export function validateRecoveryPayload(raw, checks) {
  try {
    if (typeof raw !== "string" || raw.length === 0) {
      return { ok: false, error: "La copia de recuperación está vacía." };
    }
    const workspace = JSON.parse(raw);
    const validation = validateStoredWorkspace(workspace, checks);
    if (!validation.ok) return { ok: false, error: validation.error };
    return { ok: true, error: "", workspace };
  } catch {
    return { ok: false, error: "El archivo de recuperación no contiene JSON legible." };
  }
}

export function getRecoveryExport(raw) {
  return typeof raw === "string" ? raw : null;
}

export function getRecoverySyncMetadata(workspace) {
  return {
    syncCode: typeof workspace?.syncCode === "string" ? workspace.syncCode : "",
    cloudVersion: Number.isInteger(workspace?.cloudVersion) && workspace.cloudVersion >= 0 ? workspace.cloudVersion : 0,
    lastSyncedSnapshot: typeof workspace?.lastSyncedSnapshot === "string" ? workspace.lastSyncedSnapshot : ""
  };
}
