import {useEffect,useRef,useState} from 'react';
import {sb} from '../supabase.js';import {Av,ck} from '../lib.jsx';
export default function Chat({me,arg,toast,reload}){
  const [ms,setMs]=useState([]),[us,setUs]=useState({}),[rq,setRq]=useState({}),[cur,setCur]=useState(arg?.id||null),[tab,setTab]=useState('chats'),[t,setT]=useState(''),end=useRef();
  const load=async()=>{const [r,q]=await Promise.all([sb.from('messages').select('*').order('created_at').limit(500),sb.from('msg_requests').select('*')]),rows=r.data||[];setMs(rows);setRq(Object.fromEntries((q.data||[]).map(x=>[x.other,x.status])));
    const ids=[...new Set(rows.map(m=>m.sender_id===me.id?m.recipient_id:m.sender_id))];if(arg?.id&&!ids.includes(arg.id))ids.push(arg.id);
    if(ids.length){const p=await sb.from('profiles').select('id,name,avatar_path').in('id',ids);setUs(Object.fromEntries((p.data||[]).map(u=>[u.id,u])))}};
  useEffect(()=>{load();const ch=sb.channel('msgs-'+Math.random()).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},load).subscribe();return()=>{sb.removeChannel(ch)}},[]);
  useEffect(()=>end.current?.scrollIntoView(),[ms,cur]);
  const last={};ms.forEach(m=>{last[m.sender_id===me.id?m.recipient_id:m.sender_id]=m});
  const all=Object.keys(us).filter(id=>rq[id]!=='declined').sort((a,b)=>(last[b]?.created_at||'').localeCompare(last[a]?.created_at||''));
  const reqIds=me.is_private?all.filter(id=>rq[id]==='pending'):[],ids=me.is_private?all.filter(id=>rq[id]!=='pending'):all;
  const show=tab==='req'&&me.is_private?reqIds:ids,thread=ms.filter(m=>m.sender_id===cur||m.recipient_id===cur),isReq=me.is_private&&rq[cur]==='pending';
  const send=async()=>{const s=t.trim();if(!s||!cur)return;setT('');ck(await sb.from('messages').insert({recipient_id:cur,text:s}),toast);load()};
  const answer=async st=>{ck(await sb.from('msg_requests').update({status:st}).eq('owner',me.id).eq('other',cur),toast);if(st==='declined')setCur(null);load()};
  const block=async()=>{if(!confirm('Block this person?'))return;ck(await sb.from('blocks').insert({blocked:cur}),toast);setCur(null);reload();load()};
  return <><div className="top"><h1>Messages</h1>{me.is_private&&<div className="tabs"><button className={'chip '+(tab==='chats'?'on':'')} onClick={()=>setTab('chats')}>Chats</button><button className={'chip '+(tab==='req'?'on':'')} onClick={()=>setTab('req')}>Requests{reqIds.length?` (${reqIds.length})`:''}</button></div>}</div>
    <div className="chat"><div className="convs">{show.map(id=><button key={id} className={'conv '+(cur===id?'on':'')} onClick={()=>setCur(id)}><Av u={us[id]}/><div><b>{us[id].name}</b><small>{last[id]?.text||'New chat'}</small></div></button>)}
    {!show.length&&<div className="pad"><small style={{color:'var(--mu)'}}>{tab==='req'?'No message requests.':'No chats yet. Use Message on a profile in Discover.'}</small></div>}</div>
    <div className="thread">{cur?<><div className="msgs">{thread.map(m=><div key={m.id} className={'m '+(m.sender_id===me.id?'me2':'')}>{m.text}</div>)}<div ref={end}/></div>
      {isReq?<div className="send" style={{flexWrap:'wrap'}}><small style={{flex:'1 1 100%',color:'var(--mu)'}}>{us[cur]?.name} is not someone you follow. Accept to chat, or decline.</small><button className="btn sm" onClick={()=>answer('accepted')}>Accept</button><button className="btn s sm" onClick={()=>answer('declined')}>Decline</button><button className="btn s sm" onClick={block}>Block</button></div>
      :<div className="send"><input maxLength={1000} value={t} onChange={e=>setT(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send()} placeholder="Write a message"/><button className="btn" onClick={send}>Send</button></div>}</>:<div className="pad">Select a conversation.</div>}</div></div></>}
