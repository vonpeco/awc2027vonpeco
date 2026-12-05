import { useRef, useState } from "react";
import avatar from "../avatar.png";
import "./anime-feed.css";
export type FeedPost = {id:string;text:string;createdAt:string;visibility:"private"|"public";spoiler:boolean;animeId?:number;animeTitle?:string;episode?:number;media?:{kind:"image"|"video";url:string}};
function youtubeId(value:string) {
 try {
  const u=new URL(value); if(u.protocol!=="https:")return null;
  const host=u.hostname.toLowerCase();
  const parts=u.pathname.split("/").filter(Boolean);
  const id=host==="youtu.be"?parts[0]:["youtube.com","www.youtube.com","m.youtube.com","www.youtube-nocookie.com"].includes(host)?(u.pathname==="/watch"?u.searchParams.get("v"):["embed","shorts","live"].includes(parts[0])?parts[1]:null):null;
  return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:null;
 } catch {return null;}
}
function Media({post}:{post:FeedPost}) {
 const m=post.media;if(!m||!/^https:\/\//i.test(m.url))return null;
 const id=youtubeId(m.url);
 if(id)return <div style={{width:"100%",maxWidth:560}}><iframe title="Video de YouTube" src={"https://www.youtube-nocookie.com/embed/"+id} style={{width:"100%",aspectRatio:"16 / 9",border:0,borderRadius:12}} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen/><a className="feed-anime" href={"https://www.youtube.com/watch?v="+id} target="_blank" rel="noopener noreferrer">Ver en YouTube ↗</a></div>;
 return m.kind==="video"?<><video className="feed-media" src={m.url} controls preload="none" playsInline/><a className="feed-anime" href={m.url} target="_blank" rel="noopener noreferrer">Abrir video ↗</a></>:<img className="feed-media" src={m.url} alt="Imagen adjunta" loading="lazy" referrerPolicy="no-referrer"/>;
}
export function FeedTimeline({posts,onEdit,onDelete}:{posts:FeedPost[];onEdit?:(post:FeedPost)=>void;onDelete?:(id:string)=>void}) {
 return <section className="feed-timeline" aria-label="Anime Feed">{[...posts].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).map(p=><article className="feed-post" key={p.id}><img className="feed-avatar" src={avatar} alt=""/><div className="feed-post-content"><div className="feed-byline"><strong>VonPeco</strong><small>{new Date(p.createdAt).toLocaleString("es-AR")}</small>{onEdit&&<span className="feed-meta">{p.visibility==="private"?"Privado":"Público"}</span>}</div>{(p.animeTitle||p.episode)&&<div className="feed-anime">{p.animeTitle}{p.episode?" · EP "+p.episode:""}</div>}{p.spoiler?<details><summary>Mostrar spoiler</summary><p className="feed-text">{p.text}</p><Media post={p}/></details>:<><p className="feed-text">{p.text}</p><Media post={p}/></>}{onEdit&&<div className="feed-post-actions"><button type="button" onClick={()=>onEdit(p)}>Editar</button>{onDelete&&<button type="button" onClick={()=>{if(window.confirm("Eliminar esta publicación?"))onDelete(p.id)}}>Eliminar</button>}</div>}</div></article>)}{!posts.length&&<p className="feed-empty">Todavía no hay publicaciones.</p>}</section>;
}
export default function AnimeFeed({posts,onChange,anime}:{posts:FeedPost[];onChange:(posts:FeedPost[])=>void;anime:{id:number;title:string}[]}) {
 const [draft,setDraft]=useState<FeedPost|null>(null);
 const [body,setBody]=useState("");
 const [mediaUrl,setMediaUrl]=useState("");
 const [mediaKind,setMediaKind]=useState<"image"|"video">("image");
 const validMedia=!mediaUrl||(/^https:\/\/[^\s]+$/i.test(mediaUrl)&&mediaUrl.length<=2048);
 const [animeId,setAnimeId]=useState("");
 const [episode,setEpisode]=useState("");
 const [spoiler,setSpoiler]=useState(false);
 const [visibility,setVisibility]=useState<FeedPost["visibility"]>("private");
 const [showAnime,setShowAnime]=useState(false);
 const [search,setSearch]=useState("");
 const input=useRef<HTMLTextAreaElement>(null);
 const reset=()=>{setDraft(null);setBody("");setMediaUrl("");setMediaKind("image");setAnimeId("");setEpisode("");setSpoiler(false);setVisibility("private");setShowAnime(false);setSearch("")};
 const edit=(p:FeedPost)=>{setDraft(p);setBody(p.text);setMediaUrl(p.media?.url??"");setMediaKind(p.media?.kind??"image");setAnimeId(String(p.animeId||""));setEpisode(String(p.episode||""));setSpoiler(p.spoiler);setVisibility(p.visibility);setShowAnime(false);input.current?.focus();input.current?.scrollIntoView({block:"center"})};
 const selected=anime.find(a=>String(a.id)===animeId)??(draft?.animeId&&String(draft.animeId)===animeId?{id:draft.animeId,title:draft.animeTitle??"MAL #"+draft.animeId}:undefined);
 const matches=anime.filter(a=>a.title.toLowerCase().includes(search.toLowerCase())).slice(0,30);
 return <section className="feed-shell"><form className="feed-composer" onSubmit={e=>{e.preventDefault();if((!body.trim()&&!mediaUrl)||!validMedia||body.length>4000||(episode&&(!Number.isSafeInteger(Number(episode))||Number(episode)<1)))return;const p:FeedPost={id:draft?.id||crypto.randomUUID(),createdAt:draft?.createdAt||new Date().toISOString(),text:body.trim(),media:mediaUrl?{kind:mediaKind,url:mediaUrl}:undefined,visibility,spoiler,animeId:selected?.id,animeTitle:selected?.title,episode:episode?Number(episode):undefined};onChange([...posts.filter(x=>x.id!==p.id),p]);reset()}}>
 <img className="feed-avatar" src={avatar} alt="VonPeco"/><div className="feed-composer-content">{draft&&<small className="feed-anime">Editando publicación</small>}<textarea ref={input} aria-label="Publicación" placeholder="Qué estás viendo?" maxLength={4000} rows={3} value={body} onChange={e=>setBody(e.target.value)}/>
 <div className="feed-options"><button className="feed-chip" type="button" aria-expanded={showAnime} onClick={()=>setShowAnime(!showAnime)} title="Asociar anime"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="m10 8 5 3-5 3zM9 21h6"/></svg><span>{selected?.title??"Agregar anime"}</span></button><label className="feed-chip feed-episode">EP <input aria-label="Episodio" type="number" min="1" step="1" placeholder="—" value={episode} onChange={e=>setEpisode(e.target.value)}/></label><button className={"feed-chip"+(spoiler?" selected":"")} type="button" aria-pressed={spoiler} onClick={()=>setSpoiler(!spoiler)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10 10a3 3 0 004 4M6 6C3 8 2 12 2 12s4 7 10 7c2 0 4-.7 5-1.5M9 5c1-.5 2-.5 3-.5 6 0 10 7.5 10 7.5s-1 2-3 4"/></svg>Spoiler</button></div>
 {showAnime&&<div className="feed-picker"><input aria-label="Buscar anime" placeholder="Buscar en tu lista" value={search} onChange={e=>setSearch(e.target.value)}/><div className="feed-results"><button type="button" onClick={()=>{setAnimeId("");setShowAnime(false)}}>Sin anime asociado</button>{matches.map(a=><button key={a.id} type="button" onClick={()=>{setAnimeId(String(a.id));setShowAnime(false);setSearch("")}}>{a.title}</button>)}{!matches.length&&<small>No hay resultados en tu lista.</small>}</div></div>}
 <div className="feed-picker"><label>Adjuntar multimedia <select aria-label="Tipo de multimedia" value={mediaKind} onChange={e=>setMediaKind(e.target.value as "image"|"video")}><option value="image">Imagen / GIF</option><option value="video">Video / YouTube</option></select></label><input aria-label="Enlace multimedia" type="url" placeholder="https://..." value={mediaUrl} onChange={e=>setMediaUrl(e.target.value)} maxLength={2048}/>{!validMedia&&<small>Usá un enlace HTTPS válido.</small>}</div><div className="feed-toolbar"><button type="button" className="feed-chip feed-visibility" onClick={()=>setVisibility(v=>v==="private"?"public":"private")} aria-label={"Visibilidad: "+(visibility==="private"?"Privada":"Pública")}><svg viewBox="0 0 24 24" aria-hidden="true">{visibility==="private"?<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></>:<><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></>}</svg>{visibility==="private"?"Privado":"Público"}</button><div className="feed-submit"><small>{body.length}/4000</small>{draft&&<button className="feed-chip" type="button" onClick={reset}>Cancelar</button>}<button className="feed-send" type="submit" disabled={(!body.trim()&&!mediaUrl)||!validMedia}>{draft?"Guardar":"Post"}</button></div></div>{visibility==="public"&&<small className="feed-notice">Visible al actualizar tu página pública.</small>}</div></form><FeedTimeline posts={posts} onEdit={edit} onDelete={id=>onChange(posts.filter(p=>p.id!==id))}/></section>;
}
