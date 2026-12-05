import test from "node:test";
import assert from "node:assert/strict";
import { createRuleTemplateSnapshot, hasLinkedTemplateDrift } from "../src/templates.js";

const linked={id:"mission-rule",name:"Find a title",mode:"automatic",templateId:"template-1",logic:{id:"root-a",combinator:"AND",conditions:[{id:"condition-a",field:"title",operator:"contains",value:"gundam"}]}};
const template={id:"template-rule",name:"Find a title",mode:"automatic",logic:{id:"root-b",combinator:"AND",conditions:[{id:"condition-b",field:"title",operator:"contains",value:"gundam"}]}};

test("linked rules with equivalent nested logic stay linked despite per-instance IDs",()=>{
  assert.equal(hasLinkedTemplateDrift(linked,{rule:template}),false);
});

test("editing a linked rule is detected as drift and can be detached",()=>{
  const edited={...linked,logic:{...linked.logic,conditions:[{...linked.logic.conditions[0],value:"zeta"}]}};
  assert.equal(hasLinkedTemplateDrift(edited,{rule:template}),true);
});

test("missing templates are treated as drift rather than silently retaining a broken link",()=>{
  assert.equal(hasLinkedTemplateDrift(linked,undefined),true);
});

test("copied template snapshots do not retain a link to their source template",()=>{
  const copy=createRuleTemplateSnapshot(linked);
  assert.equal(copy.templateId,undefined);
  assert.equal(copy.id,linked.id);
  assert.notEqual(copy.logic,linked.logic);
  assert.deepEqual(linked.templateId,"template-1");
});

test("linked rules ignore object key ordering when checking for drift",()=>{
  const reordered={
    templateId:"template-1",
    mode:"automatic",
    name:"Find a title",
    id:"mission-rule",
    logic:{
      conditions:[{value:"gundam",operator:"contains",field:"title",id:"condition-a"}],
      combinator:"AND",
      id:"root-a"
    }
  };
  assert.equal(hasLinkedTemplateDrift(reordered,{rule:template}),false);
});

test("linked rules still detect changes in condition order and values",()=>{
  const changed={...linked,logic:{...linked.logic,conditions:[{...linked.logic.conditions[0],value:"macross"}]}};
  assert.equal(hasLinkedTemplateDrift(changed,{rule:template}),true);
});
