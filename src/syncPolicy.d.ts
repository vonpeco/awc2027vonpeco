export type CloudSyncDecision = "already-synced" | "upload" | "restore" | "conflict" | "remote-missing";
type CloudSyncState = { remoteVersion:number; localVersion:number; localSnapshot:string; lastSyncedSnapshot:string; localEmpty:boolean; hasRemoteRecord:boolean };
export function decideCloudSync(state:CloudSyncState):CloudSyncDecision;
