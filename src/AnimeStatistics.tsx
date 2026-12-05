import { useId, useMemo, useState } from "react";
import { buildAnimeStatistics, type StatisticsEntry, type ViewingPeriod } from "./animeStatistics.js";
import { NINETIES_DIFFICULTIES } from "./ninetyCriteria";
import { calculateChallengeStats } from "./stats.js";
import type { Challenge, CriteriaPack, Mission } from "./types";
import "./anime-statistics.css";

const numbers = new Intl.NumberFormat("es-AR");
const scores = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
const monthFormat = new Intl.DateTimeFormat("es-AR", { month: "long", timeZone: "UTC" });
const months = Array.from({ length: 12 }, (_, month) => monthFormat.format(new Date(Date.UTC(2000, month, 1))));
const challengeStatuses = { active: "En curso", completed: "Completado", abandoned: "Abandonado", archived: "Archivado" };

type Props = {
  entries: StatisticsEntry[];
  availableEntries: StatisticsEntry[];
  challenges: Challenge[];
  missions: Mission[];
  criteriaPacks: CriteriaPack[];
  dateOverrides: Record<string, unknown>;
  loading: boolean;
  error: string;
};

function averageScore(period: ViewingPeriod) {
  return period.scoreCount ? scores.format(period.scoreTotal / period.scoreCount) : "—";
}

function episodeCount(period: ViewingPeriod) {
  return period.titlesWithEpisodes || !period.completed ? numbers.format(period.episodeTotal) : "—";
}

function watchTime(period: ViewingPeriod) {
  if (!period.episodesWithDuration) return "—";
  if (period.estimatedSeconds < 60) return "< 1 min";
  const minutes = Math.round(period.estimatedSeconds / 60);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours ? `${numbers.format(hours)} h ${remainder} min` : `${minutes} min`;
}

function Ranking({ title, rows, coverage }: { title: string; rows: [string, number][]; coverage?: string }) {
  const max = Math.max(1, ...rows.map(([, count]) => count));
  return <section className="panel import-panel anime-statistics-ranking">
    <h2>{title}</h2>
    {coverage && <p className="storage-note">{coverage}</p>}
    {rows.length ? <ul>{rows.map(([label, count]) => <li key={label}>
      <div><span>{label}</span><b>{numbers.format(count)}</b></div>
      <div className="progress-track" aria-hidden="true"><span style={{ width: `${count / max * 100}%` }}/></div>
    </li>)}</ul> : <p className="storage-note">Sin datos para este año.</p>}
  </section>;
}

function ProgressRow({ label, done, total }: { label: string; done: number; total: number }) {
  return <div className="category-progress">
    <div><span>{label}</span><b>{done}/{total}</b></div>
    <div className="progress-track" aria-hidden="true"><span style={{ width: `${Math.min(100, done / total * 100)}%` }}/></div>
  </div>;
}

function ChallengeProgress({ challenge, missions, criteriaPacks, availableEntries, dateOverrides }:
  Pick<Props, "missions" | "criteriaPacks" | "availableEntries" | "dateOverrides"> & { challenge: Challenge }) {
  const challengeMissions = missions.filter(item => item.challengeId === challenge.id);
  const progress = calculateChallengeStats(challengeMissions, [], { availableEntries, dateData: dateOverrides });
  const packs = criteriaPacks.filter(pack => pack.challengeId === challenge.id).flatMap(pack => {
    const criteria = pack.criteria.filter(item => !item.retired);
    const difficulty = pack.source === "official_90s_catalog"
      ? NINETIES_DIFFICULTIES.find(level => pack.id === `90s-${level.id}` || pack.title === `90's Decade — ${level.label}`)
      : undefined;
    const total = difficulty?.target ?? criteria.length;
    return total ? [{ id: pack.id, title: pack.title, total, done: criteria.filter(item => item.status === "completed").length }] : [];
  });

  return <article className="anime-statistics-challenge">
    <div className="anime-statistics-challenge-heading">
      <h3>{challenge.name}</h3><small>{challengeStatuses[challenge.status]}</small>
    </div>
    {challengeMissions.length > 0 && <ProgressRow label="Misiones completadas" done={progress.missionComplete} total={challengeMissions.length}/>}
    {packs.map(pack => <ProgressRow key={pack.id} label={pack.title} done={pack.done} total={pack.total}/>)}
    {!challengeMissions.length && !packs.length && <p className="storage-note">Sin misiones ni consignas registradas.</p>}
  </article>;
}

