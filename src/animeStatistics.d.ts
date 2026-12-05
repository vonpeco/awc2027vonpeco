export interface StatisticsEntry {
  node?: {
    id: number;
    average_episode_duration?: number;
    start_date?: string;
    start_season?: { year?: number };
    genres?: Array<{ name?: string }>;
    studios?: Array<{ name?: string }>;
  };
  list_status?: {
    status?: string;
    score?: number;
    num_episodes_watched?: number;
    start_date?: string | null;
    finish_date?: string | null;
  };
}

export interface ViewingPeriod {
  started: number;
  completed: number;
  episodeTotal: number;
  titlesWithEpisodes: number;
  estimatedSeconds: number;
  episodesWithDuration: number;
  scoreCount: number;
  scoreTotal: number;
}

interface AnimeYear {
  annual: ViewingPeriod;
  months: ViewingPeriod[];
  noMonth: ViewingPeriod;
  scores: number[];
  studios: Array<[string, number]>;
  genres: Array<[string, number]>;
  decades: Array<[number, number]>;
  titlesWithStudio: number;
  titlesWithGenre: number;
  titlesWithDecade: number;
}

export function buildAnimeStatistics(entries: readonly StatisticsEntry[]): {
  byYear: Map<number, AnimeYear>;
  undatedCompletions: number;
};
