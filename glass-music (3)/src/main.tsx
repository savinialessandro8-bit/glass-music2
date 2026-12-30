import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Item,Track,Wanted,match,searchAll,sources,trending} from './sources'
import {finishLogin,importLink,login,parseList,parseSpotifyData} from './spotify'
import './style.css'
type Playlist={id:string;name:string;cover?:string;items:Item[]}
type State={playlists:Playlist[];favs:Track[];history:Track[];queue:Track[];idx:number;pos:number;vol:number;off:string[];cid:string}
const empty:State={playlists:[],favs:[],history:[],queue:[],idx:0,pos:0,vol:1,off:[],cid:''}
const db=new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open('glass',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
const load=async()=>{const d=await db;return new Promise<State|undefined>(ok=>{const r=d.transaction('s').objectStore('s').get('state');r.onsuccess=()=>ok(r.result)})}
const save=async(s:State)=>{(await db).transaction('s','readwrite').objectStore('s').put(s,'state')}
const time=(n:number)=>`${Math.floor(n/60)||0}:${String(Math.floor(n%60)||0).padStart(2,'0')}`
const label={searching:'Ricerca in corso',ok:'Disponibile',check:'Verifica richiesta',none:'Non disponibile'}

function App({initial}:{initial:State}){
 const [s,set]=useState(initial),[view,go]=useState('Home'),[q,setQ]=useState(''),[results,setR]=useState<Track[]>([]),[top,setTop]=useState<Track[]>([])
 const [open,setOpen]=useState(''),[text,setText]=useState(''),[msg,setMsg]=useState(''),[playing,setP]=useState(false),[t,setT]=useState(initial.pos),[dur,setD]=useState(0),[shuffle,setSh]=useState(false),[repeat,setRe]=useState(false),[showQ,setShowQ]=useState(false)
 const audio=useRef<HTMLAudioElement>(null),auto=useRef(false),resume=useRef(initial.pos)
 const cur=s.queue[s.idx]
 const up=(f:(s:State)=>Partial<State>)=>set(o=>({...o,...f(o)}))
 useEffect(()=>{save(s)},[s])
 useEffect(()=>{trending().then(setTop).catch(()=>setMsg('Audius non raggiungibile'))},[])
 useEffect(()=>{if(audio.current)audio.current.volume=s.vol},[s.vol])
 useEffect(()=>{if(cur&&auto.current){audio.current!.play().catch(()=>setMsg('Premi play per avviare'));up(o=>({history:[cur,...o.history.filter(x=>x.id!==cur.id)].slice(0,50)}))}},[cur?.id])
 const play=(list:Track[],i:number)=>{auto.current=true;resume.current=0;if(list[i].id===cur?.id)audio.current!.play();up(()=>({queue:list,idx:i,pos:0}))}
 const step=(d:number)=>{if(!s.queue.length)return;auto.current=true;resume.current=0;const n=s.queue.length;up(o=>({idx:shuffle&&n>1?(o.idx+1+Math.floor(Math.random()*(n-1)))%n:(o.idx+d+n)%n,pos:0}))}
 const fav=(x:Track)=>up(o=>({favs:o.favs.some(f=>f.id===x.id)?o.favs.filter(f=>f.id!==x.id):[x,...o.favs]}))
 const Row=({x,list,i}:{x:Track;list:Track[];i:number})=><li><img src={x.cover} alt=""/><button className="name" onClick={()=>play(list,i)}>{x.title}<small>{x.artist}, {x.source}, {time(x.duration)}</small></button><button aria-label="Preferito" onClick={()=>fav(x)}>{s.favs.some(f=>f.id===x.id)?'♥':'♡'}</button></li>
 const List=({title,list}:{title:string;list:Track[]})=><section><h2>{title}</h2>{list.length?<ul>{list.map((x,i)=><Row key={x.id} x={x} list={list} i={i}/>)}</ul>:<p>Ancora vuoto.</p>}</section>
 const setItem=(pid:string,i:number,it:Item)=>up(o=>({playlists:o.playlists.map(p=>p.id===pid?{...p,items:p.items.map((v,j)=>j===i?it:v)}:p)}))
 async function run(pid:string,list:Wanted[]){for(let i=0;i<list.length;i++){const w=list[i];setItem(pid,i,{title:w.title,artist:w.artist,duration:w.duration,cover:w.cover,status:'searching'});setItem(pid,i,await match(w,s.off))}}
 function create(name:string,tracks:Wanted[],cover?:string){if(!tracks.length){setMsg('Nessun brano letto. Usa righe "Artista - Titolo".');return}
  const id=crypto.randomUUID();up(o=>({playlists:[{id,name,cover,items:tracks.map(w=>({...w,status:'searching' as const}))},...o.playlists]}));setOpen(id);go('Libreria');return run(id,tracks)}
 const pl=s.playlists.find(p=>p.id===open)
 const ready=pl?.items.flatMap(i=>i.status==='ok'&&i.match?[i.match]:[])??[]
 const cards=<div className="grid">{s.playlists.map(p=><button key={p.id} onClick={()=>{setOpen(p.id);go('Libreria')}}><img src={p.cover} alt=""/>{p.name}<small>{p.items.length} brani</small></button>)}</div>
 return <div className="app">
  <nav>{['Home','Cerca','Libreria','Importa','Impostazioni'].map(v=><button key={v} aria-current={view===v} onClick={()=>{go(v);setOpen('')}}>{v}</button>)}</nav>
  <main>{msg&&<p role="status" onClick={()=>setMsg('')}>{msg}</p>}
  {view==='Home'&&<><h1>Glass Music</h1>{cards}<List title="Ascoltati di recente" list={s.history.slice(0,6)}/><List title="Di tendenza su Audius" list={top}/></>}
  {view==='Cerca'&&<><form onSubmit={async e=>{e.preventDefault();setMsg('Ricerca…');const r=await searchAll(q,s.off);setR(r.sort((a,b)=>b.plays-a.plays));setMsg(r.length?'':'Nessun risultato riproducibile')}}><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Titolo o artista"/><button>Cerca</button></form><List title="Risultati" list={results}/></>}
  {view==='Importa'&&<><h2>Importa una playlist</h2><textarea rows={7} value={text} onChange={e=>setText(e.target.value)} placeholder={'Link Spotify, elenco "Artista - Titolo", CSV o contenuto di Playlist1.json'}/><button onClick={async()=>{try{if(text.trim().startsWith('{')){const all=parseSpotifyData(text);if(!all.length)throw Error('Nessuna playlist in questo file');for(const p of all)await create(p.name,p.tracks)}else if(/open\.spotify\.com|spotify:/.test(text)){const p=await importLink(text);create(p.name,p.tracks,p.cover)}else create('Playlist importata',parseList(text))}catch(e){setMsg((e as Error).message)}}}>Importa</button></>}
  {view==='Libreria'&&(pl?<section><img className="hero" src={pl.cover} alt=""/><h2>{pl.name}</h2><p>{ready.length} disponibili su {pl.items.length}</p><button disabled={!ready.length} onClick={()=>play(ready,0)}>Riproduci</button> <button onClick={()=>run(pl.id,pl.items)}>Cerca di nuovo</button>
    <ul>{pl.items.map((it,i)=><li key={i} className={it.status}><img src={it.cover??it.match?.cover} alt=""/><div className="name">{it.title}<small>{it.artist}{it.duration?', '+time(it.duration):''}. {label[it.status]}{it.match&&' su '+it.match.source}</small>
     {it.options&&it.status==='check'&&<select defaultValue="" onChange={e=>{const x=it.options![+e.target.value];setItem(pl.id,i,{...it,status:'ok',match:x});play([x],0)}}><option value="" disabled>Scegli la versione</option>{it.options.map((o,j)=><option key={o.id} value={j}>{o.title}, {o.artist}, {time(o.duration)}</option>)}</select>}</div>{it.match&&<button aria-label="Riproduci" onClick={()=>play(ready,ready.findIndex(r=>r.id===it.match!.id))}>▶</button>}</li>)}</ul></section>
   :<>{cards}<List title="Preferiti e brani salvati" list={s.favs}/><List title="Cronologia" list={s.history}/></>)}
  {view==='Impostazioni'&&<><h2>Fonti</h2>{sources.map(x=><label key={x.name}><input type="checkbox" checked={!s.off.includes(x.name)} onChange={()=>up(o=>({off:o.off.includes(x.name)?o.off.filter(n=>n!==x.name):[...o.off,x.name]}))}/>{x.name}</label>)}
   <button onClick={async()=>{const r=await Promise.all(sources.map(x=>x.search('love').then(l=>`${x.name}: ${l.length} risultati`,e=>`${x.name}: errore ${e.message}`)));setMsg(r.join('; '))}}>Prova le API</button>
   <h2>Spotify</h2><input value={s.cid} onChange={e=>up(()=>({cid:e.target.value.trim()}))} placeholder="Client ID"/><button disabled={!s.cid} onClick={()=>login(s.cid)}>Accedi a Spotify</button><p>Glass Music 0.1. Spotify serve solo a leggere i titoli.</p></>}
  {showQ&&<List title="Coda" list={s.queue}/>}</main>
  <footer><audio ref={audio} src={cur?.url} preload="metadata" onPlay={()=>setP(true)} onPause={()=>setP(false)} onLoadedMetadata={e=>{setD(e.currentTarget.duration);e.currentTarget.currentTime=resume.current;setT(resume.current);resume.current=0}}
    onTimeUpdate={e=>{const n=e.currentTarget.currentTime;setT(n);if(Math.abs(n-s.pos)>5)up(()=>({pos:n}))}} onEnded={e=>{if(repeat){e.currentTarget.currentTime=0;e.currentTarget.play()}else if(shuffle||s.idx<s.queue.length-1)step(1)}} onError={()=>cur&&setMsg('Brano non riproducibile: '+cur.title)}/>
   <img className={playing?'disc spin':'disc'} src={cur?.cover} alt=""/><div className="name">{cur?.title??'Scegli un brano'}<small>{cur?.artist}</small></div>
   <div className="ctl"><button aria-label="Shuffle" aria-pressed={shuffle} onClick={()=>setSh(!shuffle)}>⇄</button><button aria-label="Precedente" onClick={()=>step(-1)}>⏮</button><button aria-label={playing?'Pausa':'Play'} disabled={!cur} onClick={()=>{auto.current=true;playing?audio.current!.pause():audio.current!.play()}}>{playing?'⏸':'▶'}</button><button aria-label="Successivo" onClick={()=>step(1)}>⏭</button><button aria-label="Ripeti" aria-pressed={repeat} onClick={()=>setRe(!repeat)}>↻</button><button aria-pressed={showQ} onClick={()=>setShowQ(!showQ)}>Coda</button></div>
   <div className="seek">{time(t)}<input aria-label="Avanzamento" type="range" max={dur||0} value={t} onChange={e=>{audio.current!.currentTime=+e.target.value}}/>{time(dur)}<input aria-label="Volume" type="range" max={1} step={0.05} value={s.vol} onChange={e=>up(()=>({vol:+e.target.value}))}/></div></footer></div>}

if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js')
finishLogin().then(load).then(s=>createRoot(document.getElementById('root')!).render(<App initial={s??empty}/>))
