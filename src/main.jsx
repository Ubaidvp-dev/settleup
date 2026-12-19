import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { Router, useRouter } from './lib/router.jsx'
import { AdminDashboardPage, AdminLoginPage, UserLoginPage } from './pages/AuthPages.jsx'
import './styles.css'

function RoutedApp(){
  const {path}=useRouter()
  const route=path.replace(/\/+$/,'')||'/'
  if(route==='/login')return <UserLoginPage/>
  if(route==='/admin/login')return <AdminLoginPage/>
  if(route==='/admin')return <AdminDashboardPage/>
  return <App/>
}

createRoot(document.getElementById('root')).render(<React.StrictMode><Router><RoutedApp/></Router></React.StrictMode>)
