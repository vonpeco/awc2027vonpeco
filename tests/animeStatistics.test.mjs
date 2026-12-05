import assert from "node:assert/strict";
import test from "node:test";
import { buildAnimeStatistics } from "../src/animeStatistics.js";

test("groups by the recorded start and finish dates across months and years", () => {
  const first = {
    node: { id: 1, start_date: "1998", start_season: { year: 2000 }, average_episode_duration: 1500 },
    list_status: { status: "completed", start_date: "2025-12-28", finish_date: "2026-01-04", score: 8, num_episodes_watched: 2 }
  };
  const second = {
    node: { id: 2, start_season: { year: 2001 }, num_episodes: 24 },
    list_status: { status: "completed", start_date: "2026-02", finish_date: "2026-02-28", score: 0, num_episodes_watched: 3 }
  };
  const undated = {
    node: { id: 3 },
    list_status: { status: "completed", finish_date: "2026-02-30", updated_at: "2026-03-01T00:00:00Z" }
  };
  const incomplete = {
    node: { id: 4, average_episode_duration: 1200 },
    list_status: { status: "watching", start_date: "2026", finish_date: "2026-04-10", num_episodes_watched: 7 }
  };
  const partial = {
    node: { id: 5, num_episodes: 12 },
    list_status: { status: "completed", finish_date: "2026", score: 10 }
  };
  const { byYear, undatedCompletions } = buildAnimeStatistics([first, second, undated, incomplete, partial, first]);
  const year = byYear.get(2026);

  assert.equal(byYear.get(2025).months[11].started, 1);
  assert.deepEqual(year.annual, {
    started: 2, completed: 3, episodeTotal: 5, titlesWithEpisodes: 2,
    estimatedSeconds: 3000, episodesWithDuration: 2, scoreCount: 2, scoreTotal: 18
  });
  assert.equal(year.months[0].episodeTotal, 2);
  assert.equal(year.months[1].episodeTotal, 3);
  assert.equal(year.months[1].scoreCount, 0);
  assert.equal(year.noMonth.started, 1);
  assert.equal(year.noMonth.completed, 1);
  assert.equal(year.noMonth.titlesWithEpisodes, 0);
  assert.equal(undatedCompletions, 1);
  assert.deepEqual(year.decades, [[1990, 1], [2000, 1]]);
  assert.equal(year.titlesWithDecade, 2);
});

test("counts each studio and genre once per completed title and preserves missing data", () => {
  const titles = [
    {
      node: { id: 1, studios: [{ name: "Studio A" }, { name: "Studio A " }, { name: "Studio B" }], genres: [{ name: "Drama" }, { name: "Sci-Fi" }] },
      list_status: { status: "completed", finish_date: "2026-06", score: 10, num_episodes_watched: 0 }
    },
    {
      node: { id: 2, studios: [{ name: "Studio B" }], genres: [{ name: "Drama" }] },
      list_status: { status: "completed", finish_date: "2026-06-03", score: 11, num_episodes_watched: -2 }
    },
    { node: { id: 3 }, list_status: { status: "completed", finish_date: "2026-06-04" } },
    { node: { id: 4, studios: [{ name: "Studio A" }] } }
  ];
  const { byYear } = buildAnimeStatistics(titles);
  const year = byYear.get(2026);

  assert.deepEqual(year.studios, [["Studio B", 2], ["Studio A", 1]]);
  assert.deepEqual(year.genres, [["Drama", 2], ["Sci-Fi", 1]]);
  assert.equal(year.titlesWithGenre, 2);
  assert.equal(year.titlesWithStudio, 2);
  assert.equal(year.scores[9], 1);
  assert.equal(year.annual.scoreCount, 1);
  assert.equal(year.annual.episodeTotal, 0);
  assert.equal(year.annual.titlesWithEpisodes, 1);
  assert.equal(year.annual.episodesWithDuration, 0);
});
