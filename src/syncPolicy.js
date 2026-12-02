export type CloudSyncDecision = "already-synced" | "upload" | "restore" | "conflict" | "remote-missing";
type CloudSyncState = { remoteVersion:number; localVersion:number; localSnapshot:string; lastSyncedSnapshot:string; localEmpty:boolean; hasRemoteRecord:boolean };

/** Chooses a sync action without ever discarding local changes silently. */
export function decideCloudSync(state:CloudSyncState):CloudSyncDecision {
  const {remoteVersion,localVersion,localSnapshot,lastSyncedSnapshot,localEmpty,hasRemoteRecord}=state;
  if(!Number.isInteger(remoteVersion)||remoteVersion<0||!Number.isInteger(localVersion)||localVersion<0) return "conflict";
  if(remoteVersion===0) return localVersion===0 ? "upload" : "remote-missing";
  if(!hasRemoteRecord) return "conflict";
  if(remoteVersion===localVersion) return localSnapshot===lastSyncedSnapshot ? "already-synced" : "upload";
  if(remoteVersion>localVersion) {
    if((localVersion===0&&localEmpty)||(localVersion>0&&localSnapshot===lastSyncedSnapshot)) return "restore";
    return "conflict";
  }
  return "conflict";
}
