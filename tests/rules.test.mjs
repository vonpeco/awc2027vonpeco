import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAutomaticRule, evaluateMixedRule } from "../src/rules.js";

const anime={node:{id:1,title:"Alpha: The Animation"},list_status:{status:"completed",score:8,num_episodes_watched:12,start_date:"2020-01-01",finish_date:"2020-02-01"}};
const rule=(logic)=>({id:"r1",name:"Test",mode:"automatic",logic});
const condition=(id,field,operator,value)=>({id,field,operator,value});
const group=(id,combinator,...conditions)=>({id,combinator,conditions});

test("automatic validation evaluates nested AND and OR groups",()=>{
  const logic=group("root","AND",
    condition("title","title","contains","alpha"),
    group("choice","OR",condition("score","malScore","greater_than",9),condition("episodes","episodesWatched","greater_than",10))
  );
  assert.equal(evaluateAutomaticRule(rule(logic),[1],[anime],{}).status,"passed");
});

test("automatic validation fails when a known condition is false",()=>{
  const logic=group("root","AND",condition("title","title","contains","alpha"),condition("status","malStatus","equals","watching"));
  assert.equal(evaluateAutomaticRule(rule(logic),[1],[anime],{}).status,"failed");
});

test("missing MAL values remain pending instead of being treated as failures",()=>{
  const unrated={node:{id:2,title:"Beta"},list_status:{status:"completed",score:0}};
  const logic=group("root","AND",condition("score","malScore","greater_than",7));
  assert.equal(evaluateAutomaticRule(rule(logic),[2],[unrated],{}).status,"pending");
});

test("date rules use edited dates when present",()=>{
  const logic=group("root","AND",condition("start","startDate","after","2024-01-01"));
  assert.equal(evaluateAutomaticRule(rule(logic),[1],[anime],{1:{startDateEdited:"2025-03-01"}}).status,"passed");
  assert.equal(evaluateAutomaticRule(rule(logic),[1],[anime],{}).status,"failed");
});

test("mixed validation remains pending until manual confirmation is checked",()=>{
  const logic=group("root","AND",condition("title","title","contains","alpha"));
  const mixed={...rule(logic),mode:"mixed"};
  assert.equal(evaluateMixedRule(mixed,[1],undefined,[anime],{}).status,"pending");
  assert.equal(evaluateMixedRule(mixed,[1],{ruleId:"r1",status:"pending",manualConfirmed:true},[anime],{}).status,"passed");
});

test("mixed validation cannot pass while its automatic part fails",()=>{
  const logic=group("root","AND",condition("status","malStatus","equals","watching"));
  const mixed={...rule(logic),mode:"mixed"};
  assert.equal(evaluateMixedRule(mixed,[1],{ruleId:"r1",status:"passed",manualConfirmed:true},[anime],{}).status,"failed");
});

import { isValidRuleNumericValue } from "../src/rules.js";
test("numeric rule inputs accept valid IDs and nonnegative numeric thresholds",()=>{
  assert.equal(isValidRuleNumericValue("malId","5114"),true);
  assert.equal(isValidRuleNumericValue("malScore","8"),true);
  assert.equal(isValidRuleNumericValue("episodesWatched","0"),true);
});
test("numeric rule inputs reject malformed IDs, negatives and nonnumeric thresholds",()=>{
  for(const value of ["","abc","-1","5.5","\\d"])assert.equal(isValidRuleNumericValue("malId",value),false);
  assert.equal(isValidRuleNumericValue("malScore","-0.1"),false);
  assert.equal(isValidRuleNumericValue("episodesWatched","many"),false);
});


test("automatic rules cover every supported field with its native value type",()=>{
  const cases=[
    ["title","contains","alpha"],
    ["malId","equals","1"],
    ["malStatus","equals","completed"],
    ["malScore","greater_than","7"],
    ["episodesWatched","greater_than","10"],
    ["startDate","after","2019-12-31"],
    ["finishDate","before","2020-03-01"]
  ];
  for(const [field,operator,value] of cases){
    const logic=group("root","AND",condition("c",field,operator,value));
    assert.equal(evaluateAutomaticRule(rule(logic),[1],[anime],{}).status,"passed",field+" "+operator);
  }
});

test("automatic rules cover equality, inequality, text search and numeric comparisons",()=>{
  const cases=[
    ["title","equals","Alpha: The Animation",true],
    ["title","not_equals","Beta",true],
    ["title","contains","animation",true],
    ["malStatus","not_equals","watching",true],
    ["malId","greater_than","0",true],
    ["malId","less_than","2",true],
    ["malScore","less_than","9",true],
    ["episodesWatched","equals","12",true]
  ];
  for(const [field,operator,value,expected] of cases){
    const logic=group("root","AND",condition("c",field,operator,value));
    assert.equal(evaluateAutomaticRule(rule(logic),[1],[anime],{}).status,expected?"passed":"failed",field+" "+operator);
  }
});

test("presence checks work for MAL metadata and edited date overrides",()=>{
  const cases=[
    ["title",anime,{}],
    ["malScore",anime,{}],
    ["episodesWatched",anime,{}],
    ["startDate",anime,{}],
    ["finishDate",anime,{}],
    ["startDate",{node:{id:2,title:"No dates"},list_status:{}},{2:{startDateEdited:"2025-01-01"}}]
  ];
  for(const [field,entry,dateData] of cases){
    const logic=group("root","AND",condition("c",field,"is_present",""));
    assert.equal(evaluateAutomaticRule(rule(logic),[entry.node.id],[entry],dateData).status,"passed",field);
  }
  const absent=group("root","AND",condition("c","malScore","is_present",""));
  assert.equal(evaluateAutomaticRule(rule(absent),[2],[{node:{id:2,title:"Unrated"},list_status:{score:0}}],{}).status,"failed");
});

test("unknown data stays pending when no assigned anime can be evaluated",()=>{
  const logic=group("root","AND",condition("c","title","contains","alpha"));
  assert.equal(evaluateAutomaticRule(rule(logic),[999],[],{}).status,"pending");
  assert.equal(evaluateAutomaticRule(rule(logic),[999,1],[1].map(()=>anime),{}).status,"passed");
});

test("date operators compare ISO dates chronologically",()=>{
  const after=group("root","AND",condition("c","finishDate","after","2020-01-31"));
  const before=group("root","AND",condition("c","startDate","before","2020-01-02"));
  assert.equal(evaluateAutomaticRule(rule(after),[1],[anime],{}).status,"passed");
  assert.equal(evaluateAutomaticRule(rule(before),[1],[anime],{}).status,"passed");
});
