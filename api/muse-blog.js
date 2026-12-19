import {db,dbConfigured,summaryFields,transition,BlogError} from '../server/blog/db.js';
import {headers,parseBody,equal,validSecret,validSlug} from '../server/blog/security.js';
function field(value,max,name,required=false){
  if(value===undefined&&!required)return '';
  if(typeof value!=='string'||value.length>max||(required&&!value.trim()))throw new BlogError(400,'Campo inválido: '+name);
  return value.trim();
}
export function normalizePost(post){
  if(!post||typeof post!=='object'||Array.isArray(post)||!validSlug(post.slug))throw new BlogError(400,'Slug inválido.');
  const raw=post.keywords??[];
  if(!Array.isArray(raw)||raw.length>30||raw.some(k=>typeof k!=='string'||!k.trim()||k.length>100))throw new BlogError(400,'keywords deve ser uma lista de até 30 textos.');
  return {slug:post.slug,title:field(post.title,180,'title',true),description:field(post.description,320,'description',true),
    content_markdown:field(post.content_markdown,100000,'content_markdown',true),niche:field(post.niche,150,'niche'),
    city:field(post.city,150,'city'),keywords:[...new Set(raw.map(x=>x.trim()))],cover_alt:field(post.cover_alt,250,'cover_alt'),status:'draft'};
}
export default async function handler(req,res){
  headers(res);
  const token=process.env.MUSE_BLOG_TOKEN;
  if(!validSecret(token))return res.status(503).json({error:'Integração ainda não configurada.'});
  if(!equal(req.headers.authorization,'Bearer '+token))return res.status(401).json({error:'Não autorizado.'});
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Use POST.'});}
  if(!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))return res.status(415).json({error:'Use application/json.'});
  if(!dbConfigured())return res.status(503).json({error:'Banco do blog ainda não configurado.'});
  try{
    const body=await parseBody(req);
    if(body.action==='ping'){await db({select:'id',limit:1});return res.json({ok:true,protocol:1});}
    if(body.action==='create_draft'){
      const row=normalizePost(body.post);
      const [post]=await db({select:summaryFields},{method:'POST',body:row,prefer:'return=representation'});
      return res.status(201).json({ok:true,post});
    }
    if(body.action==='list'){
      const limit=body.limit??50,offset=body.offset??0;
      if(!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0)throw new BlogError(400,'Paginação inválida.');
      const posts=await db({select:summaryFields,order:'created_at.desc,slug.asc',limit,offset});
      return res.json({ok:true,posts});
    }
    if(body.action==='publish'){
      if(!validSlug(body.slug))throw new BlogError(400,'Slug inválido.');
      const [post]=await transition(body.slug,'approved','published');
      if(post)return res.json({ok:true,post});
      const [existing]=await db({slug:'eq.'+body.slug,select:summaryFields,limit:1});
      if(!existing)throw new BlogError(404,'Post não encontrado.');
      if(existing.status==='published')return res.json({ok:true,already_published:true,post:existing});
      throw new BlogError(409,'O rascunho precisa ser aprovado por Laura.','approval_required');
    }
    throw new BlogError(400,'Ação inválida.');
  }catch(e){return res.status(e.status||500).json({error:e.status?e.message:'Falha na integração.',...(e.code?{code:e.code}:{})});}
}
