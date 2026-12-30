export type Track={id:string;title:string;artist:string;duration:number;cover?:string;url:string;source:string;plays:number}
export type Wanted={title:string;artist:string;duration?:number;cover?:string}
export type Item=Wanted&{status:'searching'|'ok'|'check'|'none';match?:Track;options?:Track[]}
export type Source={name:string;search:(q:string)=>Promise<Track[]>}
const A='https://api.audius.co/v1', APP='app_name=GlassMusic'
const json=async(u:string)=>{const r=await fetch(u,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
const audiusMap=(t:any):Track=>({id:'au:'+t.id,title:t.title,artist:t.user?.name??'',duration:t.duration,cover:t.artwork?.['480x480'],url:`${A}/tracks/${t.id}/stream?${APP}`,source:'Audius',plays:t.play_count??0})
const playable=(t:any)=>t.is_streamable!==false&&!t.is_stream_gated
export const trending=async()=>(await json(`${A}/tracks/trending?${APP}`)).data.filter(playable).slice(0,20).map(audiusMap) as Track[]
const audius:Source={name:'Audius',search:async q=>(await json(`${A}/tracks/search?query=${encodeURIComponent(q)}&${APP}`)).data.filter(playable).slice(0,10).map(audiusMap)}
// Solo elementi con licenza Creative Commons o pubblico dominio dichiarata
const archive:Source={name:'Internet Archive',search:async q=>{
 const clean=q.replace(/[^\p{L}\p{N} ]/gu,' ')
 const s=await json(`https://archive.org/advancedsearch.php?q=${encodeURIComponent(`(${clean}) AND mediatype:audio AND licenseurl:(*creativecommons*)`)}&fl[]=identifier&sort[]=downloads+desc&rows=4&output=json`)
 const found=await Promise.all(s.response.docs.map(async(d:any)=>{const m=await json('https://archive.org/metadata/'+d.identifier)
  return (m.files??[]).filter((f:any)=>/\.mp3$/i.test(f.name)).slice(0,30).map((f:any):Track=>{const p=String(f.length??'0').split(':').reduce((a,n)=>a*60+Number(n),0)
   return {id:`ia:${d.identifier}/${f.name}`,title:f.title??f.name.replace(/\.mp3$/i,''),artist:String(f.artist??f.creator??m.metadata.creator??''),duration:Math.round(p),cover:'https://archive.org/services/img/'+d.identifier,url:`https://archive.org/download/${d.identifier}/${f.name.split('/').map(encodeURIComponent).join('/')}`,source:'Internet Archive',plays:0}})}))
 const words=clean.toLowerCase().split(/\s+/).filter(Boolean)
 return found.flat().filter(t=>words.some(w=>t.title.toLowerCase().includes(w)))}}
export const sources:Source[]=[audius,archive] // per aggiungere una fonte: un oggetto {name,search}
const norm=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\(.*?\)|\[.*?\]|feat\..*| - .*/g,' ').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const VERS=['remix','live','cover','acoustic','instrumental','radio edit','karaoke','sped up','slowed']
const vers=(s:string)=>VERS.filter(v=>new RegExp(`\\b${v}\\b`,'i').test(s)).join()
function score(w:Wanted,t:Track){
 const title=norm(w.title)===norm(t.title)||norm(t.title)===norm(w.artist+' '+w.title)
 const a=norm(w.artist.split(/[,;]/)[0]), artist=!!a&&norm(t.artist)===a
 const dur=!!w.duration&&Math.abs(w.duration-t.duration)<=5
 const version=vers(w.title)===vers(t.title)
 return {n:(title?50:0)+(artist?30:0)+(dur?15:0)+(version?5:-30),sure:title&&artist&&version&&(dur||!w.duration)}}
export async function searchAll(q:string,off:string[]=[]){
 const r=await Promise.allSettled(sources.filter(s=>!off.includes(s.name)).map(s=>s.search(q)))
 return r.flatMap(x=>x.status==='fulfilled'?x.value:[])}
// Verifica reale: il file si apre e non è un'anteprima
export const probe=(t:Track,expected?:number)=>new Promise<boolean>(done=>{const a=new Audio();const end=(v:boolean)=>{clearTimeout(timer);a.removeAttribute('src');a.load();done(v)}
 const timer=setTimeout(()=>end(false),10000);a.preload='metadata';a.onerror=()=>end(false)
 a.onloadedmetadata=()=>end(a.duration>45&&(!expected||Math.abs(a.duration-expected)<15));a.src=t.url})
export async function match(w:Wanted,off:string[]):Promise<Item>{
 const list=(await searchAll(`${w.artist.split(/[,;]/)[0]} ${w.title}`,off)).map(t=>({t,...score(w,t)})).filter(x=>x.n>=50).sort((a,b)=>b.n-a.n||b.t.plays-a.t.plays)
 for(const x of list.filter(x=>x.sure).slice(0,3))if(await probe(x.t,w.duration))return {...w,status:'ok',match:x.t}
 return list.length?{...w,status:'check',options:list.slice(0,5).map(x=>x.t)}:{...w,status:'none'}}
