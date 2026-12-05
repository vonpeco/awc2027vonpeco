import { useEffect, useMemo, useState } from "react";
import "./public.css";
import MalBanner from "./MalBanner";

type PublicAnime = { id: number; title: string; posterUrl?: string };
type PublicCriterion = {
  id: string;
  order: number;
  title: string;
  sourceText?: string;
  startDate?: string;
  finishDate?: string;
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

const isPreviewHost = window.location.hostname.startsWith("awc2027vonpeco-preview-") || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
const API = isPreviewHost
  ? "https://awc2027-sync-staging.madcapsoru.workers.dev"
  : "https://vonpeco-challenges-sync.madcapsoru.workers.dev";
const statusLabel: Record<PublicCriterion["status"], string> = {
  not_started: "Sin empezar",
  in_progress: "Empezado",
  completed: "Finalizado",
  pending_validation: "Pendiente"
};

export default function PublicPage() {
  const appPath = window.location.pathname.startsWith(import.meta.env.BASE_URL) ? "/" + window.location.pathname.slice(import.meta.env.BASE_URL.length) : window.location.pathname;
  const slug = appPath.split("/").filter(Boolean)[1] || "vonpeco-challenges";
  const [publication, setPublication] = useState<Publication | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedChallenge, setSelectedChallenge] = useState("");
  const [selectedDifficulty, setSelectedDifficulty] = useState("all");
  const [selectedCategory,setSelectedCategory]=useState("");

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
    category.criteria.map(criterion => ({ ...criterion, categoryId: category.id, categoryName: category.name }))
  ), [challenge]);
  const currentCategory=challenge?.categories.find(c=>c.id===selectedCategory)??challenge?.categories[0];
  const visibleCriteria = criteria.filter(item => item.categoryId===currentCategory?.id && (selectedDifficulty === "all" || item.status === selectedDifficulty));
  const completed = criteria.filter(item => item.status === "completed").length;
  const started = criteria.filter(item => item.status === "in_progress").length;
  const pending = criteria.filter(item => item.status === "pending_validation").length;
  const assigned = criteria.reduce((total, item) => total + item.anime.length, 0);
  const progress = criteria.length ? Math.round(completed / criteria.length * 100) : 0;

  if (loading) return <main className="public-state">Cargando challenge…</main>;
  if (error || !publication) return <main className="public-state"><h1>Challenge no disponible</h1><p>{error || "Esta publicación no existe o todavía no fue publicada."}</p></main>;

  return <main className="public-shell">
    <header className="public-header">
      <a className="public-wordmark" href={import.meta.env.BASE_URL}> <span className="public-mark">V</span> VONPECO <i>CHALLENGES</i></a>
      <span className="public-header-note">PUBLIC COLLECTION <b>✦</b></span>
    </header>

    <MalBanner />
    <section className="public-hero">
      <div className="public-hero-copy">
        <p className="public-eyebrow">ANIME CHALLENGES · PUBLIC COLLECTION</p>
        <h1>{publication.title || "Anime Challenges"}</h1>
        <p className="public-subtitle">Una colección de desafíos, objetivos y anime por descubrir.</p>
        <div className="public-hero-meta"><span><i/> PUBLIC PAGE</span><span>{publication.challenges.length} CHALLENGE{publication.challenges.length === 1 ? "" : "S"}</span></div>
      </div>
      <div className="public-hero-art" aria-hidden="true"><span>V</span><i>✦</i></div>
      <div className="public-hero-footer"><span>VONPECO'S COLLECTION</span><span>ANIME · COMMUNITY · CHALLENGES</span></div>
    </section>

    {publication.challenges.length > 1 && <nav className="public-challenge-tabs" aria-label="Challenges">
      {publication.challenges.map(item => <button key={item.id} type="button" aria-pressed={selectedChallenge === item.id} className={selectedChallenge === item.id ? "active" : ""} onClick={() => {setSelectedChallenge(item.id);setSelectedCategory("");setSelectedDifficulty("all");}}>{item.name}</button>)}
    </nav>}

    {challenge && <>
      <section className="public-challenge-heading">
        <div><p className="public-section-kicker">CURRENT CHALLENGE</p><h2>{challenge.name}</h2>{challenge.description && <p className="public-challenge-description">{challenge.description}</p>}</div>
        {challenge.year && <span className="public-year">{challenge.year}</span>}
      </section>

      <section className="public-stats" aria-label="Challenge progress">
        <article className="public-stat public-stat-featured"><span className="public-stat-label">PROGRESS</span><strong>{progress}<small>%</small></strong><div className="public-progress-track"><i style={{width: progress + "%"}}/></div></article>
        <article className="public-stat"><span className="public-stat-label">CRITERIA</span><strong>{criteria.length}</strong><small>total</small></article>
        <article className="public-stat"><span className="public-stat-label">COMPLETED</span><strong>{completed}</strong><small>finished</small></article>
        <article className="public-stat"><span className="public-stat-label">IN PROGRESS</span><strong>{started + pending}</strong><small>{pending} pending validation</small></article>
        <article className="public-stat"><span className="public-stat-label">ANIME ASSIGNED</span><strong>{assigned}</strong><small>in this challenge</small></article>
      </section>

      {(challenge.categories.length>1)&&<nav className="public-challenge-tabs" aria-label="Categorías">{challenge.categories.map(category=><button key={category.id} type="button" aria-pressed={currentCategory?.id===category.id} className={currentCategory?.id===category.id?"active":""} onClick={()=>setSelectedCategory(category.id)}>{category.name.split(":")[0]} · {category.criteria.filter(c=>c.status==="completed").length}/{category.criteria.length}</button>)}</nav>}
      <div className="public-list-heading"><div><p className="public-section-kicker">THE LINEUP</p><h2>Challenge criteria</h2></div><span>{visibleCriteria.length} SHOWN</span></div>
      <div className="public-filters" aria-label="Filtrar estado">
        {[["all", "Todas"], ["not_started", "Sin empezar"], ["in_progress", "Empezadas"], ["completed", "Finalizadas"], ["pending_validation", "Pendientes"]].map(([value, label]) =>
          <button key={value} type="button" aria-pressed={selectedDifficulty === value} className={selectedDifficulty === value ? "active" : ""} onClick={() => setSelectedDifficulty(value)}>{label}</button>
        )}
      </div>

      {challenge.categories.map(category => {
        const items = visibleCriteria.filter(item => item.categoryId === category.id);
        if (!items.length) return null;
        return <section className="public-category" key={category.id}>
          <div className="public-category-heading"><h3>{category.name}</h3><span>{items.length} CRITERIA</span></div>
          <div className="public-grid">
            {items.map(item => <article className="public-item" key={item.id}>
              <div className="public-poster">
                {item.anime[0]?.posterUrl
                  ? <img src={item.anime[0].posterUrl} alt={item.anime[0].title} loading="lazy"/>
                  : <div className="public-no-poster">NO IMAGE</div>}
                {item.anime.length > 1 && <span className="public-anime-count">+{item.anime.length - 1}</span>}
              </div>
              <div className="public-item-content">
                <p className="public-criterion-number"><span>{String(item.order).padStart(2, "0")}</span> {item.title}</p>
                <div className="public-anime-list">{item.anime.map(anime => <a className="public-anime-title" href={"https://myanimelist.net/anime/" + anime.id} target="_blank" rel="noreferrer" key={anime.id}>{anime.title}<span>↗</span></a>)}</div>
                {!item.anime.length && <span className="public-unassigned">Sin anime asignado</span>}
                {(item.startDate||item.finishDate)&&<div className="public-unassigned">{item.startDate&&<div>Started: {item.startDate}</div>}{item.finishDate&&<div>Finished: {item.finishDate}</div>}</div>}
                <span className={"public-status " + item.status}><i/>{statusLabel[item.status]}</span>
              </div>
            </article>)}
          </div>
        </section>;
      })}
      {!visibleCriteria.length && <p className="public-empty">No hay consignas para este estado.</p>}
    </>}
    <footer className="public-footer"><span>VONPECO · ANIME CHALLENGES</span><span>Actualizado {publication.updatedAt ? new Date(publication.updatedAt).toLocaleDateString("es-AR") : "recientemente"}</span></footer>
  </main>;
}
