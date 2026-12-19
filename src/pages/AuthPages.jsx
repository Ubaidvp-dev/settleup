import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Check, CircleHelp, LockKeyhole, LogOut, RefreshCw, ShieldCheck, Users, X } from 'lucide-react'
import { cacheAuthProfile, clearCachedAuthProfile, readCachedAuthProfile, supabase } from '../lib/supabase'
import { useRouter } from '../lib/router'

const localSignOut = async () => { const result=await supabase?.auth.signOut({ scope: 'local' });clearCachedAuthProfile();return result }
const prettyDate = value => value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Never'

function Frame({ eyebrow, title, children, footer }) {
  const { navigate } = useRouter()
  return <div className="portal-page"><header className="portal-topbar"><button className="portal-brand" onClick={() => navigate('/')}><span className="brandmark">SU</span><span>settle<span>up</span></span></button><span className="portal-mark">{eyebrow}</span></header><main className="portal-main"><div className="portal-card"><div className="portal-eyebrow"><span/>{eyebrow}</div><h1>{title}</h1>{children}</div></main><footer className="portal-footer">{footer}</footer></div>
}

export function UserLoginPage() {
  const { navigate } = useRouter()
  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!supabase) return
    let active = true
    const recovery = new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery'
    if (recovery) setMode('updatePassword')
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{if(!active)return;if(session?.user)cacheAuthProfile(session.user);if(event==='PASSWORD_RECOVERY')setMode('updatePassword')})
    supabase.auth.getSession().then(({ data }) => { if (active && ((data.session && !recovery)||(!navigator.onLine&&readCachedAuthProfile()))) navigate('/', { replace: true }) }).catch(() => {if(active&&!navigator.onLine&&readCachedAuthProfile())navigate('/',{replace:true})})
    return () => { active = false;subscription.unsubscribe() }
  }, [navigate])

  async function submit(event) {
    event.preventDefault()
    if (!supabase) { setMessage('Cloud sign-in is not configured. Add your Supabase URL and publishable key to enable account access.'); return }
    setBusy(true); setMessage('')
    try {
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/login' })
        if (error) throw error
        setMessage('If an account exists for that email, a reset link is on its way.')
      } else if (mode === 'updatePassword') {
        const { data, error } = await supabase.auth.updateUser({ password })
        if (error) throw error
        cacheAuthProfile(data.user)
        navigate('/', { replace: true })
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        if (data.session) { cacheAuthProfile(data.session.user);navigate('/', { replace: true }) }
        else setMessage('Check your email to confirm your account, then sign in.')
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        cacheAuthProfile(data.user)
        navigate('/', { replace: true })
      }
    } catch (error) { setMessage(error.message || 'Could not sign in. Please try again.') }
    finally { setBusy(false) }
  }

  return <Frame eyebrow="SETTLEUP ACCOUNT" title={mode === 'signup' ? 'Create your account.' : mode === 'forgot' ? 'Reset your password.' : mode === 'updatePassword' ? 'Choose a new password.' : 'Welcome back.'} footer={<span>LOCAL DATA REMAINS SAVED ON THIS DEVICE</span>}>
    {!supabase ? <div className="portal-message">Cloud sign-in is unavailable on this build. Add your Supabase URL and publishable key to <code>.env.local</code> to enable account access.</div> : <form className="portal-form" onSubmit={submit}>
      <p className="portal-copy">Your ledger stays available on this device and syncs when you’re signed in.</p>
      {mode !== 'updatePassword' && <label>Email<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>}
      {mode !== 'forgot' && <label>Password<input type="password" autoComplete={mode === 'signup' || mode === 'updatePassword' ? 'new-password' : 'current-password'} minLength="6" required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters"/></label>}
      {message && <div className="portal-message" role="status">{message}</div>}
      {mode === 'signin' && <button type="button" className="auth-link forgot-link" onClick={() => { setMode('forgot'); setMessage('') }}>Forgot password?</button>}
      <button className="portal-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : mode === 'updatePassword' ? 'Update password' : 'Sign in'} <ArrowUpRight size={15}/></button>
      {mode === 'signin' || mode === 'signup' ? <p className="portal-switch">{mode === 'signup' ? 'Already have an account?' : 'New to SettleUp?'} <button type="button" onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setMessage('') }}>{mode === 'signup' ? 'Sign in' : 'Create an account'}</button></p> : <p className="portal-switch"><button type="button" onClick={() => { setMode('signin'); setMessage('') }}>Back to sign in</button></p>}
    </form>}
  </Frame>
}

