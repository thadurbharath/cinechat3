import {useEffect,useState} from 'react';
import {sb} from '../supabase.js';import {Av,SImg,ago,upload,removeFiles,ck,Report} from '../lib.jsx';
const TYPES=['Casting call','Update','Review','Collab'];
function Post({p,x,reload}){const {me,go,toast}=x,mine=p.user_id===me.id,nC=p.comments?.[0]?.count||0,liked=p.likes.some(l=>l.user_id===me.id);
  const [open,setOpen]=useState(false),[cs,setCs]=useState([]),[t,setT]=useState(''),[ed,setEd]=useState(false),[et,setEt]=useState(p.text),[ety,setEty]=useState(p.type),[ef,setEf]=useState(null),[rm,setRm]=useState(false),[busy,setBusy]=useState(false);
  useEffect(()=>{if(open)sb.from('comments').select('*,profiles(id,name,avatar_path)').eq('post_id',p.id).order('created_at').then(r=>setCs(r.data||[]))},[open,nC]);
  const like=async()=>{ck(liked?await sb.from('likes').delete().eq('post_id',p.id).eq('user_id',me.id):await sb.from('likes').insert({post_id:p.id}),toast);reload()};
  const send=async()=>{const s=t.trim();if(!s)return;if(ck(await sb.from('comments').insert({post_id:p.id,text:s}),toast)){setT('');reload()}};
  const save=async()=>{if(!et.trim())return;setBusy(true);let up=null;try{let path=p.image_path;if(ef)path=up=await upload(ef);else if(rm)path=null;
      const r=await sb.from('posts').update({text:et.trim(),type:ety,image_path:path,edited:true}).eq('id',p.id);if(r.error)throw r.error;
      if(path!==p.image_path)await removeFiles([p.image_path]);setEd(false);setEf(null);setRm(false);reload();toast('Post updated')}catch(e){if(up)await removeFiles([up]);toast(e.message)}setBusy(false)};
  const del=async()=>{if(!confirm('Delete this post?'))return;await removeFiles([p.image_path]);ck(await sb.from('posts').delete().eq('id',p.id),toast);reload()};
  const delC=async c=>{ck(await sb.from('comments').delete().eq('id',c.id),toast);reload()};
  return <div className="card"><div className="hd"><Av u={p.profiles}/><div><b style={{cursor:'pointer'}} onClick={()=>go('profile',p.user_id)}>{p.profiles?.name}</b><small>{p.profiles?.role} · {ago(p.created_at)}{p.edited?' · edited':''}</small></div><span className="tag" style={{marginLeft:'auto'}}>{p.adults_only?'18+ · ':''}{p.type}</span></div>
    {ed?<div><textarea className="fld" rows={3} maxLength={2000} value={et} onChange={e=>setEt(e.target.value)}/>
      <div className="tabs" style={{margin:'8px 0',alignItems:'center'}}>{TYPES.map(c=><button key={c} className={'chip '+(ety===c?'on':'')} onClick={()=>setEty(c)}>{c}</button>)}</div>
      {p.image_path&&!rm&&!ef&&<SImg className="pimg" path={p.image_path}/>}{ef&&<small>New photo: {ef.name}</small>}
      <div className="tabs" style={{marginTop:8}}><label className="chip" style={{cursor:'pointer'}}>{p.image_path||ef?'Replace photo':'Add photo'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{setEf(e.target.files[0]||null);setRm(false)}}/></label>{(p.image_path||ef)&&!rm&&<button className="chip" onClick={()=>{setRm(true);setEf(null)}}>Remove photo</button>}{rm&&<small style={{color:'var(--mu)'}}>Photo will be removed</small>}
        <button className="btn sm" style={{marginLeft:'auto'}} disabled={busy} onClick={save}>{busy?'Saving…':'Save'}</button><button className="btn s sm" onClick={()=>{setEd(false);setEt(p.text);setEty(p.type);setEf(null);setRm(false)}}>Cancel</button></div></div>
    :<><p>{p.text}</p>{p.image_path&&<SImg className="pimg" path={p.image_path}/>}</>}
    <div className="act"><button className={liked?'liked':''} onClick={like}>{liked?'♥':'♡'} {p.likes.length}</button><button onClick={()=>setOpen(!open)}>Comment {nC}</button>
      {p.type==='Casting call'&&<button className="btn sm" onClick={()=>go('cast')}>Apply</button>}
      <span style={{marginLeft:'auto',display:'flex',gap:4}}>{mine?<><button onClick={()=>setEd(true)}>Edit</button><button onClick={del}>Delete</button></>:<Report x={x} type="post" id={p.id}/>}</span></div>
    {open&&<div className="cms">{cs.map(c=><div className="cmt" key={c.id}><Av u={c.profiles} size={28}/><div style={{flex:1}}><b>{c.profiles?.name}</b> {c.text}</div>{(c.user_id===me.id||mine)&&<button style={{color:'var(--mu)'}} onClick={()=>delC(c)}>Delete</button>}{c.user_id!==me.id&&<Report x={x} type="comment" id={c.id}/>}</div>)}{!cs.length&&<small style={{color:'var(--mu)'}}>No comments yet. Start the conversation.</small>}
      <div className="send"><input maxLength={500} value={t} onChange={e=>setT(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send()} placeholder="Add a comment"/><button className="btn sm" onClick={send}>Post</button></div></div>}</div>}
function Composer({x,reload}){const [t,setT]=useState(''),[ty,setTy]=useState('Update'),[f,setF]=useState(null),[b,setB]=useState(false),[ad,setAd]=useState(false);
  const post=async()=>{if(!t.trim())return;setB(true);let path=null;try{if(f)path=await upload(f);const r=await sb.from('posts').insert({type:ty,text:t.trim(),image_path:path,adults_only:ad&&!x.me.is_minor});if(r.error)throw r.error;setT('');setF(null);reload()}catch(e){if(path)await removeFiles([path]);x.toast(e.message)}setB(false)};
  return <div className="card"><textarea className="fld" rows={3} maxLength={2000} placeholder="What are you working on?" value={t} onChange={e=>setT(e.target.value)}/>
    <div className="tabs" style={{marginTop:8,alignItems:'center'}}>{TYPES.map(c=><button key={c} className={'chip '+(ty===c?'on':'')} onClick={()=>setTy(c)}>{c}</button>)}
      <label className="chip" style={{cursor:'pointer'}}>{f?f.name.slice(0,16):'Add image'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>setF(e.target.files[0]||null)}/></label>
      {!x.me.is_minor&&<label className="chip" style={{cursor:'pointer'}}><input type="checkbox" checked={ad} onChange={e=>setAd(e.target.checked)} style={{width:'auto',marginRight:6}}/>18+ only</label>}<button className="btn sm" style={{marginLeft:'auto'}} disabled={b} onClick={post}>{b?'Posting…':'Post'}</button></div></div>}
export default function Home(x){const [posts,setPosts]=useState([]),[f,setF]=useState('All');
  const load=async()=>{const r=await sb.from('posts').select('*,profiles(id,name,role,avatar_path),likes(user_id),comments(count)').order('created_at',{ascending:false}).limit(50);setPosts(r.data||[])};
  useEffect(()=>{load();const ch=sb.channel('feed-'+Math.random());['posts','likes','comments'].forEach(t=>ch.on('postgres_changes',{event:'*',schema:'public',table:t},load));ch.subscribe();return()=>{sb.removeChannel(ch)}},[]);
  const l=f==='All'?posts:posts.filter(p=>p.type===f);
  return <><div className="top"><div className="tabs">{['All',...TYPES].map(c=><button key={c} className={'chip '+(f===c?'on':'')} onClick={()=>setF(c)}>{c}</button>)}</div></div>
    <div className="pad"><Composer x={x} reload={load}/>{l.map(p=><Post key={p.id} p={p} x={x} reload={load}/>)}{!l.length&&<div className="card">No posts here yet. Share the first update.</div>}</div></>}
