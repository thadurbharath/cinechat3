import {useState} from 'react';
import {sb} from '../supabase.js';import {ROLES,art} from '../lib.jsx';import Legal,{TERMS_VERSION} from '../Legal.jsx';
const ageOf=d=>{const b=new Date(d),n=new Date();let a=n.getFullYear()-b.getFullYear();if(n<new Date(n.getFullYear(),b.getMonth(),b.getDate()))a--;return a};
export default function Auth(){
  const [sign,setSign]=useState(false),[f,setF]=useState({name:'',role:'Director',loc:'Hyderabad',dob:'',gem:'',email:'',pw:''}),[agree,setAgree]=useState(false),[par,setPar]=useState(false),[lg,setLg]=useState(null),[err,setErr]=useState(''),[info,setInfo]=useState(''),[busy,setBusy]=useState(false);
  const set=k=>e=>setF({...f,[k]:e.target.value});
  const age=f.dob?ageOf(f.dob):null,minor=sign&&age!==null&&age<18,today=new Date().toISOString().slice(0,10);
  const submit=async e=>{e.preventDefault();setErr('');setInfo('');
    if(!agree)return setErr('Please tick the box to agree to the Terms and Privacy Policy.');
    if(sign){if(age===null||age<0||age>110)return setErr('Enter a valid date of birth.');
      if(minor&&(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.gem)||!par))return setErr('For users under 18, enter a parent or guardian email and confirm their permission.')}
    setBusy(true);
    if(sign){const r=await sb.auth.signUp({email:f.email,password:f.pw,options:{data:{name:f.name.trim(),role:f.role,loc:f.loc.trim(),birth_date:f.dob,guardian_email:minor?f.gem.trim():'',terms:'true',terms_version:TERMS_VERSION},emailRedirectTo:location.origin}});
      r.error?setErr(r.error.message):!r.data.session&&setInfo('Check your email and click the confirmation link, then log in.'+(minor?' Your account stays private and limited until a parent or guardian is verified.':''))}
    else{const r=await sb.auth.signInWithPassword({email:f.email,password:f.pw});if(r.error)setErr(r.error.message==='Invalid login credentials'?'Email or password is incorrect.':r.error.message)}
    setBusy(false)};
  const reset=async()=>{if(!f.email)return setErr('Enter your email first.');await sb.auth.resetPasswordForEmail(f.email,{redirectTo:location.origin});setInfo('If that email has an account, a reset link is on its way.')};
  return <div className="auth"><div className="art" style={{backgroundImage:`linear-gradient(transparent 30%,rgba(10,12,18,.92)),${art(0,1)}`}}><div><div className="logo" style={{padding:'0 0 10px'}}>CineChat</div><h1 style={{fontSize:30}}>Find your crew. Make your film.</h1><p style={{color:'var(--mu)'}}>Connect with directors, actors, musicians and crew near you.</p></div></div>
    <form onSubmit={submit}><h2 style={{fontSize:20}}>{sign?'Create your account':'Welcome back'}</h2>
      {sign&&<><input placeholder="Full name" required maxLength={80} value={f.name} onChange={set('name')}/><select value={f.role} onChange={set('role')}>{ROLES.map(r=><option key={r}>{r}</option>)}</select><input placeholder="Location" required maxLength={100} value={f.loc} onChange={set('loc')}/>
        <label style={{color:'var(--mu)',fontSize:12}}>Date of birth<input type="date" required max={today} value={f.dob} onChange={set('dob')} style={{marginTop:4}}/></label>
        {minor&&<div className="card" style={{margin:0}}><small>You are under 18, so a parent or guardian must agree. Your account will be private, your location will not be saved, and you will be hidden from search until they are verified.</small>
          <input type="email" placeholder="Parent or guardian email" required value={f.gem} onChange={set('gem')} style={{marginTop:8}}/>
          <label style={{display:'flex',gap:8,marginTop:8,fontSize:13}}><input type="checkbox" checked={par} onChange={e=>setPar(e.target.checked)} style={{width:'auto'}}/>I am the parent or guardian, or my parent or guardian has agreed to this account.</label></div>}</>}
      <input type="email" placeholder="Email" required autoComplete="email" value={f.email} onChange={set('email')}/><input type="password" placeholder="Password, 8+ characters" minLength={8} required autoComplete={sign?'new-password':'current-password'} value={f.pw} onChange={set('pw')}/>
      <label style={{display:'flex',gap:8,fontSize:13,alignItems:'flex-start'}}><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)} style={{width:'auto',marginTop:3}}/><span>I agree to the <button type="button" className="lnk" onClick={()=>setLg('terms')}>Terms and Conditions</button> and <button type="button" className="lnk" onClick={()=>setLg('privacy')}>Privacy Policy</button>, and the <button type="button" className="lnk" onClick={()=>setLg('guidelines')}>Community Guidelines</button>.</span></label>
      {err&&<small className="err">{err}</small>}{info&&<small>{info}</small>}
      <button className="btn" disabled={busy}>{sign?'Sign up':'Log in'}</button>
      <button type="button" className="btn s" onClick={()=>{setSign(!sign);setErr('');setInfo('')}}>{sign?'I already have an account':'Create an account'}</button>
      {!sign&&<button type="button" className="lnk" onClick={reset}>Forgot password?</button>}</form>
    {lg&&<Legal tab={lg} onClose={()=>setLg(null)}/>}</div>}
