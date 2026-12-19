import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {BlogError} from './db.js';
export const SITE='https://lauradevcode.vercel.app';
export function validSecret(v){return typeof v==='string' && v.length>=32;}
export function equal(a,b){
  if(typeof a!=='string'||typeof b!=='string')return false;
  return timingSafeEqual(createHash('sha256').update(a).digest(),createHash('sha256').update(b).digest());
}
export function validSlug(s){return typeof s==='string'&&s.length<=120&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);}
export async function parseBody(req,max=500000){
  let raw=req.body;
  if(raw===undefined){let bytes=0;const chunks=[];for await(const chunk of req){const b=Buffer.from(chunk);bytes+=b.length;if(bytes>max)throw new BlogError(413,'Corpo muito grande.');chunks.push(b);}raw=Buffer.concat(chunks).toString('utf8');}
  if(Buffer.isBuffer(raw))raw=raw.toString('utf8');
  if(typeof raw==='string'){
    if(Buffer.byteLength(raw)>max)throw new BlogError(413,'Corpo muito grande.');
    try{raw=String(req.headers['content-type']||'').includes('application/x-www-form-urlencoded')?Object.fromEntries(new URLSearchParams(raw)):JSON.parse(raw);}catch{throw new BlogError(400,'Corpo inválido.');}
  }
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Buffer.byteLength(JSON.stringify(raw))>max)throw new BlogError(400,'Corpo inválido ou muito grande.');
  return raw;
}
export function headers(res,{admin=false,html=false}={}){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  if(admin)res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
  if(html)res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self'; img-src 'self' https:; font-src 'self'; script-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
}
export function csrf(slug,action,version,secret){return createHmac('sha256',secret).update(JSON.stringify([slug,action,version])).digest('hex');}
export function adminAuthenticated(req,secret){
  const auth=req.headers.authorization;
  if(typeof auth!=='string'||!auth.startsWith('Basic '))return false;
  let decoded='';try{decoded=Buffer.from(auth.slice(6),'base64').toString('utf8');}catch{return false;}
  return equal(decoded,'laura:'+secret);
}
