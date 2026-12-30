import type {Wanted} from './sources'
const redirect=location.origin+'/'
const b64=(b:ArrayBuffer|Uint8Array)=>btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'')
export async function login(clientId:string){
 const v=b64(crypto.getRandomValues(new Uint8Array(48)));sessionStorage.setItem('v',v);sessionStorage.setItem('cid',clientId)
 const c=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))
 location.href='https://accounts.spotify.com/authorize?'+new URLSearchParams({client_id:clientId,response_type:'code',redirect_uri:redirect,scope:'playlist-read-private playlist-read-collaborative',code_challenge_method:'S256',code_challenge:c})}
export async function finishLogin(){
 const code=new URLSearchParams(location.search).get('code');if(!code)return
 history.replaceState(null,'','/')
 const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:redirect,client_id:sessionStorage.getItem('cid')!,code_verifier:sessionStorage.getItem('v')!})})
 if(r.ok)sessionStorage.setItem('token',(await r.json()).access_token)}
export async function importLink(link:string){
 const id=link.match(/playlist[/:]([A-Za-z0-9]+)/)?.[1];if(!id)throw Error('Link playlist non valido')
 const get=async(u:string)=>{const r=await fetch(u,{headers:{Authorization:'Bearer '+sessionStorage.getItem('token')}})
  if(!r.ok)throw Error(r.status===401?'Accedi a Spotify dalle Impostazioni':r.status===403?'Accesso negato: serve Premium al proprietario dell’app, o la playlist non è accessibile':'Spotify: errore '+r.status);return r.json()}
 const info=await get('https://api.spotify.com/v1/playlists/'+id)
 const tracks:Wanted[]=[];let next:string|null=`https://api.spotify.com/v1/playlists/${id}/items?limit=50`
 while(next){const page:any=await get(next);for(const x of page.items){const t=x.item??x.track;if(t?.name&&t.artists)tracks.push({title:t.name,artist:t.artists.map((a:any)=>a.name).join(', '),duration:Math.round(t.duration_ms/1000),cover:t.album?.images?.[0]?.url})}next=page.next}
 return {name:info.name as string,cover:info.images?.[0]?.url as string|undefined,tracks}}
export function parseList(text:string):Wanted[]{
 const lines=text.split(/\r?\n/).filter(l=>l.trim())
 const cells=(l:string)=>[...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)].map(m=>m[1].replace(/^"|"$/g,'').replace(/""/g,'"'))
 const h=cells(lines[0]??''), t=h.indexOf('Track Name'), a=h.findIndex(x=>x.startsWith('Artist Name')), d=h.findIndex(x=>x.includes('Duration'))
 if(t>=0&&a>=0)return lines.slice(1).map(cells).map(c=>({title:c[t],artist:c[a],duration:d>=0?Math.round(+c[d]/1000):undefined}))
 return lines.flatMap(l=>{const [artist,...rest]=l.split(' - ');return rest.length?[{artist:artist.trim(),title:rest.join(' - ').trim()}]:[]})}
// File Playlist1.json di "Scarica i tuoi dati" di Spotify (gratis)
export function parseSpotifyData(text:string):{name:string;tracks:Wanted[]}[]{
 let data:any;try{data=JSON.parse(text)}catch{throw Error('Testo incompleto: copia tutto il file')}
 return (data.playlists??[]).map((p:any)=>({name:p.name as string,tracks:(p.items??[]).flatMap((i:any)=>i.track?[{title:i.track.trackName,artist:i.track.artistName}]:[])})).filter((p:any)=>p.tracks.length)}
