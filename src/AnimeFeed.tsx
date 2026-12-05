import {FeedComments} from "./FeedComments";
import { useEffect, useRef, useState } from "react";
import avatar from "../avatar.png";
import "./anime-feed.css";
import {readFeedImage, uploadFeedImage, type CloudImage} from "./feedMedia";
export type FeedPost = {id:string;text:string;createdAt:string;visibility:"private"|"public";spoiler:boolean;pinned?:boolean;draft?:boolean;customDate?:boolean;tags?:string[];gallery?:string[];cloudGallery?:CloudImage[];animeId?:number;animeTitle?:string;episode?:number;media?:{kind:"image"|"video";url:string}|CloudImage};
function youtubeId(value:string) {
 try {
  const u=new URL(value); if(u.protocol!=="https:")return null;
  const host=u.hostname.toLowerCase();
  const parts=u.pathname.split("/").filter(Boolean);
  const id=host==="youtu.be"?parts[0]:["youtube.com","www.youtube.com","m.youtube.com","www.youtube-nocookie.com"].includes(host)?(u.pathname==="/watch"?u.searchParams.get("v"):["embed","shorts","live"].includes(parts[0])?parts[1]:null):null;
  return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:null;
 } catch {return null;}
}
function YouTubePreview({id}:{id:string}) {
 const [playing,setPlaying]=useState(false);
 const watch="https://www.youtube.com/watch?v="+id;
 return <div className="feed-youtube">{playing?<iframe title="Video de YouTube" src={"https://www.youtube-nocookie.com/embed/"+id+"?autoplay=1"} referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen/>:<button type="button" className="feed-youtube-preview" aria-label="Reproducir video de YouTube" onClick={()=>setPlaying(true)}><img src={"https://i.ytimg.com/vi/"+id+"/hqdefault.jpg"} alt="" loading="lazy" referrerPolicy="no-referrer"/><span className="feed-youtube-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span></button>}<a className="feed-youtube-source" href={watch} target="_blank" rel="noopener noreferrer">youtube.com ↗</a></div>;
}
function CloudAttachment({image,api,syncCode,slug,postId,preview=false}:{
 image:CloudImage;api:string;syncCode?:string;slug?:string;postId?:string;preview?:boolean
}) {
 const [src,setSrc]=useState("");
 const [error,setError]=useState(false);
 useEffect(()=>{
  if(!syncCode) return;
  const controller=new AbortController();
  let objectUrl="";
  setSrc("");
  setError(false);
  readFeedImage(api,syncCode,image,controller.signal).then(blob=>{
   if(controller.signal.aborted) return;
   objectUrl=URL.createObjectURL(blob);
   setSrc(objectUrl);
  }).catch(()=>{if(!controller.signal.aborted)setError(true)});
  return ()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl)};
 },[api,image,syncCode]);
 const publicSrc=slug&&postId ? api+"/api/media?"+new URLSearchParams({slug,post:postId,media:image.mediaId}) : "";
 const source=syncCode?src:publicSrc;
 if(error)return <small role="status">Imagen no disponible.</small>;
 if(!source)return syncCode?<small role="status">Cargando imagen…</small>:null;
 return <img className={"feed-media"+(preview?" feed-preview":"")} src={source}
  alt={preview?"Vista previa del adjunto":"Imagen adjunta"} loading="lazy" referrerPolicy="no-referrer"
  onError={()=>setError(true)}/>;
}
function Media({post,api,syncCode,slug}:{post:FeedPost;api?:string;syncCode?:string;slug?:string}) {
 if(post.gallery?.length)return <div className={"feed-gallery gallery-"+post.gallery.length}>{post.gallery.map((url,i)=><a key={i} href={url} target="_blank" rel="noopener noreferrer" aria-label={"Abrir imagen "+(i+1)}><img src={url} alt={"Imagen adjunta "+(i+1)} loading="lazy" referrerPolicy="no-referrer"/></a>)}</div>;
 const m=post.media;
 if(!m)return null;
 if(m.kind==="cloudinary"&&api){
  const images=[m,...(post.cloudGallery??[])];
  const attachments=images.map(image=><CloudAttachment key={image.mediaId} image={image} api={api} syncCode={syncCode} slug={slug} postId={post.id}/>);
  return images.length===1?attachments[0]:<div className={"feed-gallery gallery-"+images.length}>{attachments}</div>;
 }
 if(m.kind==="cloudinary")return null;
 if(!/^https:\/\//i.test(m.url))return null;
 const id=youtubeId(m.url);
 if(id)return <YouTubePreview key={id} id={id}/>;
 return m.kind==="video"?<><video className="feed-media" src={m.url} controls preload="none" playsInline/><a className="feed-anime" href={m.url} target="_blank" rel="noopener noreferrer">Abrir video ↗</a></>:<img className="feed-media" src={m.url} alt="Imagen adjunta" loading="lazy" referrerPolicy="no-referrer"/>;
}
function PostContent({post,api,syncCode,slug}:{post:FeedPost;api?:string;syncCode?:string;slug?:string}) {
 const [revealed,setRevealed]=useState(false);
 const text=<p className="feed-text">{post.text}</p>;
 const media=<Media post={post} api={api} syncCode={syncCode} slug={slug}/>;
 return post.spoiler
  ? <details onToggle={e=>setRevealed(e.currentTarget.open)}><summary>Mostrar spoiler</summary>{text}{revealed&&media}</details>
  : <>{text}{media}</>;
}
function FeedLike({api,slug,post}:{api:string;slug:string;post:string}){
 const [visitor]=useState(()=>{try{const old=localStorage.getItem("feed-like-visitor");if(old&&/^[a-f0-9-]{36}$/.test(old))return old;const id=crypto.randomUUID();localStorage.setItem("feed-like-visitor",id);return id}catch{return ""}});
 const [state,setState]=useState<{count:number;liked:boolean}|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState(false);
 const url=api+"/api/likes?"+new URLSearchParams({slug,post,visitor});
 useEffect(()=>{if(!visitor)return;let active=true;fetch(url).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(v=>{if(active)setState(v)}).catch(()=>{});return()=>{active=false}},[url,visitor]);
 if(!state)return null;
 return <><button className={"feed-like"+(state.liked?" liked":"")} type="button" aria-label={state.liked?"Quitar me gusta":"Me gusta"} aria-pressed={state.liked} disabled={busy} onClick={async()=>{setBusy(true);setError(false);try{const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({liked:!state.liked})});if(!r.ok)throw Error();setState(await r.json())}catch{setError(true)}finally{setBusy(false)}}}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>{state.count}</button>{error&&<small role="status">No se pudo guardar el like.</small>}</>;
}
export function FeedTimeline({posts,onEdit,onDelete,onPin,likesApi,slug,mediaApi,syncCode}:{likesApi?:string;slug?:string;mediaApi?:string;syncCode?:string;posts:FeedPost[];onEdit?:(post:FeedPost)=>void;onDelete?:(id:string)=>void;onPin?:(id:string)=>void}) {
 const [query,setQuery]=useState("");
 const [copied,setCopied]=useState("");
 const postLink=(id:string)=>{const u=new URL(window.location.href);u.searchParams.set("post",id);u.hash="";return u.href};
 const [animeFilter,setAnimeFilter]=useState("all");
 const [tagFilter,setTagFilter]=useState("");
 const [visibilityFilter,setVisibilityFilter]=useState("all");
 const normalize=(v:string)=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const animeOptions=[...new Map(posts.filter(p=>p.animeId!=null).map(p=>[String(p.animeId),p.animeTitle||"MAL #"+p.animeId])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
 const tagOptions=[...new Set(posts.flatMap(p=>(p.tags??[]).map(t=>normalize(t))))].sort();
 const visible=posts.filter(p=>(!tagFilter||(p.tags??[]).some(t=>normalize(t)===tagFilter))&&(animeFilter==="all"||(animeFilter==="none"?p.animeId==null:String(p.animeId)===animeFilter))&&(!onEdit||visibilityFilter==="all"||p.visibility===visibilityFilter)&&normalize([p.spoiler&&!onEdit?"":p.text,p.animeTitle??"",...(p.tags??[]),p.episode?"EP "+p.episode:""].join(" ")).includes(normalize(query.trim())));
 return <section className="feed-timeline" aria-label="Feed"><div className="feed-picker" style={{display:"grid",gap:8,marginBottom:12}}><input type="search" aria-label="Buscar publicaciones" placeholder="Buscar publicaciones" value={query} onChange={e=>setQuery(e.target.value)}/><div className="feed-options"><select aria-label="Filtrar por anime" value={animeFilter} onChange={e=>setAnimeFilter(e.target.value)} style={{maxWidth:"100%",minWidth:0}}><option value="all">Todos los anime</option><option value="none">Sin anime asociado</option>{animeOptions.map(([id,title])=><option key={id} value={id}>{title}</option>)}</select>{tagOptions.length>0&&<select aria-label="Filtrar por etiqueta" value={tagFilter} onChange={e=>setTagFilter(e.target.value)}><option value="">Todas las etiquetas</option>{tagOptions.map(t=><option key={t} value={t}>#{t}</option>)}</select>}{onEdit&&<select aria-label="Filtrar visibilidad" value={visibilityFilter} onChange={e=>setVisibilityFilter(e.target.value)}><option value="all">Todas</option><option value="public">Públicas</option><option value="private">Privadas</option></select>}<button type="button" className="feed-chip" onClick={()=>{setQuery("");setTagFilter("");setAnimeFilter("all");setVisibilityFilter("all")}}>Limpiar</button></div><small className="feed-notice">{visible.length} de {posts.length} publicaciones</small></div>{[...visible].sort((a,b)=>Number(b.pinned===true)-Number(a.pinned===true)||Date.parse(b.createdAt)-Date.parse(a.createdAt)).map(p=><article className="feed-post" key={p.id}><img className="feed-avatar" src={avatar} alt=""/><div className="feed-post-content">{p.pinned&&<div className="feed-pinned"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m16 3 5 5-4 2-3 5-5-5 5-3 2-4ZM9 10l-4 4 5 5 4-4M7 17l-4 4"/></svg>Publicación fijada</div>}<div className="feed-byline"><strong>VonPeco</strong><small>{new Date(p.createdAt).toLocaleString("es-AR")}</small>{onEdit&&<span className="feed-meta">{p.visibility==="private"?"Privado":"Público"}</span>}</div>{(p.animeTitle||p.episode)&&<div className="feed-anime">{p.animeTitle}{p.episode?" · EP "+p.episode:""}</div>}<PostContent post={p} api={mediaApi??likesApi} slug={slug} syncCode={syncCode}/>{!!p.tags?.length&&<div className="feed-tags">{p.tags.map(t=><button type="button" className="feed-chip" key={t} onClick={()=>setTagFilter(normalize(t))}>#{t}</button>)}</div>}{!onEdit&&p.visibility!=="private"&&<div className="feed-post-actions feed-public-actions">{likesApi&&slug&&<FeedLike api={likesApi} slug={slug} post={p.id}/>}{likesApi&&slug?<FeedComments api={likesApi} slug={slug} post={p.id} share={<button type="button" className="feed-action" aria-label="Compartir publicación" onClick={async()=>{try{await navigator.clipboard.writeText(postLink(p.id));setCopied(p.id)}catch{window.prompt("Copiá el enlace",postLink(p.id))}}}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M5 13v8h14v-8"/></svg><span>{copied===p.id?"Copiado":"Compartir"}</span></button>}/>:<button type="button" className="feed-action" aria-label="Compartir publicación" onClick={async()=>{try{await navigator.clipboard.writeText(postLink(p.id));setCopied(p.id)}catch{window.prompt("Copiá el enlace",postLink(p.id))}}}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M5 13v8h14v-8"/></svg><span>{copied===p.id?"Copiado":"Compartir"}</span></button>}</div>}{onEdit&&<div className="feed-post-actions"><button type="button" onClick={()=>onEdit(p)}>Editar</button>{onPin&&p.visibility==="public"&&<button type="button" onClick={()=>onPin(p.id)}>{p.pinned?"Desfijar":"Fijar"}</button>}{onDelete&&<button type="button" onClick={()=>{if(window.confirm("Eliminar esta publicación?"))onDelete(p.id)}}>Eliminar</button>}</div>}</div></article>)}{!visible.length&&<p className="feed-empty">{posts.length?"No hay publicaciones que coincidan con los filtros.":"Todavía no hay publicaciones."}</p>}</section>;
}
const emojiGroups=[{"name":"Caras","items":[{"emoji":"😀","label":"sonrisa"},{"emoji":"😂","label":"risa"},{"emoji":"🤣","label":"carcajada"},{"emoji":"🥹","label":"emoción"},{"emoji":"😭","label":"llanto"},{"emoji":"😍","label":"enamorado"},{"emoji":"🥰","label":"cariño"},{"emoji":"😎","label":"genial"},{"emoji":"🤔","label":"pensar"},{"emoji":"😮","label":"sorpresa"},{"emoji":"😳","label":"vergüenza"},{"emoji":"😤","label":"enfado"},{"emoji":"💀","label":"calavera"},{"emoji":"🤡","label":"payaso"},{"emoji":"🫠","label":"derretido"},{"emoji":"🥺","label":"suplicar"},{"emoji":"😩","label":"cansancio"},{"emoji":"😴","label":"dormir"},{"emoji":"😅","label":"nervios"},{"emoji":"😆","label":"risa"},{"emoji":"🙃","label":"revés"},{"emoji":"😏","label":"sonrisa"},{"emoji":"😱","label":"miedo"},{"emoji":"🤯","label":"explosión"}]},{"name":"Gestos","items":[{"emoji":"👀","label":"ojos"},{"emoji":"🙌","label":"celebración"},{"emoji":"👏","label":"aplauso"},{"emoji":"👍","label":"pulgar"},{"emoji":"👎","label":"pulgar abajo"},{"emoji":"🫶","label":"corazón manos"},{"emoji":"🙏","label":"gracias"},{"emoji":"✌️","label":"paz"},{"emoji":"🤝","label":"acuerdo"},{"emoji":"💪","label":"fuerza"}]},{"name":"Corazones","items":[{"emoji":"💜","label":"violeta"},{"emoji":"❤️","label":"rojo"},{"emoji":"🩷","label":"rosa"},{"emoji":"💙","label":"azul"},{"emoji":"🖤","label":"negro"},{"emoji":"🤍","label":"blanco"},{"emoji":"💔","label":"roto"},{"emoji":"💕","label":"amor"},{"emoji":"✨","label":"brillo"},{"emoji":"🔥","label":"fuego"},{"emoji":"💯","label":"cien"},{"emoji":"⭐","label":"estrella"}]},{"name":"Anime y otros","items":[{"emoji":"🎬","label":"cine"},{"emoji":"🤖","label":"robot"},{"emoji":"🗿","label":"estatua"},{"emoji":"🎉","label":"fiesta"},{"emoji":"🎵","label":"música"},{"emoji":"🎮","label":"juego"},{"emoji":"🍿","label":"pochoclo"},{"emoji":"🍜","label":"ramen"},{"emoji":"🌸","label":"flor"},{"emoji":"🌙","label":"luna"},{"emoji":"☀️","label":"sol"},{"emoji":"🚀","label":"cohete"},{"emoji":"⚔️","label":"espadas"},{"emoji":"🎨","label":"arte"},{"emoji":"📺","label":"televisión"}]}];
export default function AnimeFeed({posts,onChange,anime,api,syncCode}:{api:string;syncCode:string;posts:FeedPost[];onChange:(posts:FeedPost[])=>void;anime:{id:number;title:string}[]}) {
 const [draft,setDraft]=useState<FeedPost|null>(null);
 const [body,setBody]=useState("");
 const [tags,setTags]=useState<string[]>([]);
 const [tagInput,setTagInput]=useState("");
 const [showTags,setShowTags]=useState(false);
 const tagKey=(t:string)=>t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const cleanTag=(t:string)=>t.trim().replace(/^#+/,"").trim().replace(/\s+/g," ");
 const pendingTag=cleanTag(tagInput);
 const allTags=pendingTag&&!tags.some(t=>tagKey(t)===tagKey(pendingTag))?[...tags,pendingTag]:tags;
 const validTags=allTags.length<=10&&allTags.every(t=>t.length>0&&t.length<=30);
 const addTag=()=>{if(validTags){setTags(allTags);setTagInput("")}};
 const suggestedTags=[...new Map(posts.flatMap(p=>(p.tags??[]).map(t=>[tagKey(t),t] as const))).values()].filter(t=>!tags.some(x=>tagKey(x)===tagKey(t))&&tagKey(t).includes(tagKey(pendingTag))).slice(0,8);
 const [customDate,setCustomDate]=useState("");
 const [showDate,setShowDate]=useState(false);
 const localDate=(iso:string)=>{const d=new Date(iso);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};
 const validDate=!customDate||Number.isFinite(new Date(customDate).getTime());
 const [mediaUrl,setMediaUrl]=useState("");
 const [extraImages,setExtraImages]=useState<string[]>([]);
 const images=[mediaUrl,...extraImages].map(url=>url.trim()).filter(Boolean);
 const validUrl=(url:string)=>/^https:\/\/[^\s]+$/i.test(url)&&url.length<=2048;
 const [cloudImages,setCloudImages]=useState<CloudImage[]>([]);
 const [uploadError,setUploadError]=useState("");
 const [uploading,setUploading]=useState(false);
 const upload=useRef<AbortController|null>(null);
 useEffect(()=>()=>upload.current?.abort(),[api,syncCode]);
 async function attachImages(files:File[]) {
  if(!files.length||upload.current)return;
  if(cloudImages.length+files.length>4){
   setUploadError("Podés adjuntar hasta cuatro imágenes.");
   return;
  }
  if(files.some(file=>file.size>5*1024*1024)){
   setUploadError("Cada imagen puede pesar hasta 5 MiB.");
   return;
  }
  const controller=new AbortController();
  upload.current=controller;
  setUploadError("");
  setUploading(true);
  try {
   for(const file of files){
    const image=await uploadFeedImage(api,syncCode,file,controller.signal);
    if(controller.signal.aborted)return;
    setCloudImages(items=>[...items,image]);
    setMediaUrl("");
    setExtraImages([]);
    setMediaKind("image");
   }
  } catch(error) {
   if(!controller.signal.aborted)setUploadError(error instanceof Error?error.message:"No se pudo subir la imagen.");
  } finally {
   if(upload.current===controller){upload.current=null;setUploading(false)}
  }
 }
 function clearUpload() {
  upload.current?.abort();
  upload.current=null;
  setUploading(false);
  setUploadError("");
 }

 const [showMedia,setShowMedia]=useState(false);
 const [mediaKind,setMediaKind]=useState<"image"|"video">("image");
 const validMedia=mediaKind==="image"?images.length<=4&&images.every(validUrl):!extraImages.length&&(!mediaUrl||validUrl(mediaUrl));
 const hasMedia=cloudImages.length>0||(mediaKind==="image"?images.length>0:!!mediaUrl);
 const [animeId,setAnimeId]=useState("");
 const [episode,setEpisode]=useState("");
 const [spoiler,setSpoiler]=useState(false);
 const [visibility,setVisibility]=useState<FeedPost["visibility"]>("private");
 const [showAnime,setShowAnime]=useState(false);
 const [search,setSearch]=useState("");
 const input=useRef<HTMLTextAreaElement>(null);
 const [showEmoji,setShowEmoji]=useState(false);
 const [emojiQuery,setEmojiQuery]=useState("");
 const [emojiGroup,setEmojiGroup]=useState("Caras");
 const [recentEmoji,setRecentEmoji]=useState<string[]>(()=>{try{const v=JSON.parse(localStorage.getItem("feed-recent-emoji")||"[]");return Array.isArray(v)?v.filter(x=>typeof x==="string"&&emojiGroups.some(g=>g.items.some(i=>i.emoji===x))).slice(0,16):[]}catch{return []}});
 const insertEmoji=(emoji:string)=>{const el=input.current;const start=el?.selectionStart??body.length;const end=el?.selectionEnd??start;const next=body.slice(0,start)+emoji+body.slice(end);if(next.length>4000)return;setBody(next);const recent=[emoji,...recentEmoji.filter(x=>x!==emoji)].slice(0,16);setRecentEmoji(recent);try{localStorage.setItem("feed-recent-emoji",JSON.stringify(recent))}catch{}requestAnimationFrame(()=>{input.current?.focus();input.current?.setSelectionRange(start+emoji.length,start+emoji.length)})};
 const emojiItems=emojiQuery.trim()?emojiGroups.flatMap(g=>g.items).filter(i=>(i.emoji+" "+i.label).toLowerCase().includes(emojiQuery.trim().toLowerCase())):emojiGroup==="Recientes"?recentEmoji.map(emoji=>({emoji,label:emojiGroups.flatMap(g=>g.items).find(i=>i.emoji===emoji)?.label??emoji})):emojiGroups.find(g=>g.name===emojiGroup)?.items??[];

 const reset=()=>{clearUpload();setCloudImages([]);setDraft(null);setTags([]);setTagInput("");setShowTags(false);setCustomDate("");setShowDate(false);setShowEmoji(false);setEmojiQuery("");setShowMedia(false);setBody("");setMediaUrl("");setExtraImages([]);setMediaKind("image");setAnimeId("");setEpisode("");setSpoiler(false);setVisibility("private");setShowAnime(false);setSearch("")};
 const edit=(p:FeedPost)=>{clearUpload();setCloudImages(p.media?.kind==="cloudinary"?[p.media,...(p.cloudGallery??[])]:[]);setDraft(p);setTags(p.tags??[]);setTagInput("");setShowTags(!!p.tags?.length);setCustomDate(p.draft?(p.customDate?localDate(p.createdAt):""):localDate(p.createdAt));setShowDate(false);setShowEmoji(false);setEmojiQuery("");setShowMedia(Boolean(p.media||p.gallery?.length));setBody(p.text);setMediaUrl(p.gallery?.[0]??(p.media?.kind==="cloudinary"?"":p.media?.url??""));setExtraImages(p.gallery?.slice(1)??[]);setMediaKind(p.media?.kind==="video"?"video":"image");setAnimeId(String(p.animeId||""));setEpisode(String(p.episode||""));setSpoiler(p.spoiler);setVisibility(p.draft?"private":p.visibility);setShowAnime(false);input.current?.focus();input.current?.scrollIntoView({block:"center"})};
 const selected=anime.find(a=>String(a.id)===animeId)??(draft?.animeId&&String(draft.animeId)===animeId?{id:draft.animeId,title:draft.animeTitle??"MAL #"+draft.animeId}:undefined);
 const matches=anime.filter(a=>a.title.toLowerCase().includes(search.toLowerCase())).slice(0,30);
 const save=(asDraft:boolean)=>{if((uploading||(!body.trim()&&!hasMedia))||!validMedia||!validDate||!validTags||body.length>4000||(episode&&(!Number.isSafeInteger(Number(episode))||Number(episode)<1)))return;const p:FeedPost={id:draft?.id||crypto.randomUUID(),createdAt:customDate?(draft&&localDate(draft.createdAt)===customDate?draft.createdAt:new Date(customDate).toISOString()):new Date().toISOString(),customDate:!!customDate,text:body.trim(),tags:allTags,media:cloudImages[0]??(mediaKind==="video"&&mediaUrl?{kind:"video",url:mediaUrl}:images.length===1?{kind:"image",url:images[0]}:undefined),cloudGallery:cloudImages.length>1?cloudImages.slice(1):undefined,gallery:!cloudImages.length&&mediaKind==="image"&&images.length>1?images:undefined,visibility:asDraft?"private":visibility,draft:asDraft,spoiler,pinned:!asDraft&&visibility==="public"&&posts.find(x=>x.id===draft?.id)?.pinned===true,animeId:selected?.id,animeTitle:selected?.title,episode:episode?Number(episode):undefined};onChange([...posts.filter(x=>x.id!==p.id),p]);reset()};
 return <section className="feed-shell"><form className="feed-composer" onSubmit={e=>{e.preventDefault();save(false)}}>
 <img className="feed-avatar" src={avatar} alt="VonPeco"/><div className="feed-composer-content">{draft&&<small className="feed-anime">{draft.draft?"Editando borrador":"Editando publicación"}</small>}<textarea ref={input} aria-label="Publicación" placeholder="Qué estás viendo?" maxLength={4000} rows={3} value={body} onChange={e=>setBody(e.target.value)}/>
 <div className="feed-options"><button className={"feed-chip"+(showEmoji?" selected":"")} type="button" aria-expanded={showEmoji} aria-label="Emojis" onClick={()=>setShowEmoji(v=>!v)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 14a4 4 0 008 0M9 9h.01M15 9h.01"/></svg>Emojis</button><button className={"feed-chip"+(showMedia||hasMedia||extraImages.length>0?" selected":"")} type="button" aria-expanded={showMedia} onClick={()=>setShowMedia(v=>!v)}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 4 4 3-3 5 5"/></svg>Multimedia</button><button className="feed-chip" type="button" aria-expanded={showAnime} onClick={()=>setShowAnime(!showAnime)} title="Asociar anime"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="m10 8 5 3-5 3zM9 21h6"/></svg><span>{selected?.title??"Agregar anime"}</span></button><label className="feed-chip feed-episode">EP <input aria-label="Episodio" type="number" min="1" step="1" placeholder="—" value={episode} onChange={e=>setEpisode(e.target.value)}/></label><button className={"feed-chip"+(spoiler?" selected":"")} type="button" aria-pressed={spoiler} onClick={()=>setSpoiler(!spoiler)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10 10a3 3 0 004 4M6 6C3 8 2 12 2 12s4 7 10 7c2 0 4-.7 5-1.5M9 5c1-.5 2-.5 3-.5 6 0 10 7.5 10 7.5s-1 2-3 4"/></svg>Spoiler</button></div>
 {showEmoji&&<div className="feed-picker feed-emoji-picker" aria-label="Selector de emojis"><input type="search" aria-label="Buscar emojis" placeholder="Buscar emojis" value={emojiQuery} onChange={e=>setEmojiQuery(e.target.value)}/><div className="feed-emoji-tabs">{["Recientes",...emojiGroups.map(g=>g.name)].map(name=><button type="button" key={name} className={"feed-chip"+(emojiGroup===name?" selected":"")} aria-pressed={emojiGroup===name} onClick={()=>{setEmojiGroup(name);setEmojiQuery("")}}>{name}</button>)}</div><div className="feed-emoji-grid">{emojiItems.map(i=><button key={i.emoji} type="button" aria-label={i.label} title={i.label} onClick={()=>insertEmoji(i.emoji)}>{i.emoji}</button>)}</div>{!emojiItems.length&&<small>{emojiGroup==="Recientes"&&!emojiQuery?"Todavía no usaste emojis.":"Sin resultados."}</small>}</div>}
 {showAnime&&<div className="feed-picker"><input aria-label="Buscar anime" placeholder="Buscar en tu lista" value={search} onChange={e=>setSearch(e.target.value)}/><div className="feed-results"><button type="button" onClick={()=>{setAnimeId("");setShowAnime(false)}}>Sin anime asociado</button>{matches.map(a=><button key={a.id} type="button" onClick={()=>{setAnimeId(String(a.id));setShowAnime(false);setSearch("")}}>{a.title}</button>)}{!matches.length&&<small>No hay resultados en tu lista.</small>}</div></div>}
 {(showMedia||hasMedia||extraImages.length>0)&&<div className="feed-picker feed-attachment">{syncCode&&<label>Subir imágenes <input aria-label="Subir imágenes" type="file" multiple disabled={uploading||cloudImages.length>=4} accept="image/jpeg,image/png,image/gif,image/webp" onChange={e=>{const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value="";void attachImages(files)}}/></label>}
 {uploading&&<small role="status">Subiendo imágenes…</small>}{uploadError&&<small role="alert">{uploadError}</small>}
 {cloudImages.map((image,index)=><div key={image.mediaId}>
  <CloudAttachment image={image} api={api} syncCode={syncCode} preview/>
  <button type="button" className="feed-chip" disabled={uploading} onClick={()=>setCloudImages(items=>items.filter(item=>item.mediaId!==image.mediaId))}>Quitar imagen {index+1}</button>
 </div>)}
 {!cloudImages.length&&<><label>Adjuntar multimedia <select aria-label="Tipo de multimedia" value={mediaKind} onChange={e=>{setMediaKind(e.target.value as "image"|"video");setExtraImages([])}} disabled={extraImages.length>0}><option value="image">Imagen / GIF</option><option value="video">Video / YouTube</option></select></label><input aria-label="Enlace multimedia" type="url" placeholder="https://..." value={mediaUrl} onChange={e=>{clearUpload();setMediaUrl(e.target.value)}} maxLength={2048}/>{!validMedia&&<small>Usá un enlace HTTPS válido.</small>}{mediaUrl&&<button type="button" className="feed-chip" onClick={()=>setMediaUrl("")}>Quitar adjunto</button>}{mediaKind==="image"&&<><div className="feed-gallery-inputs">{extraImages.map((url,i)=><div key={i}><input type="url" aria-label={"Enlace imagen "+(i+2)} placeholder="https://..." maxLength={2048} value={url} onChange={e=>setExtraImages(v=>v.map((x,j)=>j===i?e.target.value:x))}/><button type="button" className="feed-chip" aria-label={"Quitar imagen "+(i+2)} onClick={()=>setExtraImages(v=>v.filter((_,j)=>j!==i))}>×</button></div>)}</div>{extraImages.length<3&&<button type="button" className="feed-chip" onClick={()=>setExtraImages(v=>[...v,""])}>+ Agregar imagen</button>}<small>{images.length}/4 imágenes o GIF</small>{validMedia&&images.length>0&&<div className={"feed-gallery gallery-"+images.length}>{images.map((url,i)=><img key={i} src={url} alt={"Vista previa "+(i+1)} referrerPolicy="no-referrer"/>)}</div>}</>}</>}</div>}<div className="feed-tag-editor"><button type="button" className="feed-chip" aria-expanded={showTags} onClick={()=>setShowTags(v=>!v)}># Etiquetas{tags.length?" ("+tags.length+")":""}</button>{showTags&&<div className="feed-picker"><div className="feed-tags">{tags.map(t=><button key={t} type="button" className="feed-chip" aria-label={"Quitar etiqueta "+t} onClick={()=>setTags(tags.filter(x=>x!==t))}>#{t} ×</button>)}</div><div className="feed-tag-input"><input aria-label="Nueva etiqueta" placeholder="Ej. Sakuga" maxLength={31} value={tagInput} onChange={e=>setTagInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addTag()}}}/><button type="button" className="feed-chip" disabled={!pendingTag||!validTags} onClick={addTag}>Agregar</button></div>{!validTags&&<small>Hasta 10 etiquetas de 30 caracteres.</small>}<div className="feed-tags">{suggestedTags.map(t=><button type="button" key={t} className="feed-chip" disabled={tags.length>=10} onClick={()=>{setTags([...tags,t]);setTagInput("")}}>+ {t}</button>)}</div></div>}</div><div className="feed-date"><button type="button" className="feed-chip" aria-expanded={showDate} onClick={()=>setShowDate(v=>!v)}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>{customDate?new Date(customDate).toLocaleString("es-AR"):"Fecha actual"}</button>{showDate&&<div className="feed-date-fields"><label>Fecha y hora local <input type="datetime-local" aria-label="Fecha y hora de publicación" value={customDate} onChange={e=>setCustomDate(e.target.value)}/></label><button type="button" className="feed-chip" onClick={()=>setCustomDate("")}>Usar fecha actual</button></div>}</div><div className="feed-toolbar"><button type="button" className="feed-chip feed-visibility" onClick={()=>setVisibility(v=>v==="private"?"public":"private")} aria-label={"Visibilidad: "+(visibility==="private"?"Privada":"Pública")}><svg viewBox="0 0 24 24" aria-hidden="true">{visibility==="private"?<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></>:<><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></>}</svg>{visibility==="private"?"Privado":"Público"}</button><div className="feed-submit"><small>{body.length}/4000</small>{draft&&<button className="feed-chip" type="button" onClick={reset}>Cancelar</button>}{(!draft||draft.draft)&&<button className="feed-chip" type="button" disabled={(uploading||(!body.trim()&&!hasMedia))||!validMedia||!validDate} onClick={()=>save(true)}>Guardar borrador</button>}<button className="feed-send" type="submit" disabled={(uploading||(!body.trim()&&!hasMedia))||!validMedia}>{draft?.draft?"Publicar":draft?"Guardar":"Post"}</button></div></div>{visibility==="public"&&<small className="feed-notice">Visible al actualizar tu página pública.</small>}</div></form><details className="feed-drafts"><summary>Borradores ({posts.filter(p=>p.draft).length})</summary>{posts.filter(p=>p.draft).map(p=><div className="feed-draft-row" key={p.id}><p>{p.text||p.animeTitle||"Borrador multimedia"}</p><div className="feed-post-actions"><button type="button" onClick={()=>edit(p)}>Continuar</button><button type="button" onClick={()=>{if(window.confirm("Eliminar este borrador?")){onChange(posts.filter(x=>x.id!==p.id));if(draft?.id===p.id)reset()}}}>Eliminar</button></div></div>)}</details><FeedTimeline mediaApi={api} syncCode={syncCode} posts={posts.filter(p=>!p.draft)} onEdit={edit} onPin={id=>onChange(posts.map(p=>({...p,pinned:p.id===id&&p.visibility==="public"&&!p.pinned})))} onDelete={id=>onChange(posts.filter(p=>p.id!==id))}/></section>;
}
