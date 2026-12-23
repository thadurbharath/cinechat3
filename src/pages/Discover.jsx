import {useEffect,useState} from 'react';
import {sb} from '../supabase.js';import {Av,ROLES,km,toggleFollow,fl} from '../lib.jsx';
export default function Discover(x){const {me,go,team,following}=x;
  const [us,setUs]=useState([]),[q,setQ]=useState(''),[role,setRole]=useState('All'),[d,setD]=useState(50),[sel,setSel]=useState([]);
  useEffect(()=>{sb.from('profiles').select('*').neq('id',me.id).limit(300).then(r=>setUs(r.data||[]))},[]);
  const L=us.map(u=>({...u,d:km(me,u)})).filter(u=>(team?sel.includes(u.role):(role==='All'||u.role===role)&&(u.name+u.role+u.loc).toLowerCase().includes(q.toLowerCase()))&&(u.d==null||u.d<=d)).sort((a,b)=>(a.d??1e9)-(b.d??1e9));
  const chips=team?ROLES:['All',...ROLES],on=r=>team?sel.includes(r):role===r,pick=r=>team?setSel(sel.includes(r)?sel.filter(y=>y!==r):[...sel,r]):setRole(r);
  return <><div className="top"><h1>{team?'Build my team':'Discover talent'}</h1>{!team&&<input className="search" placeholder="Search name, role or place" value={q} onChange={e=>setQ(e.target.value)}/>}</div>
    <div className="pad">{team&&<p style={{color:'var(--mu)',marginBottom:12}}>Pick the roles your film needs. The nearest people appear first.</p>}
      <div className="roles">{chips.map(r=><button key={r} className={'chip '+(on(r)?'on':'')} onClick={()=>pick(r)}>{r}</button>)}</div>
      <div className="slider">Within <input type="range" min="1" max="100" value={d} onChange={e=>setD(+e.target.value)}/><b style={{color:'var(--tx)'}}>{d} km</b></div>
      {!me.lat&&<small style={{color:'var(--mu)'}}>Set your location in Settings to sort by distance.</small>}
      <div className="grid" style={{marginTop:14}}>{L.map(u=><div className="card person" key={u.id}><Av u={u} size={56}/><b style={{cursor:'pointer'}} onClick={()=>go('profile',u.id)}>{u.name}</b>{u.verified&&<span className="tag v" style={{marginLeft:6}}>Verified</span>}<small>{u.role}</small><small>{u.loc}{u.d!=null?` · ${u.d.toFixed(1)} km`:''}</small>
        <div style={{display:'flex',gap:6,justifyContent:'center',marginTop:10}}><button className="btn sm" onClick={()=>toggleFollow(x,u)}>{fl(x,u.id)}</button><button className="btn s sm" onClick={()=>go('chat',{id:u.id,name:u.name})}>Message</button></div></div>)}</div>
      {!L.length&&<div className="card" style={{marginTop:14}}>{team&&!sel.length?'Select a role to see people.':'No one found. Widen the distance or change the filter.'}</div>}</div></>}
