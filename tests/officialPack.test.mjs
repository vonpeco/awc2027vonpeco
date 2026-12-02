import test from "node:test";
import assert from "node:assert/strict";
import { validateOfficialPack } from "../src/officialPack.js";

const checks={
  isValidationRule:r=>!!r&&typeof r.id==="string"&&typeof r.name==="string"&&["manual","automatic","mixed"].includes(r.mode)&&(r.mode==="manual"||!!r.logic||!!r.condition)&&(r.templateId===undefined||typeof r.templateId==="string"),
  isRuleCondition:c=>!!c&&typeof c.id==="string"&&typeof c.field==="string"&&["equals","not_equals","contains","greater_than","less_than","after","before","is_present"].includes(c.operator),
  isRuleGroup:g=>!!g&&typeof g.id==="string"&&["AND","OR"].includes(g.combinator)&&Array.isArray(g.conditions)&&g.conditions.every(x=>Array.isArray(x.conditions)?checks.isRuleGroup(x):checks.isRuleCondition(x))
};
const pack=()=>({format:"awc2027-official-pack",version:1,categories:[{id:"official-a",name:"Category A"}],missions:[{id:"mission-a",categoryId:"official-a",title:"Mission A",requirements:[{id:"rule-a",name:"Rule A",mode:"automatic",logic:{id:"g",combinator:"AND",conditions:[{id:"c",field:"title",operator:"contains",value:"alpha"}]}}]}]});
test("accepts a well-formed official pack",()=>assert.equal(validateOfficialPack(pack(),checks).ok,true));
test("rejects duplicate IDs, missing category references and malformed rules",()=>{
  const a=pack();a.categories.push({...a.categories[0]});assert.equal(validateOfficialPack(a,checks).ok,false);
  const b=pack();b.missions[0].categoryId="missing";assert.equal(validateOfficialPack(b,checks).ok,false);
  const c=pack();c.missions[0].requirements[0].logic.conditions[0].field="unknown";assert.equal(validateOfficialPack(c,checks).ok,false);
});
test("does not allow official pack IDs to overwrite personal categories or missions",()=>{
  const a=pack();assert.equal(validateOfficialPack(a,checks,[{id:"official-a",kind:"custom"}],[]).ok,false);
  const b=pack();assert.equal(validateOfficialPack(b,checks,[],[{id:"mission-a",isOfficial:false}]).ok,false);
});
test("rejects imported personal assignments and links to local templates",()=>{
  const a=pack();a.missions[0].assignedAnimeIds=[5114];assert.equal(validateOfficialPack(a,checks).ok,false);
  const b=pack();b.missions[0].requirements[0].templateId="local-template";assert.equal(validateOfficialPack(b,checks).ok,false);
});

test("rejects field/operator mismatches and invalid numeric or date values",()=>{
  const a=pack();a.missions[0].requirements[0].logic.conditions[0].operator="after";assert.equal(validateOfficialPack(a,checks).ok,false);
  const b=pack();b.missions[0].requirements[0].logic.conditions[0].field="malId";b.missions[0].requirements[0].logic.conditions[0].operator="greater_than";b.missions[0].requirements[0].logic.conditions[0].value="abc";assert.equal(validateOfficialPack(b,checks).ok,false);
  const c=pack();c.missions[0].requirements[0].logic.conditions[0].field="startDate";c.missions[0].requirements[0].logic.conditions[0].operator="after";c.missions[0].requirements[0].logic.conditions[0].value="not-a-date";assert.equal(validateOfficialPack(c,checks).ok,false);
});

test("accepts valid MAL ID and ISO date conditions",()=>{
  const a=pack();
  a.missions[0].requirements[0].logic.conditions[0]={id:"c",field:"malId",operator:"greater_than",value:5114};
  assert.equal(validateOfficialPack(a,checks).ok,true);
  const b=pack();
  b.missions[0].requirements[0].logic.conditions[0]={id:"c",field:"startDate",operator:"after",value:"2025-01-31"};
  assert.equal(validateOfficialPack(b,checks).ok,true);
});
