import {useCallback,useEffect,useState} from 'react';
import {sb} from './supabase.js';
import {Av,toggleFollow,fl} from './lib.jsx';
import Legal from './Legal.jsx';import Admin from './pages/Admin.jsx';
import Auth from './pages/Auth.jsx';import Home from './pages/Home.jsx';import Discover from './pages/Discover.jsx';
import Casting from './pages/Casting.jsx';import Chat from './pages/Chat.jsx';import Live from './pages/Live.jsx';
import Notifications from './pages/Notifications.jsx';import Profile from './pages/Profile.jsx';import Settings from './pages/Settings.jsx';
const NAV=[['home','Home','M3 11l9-8 9 8v10H3z'],['disc','Discover','M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5'],['cast','Casting calls','M3 8h18v12H3zM3 8l3-5 4 5 4-5 4 5'],['team','Build my team','M9 5a3 3 0 100 6 3 3 0 000-6zM3 20c0-4 3-6 6-6s6 2 6 6M17 5a3 3 0 010 6M21 20c0-3-2-5-4-5.5'],['chat','Messages','M21 12a8 8 0 01-11.5 7.2L3 21l1.8-5.5A8 8 0 1121 12z'],['live','Live','M12 9a3 3 0 100 6 3 3 0 000-6zM6 6a8 8 0 000 12M18 6a8 8 0 010 12'],['notif','Notifications','M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4'],['me','Profile','M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c0-4 4-6 8-6s8 2 8 6'],['settings','Settings','M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v3M12 19v3M2 12h3M19 12h3']];
const Icon=({d})=><svg viewBox="0 0 24 24"><path d={d}/></svg>;
const Box=({children})=><div className="auth" style={{gridTemplateColumns:'1fr'}}><form onSubmit={e=>e.preventDefault()}>{children}</form></div>;
function Mfa({onDone}){const [c,setC]=useState(''),[e,setE]=useState('');
  const go=async ev=>{ev.preventDefault();setE('');const f=(await sb.auth.mfa.listFactors()).data?.totp?.[0];if(!f)return setE('No authenticator found.');
    const ch=await sb.auth.mfa.challenge({factorId:f.id});const v=await sb.auth.mfa.verify({factorId:f.id,challengeId:ch.data?.id,code:c});v.error?setE('That code is not valid.'):onDone()};
  return <div className="auth" style={{gridTemplateColumns:'1fr'}}><form onSubmit={go}><h2 style={{fontSize:20}}>Two-step verification</h2><small style={{color:'var(--mu)'}}>Enter the 6-digit code from your authenticator app.</small>
    <input inputMode="numeric" autoFocus maxLength={6} placeholder="123456" value={c} onChange={x=>setC(x.target.value)}/>{e&&<small className="err">{e}</small>}<button className="btn">Verify</button><button type="button" className="btn s" onClick={()=>sb.auth.signOut()}>Log out</button></form></div>}
function NewPw({done}){const [p,setP]=useState(''),[e,setE]=useState('');
  const go=async ev=>{ev.preventDefault();const r=await sb.auth.updateUser({password:p});r.error?setE(r.error.message):done()};
  return <div className="auth" style={{gridTemplateColumns:'1fr'}}><form onSubmit={go}><h2 style={{fontSize:20}}>Set a new password</h2><input type="password" minLength={8} required placeholder="New password, 8+ characters" value={p} onChange={x=>setP(x.target.value)}/>{e&&<small className="err">{e}</small>}<button className="btn">Save password</button></form></div>}
function Rail({x}){const [us,setUs]=useState([]);
  useEffect(()=>{sb.from('profiles').select('id,name,role,avatar_path,is_private').neq('id',x.me.id).limit(5).then(r=>setUs(r.data||[]))},[x.me.id]);
  return <aside className="rt"><div className="pill2">Suggested people</div>{us.length?us.map(u=><div className="li" key={u.id}><Av u={u} size={36}/><div><b style={{cursor:'pointer'}} onClick={()=>x.go('profile',u.id)}>{u.name}</b><small>{u.role}</small></div><button className="btn sm" onClick={()=>toggleFollow(x,u)}>{fl(x,u.id)}</button></div>):<small style={{color:'var(--mu)'}}>No one else has joined yet. Invite your crew.</small>}</aside>}
