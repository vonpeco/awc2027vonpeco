import test from "node:test";
import assert from "node:assert/strict";
import { calculateChallengeStats } from "../src/stats.js";

const mission=(id,assignedAnimeIds,requirements=[],validationResults=[])=>({
  id,title:id,assignedAnimeIds,requirements,validationResults
});
const rule=(id,mode="automatic")=>({id,name:id,mode});
const activity=(id,type,missionId,at)=>({id,type,missionId,at});

test("counts unique assigned anime separately from total assignments",()=>{
  const missions=[mission("a",[1,2]),mission("b",[2,3])];
  const stats=calculateChallengeStats(missions,[]);
  assert.equal(stats.assignedUnique,3);
  assert.equal(stats.assignedTotal,4);
});
test("a mission is complete only when every nonempty requirement passed",()=>{
  const missions=[
    mission("complete",[1],[rule("a"),rule("b")],[{ruleId:"a",status:"passed"},{ruleId:"b",status:"passed"}]),
    mission("pending",[2],[rule("c")],[{ruleId:"c",status:"pending"}]),
    mission("empty",[3],[])
  ];
  const stats=calculateChallengeStats(missions,[]);
  assert.equal(stats.missionComplete,1);
  assert.equal(stats.missionInProgress,2);
});
test("needs_review is counted as pending and requirement modes are totaled",()=>{
  const missions=[mission("m",[1],[rule("a","automatic"),rule("b","manual"),rule("c","mixed")],[
    {ruleId:"a",status:"passed"},{ruleId:"b",status:"needs_review"},{ruleId:"c",status:"failed"}
  ])];
  const stats=calculateChallengeStats(missions,[]);
  assert.deepEqual([stats.passed,stats.pending,stats.failed],[1,1,1]);
  assert.deepEqual([stats.automatic,stats.manual,stats.mixed],[1,1,1]);
});
test("activity filters apply type, mission and inclusive date bounds",()=>{
  const items=[
    activity("1","assignment","m1","2026-01-01T12:00:00Z"),
    activity("2","validation","m1","2026-01-02T12:00:00Z"),
    activity("3","assignment","m2","2026-01-02T12:00:00Z"),
    activity("4","assignment","m1","2026-01-03T12:00:00Z")
  ];
  const stats=calculateChallengeStats([],items,{type:"assignment",missionId:"m1",from:"2026-01-01",to:"2026-01-02"});
  assert.deepEqual(stats.activity.map(item=>item.id),["1"]);
});
test("activity feed is capped at the latest 100 matching records",()=>{
  const items=Array.from({length:125},(_,i)=>activity(String(i),"assignment","m1","2026-01-01T00:00:00Z"));
  assert.equal(calculateChallengeStats([],items).activity.length,100);
});

test("counts cumulative objectives as mission completion",()=>{
  const goal={id:"goal",name:"Two anime",targetCount:2,unit:"anime"};
  const stats=calculateChallengeStats([{...mission("goal-mission",[1,2]),objectives:[goal]}],[],{availableEntries:[]});
  assert.equal(stats.missionComplete,1);
  assert.equal(stats.objectiveTotal,1);
  assert.equal(stats.objectiveComplete,1);
  assert.equal(stats.objectivePending,0);
});

test("keeps incomplete cumulative objectives in progress",()=>{
  const goal={id:"goal",name:"Two anime",targetCount:2,unit:"anime"};
  const stats=calculateChallengeStats([{...mission("goal-mission",[1]),objectives:[goal]}],[],{availableEntries:[]});
  assert.equal(stats.missionComplete,0);
  assert.equal(stats.missionInProgress,1);
  assert.equal(stats.objectivePending,1);
});
