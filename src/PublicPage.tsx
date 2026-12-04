import { useEffect, useMemo, useState } from "react";
import "./public.css";

type PublicAnime = { id: number; title: string; posterUrl?: string };
type PublicCriterion = {
  id: string;
  order: number;
  title: string;
  sourceText?: string;
  status: "not_started" | "in_progress" | "completed" | "pending_validation";
  anime: PublicAnime[];
};
type PublicCategory = { id: string; name: string; criteria: PublicCriterion[] };
type PublicChallenge = {
  id: string;
  name: string;
  year?: number;
  description?: string;
  categories: PublicCategory[];
};
type Publication = { title?: string; updatedAt?: string; challenges: PublicChallenge[] };

const API = "https://awc2027-sync-staging.madcapsoru.workers.dev";
const statusLabel: Record<PublicCriterion["status"], string> = {
  not_started: "Sin empezar",
  in_progress: "Empezado",
  completed: "Finalizado",
  pending_validation: "Pendiente"
};

export default function PublicPage() {
  const slug = window.location.pathname.split("/").filter(Boolean)[1] || "";
  const [publication, setPublication] = useState<Publication | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedChallenge, setSelectedChallenge] = useState("");
  const [selectedDifficulty, setSelectedDifficulty] = useState("all");

  useEffect(() => {
    let cancelled = false;
    if (!slug) {
      setError("Falta el identificador de la publicación.");
      setLoading(false);
      return;
    }
    fetch(API + "/api/publication?slug=" + encodeURIComponent(slug))
      .then(async response => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "No se pudo cargar el challenge.");
        return body.publication as Publication;
      })
      .then(data => {
        if (cancelled) return;
        setPublication(data);
        setSelectedChallenge(data.challenges?.[0]?.id || "");
      })
      .catch(reason => { if (!cancelled) setError(reason instanceof Error ? reason.message : "No se pudo cargar la publicación."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [slug]);

  const challenge = publication?.challenges.find(item => item.id === selectedChallenge);
  const criteria = useMemo(() => (challenge?.categories || []).flatMap(category =>
    category.criteria.map(criterion => ({ ...criterion, categoryName: category.name }))
  ), [challenge]);
  const visibleCriteria = criteria.filter(item => selectedDifficulty === "all" || item.status === selectedDifficulty);
  const completed = criteria.filter(item => item.status === "completed").length;
  const started = criteria.filter(item => item.status === "in_progress").length;

  if (loading) return <main className="public-state">Cargando challenge…</main>;
  if (error || !publication) return <main className="public-state"><h1>Challenge no disponible</h1><p>{error || "Esta publicación no existe o todavía no fue publicada."}</p></main>;

  return <main className="public-shell">
    <header className="public-header">
      <a className="public-wordmark" href="/">ANIME CHALLENGES</a>
      <span>PUBLIC COLLECTION</span>
    </header>
    <section className="public-intro">
      <p className="public-eyebrow">CHALLENGE COLLECTION</p>
      <h1>{publication.title || "Anime Challenges"}</h1>
      <p className="public-subtitle">Una colección de desafíos y progreso.</p>
    </section>
    {publication.challenges.length > 1 && <nav className="public-challenge-tabs" aria-label="Challenges">
      {publication.challenges.map(item => <button key={item.id} className={selectedChallenge === item.id ? "active" : ""} onClick={() => setSelectedChallenge(item.id)}>{item.name}</button>)}
    </nav>}
    {challenge && <>
      <section className="public-challenge-heading">
        <div><h2>{challenge.name}</h2>{challenge.description && <p>{challenge.description}</p>}</div>
        {challenge.year && <span>{challenge.year}</span>}
      </section>
      <div className="public-progress">
        <span>{completed} FINALIZADOS</span><span>{started} EN CURSO</span><span>{criteria.length} CONSIGNAS</span>
      </div>
      <div className="public-filters" aria-label="Filtrar estado">
        {[["all", "Todas"], ["not_started", "Sin empezar"], ["in_progress", "Empezadas"], ["completed", "Finalizadas"], ["pending_validation", "Pendientes"]].map(([value, label]) =>
          <button key={value} className={selectedDifficulty === value ? "active" : ""} onClick={() => setSelectedDifficulty(value)}>{label}</button>
        )}
      </div>
      {challenge.categories.map(category => {
        const items = visibleCriteria.filter(item => item.categoryName === category.name);
        if (!items.length) return null;
        return <section className="public-category" key={category.id}>
          <h3>{category.name}</h3>
          <div className="public-grid">
            {items.map(item => <article className="public-item" key={item.id}>
              <div className="public-poster">
                {item.anime[0]?.posterUrl
                  ? <img src={item.anime[0].posterUrl} alt={item.anime[0].title} loading="lazy"/>
                  : <div className="public-no-poster">NO IMAGE</div>}
                {item.anime.length > 1 && <span className="public-anime-count">{item.anime.length}</span>}
              </div>
              <p className="public-criterion-number">{String(item.order).padStart(2, "0")} · {item.title}</p>
              {item.anime.map(anime => <a className="public-anime-title" href={"https://myanimelist.net/anime/" + anime.id} target="_blank" rel="noreferrer" key={anime.id}>{anime.title}</a>)}
              {!item.anime.length && <span className="public-unassigned">Sin anime asignado</span>}
              <span className={"public-status " + item.status}>{statusLabel[item.status]}</span>
            </article>)}
          </div>
        </section>;
      })}
      {!visibleCriteria.length && <p className="public-empty">No hay consignas para este estado.</p>}
    </>}
    <footer className="public-footer">Actualizado {publication.updatedAt ? new Date(publication.updatedAt).toLocaleDateString("es-AR") : "recientemente"}</footer>
  </main>;
}
