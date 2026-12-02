import { useEffect, useMemo, useState } from "react";

type Entry = { node?: { id: number; title: string }; list_status?: { status?: string } };
type Section = "Dashboard" | "Config" | "Challenges" | "Stats" | "Import" | "Settings";
const sections: {name:Section;icon:string}[] = [{name:"Dashboard",icon:"⌂"},{name:"Config",icon:"⚙"},{name:"Challenges",icon:"▦"},{name:"Stats",icon:"◷"},{name:"Import",icon:"⇧"},{name:"Settings",icon:"☷"}];
const workerUrl = "https://mal-awc2027.madcapsoru.workers.dev";

export default function App() {
  const [active,setActive] = useState<Section>("Dashboard");
  const [entries,setEntries] = useState<Entry[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [lastSync,setLastSync] = useState("");
  async function loadAnime() {
    setLoading(true); setError("");
    try {
      const all: Entry[] = [];
      let offset = 0;
      while (true) {
        const response = await fetch(workerUrl + "/api/animelist?user=VonPeco&offset=" + offset);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || ("Error HTTP " + response.status));
        const batch: Entry[] = Array.isArray(data.data) ? data.data : [];
        all.push(...batch);
        if (!data.paging?.next || batch.length === 0) break;
        offset += batch.length;
      }
      setEntries(all);
      setLastSync(new Date().toLocaleString("es-AR"));
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo conectar con MAL."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void loadAnime(); }, []);
  const stats = useMemo(() => {
    const states = entries.map(x => x.list_status?.status);
    return { total:entries.length, completed:states.filter(x=>x==="completed").length, watching:states.filter(x=>x==="watching").length, planned:states.filter(x=>x==="plan_to_watch").length };
  },[entries]);
  const titles:Record<Section,string> = {Dashboard:"Tu challenge, a tu manera.",Config:"Configuración",Challenges:"Tus misiones",Stats:"Estadísticas",Import:"Importar y sincronizar",Settings:"Preferencias"};
  return <div className="shell">
    <aside className="sidebar"><a className="brand" href="#home" onClick={e=>{e.preventDefault();setActive("Dashboard");}}><span className="brand-mark">P</span><span><b>AWC <i>2027</i></b><small>VONPECO EDITION</small></span></a><div className="side-label">ESPACIO DE TRABAJO</div><nav>{sections.map(s=><button key={s.name} className={active===s.name?"nav active":"nav"} onClick={()=>setActive(s.name)}><span>{s.icon}</span>{s.name}</button>)}</nav><div className="profile"><div className="avatar">V</div><div><b>VonPeco</b><small>MyAnimeList</small></div><span className="online"/></div><small className="version">AWC 2027 · PREVIEW 0.1</small></aside>
    <main><header className="topbar"><span>AWC 2027 <i>/</i> {active}</span><div className="sync"><span className={error?"dot warn":loading?"dot loading":"dot"}/>{error?"Conexión pendiente":loading?"Conectando con MAL":"MAL conectado"}<button onClick={()=>void loadAnime()} aria-label="Actualizar">↻</button></div></header>
      <section className="heading"><div><small>ANIME WATCHING CHALLENGE · 2027</small><h1>{titles[active]}</h1><p>Un espacio personal para organizar y seguir tu recorrido anime.</p></div><span className="edition">● EDICIÓN 2027</span></section>
      {active==="Dashboard"?<>
        <section className="hero"><div><small>TU RECORRIDO EMPIEZA ACÁ</small><h2>Un año. Nuevos desafíos.<br/><em>Tu propia selección.</em></h2><p>Vos elegís qué anime va en cada misión.</p></div><div className="hero-art" aria-hidden="true"><span>27</span></div><footer><span>● ESPACIO PERSONAL</span><span>VONPECO / 2027</span></footer></section>
        <div className="section-title"><div><h2>Tu actividad en MAL</h2><p>Datos de tu lista personal</p></div><button onClick={()=>void loadAnime()}>Actualizar datos ↗</button></div>
        {error&&<div className="error"><b>No pudimos conectar con MyAnimeList.</b> {error} <button onClick={()=>void loadAnime()}>Reintentar</button></div>}
        <section className="stats">{[{label:"ANIME EN TU LISTA",value:stats.total,icon:"▤"},{label:"COMPLETADOS",value:stats.completed,icon:"✓"},{label:"EN PROGRESO",value:stats.watching,icon:"◷"},{label:"PLANIFICADOS",value:stats.planned,icon:"＋"}].map((x,i)=><article className="stat" key={x.label}><div><small>{x.label}</small><span className={"stat-icon c"+i}>{x.icon}</span></div><strong>{loading?"—":x.value}</strong><p>{["Entradas recibidas de MAL","Anime finalizados","Actualmente viendo","En tu PTW"][i]}</p></article>)}</section>
        <section className="panels"><article className="panel"><div className="panel-head"><div><h2>Anime Challenge 2027</h2><p>Tu espacio de misiones</p></div><span className="tag">EN PREPARACIÓN</span></div><div className="empty"><span>✳</span><b>Las misiones todavía no están cargadas</b><p>Cuando estén disponibles las reglas oficiales, configuraremos las categorías y sus desafíos.</p><button className="primary" onClick={()=>setActive("Config")}>Ir a Configuración</button></div></article><article className="panel"><div className="panel-head"><div><h2>Conexión MAL</h2><p>Estado de la integración</p></div><span className={error?"tag offline":"tag online"}>{error?"PENDIENTE":loading?"CARGANDO":"ACTIVA"}</span></div><div className="detail"><span>Cuenta</span><b>VonPeco</b></div><div className="detail"><span>Fuente de datos</span><b>MyAnimeList API</b></div><div className="detail"><span>Última consulta</span><b>{lastSync||"—"}</b></div><button className="secondary" onClick={()=>void loadAnime()}>↻ Sincronizar ahora</button></article></section>
      </>:<section className="panel module"><span className="module-icon">{sections.find(s=>s.name===active)?.icon}</span><small>MÓDULO AWC 2027</small><h2>{active}</h2><p>Esta sección ya tiene su lugar en la aplicación. La vamos a implementar por etapas, conservando tus decisiones y sin automatizar la asignación de anime.</p><span className="tag">EN CONSTRUCCIÓN</span></section>}
      <footer className="page-footer"><span>AWC 2027 · Hecho para tu forma de ver anime.</span><span>{lastSync?"MAL · "+lastSync:"ESPERANDO DATOS"}</span></footer>
    </main>
  </div>;
}
