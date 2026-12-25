import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import express from 'express';
import {once} from 'node:events';
import {trustedOrigins} from '../server/origins.ts';
import {checkAccount,connectSession,apiFetch} from '../src/lib/session.ts';

test('local Clerk sessions and server-side owner checks',async t=>{
  const host='test-shop-12.clerk.accounts.dev';
  Object.assign(process.env,{
    DATABASE_URL:'postgresql://localhost/unused',CLERK_SECRET_KEY:'sk_test_fake',
    CLERK_PUBLISHABLE_KEY:'pk_test_'+Buffer.from(host+'$').toString('base64'),
    FRONTEND_URL:'http://localhost:3000/',OWNER_CLERK_ID:'user_owner',OWNER_EMAIL:'owner@example.com',NODE_ENV:'development'
  });
  delete process.env.VERCEL;
  const {installAccess}=await import('../server/access.ts');
  const {pool}=await import('../server/config/database.ts');
  const {clerkClient,clerkMiddleware}=await import('@clerk/express');
  const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const jwtKey=publicKey.export({type:'spki',format:'pem'});
  const token=(sub,azp='http://localhost:3000')=>{
    const now=Math.floor(Date.now()/1000);
    const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
    const body=encode({alg:'RS256',typ:'JWT',kid:'test',cat:'cl_B7d4PD111AAA'})+'.'+encode({
      sub,azp,iss:'https://'+host,sid:'sess_local',iat:now,nbf:now-1,exp:now+60,v:2});
    return body+'.'+sign('RSA-SHA256',Buffer.from(body),privateKey).toString('base64url');
  };
  let saved=false;
  t.mock.method(pool,'query',async(sql,args)=>{
    if(sql.includes('insert into shop.users')){
      if(args[0]==='user_owner')saved=args[2]==='admin';
      return {rows:[{role:args[2]}]};
    }
    return {rowCount:saved?1:0};
  });
  t.mock.method(clerkClient.users,'getUser',async id=>({
    primaryEmailAddressId:'email',emailAddresses:[{id:'email',emailAddress:'owner@example.com',verification:{status:'verified'}}]
  }));
  const app=express();
  app.use(clerkMiddleware({jwtKey,authorizedParties:trustedOrigins(3000)}));
  installAccess(app);
  app.get('/api/admin/dashboard',(req,res)=>res.json({ok:true}));
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  globalThis.location={origin};
  const realFetch=globalThis.fetch;
  t.mock.method(globalThis,'fetch',(path,opts)=>realFetch(new URL(path,origin),opts));
  const dashboard=()=>apiFetch('/api/admin/dashboard');
  const check=id=>checkAccount(id,new AbortController().signal);
  assert.equal((await dashboard()).status,401);
  connectSession(async()=>token('user_other'));
  assert.equal(await check('user_other'),false);
  assert.equal((await dashboard()).status,403);
  connectSession(async()=>token('user_owner','https://other.example'));
  await assert.rejects(check('user_owner'));
  for(const url of ['http://localhost:3000','http://127.0.0.1:3000']){
    connectSession(async()=>token('user_owner',url));
    assert.equal(await check('user_owner'),true);
    assert.equal((await dashboard()).status,200);
  }
  connectSession(async opts=>token(opts.skipCache?'user_owner':'user_other'));
  assert.equal(await check('user_owner'),true);
  await assert.rejects(apiFetch('https://other.example/api/admin'));
  connectSession();
});
