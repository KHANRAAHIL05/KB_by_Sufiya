import {pool} from './config/database.js';
import type {BespokeInquiryRecord} from '../src/lib/catalog.js';

let ready:Promise<unknown>|undefined;
function setup(){
  return ready??=pool.query(`
    CREATE TABLE IF NOT EXISTS shop.design_requests(
      id text PRIMARY KEY, account text NOT NULL, brief jsonb NOT NULL,
      photo bytea CHECK(octet_length(photo)<=3145728), created_at timestamptz DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS designs_by_account ON shop.design_requests(account,created_at DESC);
    ALTER TABLE shop.design_requests ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON shop.design_requests FROM PUBLIC,anon,authenticated;
  `).catch(e=>{ready=undefined;throw e});
}
export function decodeDesign(value:unknown){
  if(typeof value!=='string'||!value.startsWith('data:image/jpeg;base64,'))return null;
  const bytes=Buffer.from(value.slice(23),'base64');
  if(bytes.length>3145728||bytes.length<100||bytes.readUInt16BE(0)!==0xffd8||
    bytes[2]!==255||bytes.readUInt16BE(bytes.length-2)!==0xffd9)return null;
  return bytes;
}
export async function saveDesign(account:string,brief:BespokeInquiryRecord,photo:Buffer|null){
  await setup();
  await pool.query('INSERT INTO shop.design_requests(id,account,brief,photo) VALUES($1,$2,$3,$4)',
    [brief.id,account,brief,photo]);
}
export async function listDesigns(legacy:BespokeInquiryRecord[],account?:string){
  await setup();
  const result=await pool.query('SELECT brief FROM shop.design_requests'+
    (account?' WHERE account=$1':''),account?[account]:[]);
  return [...result.rows.map(r=>r.brief as BespokeInquiryRecord),...legacy]
    .sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
export async function designPhoto(id:string,account?:string){
  await setup();
  const result=await pool.query('SELECT photo FROM shop.design_requests WHERE id=$1'+
    (account?' AND account=$2':''),account?[id,account]:[id]);
  return result.rows[0]?.photo as Buffer|undefined;
}

export async function cancelDesign(id:string){
  await setup();
  const result=await pool.query(`
    UPDATE shop.design_requests
    SET brief=brief || jsonb_build_object('status','Cancelled'::text,'cancelledAt',now())
    WHERE id=$1 AND brief->>'status' IN ('Received','Consultation Scheduled')
    RETURNING id`,[id]);
  return Boolean(result.rowCount);
}