export function AdminLoginPage() {
  const { navigate } = useRouter()
  const [online, setOnline] = useState(() => navigator.onLine)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { const on=()=>setOnline(true), off=()=>setOnline(false);window.addEventListener('online',on);window.addEventListener('offline',off);return()=>{window.removeEventListener('online',on);window.removeEventListener('offline',off)} }, [])

  const verifyAdmin = useCallback(async user => {
    const { data: profile, error } = await supabase.from('profiles').select('id, email, role').eq('id', user.id).maybeSingle()
    if (error) { await localSignOut(); setMessage('Could not verify the admin role. Access is blocked until the profile table and policies are configured.'); return false }
    if (profile?.role !== 'admin') { await localSignOut(); setMessage('Access denied. This account does not have admin access.'); return false }
    cacheAuthProfile(user)
    navigate('/admin', { replace: true }); return true
  }, [navigate])

  useEffect(() => {
    if (!online || !supabase) return
    let active = true
    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!active || error || !data.session?.user) return
      await verifyAdmin(data.session.user)
    }).catch(() => {})
    return () => { active = false }
  }, [online, verifyAdmin])

  async function submit(event) {
    event.preventDefault()
    if (!online) { setMessage('Admin sign-in requires an internet connection.'); return }
    if (!supabase) { setMessage('Supabase is not configured for this app.'); return }
    setBusy(true); setMessage('')
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      if (!data.user) throw new Error('Sign-in did not return a user.')
      await verifyAdmin(data.user)
    } catch (error) { setMessage(error.message || 'Could not sign in. Please try again.') }
    finally { setBusy(false) }
  }

  return <Frame eyebrow="RESTRICTED ACCESS" title="Admin Portal" footer={<span>AUTHORIZED ADMINISTRATORS ONLY</span>}>
    <div className="admin-portal-label"><ShieldCheck size={16}/> ADMINISTRATOR SIGN IN</div>
    {!online && <div className="portal-message warning" role="status">You’re offline. Admin access requires a live role check.</div>}
    {!supabase && <div className="portal-message" role="status">Supabase is not configured. Admin access is unavailable.</div>}
    {message && <div className="portal-message denied" role="alert">{message}</div>}
    {supabase && <form className="portal-form" onSubmit={submit}>
      <label>Admin email<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@example.com"/></label>
      <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password"/></label>
      <button className="portal-submit admin-submit" disabled={busy || !online}>{busy ? 'Verifying access…' : 'Sign in to Admin Portal'} <LockKeyhole size={15}/></button>
    </form>}
    <button className="portal-back mobile-back" onClick={() => navigate('/')}><ArrowLeft size={14}/> Back to SettleUp</button>
  </Frame>
}