export default function AnimeStatistics(props: Props) {
  const { entries, challenges, loading, error } = props;
  const currentYear = new Date().getFullYear();
  const yearSelectId = useId();
  const [year, setYear] = useState(currentYear);
  const { byYear, undatedCompletions } = useMemo(() => buildAnimeStatistics(entries), [entries]);
  const years = [...new Set([
    currentYear, year, ...byYear.keys(),
    ...challenges.flatMap(({ kind, year }) => kind === "annual" && typeof year === "number" && Number.isInteger(year) && year > 0 ? [year] : [])
  ])].sort((a, b) => b - a);
  const data = byYear.get(year);
  const annual = data?.annual;
  const annualChallenges = challenges.filter(challenge => challenge.kind === "annual" && challenge.year === year);
  const permanentChallenges = challenges.filter(challenge => challenge.kind === "permanent");
  const hasUnknownMonth = data && (data.noMonth.started > 0 || data.noMonth.completed > 0);
  const hasData = annual && (annual.started > 0 || annual.completed > 0);

  return <>
    <section className="panel import-panel anime-statistics-overview" aria-labelledby="anime-statistics-heading">
      <div className="panel-head">
        <div><h2 id="anime-statistics-heading">Estadísticas de MyAnimeList</h2><p>Lecturas de tu lista agrupadas por fecha de inicio y finalización.</p></div>
        <div className="anime-statistics-year">
          <label htmlFor={yearSelectId}>Año</label>
          <select id={yearSelectId} value={year} onChange={event => setYear(Number(event.target.value))}>
            {years.map(option => <option key={option} value={option}>{option}</option>)}
          </select>
        </div>
      </div>
      {loading && <p className="storage-note" role="status">{entries.length ? "Actualizando la lista de MAL…" : "Cargando la lista de MAL…"}</p>}
      {error && <p className="storage-note" role="status">{entries.length ? "La sincronización falló. Se muestran los últimos datos guardados." : "No se pudo cargar la lista de MAL."}</p>}
      {undatedCompletions > 0 && <p className="storage-note">Completados sin año de finalización en MAL, excluidos del desglose anual y mensual ({numbers.format(undatedCompletions)}).</p>}
      {!hasData && (entries.length > 0 || (!loading && !error)) && <p className="storage-note">Sin inicios ni finalizaciones registrados para {year}.</p>}
    </section>

    {hasData && <>
      <div className="stats anime-statistics-cards">
        {[
          { label: "Anime iniciados", value: numbers.format(annual.started), detail: "Según la fecha de inicio en MAL.", icon: "▤" },
          { label: "Anime completados", value: numbers.format(annual.completed), detail: "Según la fecha de finalización en MAL.", icon: "✓" },
          { label: "Puntuación media", value: averageScore(annual), detail: `${numbers.format(annual.scoreCount)} títulos completados con puntuación.`, icon: "★" },
          { label: "Episodios registrados", value: episodeCount(annual), detail: `${numbers.format(annual.titlesWithEpisodes)} de ${numbers.format(annual.completed)} completados con conteo en MAL.`, icon: "▦" },
          { label: "Tiempo estimado", value: watchTime(annual), detail: `${numbers.format(annual.episodesWithDuration)} de ${numbers.format(annual.episodeTotal)} episodios registrados con duración disponible.`, icon: "◷" }
        ].map((item, index) => <article key={item.label} className="stat">
          <div><small>{item.label}</small><span aria-hidden="true" className={`stat-icon c${index}`}>{item.icon}</span></div>
          <strong>{item.value}</strong><p>{item.detail}</p>
        </article>)}
      </div>
      <section className="panel import-panel" aria-labelledby="anime-statistics-monthly">
        <h2 id="anime-statistics-monthly">Actividad mensual</h2>
        <p className="storage-note">Los conteos reflejan lo registrado en MAL. Los episodios y el tiempo se agrupan por la fecha en que completaste cada título, aunque lo hayas visto a lo largo de varios meses. El tiempo se estima con la duración media por episodio disponible en MAL.</p>
        <div className="anime-statistics-table" role="region" aria-labelledby="anime-statistics-monthly" tabIndex={0}>
          <table>
            <thead><tr>
              <th scope="col">Mes</th><th scope="col">Iniciados</th><th scope="col">Completados</th>
              <th scope="col">Puntuación media</th><th scope="col">Episodios registrados</th><th scope="col">Tiempo estimado</th>
            </tr></thead>
            <tbody>{[
              ...data.months.map((period, index) => ({ label: months[index], period })),
              ...(hasUnknownMonth ? [{ label: "Sin mes", period: data.noMonth }] : [])
            ].map(({ label, period }) => <tr key={label}>
              <th scope="row">{label}</th><td>{numbers.format(period.started)}</td><td>{numbers.format(period.completed)}</td>
              <td>{averageScore(period)}</td>
              <td>{episodeCount(period)}{period.titlesWithEpisodes > 0 && period.titlesWithEpisodes < period.completed && " (parcial)"}</td>
              <td>{watchTime(period)}{period.episodesWithDuration > 0 && (period.episodesWithDuration < period.episodeTotal || period.titlesWithEpisodes < period.completed) && " (parcial)"}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>
      <div className="stats-columns anime-statistics-rankings">
        <Ranking title="Distribución de puntuaciones" rows={data.scores.map((count, index) => [`${index + 1} / 10`, count] as [string, number]).reverse()} coverage={`${numbers.format(annual.completed - annual.scoreCount)} completados sin puntuación.`}/>
        <Ranking title="Estudios más vistos" rows={data.studios.slice(0, 10)} coverage={`Hasta 10 estudios · ${numbers.format(data.titlesWithStudio)} de ${numbers.format(annual.completed)} completados con estudio.`}/>
        <Ranking title="Géneros más vistos" rows={data.genres.slice(0, 10)} coverage={`Hasta 10 géneros · ${numbers.format(data.titlesWithGenre)} de ${numbers.format(annual.completed)} completados con género.`}/>
        <Ranking title="Décadas de estreno" rows={data.decades.map(([decade, count]) => [`${decade}–${decade + 9}`, count])} coverage={`${numbers.format(data.titlesWithDecade)} de ${numbers.format(annual.completed)} completados con año de estreno.`}/>
      </div>
    </>}

    <section className="panel import-panel" aria-labelledby="anime-statistics-challenges">
      <h2 id="anime-statistics-challenges">Progreso de challenges</h2>
      <h3 className="stats-subtitle">Desafíos anuales de {year}</h3>
      {annualChallenges.length ? annualChallenges.map(challenge => <ChallengeProgress key={challenge.id} {...props} challenge={challenge}/>)
        : <p className="storage-note">Sin desafíos anuales para {year}.</p>}
      {permanentChallenges.length > 0 && <>
        <h3 className="stats-subtitle">Desafíos permanentes</h3>
        {permanentChallenges.map(challenge => <ChallengeProgress key={challenge.id} {...props} challenge={challenge}/>)}
      </>}
    </section>
  </>;
}
