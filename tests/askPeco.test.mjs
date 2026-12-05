import test from "node:test";
import assert from "node:assert/strict";
import worker from "../cloudflare/worker-production.js";
const origin="https://vonpeco.github.io";
const url="https://example.com/api/ask?slug=vonpeco-challenges";
function env(accepting=0){return {AWC_DB:{prepare(sql){return {bind(){return {async first(){if(sql.includes("JOIN awc_workspaces"))return {workspace_id:"owner",auth_key:"a".repeat(64)};if(sql.includes("SELECT accepting"))return {accepting};throw Error("Unexpected query "+sql)},async all(){assert.match(sql,/status='answered'/);return {results:[{id:"public",question:"Hello",answer:"Hi"}]}}}}}}}}}
function post(body){return new Request(url,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify(body)})}
test("public endpoint selects answered questions only",async()=>{const r=await worker.fetch(new Request(url),env());assert.equal(r.status,200);assert.deepEqual((await r.json()).questions.map(q=>q.id),["public"])});
test("closed inbox rejects submissions",async()=>{assert.equal((await worker.fetch(post({action:"submit",question:"Hello"}),env())).status,403)});
test("unsigned inbox and moderation rejected",async()=>{for(const action of ["inbox","moderate","settings"]){assert.equal((await worker.fetch(post({action,data:{},updatedAt:new Date().toISOString(),auth:"0".repeat(64)}),env())).status,403)}});
test("honeypot and oversized questions rejected",async()=>{for(const body of [{question:"Hello",website:"spam"},{question:"a".repeat(1001)}])assert.equal((await worker.fetch(post({action:"submit",...body}),env(1))).status,400)});