export function AdminDashboardPage() {
  const { navigate } = useRouter()
  const [online, setOnline] = useState(() => navigator.onLine)
  const [status, setStatus] = useState('checking')
  const [admin, setAdmin] = useState(null)
  const [users, setUsers] = useState([])
  const [records, setRecords] = useState([])
  const [errorMessage, setErrorMessage] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const on=()=>setOnline(true), off=()=>{setOnline(false);setAdmin(null);setUsers([]);setRecords([]);setStatus('offline')}
    window.addEventListener('online',on);window.addEventListener('offline',off)
    return()=>{window.removeEventListener('online',on);window.removeEventListener('offline',off)}
  }, [])

  useEffect(() => {
    if (!online) { setAdmin(null);setUsers([]);setRecords([]);setStatus('offline');return }
    if (!supabase) { setStatus('unavailable');return }
    let active=true
    async function loadDashboard() {
      setStatus('checking');setErrorMessage('');setUsers([]);setRecords([])
      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
        if (sessionError) throw sessionError
        const user=sessionData.session?.user
        if (!user) { if(active)setStatus('unauthenticated');return }
        const { data: profile, error: profileError } = await supabase.from('profiles').select('id,email,role').eq('id',user.id).maybeSingle()
        if (profileError) throw profileError
        if (profile?.role !== 'admin') { await localSignOut(); if(active)setStatus('denied');return }
        const [profileResult, recordResult] = await Promise.all([
          supabase.from('profiles').select('id,email,role,created_at').order('created_at',{ascending:false}),
          supabase.from('user_data').select('user_id,updated_at'),
        ])
        if (profileResult.error) throw profileResult.error
        if (recordResult.error) throw recordResult.error
        if (!active || !navigator.onLine) return
        setAdmin({id:user.id,email:profile.email||user.email||''})
        setUsers(profileResult.data||[]);setRecords(recordResult.data||[]);setStatus('ready')
      } catch (error) { if(active){setErrorMessage(error.message||'Admin data could not be loaded.');setStatus('error')} }
    }
    void loadDashboard()
    const {data:{subscription}}=supabase.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'&&active){setAdmin(null);setUsers([]);setRecords([]);setStatus('unauthenticated')}})
    return()=>{active=false;subscription.unsubscribe()}
  }, [online,reload])

  async function signOut() { await localSignOut();setAdmin(null);setUsers([]);setRecords([]);navigate('/admin/login',{replace:true}) }
  const recordByUser=useMemo(()=>new Map(records.map(x=>[x.user_id,x.updated_at])),[records])
  const recentCount=useMemo(()=>{const since=Date.now()-30*24*60*60*1000;return users.filter(u=>new Date(u.created_at).getTime()>=since).length},[users])

  if (status !== 'ready') {
    const copy={checking:'Verifying your administrator role…',offline:'Admin data is unavailable offline. Connect to the internet and try again.',unauthenticated:'Sign in with an administrator account to continue.',denied:'Access denied. This account does not have admin access.',unavailable:'Supabase is not configured. Admin access is unavailable.',error:errorMessage||'Admin access could not be verified.'}[status]||'Checking access…'
    return <Frame eyebrow="ADMIN PORTAL" title={status==='checking'?'Checking access…':'Admin dashboard'} footer={<button className="portal-back" onClick={()=>navigate('/admin/login')}><ArrowLeft size={14}/> Admin sign in</button>}><div className={`portal-message ${status==='denied'||status==='error'?'denied':''}`} role="status">{copy}</div>{status==='error'&&online&&<button className="portal-submit" onClick={()=>setReload(x=>x+1)}>Try again <RefreshCw size={14}/></button>}{(status==='unauthenticated'||status==='denied'||status==='offline')&&<button className="portal-submit" onClick={()=>navigate('/admin/login',{replace:true})}>Go to Admin Portal <ArrowUpRight size={14}/></button>}</Frame>
  }

  return <div className="admin-dashboard"><header className="admin-dash-header"><button className="portal-brand" onClick={()=>navigate('/')}><span className="brandmark">SU</span><span>settle<span>up</span></span></button><div className="admin-header-right"><span className="admin-online"><i/> Admin session verified</span><span className="admin-email">{admin?.email}</span><button className="admin-signout" onClick={signOut}><LogOut size={14}/> Sign out</button></div></header><main className="admin-content"><div className="admin-title-row"><div><div className="portal-eyebrow"><span/> ADMINISTRATION · LIVE DATA</div><h1>Overview</h1><p>Account activity and cloud sync status.</p></div><button className="admin-refresh" onClick={()=>setReload(x=>x+1)}><RefreshCw size={14}/> Refresh</button></div><section className="admin-stats"><article><span>TOTAL USERS</span><strong>{users.length.toLocaleString()}</strong><small>Registered profiles</small></article><article><span>SYNCED RECORDS</span><strong>{records.length.toLocaleString()}</strong><small>User cloud-state rows</small></article><article><span>RECENT SIGNUPS</span><strong>{recentCount.toLocaleString()}</strong><small>Last 30 days</small></article></section><section className="admin-users"><div className="admin-table-heading"><div><div className="portal-eyebrow"><span/> USER DIRECTORY</div><h2>Accounts <em>{users.length}</em></h2></div><span>Sorted by newest</span></div><div className="admin-table-wrap"><table><thead><tr><th>Email</th><th>Role</th><th>Created</th><th>Last updated</th></tr></thead><tbody>{users.map(user=><tr key={user.id}><td>{user.email||'—'}{user.id===admin?.id&&<span className="you-label">YOU</span>}</td><td><span className={`role-tag ${user.role==='admin'?'admin':''}`}>{user.role}</span></td><td>{prettyDate(user.created_at)}</td><td>{prettyDate(recordByUser.get(user.id))}</td></tr>)}</tbody></table>{users.length===0&&<div className="empty-admin">No account profiles found.</div>}</div></section><p className="admin-security-note"><ShieldCheck size={15}/> Admin records are fetched online and protected by Supabase row-level security.</p></main></div>
}
