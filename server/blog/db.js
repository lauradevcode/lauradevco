export class BlogError extends Error {
  constructor(status, message, code) { super(message); this.status=status; this.code=code; }
}
export const summaryFields='id,slug,title,description,niche,city,keywords,cover_alt,status,published_at,created_at,updated_at';
export const fullFields=summaryFields+',content_markdown';
export function dbConfigured(){
  try {const u=new URL(process.env.BLOG_SUPABASE_URL || ''); return u.protocol==='https:' && !u.username && !u.password && !!process.env.BLOG_SUPABASE_SERVICE_ROLE_KEY;}catch{return false;}
}
export async function db(params={}, {method='GET',body,prefer}={}){
  if(!dbConfigured())throw new BlogError(503,'Banco do blog ainda não configurado.');
  const url=new URL('/rest/v1/blog_posts',process.env.BLOG_SUPABASE_URL);
  for(const [k,v] of Object.entries(params)) url.searchParams.set(k,String(v));
  const key=process.env.BLOG_SUPABASE_SERVICE_ROLE_KEY;
  const headers={apikey:key, Accept:'application/json'};
  // Chaves secret modernas usam apikey; o JWT legado usa também Authorization.
  if(key.startsWith('eyJ')) headers.Authorization='Bearer '+key;
  if(body!==undefined)headers['Content-Type']='application/json';
  if(prefer)headers.Prefer=prefer;
  let r;
  try {r=await fetch(url,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});}
  catch{throw new BlogError(503,'Banco do blog indisponível.');}
  let result;try{result=await r.json();}catch{if(r.ok)result=[];}
  if(!r.ok){
    if(result?.code==='23505')throw new BlogError(409,'Slug já cadastrado. Nenhum conteúdo foi alterado.','duplicate_slug');
    console.error('Blog DB:',r.status,result?.code||'unknown');
    throw new BlogError(503,'Banco do blog indisponível ou migração pendente.');
  }
  return result;
}
export async function listPublished(fields=summaryFields) {
  if(!dbConfigured())return [];
  const result=[];
  for(let offset=0;;offset+=100){
    const rows=await db({select:fields,status:'eq.published',published_at:'not.is.null',order:'published_at.desc,slug.asc',limit:100,offset});
    result.push(...rows); if(rows.length<100)return result;
  }
}
export async function transition(slug,from,to,updatedAt){
  return db({slug:'eq.'+slug,status:'eq.'+from,...(updatedAt?{updated_at:'eq.'+updatedAt}:{}),select:summaryFields},
    {method:'PATCH',body:{status:to},prefer:'return=representation'});
}
