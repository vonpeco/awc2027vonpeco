import { isValidDateOnly } from "./backup.js";

function dateParts(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})(?:-(0[1-9]|1[0-2])(?:-(\d{2}))?)?$/.exec(value);
  if (!match || Number(match[1]) === 0 || (match[3] && !isValidDateOnly(value))) return null;
  return { year: Number(match[1]), month: match[2] ? Number(match[2]) : null };
}

function newPeriod() {
  return {
    started: 0,
    completed: 0,
    episodeTotal: 0,
    titlesWithEpisodes: 0,
    estimatedSeconds: 0,
    episodesWithDuration: 0,
    scoreCount: 0,
    scoreTotal: 0
  };
}

function addCompletion(period, entry) {
  period.completed++;
  const { score, num_episodes_watched: episodes } = entry.list_status;
  if (Number.isInteger(score) && score >= 1 && score <= 10) {
    period.scoreCount++;
    period.scoreTotal += score;
  }
  if (!Number.isSafeInteger(episodes) || episodes < 0) return;

  period.titlesWithEpisodes++;
  period.episodeTotal += episodes;
  const duration = entry.node.average_episode_duration;
  if (Number.isFinite(duration) && duration > 0) {
    period.estimatedSeconds += episodes * duration;
    period.episodesWithDuration += episodes;
  }
}

function countLabels(counts, values) {
  const labels = Array.isArray(values)
    ? new Set(values.flatMap(item => typeof item?.name === "string" && item.name.trim() ? [item.name.trim()] : []))
    : new Set();
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  return labels.size > 0;
}

function rank(counts) {
  return [...counts].sort(([left, a], [right, b]) => b - a || left.localeCompare(right, "es"));
}

export function buildAnimeStatistics(entries) {
  const years = new Map();
  const seen = new Set();
  let undatedCompletions = 0;

  function getYear(year) {
    if (!years.has(year)) {
      years.set(year, {
        annual: newPeriod(),
        months: Array.from({ length: 12 }, newPeriod),
        noMonth: newPeriod(),
        scores: Array(10).fill(0),
        studios: new Map(),
        genres: new Map(),
        decades: new Map(),
        titlesWithStudio: 0,
        titlesWithGenre: 0,
        titlesWithDecade: 0
      });
    }
    return years.get(year);
  }

  for (const entry of entries) {
    const { node, list_status: status } = entry ?? {};
    if (!node || !Number.isSafeInteger(node.id) || node.id <= 0 || !status || seen.has(node.id)) continue;
    seen.add(node.id);

    const started = dateParts(status.start_date);
    if (started) {
      const year = getYear(started.year);
      year.annual.started++;
      const period = started.month === null ? year.noMonth : year.months[started.month - 1];
      period.started++;
    }

    if (status.status !== "completed") continue;
    const finished = dateParts(status.finish_date);
    if (!finished) {
      undatedCompletions++;
      continue;
    }

    const year = getYear(finished.year);
    addCompletion(year.annual, entry);
    addCompletion(finished.month === null ? year.noMonth : year.months[finished.month - 1], entry);

    const score = status.score;
    if (Number.isInteger(score) && score >= 1 && score <= 10) year.scores[score - 1]++;
    if (countLabels(year.studios, node.studios)) year.titlesWithStudio++;
    if (countLabels(year.genres, node.genres)) year.titlesWithGenre++;
    const release = dateParts(node.start_date)?.year ?? node.start_season?.year;
    if (Number.isInteger(release) && release > 0 && release <= 9999) {
      year.titlesWithDecade++;
      const decade = Math.floor(release / 10) * 10;
      year.decades.set(decade, (year.decades.get(decade) ?? 0) + 1);
    }
  }

  const byYear = new Map([...years].map(([year, data]) => [year, {
    ...data,
    studios: rank(data.studios),
    genres: rank(data.genres),
    decades: [...data.decades].sort(([left], [right]) => left - right)
  }]));
  return { byYear, undatedCompletions };
}
