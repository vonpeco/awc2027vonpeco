import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import {
  createSyncCode, parseSyncCode, encryptWorkspace, decryptWorkspace,
  hashWorkspaceSnapshot, deriveWorkspaceAuthKey, signWorkspaceUpdate
} from "../src/cloudSync.js";

globalThis.crypto ??= webcrypto;
globalThis.btoa ??= value=>Buffer.from(value,"binary").toString("base64");
globalThis.atob ??= value=>Buffer.from(value,"base64").toString("binary");

test("sync codes contain a random workspace ID and a private key",()=>{
  const code=createSyncCode();
  const parsed=parseSyncCode(code);
  assert.match(parsed.id,/^[a-f0-9]{32}$/);
  assert.match(parsed.secret,/^[a-f0-9]{64}$/);
  assert.equal(parseSyncCode("invalid"),null);
});

test("AES-GCM workspace encryption round-trips and rejects a wrong key",async()=>{
  const secret="a".repeat(64);
  const payload={missions:[{id:"mission-1"}],categories:[],dateOverrides:{}};
  const encrypted=await encryptWorkspace(payload,secret);
  assert.deepEqual(await decryptWorkspace(encrypted,secret),payload);
  await assert.rejects(()=>decryptWorkspace(encrypted,"b".repeat(64)));
});

test("workspace snapshots are stable hashes and update signatures are key-bound",async()=>{
  const secret="c".repeat(64);
  const authKey=await deriveWorkspaceAuthKey(secret);
  assert.equal(authKey,await deriveWorkspaceAuthKey(secret));
  assert.notEqual(authKey,await deriveWorkspaceAuthKey("d".repeat(64)));
  const record={iv:"aWlpaWlpaWlpaWlp",ciphertext:"Y2lwaGVydGV4dA==",updatedAt:"2026-12-02T00:00:00.000Z"};
  const signature=await signWorkspaceUpdate(authKey,1,record);
  assert.match(signature,/^[a-f0-9]{64}$/);
  assert.notEqual(signature,await signWorkspaceUpdate(authKey,2,record));
  assert.equal(await hashWorkspaceSnapshot("workspace"),await hashWorkspaceSnapshot("workspace"));
  assert.notEqual(await hashWorkspaceSnapshot("workspace"),await hashWorkspaceSnapshot("other"));
});
