import test from 'node:test';
import assert from 'node:assert/strict';
import muse from '../api/muse-blog.js';
import admin from '../api/blog-admin.js';
import pub from '../api/blog-public.js';
import sitemap from '../api/blog-sitemap.js';
import {csrf} from '../server/blog/security.js';
const token='test-token-'.repeat(4),password='test-admin-'.repeat(4);
const auth='Bearer '+token,basic='Basic '+Buffer.from('laura:'+password).toString('base64');
const rows=[];
let tick=0;
const stamp=()=>new Date(1766000000000+(++tick)*1000).toISOString();
function response(){return {code:200,h:{},body:undefined,setHeader(k,v){this.h[k]=v;},status(c){this.code=c;return this;},json(x){this.body=x;return this;},send(x){this.body=x;return this;},end(){return this;}}}
async function call(handler,method,authorization,body,query={}){const r=response();await handler({method,headers:{authorization,'content-type':'application/json'},body,query},r);return r;}
test('workflow editorial, validação e acesso público',async()=>{
  delete process.env.MUSE_BLOG_TOKEN;
  assert.equal((await call(muse,'POST',auth,{action:'ping'})).code,503);
  Object.assign(process.env,{MUSE_BLOG_TOKEN:token,BLOG_ADMIN_PASSWORD:password,BLOG_SUPABASE_URL:'https://test.supabase.co',BLOG_SUPABASE_SERVICE_ROLE_KEY:'sb_secret_test'});
  const original=global.fetch;
  global.fetch=async(url,opts)=>{
    const q=new URL(url).searchParams;
    const selected=()=>rows.filter(p=>['slug','status','updated_at'].every(k=>!q.has(k)||q.get(k)==='eq.'+p[k])&&(!q.has('published_at')||p.published_at));
    if(opts.method==='POST'){const p=JSON.parse(opts.body);if(rows.some(x=>x.slug===p.slug))return Response.json({code:'23505'},{status:409});const t=stamp();rows.push({...p,id:'1',created_at:t,updated_at:t,published_at:null});return Response.json([rows.at(-1)]);}
    if(opts.method==='PATCH'){const found=selected();for(const p of found){p.status=JSON.parse(opts.body).status;p.updated_at=stamp();if(p.status==='published')p.published_at=p.updated_at;}return Response.json(found);}
    return Response.json(selected().slice(Number(q.get('offset')||0),Number(q.get('offset')||0)+Number(q.get('limit')||100)));
  };
  try{
    const post={slug:'site-para-negocios',title:'Criação de sites',description:'Como organizar o site',content_markdown:'# Conteúdo\n\n<script>alert(1)</script>\n\n[link](javascript:alert(1))\n\n## FAQ\n\n### Para quem?\n\nPara empresas.',keywords:['site'],status:'published'};
    assert.equal((await call(muse,'POST','Bearer errado',{action:'ping'})).code,401);
    assert.deepEqual((await call(muse,'POST',auth,{action:'ping'})).body,{ok:true,protocol:1});
    assert.equal((await call(muse,'POST',auth,{action:'create_draft',post})).code,201);
    assert.equal(rows[0].status,'draft');
    assert.equal((await call(muse,'POST',auth,{action:'create_draft',post})).code,409);
    assert.equal((await call(muse,'POST',auth,{action:'publish',slug:post.slug})).code,409);
    assert.equal((await call(pub,'GET',null,null,{slug:post.slug})).code,404);
    assert.ok(!(await call(sitemap,'GET')).body.includes(post.slug));
    assert.equal((await call(admin,'GET')).code,401);
    let r=await call(admin,'GET',basic,null,{post:post.slug});assert.equal(r.code,200);assert.ok(r.body.includes('Aprovar rascunho'));assert.ok(!r.body.includes(password));
    const payload={slug:post.slug,action:'approve',version:rows[0].updated_at};
    assert.equal((await call(admin,'POST',basic,{...payload,proof:'x'})).code,403);
    assert.equal((await call(admin,'POST',basic,{...payload,proof:csrf(payload.slug,payload.action,payload.version,password)})).code,303);
    assert.equal(rows[0].status,'approved');
    assert.equal((await call(pub,'GET',null,null,{slug:post.slug})).code,404);
    assert.equal((await call(muse,'POST',auth,{action:'publish',slug:post.slug})).code,200);
    assert.equal((await call(muse,'POST',auth,{action:'publish',slug:post.slug})).body.already_published,true);
    r=await call(pub,'GET',null,null,{slug:post.slug});assert.equal(r.code,200);assert.ok(r.body.includes('FAQPage'));assert.ok(r.body.includes('"@type":"Article"'));assert.ok(!r.body.includes('<script>alert'));assert.ok(!r.body.includes('href="javascript:'));
    assert.ok((await call(pub,'GET')).body.includes(post.slug));assert.ok((await call(sitemap,'GET')).body.includes(post.slug));
  }finally{global.fetch=original;}
});
