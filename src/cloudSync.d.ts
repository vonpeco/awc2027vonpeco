export type EncryptedWorkspace = { iv:string; ciphertext:string; updatedAt:string };
export type CloudWorkspaceRecord = EncryptedWorkspace & { version:number };
export function createSyncCode():string;
export function parseSyncCode(value:string):{id:string;secret:string}|null;
export function encryptWorkspace(payload:unknown,secret:string):Promise<EncryptedWorkspace>;
export function decryptWorkspace(record:CloudWorkspaceRecord,secret:string):Promise<unknown>;
export function hashWorkspaceSnapshot(snapshot:string):Promise<string>;
export function deriveWorkspaceAuthKey(secret:string):Promise<string>;
export function signWorkspaceUpdate(authKey:string,baseVersion:number,record:EncryptedWorkspace):Promise<string>;
