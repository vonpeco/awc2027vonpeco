import test from "node:test";
import assert from "node:assert/strict";
import { validateBackup, validateStoredWorkspace } from "../src/backup.js";

const checks = {
  isCategory: x => !!x && typeof x.id === "string" && typeof x.name === "string",
  isMission: x => !!x && typeof x.id === "string" && typeof x.categoryId === "string" &&
    Array.isArray(x.requirements) && x.requirements.every(r => r && typeof r.id === "string"),
  isEntry: x => !!x && !!x.node && Number.isInteger(x.node.id) && typeof x.node.title === "string",
  isRuleTemplate: x => !!x && typeof x.id === "string",
  isActivityEntry: x => !!x && typeof x.id === "string",
  isDateOverride: x => !!x && typeof x === "object",
  isCommandProfile: x => !!x && typeof x.id === "string" && typeof x.name === "string",
  isQuickCommand: x => !!x && typeof x.id === "string" && typeof x.name === "string" &&
    ["navigate", "sync", "cloud-sync", "new-mission", "new-category", "backup", "copy-text"].includes(x.action) &&
    ["global", "profile"].includes(x.scope) && typeof x.favorite === "boolean",
  sections: [{name:"Dashboard"}, {name:"Challenges"}]
};
const valid = () => ({
  format:"awc2027-backup", version:1, categories:[{id:"c1",name:"Category"}],
  missions:[{id:"m1",categoryId:"c1",requirements:[{id:"r1"}]}], externalEntries:[],
  cachedEntries:[], ruleTemplates:[], activityLog:[], dateOverrides:{},
  profiles:[{id:"general",name:"General"}], activeProfileId:"general",
  commands:[{id:"cmd1",name:"Home",action:"navigate",target:"Dashboard",scope:"global",favorite:true}]
});

test("accepts a structurally valid complete backup", () => {
  assert.deepEqual(validateBackup(valid(), checks), {ok:true,error:""});
});
test("rejects a backup with an unknown category reference", () => {
  const data=valid(); data.missions[0].categoryId="missing";
  assert.equal(validateBackup(data,checks).ok,false);
});
test("rejects duplicate mission and requirement IDs", () => {
  const data=valid(); data.missions.push({...data.missions[0]});
  assert.equal(validateBackup(data,checks).ok,false);
  const other=valid(); other.missions[0].requirements.push({id:"r1"});
  assert.equal(validateBackup(other,checks).ok,false);
});
test("rejects rules linked to missing templates", () => {
  const data=valid(); data.missions[0].requirements[0].templateId="missing";
  assert.match(validateBackup(data,checks).error,/plantillas/);
});
test("rejects invalid date keys and malformed cached anime", () => {
  const data=valid(); data.dateOverrides={"abc":{}};
  assert.equal(validateBackup(data,checks).ok,false);
  const other=valid(); other.cachedEntries=[{node:{id:"bad",title:"X"}}];
  assert.equal(validateBackup(other,checks).ok,false);
});
test("rejects command references to missing profiles or invalid destinations", () => {
  const data=valid(); data.commands[0].target="Missing";
  assert.equal(validateBackup(data,checks).ok,false);
  const other=valid(); other.commands[0].scope="profile"; other.commands[0].profileId="missing";
  assert.equal(validateBackup(other,checks).ok,false);
});
test("does not mutate the supplied backup while validating", () => {
  const data=valid(); const before=JSON.stringify(data);
  validateBackup(data,checks);
  assert.equal(JSON.stringify(data),before);
});

const stored = () => {
  const data=valid(); const {format,version,exportedAt,username,...workspace}=data;
  return workspace;
};
test("accepts a valid locally stored workspace", () => {
  assert.equal(validateStoredWorkspace(stored(),checks).ok,true);
});
test("rejects corrupted local data without mutating it", () => {
  const data=stored(); data.missions[0].categoryId="missing";
  const before=JSON.stringify(data);
  assert.equal(validateStoredWorkspace(data,checks).ok,false);
  assert.equal(JSON.stringify(data),before);
});
test("rejects malformed stored collections and invalid sync metadata", () => {
  const data=stored(); data.cachedEntries="not-an-array";
  assert.equal(validateStoredWorkspace(data,checks).ok,false);
  const other=stored(); other.cloudVersion=-1;
  assert.equal(validateStoredWorkspace(other,checks).ok,false);
});
