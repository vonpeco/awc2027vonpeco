import AskPeco from "./AskPeco";
import { FeedTimeline, type FeedPost } from "./AnimeFeed";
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
type Publication = { title?: string; updatedAt?: string; challenges: PublicChallenge[]; feedPosts?: FeedPost[] };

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
  const [postId,setPostId]=useState(()=>new URLSearchParams(window.location.search).get("post")||"");
  const [section,setSection]=useState<"feed"|"challenges"|"ask">("feed");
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
  const categoryParts = (name: string) => {
    const parts = name.split(" · ");
    const match = parts[0].match(/^MINI-GAME\s*#\d+\s*:\s*(.+)$/i);
    return { tab: match ? match[1].trim() : parts[0].split(":")[0].trim(), section: match ? parts.slice(1).join(" · ") || match[1].trim() : name };
  };
  const nineties = challenge?.id === "90s-decade";
  const targets: Record<string, number> = {Easy:15, Medium:25, Hard:35};
  const tabs = nineties ? Object.keys(targets) : [...new Set((challenge?.categories ?? []).map(c => categoryParts(c.name).tab))];
  const currentTab = tabs.includes(selectedCategory) ? selectedCategory : tabs[0];
  const visibleCriteria = criteria.filter(item => categoryParts(item.categoryName).tab===currentTab && (selectedDifficulty === "all" || (selectedDifficulty === "pending_validation" ? item.status !== "completed" : item.status === selectedDifficulty)));
  const scoped = nineties ? criteria.filter(c=>categoryParts(c.categoryName).tab===currentTab) : criteria;
  const target = nineties ? targets[currentTab] ?? 0 : scoped.length;
  const unselected = Math.max(0,target-scoped.length);
  const completed = scoped.filter(item => item.status === "completed").length;
  const started = scoped.filter(item => item.status === "in_progress").length;
  const pending = scoped.filter(item => item.status === "pending_validation").length;
  const assigned = scoped.reduce((total, item) => total + item.anime.length, 0);
  const progress = target ? Math.min(100,Math.round(completed / target * 100)) : 0;

  if (loading) return <main className="public-state">Cargando challenge…</main>;
  if (error || !publication) return <main className="public-state"><h1>Challenge no disponible</h1><p>{error || "Esta publicación no existe o todavía no fue publicada."}</p></main>;

  return <main className="public-shell">
    <MalBanner />
    <nav className="public-challenge-tabs" aria-label="Secciones">{([["feed","Feed"],["challenges","Challenges"],["ask","Ask Peco"]] as const).map(([id,label])=><button key={id} type="button" className={section===id?"active":""} aria-pressed={section===id} onClick={()=>{setSection(id);if(postId){const u=new URL(window.location.href);u.searchParams.delete("post");window.history.replaceState(null,"",u);setPostId("")}}}>{label}</button>)}</nav>
    {section==="feed"?<>{postId&&<div className="feed-shell"><button type="button" className="feed-chip" onClick={()=>{const u=new URL(window.location.href);u.searchParams.delete("post");window.history.replaceState(null,"",u);setPostId("")}}>← Volver al Feed</button>{!(publication.feedPosts??[]).some(p=>p.visibility!=="private"&&p.draft!==true&&p.id===postId)&&<p className="feed-empty">Esta publicación no está disponible.</p>}</div>}<FeedTimeline likesApi={API} slug={slug} key={postId} posts={(publication.feedPosts??[]).filter(p=>p.visibility!=="private"&&p.draft!==true&&(!postId||p.id===postId))}/></>:section==="ask"?<AskPeco api={API} slug={slug}/>:<>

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
        <article className="public-stat"><span className="public-stat-label">CRITERIA</span><strong>{target}</strong><small>total</small></article>
        <article className="public-stat"><span className="public-stat-label">COMPLETED</span><strong>{completed}</strong><small>finished</small></article>
        <article className="public-stat"><span className="public-stat-label">IN PROGRESS</span><strong>{started + pending}</strong><small>{pending} pending validation</small></article>
        <article className="public-stat"><span className="public-stat-label">ANIME ASSIGNED</span><strong>{assigned}</strong><small>in this challenge</small></article>
      </section>

      {tabs.length>1&&<nav className="public-challenge-tabs" aria-label="Categorías">{tabs.map(tab=>{const items=criteria.filter(c=>categoryParts(c.categoryName).tab===tab);return <button key={tab} type="button" aria-pressed={currentTab===tab} className={currentTab===tab?"active":""} onClick={()=>setSelectedCategory(tab)}>{nineties?tab.toUpperCase():tab} · {items.filter(c=>c.status==="completed").length}/{nineties?targets[tab]:items.length}</button>})}</nav>}
      <div className="public-list-heading"><div><p className="public-section-kicker">THE LINEUP</p></div><span>{visibleCriteria.length} SHOWN</span></div>
      <div className="public-filters" aria-label="Filtrar estado">
        {[["all", "Todas"], ["not_started", "Sin empezar"], ["in_progress", "Empezadas"], ["completed", "Finalizadas"], ["pending_validation", "Pendientes"]].map(([value, label]) =>
          <button key={value} type="button" aria-pressed={selectedDifficulty === value} className={selectedDifficulty === value ? "active" : ""} onClick={() => setSelectedDifficulty(value)}>{label}</button>
        )}
      </div>

      {challenge.categories.map(category => {
        const items = visibleCriteria.filter(item => item.categoryId === category.id);
        if (!items.length) return null;
        return <section className="public-category" key={category.id}>
          <div className="public-category-heading"><h3>{categoryParts(category.name).section}</h3><span>{items.length} CRITERIA</span></div>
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
      {nineties && unselected>0 && (selectedDifficulty==="all" || selectedDifficulty==="pending_validation") && <p className="public-empty">{unselected} consignas todavía por seleccionar.</p>}
      {!visibleCriteria.length && !(nineties && unselected>0 && (selectedDifficulty==="all" || selectedDifficulty==="pending_validation")) && <p className="public-empty">No hay consignas para este estado.</p>}
    </>}
    </>}
    <footer className="public-footer"><span>VONPECO · ANIME CHALLENGES</span><span>Actualizado {publication.updatedAt ? new Date(publication.updatedAt).toLocaleDateString("es-AR") : "recientemente"}</span></footer>
  </main>;
}
