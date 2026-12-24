import { clerkClient, getAuth } from '@clerk/express';
import type { Express, RequestHandler } from 'express';
import { pool } from './config/database';

export function installAccess(app: Express) {
  const requireAdmin: RequestHandler = async (req,res,next) => {
    const id = getAuth(req).userId;
    if (!id) return res.status(401).json({error:'Sign in first'});
    if (id !== process.env.OWNER_CLERK_ID?.trim()) return res.status(403).json({error:'Owner only'});
    try {
      const result = await pool.query("select 1 from shop.users where clerk_user_id=$1 and role='admin'",[id]);
      if (!result.rowCount) return res.status(403).json({error:'Owner role required'});
      next();
    } catch { res.status(503).json({error:'Role check unavailable'}); }
  };
  app.get('/api/auth/status', async (req,res) => {
    res.set('Cache-Control','no-store');
    const id = getAuth(req).userId;
    if (!id) return res.json({authenticated:false,userId:null,role:'guest'});
    try {
      const user = await clerkClient.users.getUser(id);
      const primary = user.emailAddresses.find(e=>e.id===user.primaryEmailAddressId);
      if (!primary || primary.verification?.status!=='verified')
        return res.status(403).json({error:'Verify your primary email in Clerk.'});
      const owner = id===process.env.OWNER_CLERK_ID?.trim() &&
        primary.emailAddress.toLowerCase()===process.env.OWNER_EMAIL?.trim().toLowerCase();
      const result = await pool.query(
        `insert into shop.users (clerk_user_id,email,role) values ($1,$2,$3)
         on conflict (clerk_user_id) do update set email=excluded.email,role=excluded.role returning role`,
        [id,primary.emailAddress,owner?'admin':'customer']);
      res.json({authenticated:true,userId:id,role:result.rows[0].role});
    } catch { res.status(503).json({error:'Check Clerk keys, database access and single-owner configuration.'}); }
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
