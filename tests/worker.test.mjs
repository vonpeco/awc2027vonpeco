import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

function makeDB() {
  const rows=new Map();
  return {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              if(sql.startsWith("SELECT"))return rows.get(values[0])??null;
              if(sql.startsWith("INSERT")) {
                const [id,updated_at,iv,ciphertext]=values;
                if(rows.has(id))return null;
                const row={id,version:1,updated_at,iv,ciphertext};rows.set(id,row);return {version:1};
              }
              if(sql.startsWith("UPDATE")) {
                const [updated_at,iv,ciphertext,id,baseVersion]=values;
                const current=rows.get(id);
                if(!current||current.version!==baseVersion)return null;
                const row={...current,version:current.version+1,updated_at,iv,ciphertext};rows.set(id,row);return {version:row.version};
              }
              throw new Error("Unexpected SQL in test: "+sql);
            }
          };
        }
      };
    }
  };
}
const id="a".repeat(32);
const origin="https://vonpeco.github.io";
const encrypted={iv:"aWlpaWlpaWlpaWlp",ciphertext:"Y2lwaGVydGV4dA==",updatedAt:"2026-12-02T00:00:00.000Z"};

test("workspace GET returns an empty versioned workspace",async()=>{
  const response=await worker.fetch(new Request("https://worker.test/api/workspace?id="+id,{headers:{Origin:origin}}),{AWC_DB:makeDB()});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{version:0,record:null});
});

test("workspace PUT stores encrypted data and increments the version",async()=>{
  const db=makeDB();
  const response=await worker.fetch(new Request("https://worker.test/api/workspace?id="+id,{method:"PUT",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify({baseVersion:0,...encrypted})}),{AWC_DB:db});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{version:1,updatedAt:encrypted.updatedAt});
  const read=await worker.fetch(new Request("https://worker.test/api/workspace?id="+id),{AWC_DB:db});
  const body=await read.json();
  assert.equal(body.version,1);
  assert.equal(body.record.ciphertext,encrypted.ciphertext);
});

test("workspace PUT rejects stale versions with the current record",async()=>{
  const db=makeDB();
  const put=baseVersion=>worker.fetch(new Request("https://worker.test/api/workspace?id="+id,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({baseVersion,...encrypted})}),{AWC_DB:db});
  assert.equal((await put(0)).status,200);
  const stale=await put(0);
  assert.equal(stale.status,409);
  const body=await stale.json();
  assert.equal(body.version,1);
  assert.equal(body.conflict,true);
  assert.equal(body.record.ciphertext,encrypted.ciphertext);
});

test("workspace endpoint validates identifiers and D1 configuration",async()=>{
  const invalid=await worker.fetch(new Request("https://worker.test/api/workspace?id=bad"),{AWC_DB:makeDB()});
  assert.equal(invalid.status,400);
  const missing=await worker.fetch(new Request("https://worker.test/api/workspace?id="+id),{});
  assert.equal(missing.status,503);
});
