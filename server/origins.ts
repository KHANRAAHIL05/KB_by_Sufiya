export function trustedOrigins(port:number){
  const origins=new Set<string>();
  const configured=process.env.FRONTEND_URL?.trim();
  if(configured)origins.add(new URL(configured).origin);
  if(process.env.NODE_ENV!=='production'&&!process.env.VERCEL){
    origins.add('http://localhost:'+port);
    origins.add('http://127.0.0.1:'+port);
  }
  if(process.env.VERCEL){
    for(const domain of [process.env.VERCEL_PROJECT_PRODUCTION_URL,process.env.VERCEL_URL]){
      if(domain)origins.add(new URL('https://'+domain).origin);
    }
  }
  if(!origins.size)throw Error('Set FRONTEND_URL to the storefront origin.');
  return [...origins];
}
