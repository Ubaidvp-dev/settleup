import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { Router, useRouter } from './lib/router.jsx'
import { readCachedAuthProfile } from './lib/supabase.js'
import { supabase } from './lib/supabase.js'
import { AdminDashboardPage, AdminLoginPage, UserLoginPage } from './pages/AuthPages.jsx'
import './styles.css'

function RoutedApp(){
  const {path}=useRouter()
  const route=path.replace(/\/+$/,'')||'/'
  if(route==='/login')return <UserLoginPage/>
  if(route==='/admin/login')return <AdminLoginPage/>
  if(route==='/admin')return <AdminDashboardPage/>
  return <ProtectedApp/>
}

function ProtectedApp(){
  const {navigate}=useRouter()
  const [authorized,setAuthorized]=useState(false)
  const [checking,setChecking]=useState(true)
  useEffect(()=>{
    let active=true
    const deny=()=>{if(active){setAuthorized(false);setChecking(false);navigate('/login',{replace:true})}}
    const checkSession=async()=>{
      if(!supabase){deny();return}
      try{
        const {data,error}=await supabase.auth.getSession()
        if(!active)return
        if(data.session?.user){setAuthorized(true);setChecking(false);return}
        if(!navigator.onLine&&readCachedAuthProfile()){setAuthorized(true);setChecking(false);return}
        if(error&&!navigator.onLine&&readCachedAuthProfile()){setAuthorized(true);setChecking(false);return}
        deny()
      }catch{
        if(!active)return
        if(!navigator.onLine&&readCachedAuthProfile()){setAuthorized(true);setChecking(false)}else deny()
      }
    }
    const {data:{subscription}}=supabase?.auth.onAuthStateChange((event,session)=>{
      if(!active)return
      if(session?.user){setAuthorized(true);setChecking(false)}
      else if(event==='SIGNED_OUT'&&(!navigator.onLine&&readCachedAuthProfile())){/* Preserve the offline local session. */}
      else if(event==='SIGNED_OUT')deny()
    })||{data:{subscription:null}}
    const onOnline=()=>{setChecking(true);void checkSession()}
    window.addEventListener('online',onOnline)
    void checkSession()
    return()=>{active=false;window.removeEventListener('online',onOnline);subscription?.unsubscribe()}
  },[navigate])
  if(checking||!authorized)return <div className="route-check" role="status">{checking?'Checking your saved session…':'Redirecting to sign in…'}</div>
  return <App/>
}

createRoot(document.getElementById('root')).render(<React.StrictMode><Router><RoutedApp/></Router></React.StrictMode>)
