import {micromark} from 'micromark';
import {SITE} from './security.js';
export const escapeHtml=(x='')=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const jsonLD=x=>JSON.stringify(x).replace(/</g,'\\u003c');
export const markdown=x=>micromark(String(x??''),{allowDangerousHtml:false,allowDangerousProtocol:false});
export const dateLabel=x=>x?new Intl.DateTimeFormat('pt-BR',{dateStyle:'long',timeZone:'America/Sao_Paulo'}).format(new Date(x)):'';
const plain=x=>String(x).replace(/!?\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*_`~]/g,'').trim();
export function faqFromMarkdown(md){
  const lines=String(md).split(/\r?\n/);let active=false,q='',answer=[],fence=false;const items=[];
  const flush=()=>{const a=plain(answer.join(' '));if(q&&a)items.push({'@type':'Question',name:plain(q),acceptedAnswer:{'@type':'Answer',text:a}});q='';answer=[];};
  for(const line of lines){
    if(/^\s*(```|~~~)/.test(line)){fence=!fence;continue;}
    if(fence)continue;
    const h2=line.match(/^##\s+(.+?)\s*#*$/);
    if(h2){flush();active=/^(faq|perguntas frequentes|dúvidas frequentes)$/i.test(h2[1].trim());continue;}
    if(!active)continue;
    const h3=line.match(/^###\s+(.+?)\s*#*$/);
    if(h3){flush();q=h3[1];}else if(q)answer.push(line);
  }flush();return items.slice(0,20);
}
const links=[['Início','/'],['Projetos','/portfolio/'],['Serviços','/#servicos'],['Blog','/blog'],['Sobre','/sobre/']];
const wa='https://wa.me/5561998213684?text='+encodeURIComponent('Olá, Laura! Li seu blog e gostaria de conversar sobre meu projeto.');
export const nav=`<header><div class="nav wrap"><a class="brand" href="/">Laura<span>DevCode</span></a><nav aria-label="Menu principal">${links.map(([n,u])=>`<a href="${u}">${n}</a>`).join('')}</nav><a class="button navcta" href="${wa}">Falar pelo WhatsApp ↗</a></div></header>`;
export function page({title,description='',canonical=SITE+'/blog',body,schema,admin=false,noindex=false,article=false}){
  const e=escapeHtml;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)} | LauraDevCode</title><meta name="description" content="${e(description)}"><meta name="robots" content="${admin||noindex?'noindex,nofollow':'index,follow,max-image-preview:large'}"><link rel="canonical" href="${e(canonical)}"><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/blog.css"><meta property="og:type" content="${article?'article':'website'}"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:url" content="${e(canonical)}"><meta property="og:site_name" content="LauraDevCode">${schema?'<script type="application/ld+json">'+jsonLD(schema)+'</script>':''}</head><body><a class="skip" href="#conteudo">Pular para conteúdo</a>${admin?'':nav}<main id="conteudo">${body}</main><footer><div class="wrap footer"><a class="brand" href="/">Laura<span>DevCode</span></a><div><a href="/blog">Blog</a><a href="/portfolio/">Projetos</a><a href="/#servicos">Serviços</a></div><p>Brasília · Atendimento online</p></div></footer></body></html>`;
}
export function related(post){
  const candidates=[
    [/loja|e-commerce|ecommerce|varejo/i,'Lojas virtuais','/servicos/lojas-virtuais/'],
    [/google ads|anúncio|tráfego|campanha/i,'Gestão de anúncios','/servicos/trafego-pago/'],
    [/google meu negócio|google maps|seo local|perfil da empresa/i,'Google Meu Negócio','/servicos/google-meu-negocio/'],
    [/sistema|automação/i,'Sistemas web','/servicos/sistemas-web/'],
    [/site|landing|presença digital/i,'Criação de sites','/servicos/criacao-de-sites/'],
    [/instagram|redes sociais|design/i,'Design para redes sociais','/servicos/design-para-redes-sociais/']
  ];
  const s=[post.title,post.niche,post.description,...(post.keywords||[])].join(' ');
  const matched=candidates.filter(([re])=>re.test(s)).slice(0,2);
  if(!matched.length)matched.push(candidates[4]);
  return [...matched.map(([,n,u])=>`<a href="${u}">${n} ↗</a>`),'<a href="/portfolio/">Conheça meus projetos ↗</a>'].join('');
}
export function articleBody(post){
  return `<section class="article-head wrap"><a class="back" href="/blog">← Todos os artigos</a><p class="eyebrow">${escapeHtml(post.niche||'Presença digital')}${post.city?' · '+escapeHtml(post.city):''}</p><h1>${escapeHtml(post.title)}</h1><p class="lede">${escapeHtml(post.description)}</p>${post.published_at?'<p class="meta">LauraDevCode · '+dateLabel(post.published_at)+'</p>':''}</section><div class="article-layout wrap"><article class="prose">${markdown(post.content_markdown)}</article><aside><h2>Vamos conversar?</h2><p>Se você quer aplicar essas ideias ao seu negócio, posso ajudar.</p><a class="button" href="${wa}">Falar pelo WhatsApp ↗</a><h3>Serviços relacionados</h3><div class="related">${related(post)}</div></aside></div>`;
}
export function articleSchema(post){
  const url=SITE+'/blog/'+post.slug,faq=faqFromMarkdown(post.content_markdown);
  const graph=[{'@type':'Article',headline:post.title,description:post.description,datePublished:post.published_at,dateModified:post.updated_at,mainEntityOfPage:url,author:{'@type':'Person',name:'Laura',url:SITE+'/sobre/'},publisher:{'@type':'Organization',name:'LauraDevCode',url:SITE},inLanguage:'pt-BR',keywords:post.keywords||[]}];
  if(faq.length)graph.push({'@type':'FAQPage',mainEntity:faq});
  return {'@context':'https://schema.org','@graph':graph};
}
