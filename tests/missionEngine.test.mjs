import test from "node:test";
import assert from "node:assert/strict";
import { calculateMissionProgress, calculateObjectiveProgress, checkAnimeReuse } from "../src/missionEngine.js";

const entries = [
  { node: { id: 1, title: "Movie A" }, list_status: { status: "completed", num_episodes_watched: 1 } },
  { node: { id: 2, title: "OVA B" }, list_status: { status: "completed", num_episodes_watched: 4 } },
  { node: { id: 3, title: "Series C" }, list_status: { status: "watching", num_episodes_watched: 6 } }
];
const mission = { id: "m1", categoryId: "easy", assignedAnimeIds: [1, 2, 3] };

test("cumulative anime objectives count unique assigned anime", () => {
  const result = calculateObjectiveProgress({ id: "o1", targetCount: 2, unit: "anime" }, mission, entries);
  assert.equal(result.currentCount, 3);
  assert.equal(result.completed, true);
  assert.equal(result.percent, 100);
});

test("simple anime-count objectives include manually assigned anime without a cached MAL entry", () => { const result = calculateObjectiveProgress({ id: "o1", targetCount: 2, unit: "anime" }, { ...mission, assignedAnimeIds: [1, 404] }, entries); assert.equal(result.currentCount, 2); assert.deepEqual(result.unknownAnimeIds, []); assert.equal(result.completed, true); });
test("objectives can count only completed anime", () => {
  const result = calculateObjectiveProgress({ id: "o1", targetCount: 3, unit: "anime", scope: "completed" }, mission, entries);
  assert.equal(result.currentCount, 2);
  assert.equal(result.remaining, 1);
  assert.equal(result.completed, false);
});

test("episode objectives sum watched episodes and cap their progress", () => {
  const result = calculateObjectiveProgress({ id: "o1", targetCount: 10, unit: "episodes" }, mission, entries);
  assert.equal(result.currentCount, 11);
  assert.equal(result.percent, 100);
  assert.equal(result.completed, true);
});

test("criteria count only matching anime and keep unknown data pending", () => {
  const criteria = { id: "g1", combinator: "AND", conditions: [{ id: "c1", field: "title", operator: "contains", value: "movie" }] };
  const result = calculateObjectiveProgress({ id: "o1", targetCount: 2, unit: "anime", criteria }, { ...mission, assignedAnimeIds: [1, 2, 99] }, entries);
  assert.deepEqual(result.matchedAnimeIds, [1]);
  assert.deepEqual(result.unknownAnimeIds, [99]);
  assert.equal(result.completed, false);
});

test("mission progress aggregates all cumulative objectives", () => {
  const result = calculateMissionProgress({
    ...mission,
    objectives: [
      { id: "a", targetCount: 2, unit: "anime" },
      { id: "b", targetCount: 10, unit: "episodes" }
    ]
  }, entries);
  assert.equal(result.totalObjectives, 2);
  assert.equal(result.completedObjectives, 2);
  assert.equal(result.completed, true);
  assert.equal(result.percent, 100);
});

test("legacy missions without objectives remain incomplete in the objective engine", () => {
  const result = calculateMissionProgress(mission, entries);
  assert.equal(result.totalObjectives, 0);
  assert.equal(result.completed, false);
});

test("legacy reuse behavior remains unrestricted by default", () => {
  const target = { id: "m2", categoryId: "hard" };
  const existing = [{ id: "m1", categoryId: "easy", assignedAnimeIds: [1] }];
  assert.equal(checkAnimeReuse({ animeId: 1, targetMission: target, missions: existing }).allowed, true);
});

test("unique-per-challenge policy blocks all cross-mission reuse", () => {
  const result = checkAnimeReuse({
    animeId: 1, targetMission: { id: "m2", categoryId: "hard" },
    missions: [{ id: "m1", categoryId: "easy", assignedAnimeIds: [1] }],
    policy: { mode: "unique_per_challenge" }
  });
  assert.equal(result.allowed, false);
});

test("same-category policy allows reuse within a category but blocks across categories", () => {
  const missions = [{ id: "m1", categoryId: "easy", assignedAnimeIds: [1] }];
  assert.equal(checkAnimeReuse({ animeId: 1, targetMission: { id: "m2", categoryId: "easy" }, missions, policy: { mode: "same_category_only" } }).allowed, true);
  assert.equal(checkAnimeReuse({ animeId: 1, targetMission: { id: "m3", categoryId: "hard" }, missions, policy: { mode: "same_category_only" } }).allowed, false);
});

