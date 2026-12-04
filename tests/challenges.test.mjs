import test from "node:test";
import assert from "node:assert/strict";
import { archiveChallenge, createChallengeRecord, migrateWorkspaceChallenges, restoreChallenge } from "../src/challenges.js";

test("migrates a legacy workspace without changing mission data", () => {
  const mission = { id: "m1", categoryId: "c1", title: "Test", assignedAnimeIds: [5114], requirements: [{ id: "r1", mode: "manual" }], validationResults: [{ ruleId: "r1", status: "passed" }] };
  const category = { id: "c1", name: "Movies", kind: "custom", order: 0 };
  const migrated = migrateWorkspaceChallenges({ categories: [category], missions: [mission], activityLog: [{ id: "a1", type: "mission", title: "Created", detail: "Test", at: "2026-01-01T00:00:00.000Z" }] });
  assert.equal(migrated.challenges.length, 2);
  assert.equal(migrated.activeChallengeId, "awc-2027");
  assert.equal(migrated.categories[0].challengeId, "awc-2027");
  assert.equal(migrated.missions[0].challengeId, "awc-2027");
  assert.deepEqual({ ...migrated.missions[0], challengeId: undefined }, { ...mission, challengeId: undefined });
  assert.equal(migrated.challenges.find(item => item.id === "90s-decade").kind, "permanent");
  assert.equal(migrated.activityLog[0].challengeId, "awc-2027");
});

test("keeps existing multi-challenge ownership and active selection", () => {
  const workspace = migrateWorkspaceChallenges({
    challenges: [{ id: "x", name: "X", kind: "permanent", status: "active" }, { id: "y", name: "Y", kind: "annual", year: 2025, status: "archived" }],
    activeChallengeId: "x",
    categories: [{ id: "c1", name: "C", challengeId: "y" }],
    missions: [{ id: "m1", categoryId: "c1", challengeId: "y" }]
  });
  assert.equal(workspace.challenges.length, 2);
  assert.equal(workspace.activeChallengeId, "x");
  assert.equal(workspace.missions[0].challengeId, "y");
});

test("creates, archives and restores a challenge", () => {
  const created = createChallengeRecord({ name: "Test", kind: "annual", year: 2028 }, "2026-12-04T00:00:00.000Z");
  assert.equal(created.name, "Test");
  assert.equal(created.year, 2028);
  const archived = archiveChallenge([created], created.id, "completed", "2028-12-31T00:00:00.000Z");
  assert.equal(archived[0].status, "completed");
  assert.equal(restoreChallenge(archived, created.id)[0].status, "active");
  assert.throws(() => createChallengeRecord({ name: "Bad", kind: "annual" }), /año válido/);
});
