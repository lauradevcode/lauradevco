import {listPublished} from '../server/blog/db.js';
import {SITE,headers} from '../server/blog/security.js';
import {escapeHtml as e} from '../server/blog/view.js';
const paths=['/','/portfolio/','/sobre/','/contato/','/servicos/google-meu-negocio/','/servicos/google-ads/','/servicos/meta-ads/','/servicos/criacao-de-sites/','/servicos/sistemas-web/','/servicos/lojas-virtuais/','/servicos/design-para-redes-sociais/','/servicos/trafego-pago/','/blog'];
export default async function handler(req,res){
  headers(res);res.setHeader('Content-Type','application/xml; charset=utf-8');
  if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return res.status(405).end();}
  try{
    const posts=await listPublished('slug,updated_at');
    const urls=paths.map(path=>`<url><loc>${e(SITE+path)}</loc></url>`).concat(posts.map(p=>`<url><loc>${e(SITE+'/blog/'+p.slug)}</loc><lastmod>${e(p.updated_at)}</lastmod></url>`));
    return res.send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.join('')+'</urlset>');
  }catch{return res.status(503).send('<?xml version="1.0" encoding="UTF-8"?><error>Sitemap temporariamente indisponível</error>');}
}
