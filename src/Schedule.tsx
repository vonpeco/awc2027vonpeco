import { useEffect, useState } from "react";

type Airing = {title:string; route:string; romaji?:string; english?:string; episodeDate:string; episodeNumber:number; imageVersionRoute?:string; airingStatus?:string; delayedUntil?:string; delayedText?:string; donghua?:boolean; airType?:string};
const zone="America/Argentina/Buenos_Aires";
const dateKey=(d:Date)=>new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
const time=(d:string)=>new Intl.DateTimeFormat("es-AR",{timeZone:zone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(d));
export default function Schedule(){
 const [items,setItems]=useState<Airing[]>([]);
 const [error,setError]=useState("");
 const [loading,setLoading]=useState(true);
 const [query,setQuery]=useState("");
 const [hideChinese,setHideChinese]=useState(false);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  async function load(){try{
   const response=await fetch("https://vonpeco-schedule.madcapsoru.workers.dev/api/schedule",{signal:controller.signal});
   if(!response.ok)throw new Error("HTTP "+response.status);
   const data:unknown=await response.json();
   if(!Array.isArray(data))throw new Error("Respuesta inesperada");
   const valid=data.filter((x):x is Airing=>!!x&&typeof x.title==="string"&&typeof x.route==="string"&&typeof x.episodeDate==="string"&&Number.isFinite(Date.parse(x.episodeDate))&&typeof x.episodeNumber==="number");
   if(data.length&&!valid.length)throw new Error("No se reconocieron las emisiones");
   if(!controller.signal.aborted){setItems(valid);setError("");}
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Error de conexión");}finally{if(!controller.signal.aborted)setLoading(false);}}
  void load();const timer=setInterval(()=>void load(),300000);
  return()=>{controller.abort();clearInterval(timer);};
 },[revision]);
 const today=dateKey(new Date());
 const anchor=new Date(today+"T12:00:00Z");
 anchor.setUTCDate(anchor.getUTCDate()-((anchor.getUTCDay()+6)%7));
 const days=Array.from({length:7},(_,i)=>{const d=new Date(anchor);d.setUTCDate(d.getUTCDate()+i);return d;});
 const filtered=items.filter(x=>(!hideChinese||!x.donghua)&&[x.title,x.romaji,x.english].some(t=>t?.toLowerCase().includes(query.toLowerCase()))).sort((a,b)=>Date.parse(a.episodeDate)-Date.parse(b.episodeDate));
 return <section className="panel" style={{minWidth:0}}>
 <div className="panel-head"><div><h2>Schedule</h2><p>Calendario semanal SUB · Argentina (UTC−3)</p></div><button className="secondary" onClick={()=>{setLoading(true);setRevision(n=>n+1);}}>Actualizar</button></div>
 <div style={{display:"flex",gap:12,flexWrap:"wrap",alignItems:"center",marginBottom:16}}><input aria-label="Buscar anime" placeholder="Buscar anime" value={query} onChange={e=>setQuery(e.target.value)}/><label><input type="checkbox" checked={hideChinese} onChange={e=>setHideChinese(e.target.checked)}/> Ocultar donghua</label></div>
 {loading&&<p role="status">Cargando calendario…</p>}{error&&<p role="alert">No se pudo actualizar: {error}</p>}
 <div style={{overflowX:"auto"}}><div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(110px,1fr))",gap:6,minWidth:812}}>
 {days.map(day=>{const key=dateKey(day);const rows=filtered.filter(x=>dateKey(new Date(x.episodeDate))===key);return <div key={key} style={{minWidth:0}}>
 <h3 style={{margin:"0 0 8px",padding:8,textAlign:"center",fontSize:13,borderRadius:6,background:key===today?"#7651b5":"transparent",color:key===today?"white":undefined}}>{new Intl.DateTimeFormat("es-AR",{weekday:"short",day:"numeric",month:"numeric",timeZone:zone}).format(day)}</h3>
 {rows.map(x=>{const delayed=x.airingStatus?.startsWith("delayed");return <a key={x.route+"-"+x.episodeDate+"-"+x.episodeNumber} href={"https://animeschedule.net/anime/"+encodeURIComponent(x.route)} target="_blank" rel="noreferrer" style={{display:"block",color:"inherit",textDecoration:"none",marginBottom:8}}>
 <div style={{fontSize:11,display:"flex",justifyContent:"space-between"}}><span>EP {x.episodeNumber}</span><span>{time(x.episodeDate)}</span></div>
 <div style={{position:"relative",aspectRatio:"2/3",background:"#25222d",borderRadius:5,overflow:"hidden"}}>
 {x.imageVersionRoute&&<img loading="lazy" alt="" src={"https://img.animeschedule.net/production/assets/public/img/"+x.imageVersionRoute} style={{width:"100%",height:"100%",objectFit:"cover"}} onError={e=>{e.currentTarget.style.display="none";}}/>}
 <span style={{position:"absolute",top:4,left:4,background:delayed?"#a14c25":"#29252e",color:"white",padding:"2px 4px",fontSize:10}}>{delayed?"RETRASADO":(x.airType||"sub").toUpperCase()}</span>
 <span style={{position:"absolute",bottom:0,left:0,right:0,padding:"20px 5px 6px",background:"linear-gradient(transparent,rgba(0,0,0,.95))",color:"white",fontSize:12,lineHeight:1.2}}>{x.title}</span></div>
 {delayed&&<small>{x.delayedText||"Retrasado"}{x.delayedUntil&&!x.delayedUntil.startsWith("0001")?" · "+x.delayedUntil.slice(0,10):""}</small>}
 </a>;})}{!rows.length&&!loading&&<small>Sin emisiones</small>}</div>;})}
 </div></div><p><small>Datos de emisión: <a href="https://animeschedule.net/" target="_blank" rel="noreferrer">AnimeSchedule</a></small></p></section>;
}
