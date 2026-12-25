import { clerkClient, getAuth } from '@clerk/express';
import type { Express, RequestHandler } from 'express';
import { pool } from './config/database.js';

export function installAccess(app: Express) {
  const requireAdmin: RequestHandler = async (req,res,next) => {
    const id = getAuth(req).userId;
    if (!id) return res.status(401).json({error:'Sign in first'});
    const email=process.env.OWNER_EMAIL?.trim().toLowerCase();
    if (!email || id !== process.env.OWNER_CLERK_ID?.trim()) return res.status(403).json({error:'Owner only'});
    try {
      const result = await pool.query("select 1 from shop.users where clerk_user_id=$1 and role='admin' and lower(email)=$2",[id,email]);
      if (!result.rowCount) return res.status(403).json({error:'Owner role required'});
      next();
    } catch { res.status(503).json({error:'Role check unavailable'}); }
  };
  app.get('/api/auth/status', async (req,res) => {
    res.set('Cache-Control','no-store');
    const id = getAuth(req).userId;
    if (!id) {
      if(req.headers.authorization){
        if(process.env.NODE_ENV!=='production'){
          console.warn('[KB auth] Clerk rejected the session:',res.get('x-clerk-auth-reason')||'unknown reason');
        }
        return res.status(401).json({error:'Session rejected by Clerk. Sign out and back in. If this continues, check the server terminal.'});
      }
      return res.json({authenticated:false,userId:null,role:'guest'});
    }
    let stage='Clerk profile';
    try {
      const user = await clerkClient.users.getUser(id);
      const primary = user.emailAddresses.find(e=>e.id===user.primaryEmailAddressId);
      if (!primary || primary.verification?.status!=='verified')
        return res.status(403).json({error:'Verify your primary email in Clerk.'});
      const owner = id===process.env.OWNER_CLERK_ID?.trim() &&
        primary.emailAddress.toLowerCase()===process.env.OWNER_EMAIL?.trim().toLowerCase();
      if(process.env.NODE_ENV!=='production'&&!owner){
        const reason=!process.env.OWNER_CLERK_ID?.trim()||!process.env.OWNER_EMAIL?.trim()
          ?'Missing OWNER_CLERK_ID or OWNER_EMAIL'
          :id!==process.env.OWNER_CLERK_ID.trim()?'Signed-in user differs from OWNER_CLERK_ID':'Verified email differs from OWNER_EMAIL';
        console.info('[KB auth] Customer role:',reason);
      }
      stage='Database role';
      const result = await pool.query(
        `insert into shop.users (clerk_user_id,email,role) values ($1,$2,$3)
         on conflict (clerk_user_id) do update set email=excluded.email,role=excluded.role returning role`,
        [id,primary.emailAddress,owner?'admin':'customer']);
      res.json({authenticated:true,userId:id,role:result.rows[0].role});
    } catch (error) {
      console.error('[KB auth]',stage,'check failed', (error as {code?:string})?.code || '');
      res.status(503).json({error:stage==='Clerk profile'?'Cannot load the Clerk profile. Check the Clerk keys.':'Cannot sync the account role. Check PostgreSQL and shop.users.'});
    }
  });
  app.use('/api/admin', requireAdmin);
  app.get('/api/guide-pdf',requireAdmin);
  app.post(['/api/products','/api/products/upload-image','/api/hero-media/upload'],requireAdmin);
  app.put(['/api/products/:id','/api/hero-media'],requireAdmin);
  app.delete('/api/products/:id',requireAdmin);
  app.use(['/api/orders','/api/inquiries'],(req,res,next)=>{
    if (!getAuth(req).userId) return res.status(401).json({error:'Sign in first'});
    next();
  });
}
