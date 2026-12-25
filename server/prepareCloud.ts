import {migrate} from './cloudStore.js';
import {pool} from './config/database.js';
try{
  const db=new URL(process.env.DATABASE_URL!);
  const target='ttwbkslaypkckhswdurj';
  if(db.hostname!=='db.'+target+'.supabase.co' &&
     !(db.hostname.endsWith('.pooler.supabase.com') && decodeURIComponent(db.username)==='postgres.'+target)){
    throw Object.assign(Error(),{code:'Unexpected project. Verify your KB Supabase project reference and DATABASE_URL.'});
  }
  const catalog=await pool.query("SELECT 1 FROM shop.catalog_imports WHERE version='v1'");
  if(!catalog.rowCount) throw Error('Catalog missing');
  await migrate();
  console.log('Store tables ready.');
} catch(e){
  console.error('Store preparation failed:',(e as {code?:string}).code??'Check database configuration');
  process.exitCode=1;
} finally{await pool.end()}
