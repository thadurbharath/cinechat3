import {useEffect,useState} from 'react';
import {sb} from './supabase.js';
const cols=['#593BFB','#B4377A','#1F7A8C','#C2662D','#3B7A57','#8A3FFC','#9C2F3F'];
export const hue=n=>cols[[...(n||'?')].reduce((a,c)=>a+c.charCodeAt(0),0)%cols.length];
export const ROLES=['Director','Actor','Cinematographer','Composer','Editor','Script writer','Producer','Lighting technician','Makeup artist','Film student'];
export const REASONS=['Spam','Harassment or hate','Nudity or sexual content','Violence or threats','Impersonation','Scam','Child safety concern','Other'];
export const ck=(r,toast)=>{if(r.error){toast(r.error.message);return false}return true};
// Private media: files are never public. Each image gets a short-lived signed URL.
const cache=new Map();
export function useUrl(path){const [u,setU]=useState(cache.get(path)?.url||null);
  useEffect(()=>{if(!path){setU(null);return}const c=cache.get(path);if(c&&c.exp>Date.now()){setU(c.url);return}let on=true;
    sb.storage.from('media').createSignedUrl(path,3600).then(({data})=>{if(data&&on){cache.set(path,{url:data.signedUrl,exp:Date.now()+3300000});setU(data.signedUrl)}});return()=>{on=false}},[path]);return u}
export function SImg({path,className,alt='',...r}){const u=useUrl(path);return u?<img className={className} src={u} alt={alt} loading="lazy" {...r}/>:<div className={className} style={{background:'var(--surf)',minHeight:60}}/>}
export function Av({u,size}){const s=size?{width:size,height:size}:{};
  if(u?.avatar_path)return <SImg className="av" style={s} path={u.avatar_path}/>;
  const n=u?.name||'?';return <div className="av" style={{background:hue(n),...s}}>{n.split(' ').map(w=>w[0]).slice(0,2).join('')}</div>}
const MAGIC=async f=>{const b=new Uint8Array(await f.slice(0,12).arrayBuffer());
  return (b[0]===0xFF&&b[1]===0xD8)||(b[0]===0x89&&b[1]===0x50&&b[2]===0x4E&&b[3]===0x47)||(b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46&&b[8]===0x57&&b[9]===0x45)};
// Validates the file signature, then re-encodes to WebP. Re-encoding strips EXIF (GPS) metadata.
export async function prepImage(f){
  if(!['image/jpeg','image/png','image/webp'].includes(f.type)||!(await MAGIC(f)))throw new Error('Only JPG, PNG or WebP images are allowed.');
  if(f.size>10*1024*1024)throw new Error('Image is too large. Maximum is 10 MB.');
  const bm=await createImageBitmap(f),k=Math.min(1,1600/Math.max(bm.width,bm.height)),c=document.createElement('canvas');
  c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
  const b=await new Promise(r=>c.toBlob(r,'image/webp',.85));if(!b||b.size>5*1024*1024)throw new Error('Image is too large after processing.');return b}
export async function upload(f){const blob=await prepImage(f),{data:{user}}=await sb.auth.getUser(),path=`${user.id}/${crypto.randomUUID()}.webp`;
  const r=await sb.storage.from('media').upload(path,blob,{contentType:'image/webp'});if(r.error)throw r.error;return path}
export const removeFiles=p=>{const l=p.filter(Boolean);return l.length?sb.storage.from('media').remove(l):null};
export const ago=t=>{const m=Math.floor((Date.now()-new Date(t))/60000);return m<1?'just now':m<60?m+'m ago':m<1440?Math.floor(m/60)+'h ago':Math.floor(m/1440)+'d ago'};
export const km=(a,b)=>{if(!a?.lat||!b?.lat)return null;const r=x=>x*Math.PI/180,dx=r(b.lat-a.lat),dy=r(b.lng-a.lng);
  const h=Math.sin(dx/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dy/2)**2;return 12742*Math.asin(Math.sqrt(h))};
export const fl=(x,id)=>x.following.includes(id)?'Following':x.requested.includes(id)?'Requested':'Follow';
export const toggleFollow=async(x,u)=>{const on=x.following.includes(u.id)||x.requested.includes(u.id);
  const r=on?await sb.from('follows').delete().eq('follower',x.me.id).eq('following',u.id):await sb.from('follows').insert({following:u.id});
  if(ck(r,x.toast)&&!on&&u.is_private)x.toast('Follow request sent');x.reload()};
export function Report({x,type,id}){const [o,setO]=useState(false),[r,setR]=useState(REASONS[0]);
  const send=async()=>{const e=await sb.from('reports').insert({target_type:type,target_id:String(id),reason:r});x.toast(e.error?e.error.message:'Report sent. Thank you.');setO(false)};
  return o?<span style={{display:'inline-flex',gap:6,alignItems:'center'}}><select className="fld" style={{width:'auto',padding:'3px 8px'}} value={r} onChange={e=>setR(e.target.value)}>{REASONS.map(y=><option key={y}>{y}</option>)}</select><button className="btn sm" onClick={send}>Send</button><button onClick={()=>setO(false)}>Cancel</button></span>:<button onClick={()=>setO(true)}>Report</button>}
export const art=(i,k=0)=>{const P=[['#593BFB','#12121c','#f5c46b'],['#c2662d','#1c1210','#ffd9a0'],['#2c6e7e','#101a1c','#bfe9f0'],['#b4377a','#1a1018','#ffc2dd'],['#3b7a57','#14160e','#d6f5a8'],['#8a6a1f','#1a150a','#ffe08a']],[a,b,c]=P[i%6],s=k%3;
  const sh=s==0?'<path d="M0 220L60 150L110 190L170 120L240 200V300H0Z" fill="#0a0b10" opacity=".85"/>':s==1?'<g fill="#0a0b10"><rect x="20" y="150" width="30" height="150"/><rect x="60" y="120" width="40" height="180"/><rect x="110" y="170" width="30" height="130"/><rect x="150" y="100" width="45" height="200"/><rect x="200" y="160" width="30" height="140"/></g>':'<ellipse cx="120" cy="262" rx="34" ry="10" fill="#0a0b10"/><path d="M104 255q16-80 32 0z" fill="#0a0b10"/><circle cx="120" cy="172" r="14" fill="#0a0b10"/>';
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 300" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="240" height="300" fill="url(#g)"/><circle cx="${80+s*40}" cy="${90+s*10}" r="38" fill="${c}" opacity=".9"/>${sh}</svg>`;
  return `url('data:image/svg+xml,${encodeURIComponent(svg)}')`};