export default function App(){
  const [ses,setSes]=useState(undefined),[requested,setRequested]=useState([]),[isAdm,setIsAdm]=useState(false),[legal,setLegal]=useState(null),[aal,setAal]=useState(null),[me,setMe]=useState(undefined),[following,setFollowing]=useState([]),[blocks,setBlocks]=useState([]),[view,setView]=useState('home'),[arg,setArg]=useState(null),[msg,setMsg]=useState(''),[err,setErr]=useState(''),[rec,setRec]=useState(false);
  useEffect(()=>{sb.auth.getSession().then(({data})=>setSes(data.session));
    const {data:{subscription}}=sb.auth.onAuthStateChange((ev,s)=>{if(ev==='PASSWORD_RECOVERY')setRec(true);setSes(s)});return()=>subscription.unsubscribe()},[]);
  const uid=ses?.user?.id;
  const reload=useCallback(async()=>{if(!uid)return;const [p,f,b]=await Promise.all([sb.from('profiles').select('*').eq('id',uid).maybeSingle(),sb.from('follows').select('following,status').eq('follower',uid),sb.from('blocks').select('blocked').eq('blocker',uid)]);
    if(p.error)setErr(p.error.message);else if(!p.data)setErr('Your profile row is missing. Run supabase/schema.sql (it creates the sign-up trigger) and sign up again.');else{setMe(p.data);setFollowing((f.data||[]).filter(r=>r.status==='accepted').map(r=>r.following));setRequested((f.data||[]).filter(r=>r.status==='pending').map(r=>r.following));sb.rpc('is_admin').then(r=>setIsAdm(!!r.data));setBlocks((b.data||[]).map(r=>r.blocked))}},[uid]);
  const checkAal=()=>sb.auth.mfa.getAuthenticatorAssuranceLevel().then(({data})=>setAal(data));
  useEffect(()=>{setErr('');if(!uid){setMe(undefined);setAal(null);return}checkAal();reload()},[uid]);
  const go=(v,a=null)=>{setView(v);setArg(a);scrollTo(0,0)};
  const toast=t=>{setMsg(t);setTimeout(()=>setMsg(''),2600)};
  if(ses===undefined)return <div className="pad">Loading CineChat…</div>;
  if(rec&&ses)return <NewPw done={()=>setRec(false)}/>;
  if(!ses)return <Auth/>;
  if(!aal)return <div className="pad">Loading CineChat…</div>;
  if(aal.nextLevel==='aal2'&&aal.currentLevel!=='aal2')return <Mfa onDone={checkAal}/>;
  if(err)return <div className="pad"><h2>Could not load your profile</h2><p className="err">{err}</p><button className="btn" style={{marginTop:12}} onClick={()=>sb.auth.signOut()}>Log out</button></div>;
  if(me===undefined)return <div className="pad">Loading CineChat…</div>;
  const x={me,go,toast,arg,following,requested,blocks,reload,isAdm,email:ses.user.email},nav=isAdm?[...NAV,['admin','Admin','M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z']]:NAV;
  const page={home:<Home {...x}/>,disc:<Discover {...x}/>,team:<Discover {...x} team/>,cast:<Casting {...x}/>,chat:<Chat {...x}/>,live:<Live {...x}/>,notif:<Notifications {...x}/>,me:<Profile {...x}/>,profile:<Profile {...x} uid={arg}/>,settings:<Settings {...x}/>,admin:<Admin {...x}/>}[view]||<Home {...x}/>;
  return <><div className="app">
    <aside className="side"><div className="logo">CineChat</div>
      <div className="me"><Av u={me}/><div><b>{me.name}</b><span>{me.role} · {me.loc}</span></div></div>
      <nav>{nav.map(([k,l,d])=><button key={k} className={view==k?'on':''} onClick={()=>go(k)}><Icon d={d}/><span>{l}</span></button>)}</nav>
      <button className="btn create" onClick={()=>go('home')}>+ <span>Create</span></button>
      <div className="foot"><button onClick={()=>setLegal('guidelines')}>Guidelines</button><button onClick={()=>setLegal('privacy')}>Privacy</button><button onClick={()=>setLegal('terms')}>Terms</button></div></aside>
    <main>{page}</main><Rail x={x}/></div>
    <div className="bottom">{nav.map(([k,l,d])=><button key={k} className={view==k?'on':''} onClick={()=>go(k)}><Icon d={d}/>{l.replace('Build my team','Team').replace('Casting calls','Casting')}</button>)}</div>
    {msg&&<div className="toast">{msg}</div>}{legal&&<Legal tab={legal} onClose={()=>setLegal(null)}/>}</>}
