import {useEffect,useState} from 'react';
import {sb} from '../supabase.js';import {ago,ck} from '../lib.jsx';
const TBL={post:'posts',comment:'comments',portfolio:'portfolio'};
export default function Admin({toast}){const [rs,setRs]=useState([]),[pv,setPv]=useState({}),[gs,setGs]=useState([]),[q,setQ]=useState(''),[res,setRes]=useState([]);
  const load=async()=>{const r=await sb.from('reports').select('*').eq('status','open').order('created_at').limit(50),rows=r.data||[];setRs(rows);const o={};
    await Promise.all(Object.keys(TBL).concat('profile').map(async t=>{const ids=rows.filter(x=>x.target_type===t).map(x=>x.target_id);if(!ids.length)return;
      const d=t==='profile'?await sb.from('profiles').select('id,name').in('id',ids):await sb.from(TBL[t]).select(t==='post'?'id,text':t==='comment'?'id,text':'id,caption').in('id',ids);(d.data||[]).forEach(v=>o[t+v.id]=v.name||v.text||v.caption||'(photo)')}));setPv(o);
    const g=await sb.from('profiles').select('id,name,created_at,private_info(guardian_email)').eq('is_minor',true).eq('guardian_verified',false);setGs(g.data||[])};
  useEffect(()=>{load()},[]);
  const close=async(id,st)=>{ck(await sb.from('reports').update({status:st}).eq('id',id),toast);load()};
  const remove=async r=>{if(!confirm('Remove this content permanently?'))return;if(ck(await sb.from(TBL[r.target_type]).delete().eq('id',r.target_id),toast))close(r.id,'actioned')};
  const flag=async(id,o)=>{if(ck(await sb.rpc('admin_set_flags',{target:id,...o}),toast)){toast('Saved');load();search()}};
  const search=async()=>{if(!q.trim())return setRes([]);const r=await sb.from('profiles').select('id,name,role,verified').ilike('name','%'+q.trim()+'%').limit(10);setRes(r.data||[])};
  return <><div className="top"><h1>Admin</h1></div><div className="pad"><h2>Open reports ({rs.length})</h2>
    {rs.map(r=><div className="card" key={r.id}><div className="hd"><b>{r.target_type}</b><span className="tag">{r.reason}</span><small style={{marginLeft:'auto'}}>{ago(r.created_at)}</small></div><p style={{color:'var(--mu)'}}>{pv[r.target_type+r.target_id]||'Content no longer available'}</p>
      <div className="act">{TBL[r.target_type]&&<button className="btn sm" onClick={()=>remove(r)}>Remove content</button>}<button className="btn s sm" onClick={()=>close(r.id,'dismissed')}>Dismiss</button><button className="btn s sm" onClick={()=>close(r.id,'actioned')}>Mark handled</button></div>
      {r.target_type==='profile'&&<small style={{color:'var(--mu)'}}>To suspend an account use Authentication &gt; Users in Supabase (Ban user).</small>}</div>)}{!rs.length&&<div className="card">No open reports.</div>}
    <h2 style={{marginTop:20}}>Guardian verification ({gs.length})</h2><small style={{color:'var(--mu)'}}>Contact the guardian email, confirm the child and parent identity and consent, then approve.</small>
    {gs.map(g=><div className="card nt" key={g.id}><div><b>{g.name}</b><small style={{display:'block',color:'var(--mu)'}}>Guardian: {g.private_info?.guardian_email||'n/a'}</small></div><button className="btn sm" style={{marginLeft:'auto'}} onClick={()=>flag(g.id,{g:true})}>Guardian verified</button></div>)}
    <h2 style={{marginTop:20}}>Verified badge</h2><div className="send" style={{padding:0,border:0}}><input placeholder="Search a name" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==='Enter'&&search()}/><button className="btn" onClick={search}>Search</button></div>
    {res.map(p=><div className="card nt" key={p.id}><div><b>{p.name}</b><small style={{display:'block',color:'var(--mu)'}}>{p.role}</small></div><button className="btn s sm" style={{marginLeft:'auto'}} onClick={()=>flag(p.id,{v:!p.verified})}>{p.verified?'Remove badge':'Give badge'}</button></div>)}</div></>}
