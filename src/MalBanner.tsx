import { useEffect, useState } from "react";
import "./mal-banner.css";
type Entry = {node:{id:number;media_type?:string;average_episode_duration?:number};list_status?:{status?:string;score?:number;num_episodes_watched?:number}};
export default function MalBanner(){
 const [entries,setEntries]=useState<Entry[]|null>(null);
 const [error,setError]=useState(false);
 useEffect(()=>{const controller=new AbortController();async function load(){try{const all=new Map<number,Entry>();let offset=0;for(let page=0;page<100;page++){const response=await fetch("https://mal-awc2027.madcapsoru.workers.dev/api/animelist?user=VonPeco&offset="+offset,{signal:controller.signal});if(!response.ok)throw Error("MAL");const body=await response.json();if(!Array.isArray(body.data))throw Error("MAL");for(const item of body.data)all.set(item.node.id,item);if(!body.paging?.next){setEntries([...all.values()]);return;}if(!body.data.length)throw Error("MAL");offset+=body.data.length;}throw Error("MAL");}catch{if(!controller.signal.aborted)setError(true);}}void load();return()=>controller.abort();},[]);
 const count=(key:string)=>entries?.filter(e=>e.list_status?.status===key).length;
 const format=(key:string)=>entries?.filter(e=>e.node.media_type===key).length;
 const episodes=entries?.reduce((n,e)=>n+(e.list_status?.num_episodes_watched||0),0);
 const scores=entries?.map(e=>e.list_status?.score||0).filter(n=>n>0)||[];
 const mean=scores.length?(scores.reduce((a,b)=>a+b,0)/scores.length).toFixed(2):undefined;
 const show=(v:number|string|undefined)=>v??"—";
 const stats=[["▷","Watching",count("watching")],["☑","Completed",count("completed")],["▤","Episodes",episodes],["◷","Days",undefined],["Ⅱ","On Hold",count("on_hold")],["⊠","Dropped",count("dropped")],["◇","Franchises",undefined],["☆","Mean Score",mean]] as const;
 const formats=[["Anime",entries?.length],["TV",format("tv")],["Movie",format("movie")],["OVA",format("ova")],["Special",format("special")],["ONA",format("ona")],["Episodes",episodes]] as const;
 return <section className="mal-banner" aria-label="MyAnimeList statistics"><div className="mal-banner-avatar"><div className="mal-avatar-placeholder">V</div><strong>VonPeco</strong></div><div className="mal-banner-main"><div className="mal-banner-top"><div className="mal-banner-brand"><a href="https://myanimelist.net/profile/VonPeco" target="_blank" rel="noreferrer"><b>MyAnimeList</b></a><strong>Years on MAL: <em>—</em></strong><small>myanimelist.net/profile/VonPeco</small></div><div className="mal-banner-stats">{stats.map(([icon,label,value])=><div key={label}><i aria-hidden="true">{icon}</i><span>{label}</span><b>{show(value)}</b></div>)}</div></div><div className="mal-banner-formats">{formats.map(([label,value])=><div key={label}><b>{show(value)}</b><span>{label}</span></div>)}</div></div>{error&&<small className="mal-banner-note">Estadísticas de MAL temporalmente no disponibles.</small>}</section>;
}
