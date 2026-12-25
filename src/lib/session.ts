type TokenReader=(options?:{skipCache?:boolean})=>Promise<string|null>;
let readToken:TokenReader|undefined;

export function connectSession(reader?:TokenReader){
  readToken=reader;
  return ()=>{if(readToken===reader)readToken=undefined};
}

export async function apiFetch(path:string,init:RequestInit={},fresh=false){
  if(!path.startsWith('/api/')||new URL(path,location.origin).origin!==location.origin)
    throw Error('Invalid API destination.');
  const reader=readToken;
  const headers=new Headers(init.headers);
  if(reader){
    const token=await reader({skipCache:fresh}) || (!fresh && await reader({skipCache:true}));
    if(reader!==readToken)throw Error('Account changed. Please retry.');
    if(!token)throw Error('Clerk session expired. Please sign in again.');
    headers.set('Authorization','Bearer '+token);
  }
  return fetch(path,{...init,headers,credentials:'same-origin',redirect:'error'});
}

export async function checkAccount(userId:string,signal:AbortSignal){
  for(let attempt=0;attempt<2;attempt++){
    const res=await apiFetch('/api/auth/status',{cache:'no-store',signal},attempt===1);
    if(!res.headers.get('content-type')?.includes('application/json'))
      throw Error('Express did not return account data. Start the app with npm run dev.');
    const data=await res.json();
    if((res.status===401||data.authenticated===false||res.ok&&data.userId!==userId)&&attempt===0)continue;
    if(!res.ok)throw Error(data.error||'Could not verify account.');
    if(!data.authenticated||data.userId!==userId)
      throw Error('Express could not verify this session. Check the Clerk keys and FRONTEND_URL in .env, then restart the server.');
    return data.role==='admin';
  }
  return false;
}
