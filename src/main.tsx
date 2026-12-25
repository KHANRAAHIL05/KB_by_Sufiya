import {BespokePage} from './components/BespokeModal';
import {checkAccount,connectSession} from './lib/session';
import AdminDashboard from './pages/admin/AdminDashboard';
import {useEffect,useLayoutEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ClerkProvider, SignIn, SignUp, useAuth} from '@clerk/react';
import App from './App';
import {OwnerContext} from './Owner';
import './index.css';

function LoadingScreen(){
 const [slow,setSlow]=useState(false);
 useEffect(()=>{
   const timer=window.setTimeout(()=>setSlow(true),10000);
   return ()=>window.clearTimeout(timer);
 },[]);
 return <main className="kb-opening">
   <div role="status">
     <h1>KB by Sufiya</h1>
     <div className="kb-progress" aria-hidden="true"/>
     {slow && <><p>Connecting is taking longer than expected.</p>
       <button onClick={()=>location.reload()}>Try again</button></>}
   </div>
 </main>;
}

function Store(){
 const {isLoaded,userId,sessionId,getToken}=useAuth();
 useLayoutEffect(()=>connectSession(isLoaded&&userId?getToken:undefined),[isLoaded,userId,sessionId,getToken]);
 const [retry,setRetry]=useState(0);
 const [path,setPath]=useState(location.pathname);
 useEffect(()=>{
   const onBack=()=>setPath(location.pathname);
   window.addEventListener('popstate',onBack);
   return ()=>window.removeEventListener('popstate',onBack);
 },[]);
 function navigate(to:'/admin'|'/?store=1'){
   history.pushState(null,'',to);
   setPath(location.pathname);
   window.scrollTo(0,0);
 }
 const [owner,setOwner]=useState('');
 const [error,setError]=useState('');
 useEffect(()=>{
   setOwner(''); setError('');
   if(!isLoaded||!userId)return;
   const controller=new AbortController();
   const timeout=window.setTimeout(()=>{controller.abort();setError('Account check timed out. Please retry.')},15000);
   checkAccount(userId,controller.signal).then(admin=>{
     if(controller.signal.aborted)return;
     if(admin){
       setOwner(userId);
       if(location.pathname==='/' && new URLSearchParams(location.search).get('store')!=='1') {
         history.replaceState(null,'','/admin');
         setPath('/admin');
       }
     }else if(location.pathname==='/admin')setError('Owner access required. Check OWNER_CLERK_ID and OWNER_EMAIL in the server configuration.');
   }).catch(e=>{
     if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Account verification failed.');
   }).finally(()=>window.clearTimeout(timeout));
   return ()=>{controller.abort();window.clearTimeout(timeout)};
 },[isLoaded,userId,sessionId,retry]);
 const retryButton=<button type="button" className="underline ml-3" onClick={()=>setRetry(v=>v+1)}>Retry</button>;
 if(!isLoaded)return <LoadingScreen/>;
 const returnToBespoke=new URLSearchParams(location.search).get('from')==='bespoke';
 const suffix=returnToBespoke?'?from=bespoke':'';
 const destination=returnToBespoke?'/bespoke':'/';
 const register=location.pathname==='/sign-up';
 if(!userId && (register||location.pathname==='/sign-in')) return (
   <main style={{minHeight:'100dvh',display:'grid',placeItems:'center',alignContent:'center',gap:22,padding:'36px 8px',background:'#f6efe5',color:'#35241c'}}>
    <a href="/" style={{font:'32px Georgia',letterSpacing:1}}>KB by Sufiya</a>
    {register?<SignUp routing="hash" signInUrl={"/sign-in"+suffix} forceRedirectUrl={destination}/>:
     <SignIn routing="hash" signUpUrl={"/sign-up"+suffix} forceRedirectUrl={destination}/>}
    <a href="/">← Continue browsing</a>
   </main>);
 if(path==='/admin'){
   if(!userId)return <main className="kb-opening"><a href="/sign-in">Sign in to manage your store</a></main>;
   if(error)return <main className="kb-opening"><div>{error}{retryButton}<br/><a href="/?store=1">Return to store</a></div></main>;
   return owner===userId?<AdminDashboard key={userId} onVisitStore={()=>navigate('/?store=1')}/>:<LoadingScreen/>;
 }
 return <OwnerContext.Provider value={!!userId && owner===userId}>
   {error && <p role="alert" style={{position:'fixed',top:80,zIndex:90,background:'white'}}>{error}{retryButton}</p>}
   {userId && owner===userId && <button className="kb-return" onClick={()=>navigate('/admin')}>← Dashboard</button>}
   {path==='/bespoke'||path==='/bespoke/' ? <BespokePage key={userId||'guest'}/> : <App collections={path==='/collections'||path==='/collections/'} key={userId||'guest'}/>}
 </OwnerContext.Provider>;
}
const key=(import.meta as ImportMeta & {env:Record<string,string>}).env.VITE_CLERK_PUBLISHABLE_KEY?.trim();

createRoot(document.getElementById('root')!).render(
 !key ? <main className="kb-opening"><div><h1>KB by Sufiya</h1>
   <p>Store setup is incomplete. Please try again later.</p>
 </div></main> : <ClerkProvider publishableKey={key} afterSignOutUrl="/" appearance={{variables:{colorPrimary:'#67432c',colorBackground:'#fffcf7'}}}>
  <Store/>
 </ClerkProvider>);
