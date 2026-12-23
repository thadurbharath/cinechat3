import {useEffect,useState} from 'react';
import {sb} from '../supabase.js';import {Av,ck} from '../lib.jsx';
export default function Live({me,toast}){
  const [ss,setSs]=useState([]),[mk,setMk]=useState(false),[n,setN]=useState({title:'',when_text:'',url:''}),[ed,setEd]=useState(null);
  const load=async()=>{const r=await sb.from('sessions').select('*,profiles(name,avatar_path)').order('created_at',{ascending:false});setSs(r.data||[])};
  useEffect(()=>{load()},[]);
  const set=k=>e=>setN({...n,[k]:e.target.value});
  const save=async e=>{e.preventDefault();if(n.url&&!/^https?:\/\//i.test(n.url))return toast('The stream link must start with https://');
    const r=ed?await sb.from('sessions').update(n).eq('id',ed):await sb.from('sessions').insert(n);if(ck(r,toast)){setMk(false);setEd(null);setN({title:'',when_text:'',url:''});load()}};
  const upd=async(s,v)=>{ck(await sb.from('sessions').update(v).eq('id',s.id),toast);load()};
  return <><div className="top"><h1>Live</h1><button className="btn sm" onClick={()=>{setMk(!mk);setEd(null);setN({title:'',when_text:'',url:''})}}>{mk?'Cancel':'Schedule a session'}</button></div>
    <div className="pad">{mk&&<form className="card" onSubmit={save} style={{display:'flex',flexDirection:'column',gap:8}}><input className="fld" required maxLength={120} placeholder="Title, e.g. Open audition" value={n.title} onChange={set('title')}/><input className="fld" placeholder="When, e.g. Sat 6 PM" value={n.when_text} onChange={set('when_text')}/><input className="fld" placeholder="Stream link (YouTube Live, Google Meet, Zoom)" value={n.url} onChange={set('url')}/><button className="btn">{ed?'Save changes':'Create session'}</button></form>}
      {ss.map(s=><div className="card" key={s.id}><div className="hd"><Av u={s.profiles}/><div><b>{s.title}</b><small>{s.profiles?.name}{s.when_text?' · '+s.when_text:''}</small></div>{s.live&&<span className="tag v">LIVE</span>}</div>
        <div className="act">{s.url&&<a className="btn sm" href={s.url} target="_blank" rel="noopener noreferrer">Join</a>}
          {s.host_id===me.id&&<><button className="btn s sm" onClick={()=>upd(s,{live:!s.live})}>{s.live?'End live':'Go live'}</button><button onClick={()=>{setEd(s.id);setN({title:s.title,when_text:s.when_text||'',url:s.url||''});setMk(true);scrollTo(0,0)}}>Edit</button><button onClick={async()=>{if(confirm('Delete this session?')){await sb.from('sessions').delete().eq('id',s.id);load()}}}>Delete</button></>}</div></div>)}
      {!ss.length&&<div className="card">No sessions yet. Schedule an audition or script read-through.</div>}</div></>}
