import {db,dbConfigured,fullFields,summaryFields,transition,BlogError} from '../server/blog/db.js';
import {headers,adminAuthenticated,validSecret,validSlug,parseBody,csrf,equal,SITE} from '../server/blog/security.js';
import {escapeHtml as e,page,markdown,dateLabel} from '../server/blog/view.js';
const actionLabel={approve:'Aprovar rascunho',return_draft:'Voltar para rascunho'};
const statusLabel={draft:'Rascunho',approved:'Aprovado',published:'Publicado'};
function render(res,body,status=200){return res.status(status).send(page({title:'Painel editorial',canonical:SITE+'/blog-admin',admin:true,body:`<section class="wrap admin"><div class="admin-top"><a class="brand" href="/">Laura<span>DevCode</span></a><a href="/blog">Ver blog ↗</a></div>${body}</section>`}));}
export default async function handler(req,res){
  headers(res,{admin:true,html:true});res.setHeader('Content-Type','text/html; charset=utf-8');
  const secret=process.env.BLOG_ADMIN_PASSWORD;
  if(!validSecret(secret))return render(res,'<h1>Painel ainda não configurado.</h1><p>Adicione a senha exclusiva do painel na Vercel.</p>',503);
  if(!adminAuthenticated(req,secret)){res.setHeader('WWW-Authenticate','Basic realm="LauraDevCode Blog", charset="UTF-8"');return render(res,'<h1>Acesso restrito</h1><p>Entre com seu usuário e senha.</p>',401);}
  if(!dbConfigured())return render(res,'<h1>Banco ainda não configurado.</h1>',503);
  try{
    if(req.method==='POST'){
      const body=await parseBody(req,20000);
      const {slug,action,version,proof}=body;
      if(!validSlug(slug)||!Object.hasOwn(actionLabel,action)||typeof version!=='string'||!equal(proof,csrf(slug,action,version,secret)))throw new BlogError(403,'Solicitação inválida. Reabra o rascunho.');
      const [post]=await transition(slug,action==='approve'?'draft':'approved',action==='approve'?'approved':'draft',version);
      if(!post)throw new BlogError(409,'O post já foi alterado. Reabra a revisão.');
      res.setHeader('Location','/blog-admin?post='+encodeURIComponent(slug));return res.status(303).end();
    }
    if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD, POST');return render(res,'<h1>Método não permitido.</h1>',405);}
    const slug=req.query?.post;
    if(slug!==undefined){
      if(!validSlug(slug))throw new BlogError(400,'Slug inválido.');
      const [post]=await db({select:fullFields,slug:'eq.'+slug,limit:1});if(!post)throw new BlogError(404,'Post não encontrado.');
      const action=post.status==='draft'?'approve':post.status==='approved'?'return_draft':null;
      const form=action?`<form method="POST" action="/blog-admin"><input type="hidden" name="slug" value="${e(slug)}"><input type="hidden" name="action" value="${action}"><input type="hidden" name="version" value="${e(post.updated_at)}"><input type="hidden" name="proof" value="${csrf(slug,action,post.updated_at,secret)}"><button class="button" type="submit">${actionLabel[action]}</button></form>`:'<a class="button" href="/blog/'+e(slug)+'">Ver artigo publicado ↗</a>';
      return render(res,`<a class="back" href="/blog-admin">← Todos os rascunhos</a><p class="eyebrow">${statusLabel[post.status]}</p><h1>${e(post.title)}</h1><p class="lede">${e(post.description)}</p><p class="meta">${e(post.niche)} · ${e(post.city)} · ${e((post.keywords||[]).join(', '))}</p><div class="review-actions">${form}<p>${post.status==='draft'?'A aprovação libera a publicação pela Muse. Revise o conteúdo inteiro primeiro.':post.status==='approved'?'Aguardando publicação pela Muse.':'Publicado no blog.'}</p></div><article class="prose review">${markdown(post.content_markdown)}</article>`);
    }
    const raw=req.query?.page??'1',pageNumber=Number(raw);
    if(!Number.isInteger(pageNumber)||pageNumber<1||pageNumber>10000)throw new BlogError(400,'Página inválida.');
    const posts=await db({select:summaryFields,order:'created_at.desc,slug.asc',limit:51,offset:(pageNumber-1)*50});
    const rows=posts.slice(0,50).map(p=>`<a class="admin-row" href="/blog-admin?post=${e(p.slug)}"><div><strong>${e(p.title)}</strong><p>${e(p.niche)} · ${dateLabel(p.created_at)}</p></div><span class="status ${p.status}">${statusLabel[p.status]}</span><span aria-hidden="true">↗</span></a>`).join('');
    return render(res,`<p class="eyebrow">Muse · Editorial</p><h1>Seu blog.</h1><p class="lede">Revise os rascunhos e aprove somente o que deseja publicar.</p><div class="admin-list">${rows||'<p class="empty">Nenhum artigo nesta página.</p>'}</div><div class="pagination">${pageNumber>1?'<a href="/blog-admin?page='+(pageNumber-1)+'">← Anterior</a>':''}${posts.length>50?'<a href="/blog-admin?page='+(pageNumber+1)+'">Próxima →</a>':''}</div>`);
  }catch(err){return render(res,`<h1>${e(err.status?err.message:'Não foi possível abrir o painel.')}</h1><a class="back" href="/blog-admin">← Voltar</a>`,err.status||500);}
}