test("custom reuse policy permits only explicitly allowed category pairs", () => {
  const missions = [{ id: "m1", categoryId: "easy", assignedAnimeIds: [1] }];
  const policy = { mode: "custom", allowedCategoryPairs: [["easy", "medium"]] };
  assert.equal(checkAnimeReuse({ animeId: 1, targetMission: { id: "m2", categoryId: "medium" }, missions, policy }).allowed, true);
  assert.equal(checkAnimeReuse({ animeId: 1, targetMission: { id: "m3", categoryId: "hard" }, missions, policy }).allowed, false);
});

test("anime format criteria count only entries with matching MAL type", () => {
  const typedEntries = [
    { node: { id: 11, title: "Movie", type: "Movie" }, list_status: { num_episodes_watched: 1 } },
    { node: { id: 12, title: "Series", type: "TV" }, list_status: { num_episodes_watched: 3 } },
    { node: { id: 13, title: "Unknown format" }, list_status: { num_episodes_watched: 1 } }
  ];
  const criteria = { id: "format", combinator: "AND", conditions: [{ id: "type", field: "animeType", operator: "equals", value: "Movie" }] };
  const result = calculateObjectiveProgress({ id: "movies", targetCount: 2, unit: "anime", criteria }, { ...mission, assignedAnimeIds: [11, 12, 13] }, typedEntries);
  assert.deepEqual(result.matchedAnimeIds, [11]);
  assert.deepEqual(result.unknownAnimeIds, [13]);
  assert.equal(result.currentCount, 1);
  assert.equal(result.completed, false);
});


test("anime metadata conditions support 90s-era filters and list-valued genres/studios", async () => {
  const { evaluateAutomaticRule } = await import("../src/rules.js");
  const metadata = { node: { id: 77, title: "Classic OVA", type: "OVA", start_date: "1994-04-01", start_season: { year: 1994, season: "spring" }, num_episodes: 6, genres: [{ name: "Drama" }, { name: "Sci-Fi" }], studios: [{ name: "Madhouse" }], source: "Manga", mean: 7.8, num_list_users: 12000, popularity: 850 } };
  const rule = { id: "r1", name: "90s Madhouse OVA", mode: "automatic", logic: { id: "g", combinator: "AND", conditions: [
    { id: "a", field: "animeYear", operator: "greater_than", value: 1989 },
    { id: "b", field: "animeYear", operator: "less_than", value: 2000 },
    { id: "c", field: "animeType", operator: "equals", value: "OVA" },
    { id: "d", field: "genre", operator: "contains", value: "sci-fi" },
    { id: "e", field: "studio", operator: "contains", value: "madhouse" },
    { id: "f", field: "episodeCount", operator: "equals", value: 6 }
  ] } };
  assert.equal(evaluateAutomaticRule(rule, [77], [metadata]).status, "passed");
  assert.equal(evaluateAutomaticRule(rule, [78], [{ node: { id: 78, title: "No metadata" } }]).status, "pending");
});


test("MAL media_type metadata is used for automatic format rules", async () => {
  const { evaluateAutomaticRule } = await import("../src/rules.js");
  const entry = { node: { id: 91, title: "OVA", media_type: "ova" } };
  const rule = { id: "format", name: "OVA", mode: "automatic", logic: { id: "g", combinator: "AND", conditions: [
    { id: "c", field: "animeType", operator: "equals", value: "ova" }
  ] } };
  assert.equal(evaluateAutomaticRule(rule, [91], [entry]).status, "passed");
});


test("advanced MAL metadata supports rank, duration, content rating and English title", async () => {
  const { evaluateAutomaticRule } = await import("../src/rules.js");
  const entry = { node: {
    id: 92, title: "Original Title", alternative_titles: { en: "English Title" },
    status: "finished_airing", rating: "pg_13", nsfw: "white", rank: 420,
    num_scoring_users: 18000, average_episode_duration: 1440
  } };
  const rule = { id: "metadata", name: "Metadata", mode: "automatic", logic: { id: "g", combinator: "AND", conditions: [
    { id: "a", field: "titleEnglish", operator: "contains", value: "english" },
    { id: "b", field: "animeStatus", operator: "equals", value: "finished_airing" },
    { id: "c", field: "contentRating", operator: "equals", value: "pg_13" },
    { id: "d", field: "nsfw", operator: "equals", value: "white" },
    { id: "e", field: "malRank", operator: "less_than", value: 500 },
    { id: "f", field: "malScoringUsers", operator: "greater_than", value: 10000 },
    { id: "g", field: "averageDurationMinutes", operator: "equals", value: 24 }
  ] } };
  assert.equal(evaluateAutomaticRule(rule, [92], [entry]).status, "passed");
});
