import {useEffect,useState} from 'react';
import {sb} from '../supabase.js';import {Av,ago,ck} from '../lib.jsx';
export default function Notifications({me,toast,reload}){const [ns,setNs]=useState([]),[rq,setRq]=useState([]);
  const load=async()=>{const [a,b]=await Promise.all([sb.from('notifications').select('*,from:profiles!from_id(name,avatar_path)').order('created_at',{ascending:false}).limit(50),sb.from('follows').select('follower,p:profiles!follower(id,name,role,avatar_path)').eq('following',me.id).eq('status','pending')]);setNs(a.data||[]);setRq(b.data||[])};
  useEffect(()=>{load();const ch=sb.channel('nt-'+Math.random()).on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications'},load).subscribe();return()=>{sb.removeChannel(ch)}},[]);
  const mark=async ids=>{if(ids.length){await sb.from('notifications').update({read:true}).in('id',ids);load()}};
  const ans=async(id,ok)=>{const r=ok?await sb.from('follows').update({status:'accepted'}).eq('follower',id).eq('following',me.id):await sb.from('follows').delete().eq('follower',id).eq('following',me.id);if(ck(r,toast)){load();reload()}};
  return <><div className="top"><h1>Notifications</h1><button className="btn s sm" onClick={()=>mark(ns.filter(n=>!n.read).map(n=>n.id))}>Mark all read</button></div>
    <div className="pad">{rq.length>0&&<><h2>Follow requests</h2>{rq.map(r=><div key={r.follower} className="card nt"><Av u={r.p}/><div><b>{r.p?.name}</b><small style={{display:'block',color:'var(--mu)'}}>{r.p?.role}</small></div><span style={{marginLeft:'auto',display:'flex',gap:6}}><button className="btn sm" onClick={()=>ans(r.follower,true)}>Approve</button><button className="btn s sm" onClick={()=>ans(r.follower,false)}>Decline</button></span></div>)}<h2 style={{marginTop:16}}>Activity</h2></>}
      {ns.map(n=><div key={n.id} className={'card nt '+(n.read?'':'un')} onClick={()=>!n.read&&mark([n.id])}><Av u={n.from}/><div><b>{n.from?.name}</b> {n.text}<small style={{display:'block',color:'var(--mu)'}}>{ago(n.created_at)}</small></div></div>)}
      {!ns.length&&!rq.length&&<div className="card">Nothing yet. Likes, comments, follows and messages show up here.</div>}</div></>}
