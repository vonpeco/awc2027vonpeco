import test from "node:test";
import assert from "node:assert/strict";
import { preserveRecoveryCopy, validateRecoveryPayload, getRecoveryExport } from "../src/recovery.js";

const checks = {
  isCategory: value => value && typeof value.id === "string" && typeof value.name === "string",
  isMission: value => value && typeof value.id === "string" && typeof value.categoryId === "string" && typeof value.title === "string" && typeof value.description === "string" && Array.isArray(value.requirements) && Array.isArray(value.assignedAnimeIds) && typeof value.status === "string",
  isEntry: value => value && value.node && Number.isInteger(value.node.id) && typeof value.node.title === "string",
  isRuleTemplate: value => value && typeof value.id === "string" && typeof value.name === "string" && value.rule && typeof value.createdAt === "string",
  isActivityEntry: value => value && typeof value.id === "string" && typeof value.type === "string" && typeof value.title === "string" && typeof value.detail === "string" && typeof value.at === "string",
  isDateOverride: value => value && typeof value === "object",
  isCommandProfile: value => value && typeof value.id === "string" && typeof value.name === "string",
  isQuickCommand: value => value && typeof value.id === "string" && typeof value.name === "string" && typeof value.action === "string" && typeof value.scope === "string",
  sections: ["Dashboard","Config","Challenges","Stats","Import","Settings"].map(name => ({name}))
};
function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return { values, getItem(key) { return values.has(key) ? values.get(key) : null; }, setItem(key,value) { values.set(key,String(value)); } };
}
const validWorkspace = () => ({
  categories:[{id:"c1",name:"Category",kind:"custom",order:0}],
  missions:[{id:"m1",categoryId:"c1",title:"Mission",description:"",requirements:[],assignedAnimeIds:[],status:"unassigned"}],
  externalEntries:[],cachedEntries:[],ruleTemplates:[],activityLog:[],dateOverrides:{},
  profiles:[{id:"general",name:"General"}],activeProfileId:"general",commands:[]
});

test("preserves the first raw recovery copy and never overwrites it", () => {
  const store=storage();
  assert.equal(preserveRecoveryCopy(store,"awc","{damaged first}"),true);
  assert.equal(preserveRecoveryCopy(store,"awc","{later damaged}"),false);
  assert.equal(store.getItem("awc.recovery"),"{damaged first}");
});
test("recovery copy remains unchanged when validation runs", () => {
  const raw=JSON.stringify(validWorkspace());
  const store=storage({"awc.recovery":raw});
  assert.equal(validateRecoveryPayload(store.getItem("awc.recovery"),checks).ok,true);
  assert.equal(store.getItem("awc.recovery"),raw);
});
test("rejects malformed JSON and invalid workspace without mutating source", () => {
  assert.equal(validateRecoveryPayload("{broken",checks).ok,false);
  const invalid=JSON.stringify({...validWorkspace(),missions:[{id:"bad"}]});
  assert.equal(validateRecoveryPayload(invalid,checks).ok,false);
  assert.equal(getRecoveryExport(invalid),invalid);
});
test("recovery export returns the exact original raw content", () => {
  const raw=' { "legacy": true, "keep": [1, 2] } ';
  assert.equal(getRecoveryExport(raw),raw);
  assert.equal(getRecoveryExport(null),null);
});

import { getRecoverySyncMetadata } from "../src/recovery.js";
test("recovery metadata preserves valid cloud-sync state",()=>{
  const metadata={syncCode:"a".repeat(32)+"."+"b".repeat(64),cloudVersion:7,lastSyncedSnapshot:"snapshot-hash"};
  assert.deepEqual(getRecoverySyncMetadata(metadata),metadata);
});
test("recovery metadata safely defaults absent or invalid optional values",()=>{
  assert.deepEqual(getRecoverySyncMetadata({syncCode:7,cloudVersion:-1,lastSyncedSnapshot:null}),{
    syncCode:"",cloudVersion:0,lastSyncedSnapshot:""
  });
});
