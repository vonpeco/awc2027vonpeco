import test from "node:test";
import assert from "node:assert/strict";
import { decideCloudSync } from "../src/syncPolicy.js";

const base={localVersion:0,localSnapshot:"local",lastSyncedSnapshot:"",localEmpty:true,hasRemoteRecord:true};
test("new workspace uploads when no remote version exists",()=>assert.equal(decideCloudSync({...base,remoteVersion:0}),"upload"));
test("empty device restores an existing remote workspace",()=>assert.equal(decideCloudSync({...base,remoteVersion:4}),"restore"));
test("unchanged device fast-forwards to a newer remote version",()=>assert.equal(decideCloudSync({...base,localVersion:3,remoteVersion:4,localEmpty:false,localSnapshot:"same",lastSyncedSnapshot:"same"}),"restore"));
test("local edits are never silently replaced by a newer remote version",()=>assert.equal(decideCloudSync({...base,localVersion:3,remoteVersion:4,localEmpty:false,localSnapshot:"edited",lastSyncedSnapshot:"before"}),"conflict"));
test("same version with unchanged content is already synchronized",()=>assert.equal(decideCloudSync({...base,localVersion:4,remoteVersion:4,localEmpty:false,localSnapshot:"same",lastSyncedSnapshot:"same"}),"already-synced"));
test("same version with local edits uploads using optimistic versioning",()=>assert.equal(decideCloudSync({...base,localVersion:4,remoteVersion:4,localEmpty:false,localSnapshot:"edited",lastSyncedSnapshot:"before"}),"upload"));
test("older remote version requires explicit conflict resolution",()=>assert.equal(decideCloudSync({...base,localVersion:5,remoteVersion:4,localEmpty:false,localSnapshot:"same",lastSyncedSnapshot:"same"}),"conflict"));
test("missing remote workspace is not silently recreated after prior sync",()=>assert.equal(decideCloudSync({...base,localVersion:5,remoteVersion:0,localEmpty:false}),"remote-missing"));
test("malformed versions fail closed",()=>assert.equal(decideCloudSync({...base,remoteVersion:-1}),"conflict"));
test("missing remote record fails closed",()=>assert.equal(decideCloudSync({...base,remoteVersion:2,hasRemoteRecord:false}),"conflict"));
