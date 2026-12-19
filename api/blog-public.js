import {db,dbConfigured,listPublished,fullFields} from '../server/blog/db.js';
import {headers,validSlug,SITE} from '../server/blog/security.js';
import {page,escapeHtml,dateLabel,articleBody,articleSchema} from '../server/blog/view.js';
export default async function handler(req,res){
  headers(res,{html:true});
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return res.status(405).send('Método não permitido');}
  const slug=req.query?.slug;
  const notFound=()=>res.status(404).send(page({title:'Artigo não encontrado',noindex:true,body:'<section class="wrap hero"><h1>Artigo não encontrado.</h1><a class="button" href="/blog">Voltar ao blog</a></section>'}));
  try{
    if(slug!==undefined){
      if(!validSlug(slug)||!dbConfigured())return notFound();
      const [post]=await db({select:fullFields,slug:'eq.'+slug,status:'eq.published',published_at:'not.is.null',limit:1});
      if(!post)return notFound();
      return res.send(page({title:post.title,description:post.description,canonical:SITE+'/blog/'+post.slug,body:articleBody(post),schema:articleSchema(post),article:true}));
    }
    const posts=await listPublished();
    const e=escapeHtml;
    const cards=posts.map(p=>`<article class="post-card"><p class="eyebrow">${e(p.niche||'Presença digital')}${p.city?' · '+e(p.city):''}</p><h2><a href="/blog/${e(p.slug)}">${e(p.title)}</a></h2><p>${e(p.description)}</p><p class="meta">${dateLabel(p.published_at)}</p><a class="read" href="/blog/${e(p.slug)}">Ler artigo ↗</a></article>`).join('');
    return res.send(page({title:'Blog — tecnologia para negócios',description:'Conteúdos sobre sites, marketing, vendas e tecnologia para profissionais e empresas.',body:`<section class="hero wrap"><p class="eyebrow">Blog LauraDevCode</p><h1>Tecnologia que ajuda <span>seu negócio a crescer.</span></h1><p class="lede">Insights práticos sobre sites, marketing e presença digital para quem empreende.</p></section><section class="wrap listing">${cards||'<div class="empty"><h2>Novos artigos em breve.</h2><p>Enquanto isso, conheça meus projetos.</p><a class="button" href="/portfolio/">Ver portfólio ↗</a></div>'}</section>`}));
  }catch(e){return res.status(503).send(page({title:'Blog temporariamente indisponível',noindex:true,body:'<section class="wrap hero"><h1>Conteúdos temporariamente indisponíveis.</h1><p>Tente novamente mais tarde.</p><a href="/">Voltar ao site</a></section>'}));}
}
