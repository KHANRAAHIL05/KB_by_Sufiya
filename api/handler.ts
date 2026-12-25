import type {IncomingMessage,ServerResponse} from 'node:http';
import type {Express} from 'express';

let pending:Promise<Express>|undefined;
export default async function handler(req:IncomingMessage,res:ServerResponse){
  const missing=['CLERK_SECRET_KEY','DATABASE_URL'].filter(key=>!process.env[key]?.trim());
  if(!process.env.VITE_CLERK_PUBLISHABLE_KEY&&!process.env.CLERK_PUBLISHABLE_KEY)missing.push('VITE_CLERK_PUBLISHABLE_KEY');
  if(missing.length){
    res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({error:'Missing server configuration: '+missing.join(', ')}));
    return;
  }
  try{
    pending??=import('../server.js').then(m=>m.createApi());
    const app=await pending;
    app(req,res);
  }catch(err){
    pending=undefined;
    console.error('API startup failed',(err as Error).name);
    res.writeHead(503,{'Content-Type':'application/json'});
    res.end(JSON.stringify({error:'API startup failed. Check server configuration.'}));
  }
}
