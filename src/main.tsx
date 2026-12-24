import AdminDashboard from './pages/admin/AdminDashboard';
import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ClerkProvider, SignIn, SignUp, useAuth} from '@clerk/react';
import App from './App';
import {OwnerContext} from './Owner';
import './index.css';

function Store(){
 const {isLoaded,userId}=useAuth();
 const [owner,setOwner]=useState('');
 const [error,setError]=useState('');
 useEffect(()=>{
   setOwner(''); setError('');
   if(!userId) return;
   let active=true;
   fetch('/api/auth/status',{cache:'no-store'}).then(r=>r.json()).then(data=>{
     if(!active)return;
     if(data.userId!==userId) setError(data.error||'Session unavailable. Refresh to retry.');
     else if(data.role==='admin'){
       setOwner(userId);
       if(location.pathname==='/' && new URLSearchParams(location.search).get('store')!=='1') location.replace('/admin');
     } else if(location.pathname==='/admin')setError('Owner access required.');
   }).catch(()=>{if(active)setError('Account unavailable. Refresh to retry.')});
   return ()=>{active=false};
 },[userId]);
 if(!isLoaded)return <p>Opening KB by Sufiya…</p>;
 const register=location.pathname==='/sign-up';
 if(!userId && (register||location.pathname==='/sign-in')) return (
   <main style={{minHeight:'100dvh',display:'grid',placeItems:'center',alignContent:'center',gap:22,padding:'36px 8px',background:'#f6efe5',color:'#35241c'}}>
    <a href="/" style={{font:'32px Georgia',letterSpacing:1}}>KB by Sufiya</a>
    {register?<SignUp routing="hash" signInUrl="/sign-in" forceRedirectUrl="/"/>:
     <SignIn routing="hash" signUpUrl="/sign-up" forceRedirectUrl="/"/>}
    <a href="/">← Continue browsing</a>
   </main>);
 if(location.pathname==='/admin'){
   if(!userId)return <a href="/sign-in">Sign in</a>;
   if(error)return <p>{error} <a href="/">Return to store</a></p>;
   return owner===userId?<AdminDashboard key={userId}/>:<p>Checking owner access…</p>;
 }
 return <OwnerContext.Provider value={!!userId && owner===userId}>
   {error && <p role="alert" style={{position:'fixed',top:80,zIndex:90,background:'white'}}>{error}</p>}
   {userId && owner===userId && <a className="fixed bottom-20 right-5 z-50 bg-black text-white p-3" href="/admin">Dashboard</a>}
   <App key={userId||'guest'}/>
 </OwnerContext.Provider>;
}
const key=(import.meta as ImportMeta & {env:Record<string,string>}).env.VITE_CLERK_PUBLISHABLE_KEY;
if(!key)throw Error('Missing Clerk publishable key');
createRoot(document.getElementById('root')!).render(
 <ClerkProvider publishableKey={key} afterSignOutUrl="/" appearance={{variables:{colorPrimary:'#67432c',colorBackground:'#fffcf7'}}}>
  <Store/>
 </ClerkProvider>);
