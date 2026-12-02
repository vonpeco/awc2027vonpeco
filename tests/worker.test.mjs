import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

function makeKV() {
  const data=new Map();
  return {
    async get(key){return data.get(key)??null;},
    async put(key,value){data.set(key,value);}
  };
}
const id="a".repeat(32);
const origin="https://vonpeco.github.io";

test("workspace GET returns an empty versioned workspace",async()=>{
  const response=await worker.fetch(new Request("https://worker.test/api/workspace?id="+id,{headers:{Origin:origin}}),{AWC_WORKSPACES:makeKV()});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{version:0,record:null});
});

test("workspace PUT stores encrypted data and increments the version",async()=>{
  const kv=makeKV();
  const response=await worker.fetch(new Request("https://worker.test/api/workspace?id="+id,{method:"PUT",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify({baseVersion:0,iv:"aWlpaWlpaWlpaWlp",ciphertext:"Y2lwaGVydGV4dA==",updatedAt:"2026-12-02T00:00:00.000Z"})}),{AWC_WORKSPACES:kv});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{version:1,updatedAt:"2026-12-02T00:00:00.000Z"});
  const read=await worker.fetch(new Request("https://worker.test/api/workspace?id="+id),{AWC_WORKSPACES:kv});
  const body=await read.json();
  assert.equal(body.version,1);
  assert.equal(body.record.ciphertext,"Y2lwaGVydGV4dA==");
});

test("workspace PUT rejects stale versions with the current record",async()=>{
  const kv=makeKV();
  const put=(baseVersion)=>worker.fetch(new Request("https://worker.test/api/workspace?id="+id,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({baseVersion,iv:"aWlpaWlpaWlpaWlp",ciphertext:"Y2lwaGVydGV4dA==",updatedAt:"2026-12-02T00:00:00.000Z"})}),{AWC_WORKSPACES:kv});
  assert.equal((await put(0)).status,200);
  const stale=await put(0);
  assert.equal(stale.status,409);
  const body=await stale.json();
  assert.equal(body.version,1);
  assert.equal(body.conflict,true);
});

test("workspace endpoint validates identifiers and KV configuration",async()=>{
  const invalid=await worker.fetch(new Request("https://worker.test/api/workspace?id=bad"),{AWC_WORKSPACES:makeKV()});
  assert.equal(invalid.status,400);
  const missing=await worker.fetch(new Request("https://worker.test/api/workspace?id="+id),{});
  assert.equal(missing.status,503);
});
