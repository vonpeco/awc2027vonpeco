import test from "node:test";
import assert from "node:assert/strict";
import { parseCriteriaText, createCriteriaPack, mergeCriteriaPack, classifyCriterionValidation } from "../src/criteriaPacks.js";

test("pasted official criteria are preserved verbatim and default to manual validation", () => {
  const source = "1. Watch an anime released in 1994\n- Watch a movie\n\nWatch an OVA";
  const pack = parseCriteriaText(source, { title: "90s Decade", challengeId: "90s-decade" });
  assert.equal(pack.originalText, source);
  assert.equal(pack.criteria.length, 3);
  assert.equal(pack.criteria[0].title, "Watch an anime released in 1994");
  assert.equal(pack.criteria[0].validationMode, "manual");
  assert.equal(pack.criteria[0].automaticRule, null);
  assert.deepEqual(pack.criteria[0].difficulty, ["easy", "medium", "hard"]);
});

test("criterion packs reject missing titles and duplicate criterion IDs", () => {
  assert.throws(() => createCriteriaPack({ title: "Pack", criteria: [{ title: "" }] }), /texto o título/);
  assert.throws(() => createCriteriaPack({ title: "Pack", criteria: [{ id: "same", title: "A" }, { id: "same", title: "B" }] }), /duplicado/);
});

test("re-import keeps matching progress and retires removed criteria", () => {
  const oldPack = createCriteriaPack({
    id: "pack", title: "90s", createdAt: "2026-01-01",
    criteria: [
      { id: "a", title: "Old wording", status: "completed", assignedAnimeIds: [1], notes: "checked", evidenceIds: ["ev1"] },
      { id: "b", title: "Removed criterion", status: "in_progress", assignedAnimeIds: [2] }
    ]
  });
  const incoming = createCriteriaPack({
    title: "90s updated", originalText: "New source",
    criteria: [{ id: "a", title: "Updated official wording" }, { id: "c", title: "New criterion" }]
  });
  const merged = mergeCriteriaPack(oldPack, incoming);
  assert.equal(merged.id, "pack");
  assert.equal(merged.criteria[0].title, "Updated official wording");
  assert.equal(merged.criteria[0].status, "completed");
  assert.deepEqual(merged.criteria[0].assignedAnimeIds, [1]);
  assert.equal(merged.criteria[0].notes, "checked");
  assert.equal(merged.criteria[1].status, "not_started");
  assert.equal(merged.criteria[2].id, "b");
  assert.equal(merged.criteria[2].retired, true);
});

test("criterion validation results survive normalization and re-import", () => {
  const result = { ruleId: "criterion-a", status: "passed", message: "All metadata matched", checkedAt: "2026-12-04T00:00:00.000Z" };
  const oldPack = createCriteriaPack({
    id: "validated-pack",
    title: "90s",
    criteria: [{ id: "criterion-a", title: "Released in 1994", validationMode: "automatic",
      automaticRule: { id: "rule-a", combinator: "AND", conditions: [{ id: "condition-a", field: "animeYear", operator: "equals", value: "1994" }] },
      assignedAnimeIds: [30], status: "completed", validationMode: "automatic", difficulty: ["hard"], validationResult: result }]
  });
  assert.deepEqual(oldPack.criteria[0].validationResult, result);
  const incoming = createCriteriaPack({ title: "90s updated", criteria: [{ id: "criterion-a", title: "Released in 1994, updated wording" }] });
  const merged = mergeCriteriaPack(oldPack, incoming);
  assert.deepEqual(merged.criteria[0].validationResult, result);
  assert.deepEqual(merged.criteria[0].assignedAnimeIds, [30]);
  assert.equal(merged.criteria[0].validationMode, "automatic");
  assert.deepEqual(merged.criteria[0].difficulty, ["hard"]);
});

test("automatic validation requires an explicit rule", () => {
  assert.throws(() => classifyCriterionValidation("automatic", null), /necesita una regla/);
  assert.deepEqual(classifyCriterionValidation("manual", null), { validationMode: "manual", automaticRule: null });
  assert.equal(classifyCriterionValidation("mixed", { id: "r" }).validationMode, "mixed");
});


test("re-import preserves progress when criterion wording changes in place", () => {
  const oldPack = createCriteriaPack({
    id: "stable-pack", title: "90s",
    criteria: [{ id: "criterion-01-old-slug", order: 0, sourceText: "Old official wording", title: "Old official wording",
      status: "completed", assignedAnimeIds: [5114], notes: "already watched", evidenceIds: ["proof"] }]
  });
  const incoming = parseCriteriaText("Updated official wording", { title: "90s" });
  const merged = mergeCriteriaPack(oldPack, incoming);
  assert.equal(merged.criteria[0].title, "Updated official wording");
  assert.equal(merged.criteria[0].status, "completed");
  assert.deepEqual(merged.criteria[0].assignedAnimeIds, [5114]);
  assert.equal(merged.criteria[0].notes, "already watched");
});

test("candidate IDs survive pack updates without becoming assignments", () => {
  const old = createCriteriaPack({
    title: "90s", criteria: [{ id: "a", title: "TV", assignedAnimeIds: [1], candidateAnimeIds: [2, 1, 2, -1, 3] }]
  });
  const updated = createCriteriaPack({ title: "90s", criteria: [{ id: "a", title: "Series de TV" }] });
  const [criterion] = mergeCriteriaPack(old, updated).criteria;
  assert.deepEqual(criterion.candidateAnimeIds, [2, 3]);
  assert.deepEqual(criterion.assignedAnimeIds, [1]);
  assert.equal(criterion.status, "not_started");
});
