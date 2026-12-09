import {readFile,realpath} from 'node:fs/promises';
import {join,relative} from 'node:path';
export const APP_ID='org.karaoke.system.v22';
export const APP_NAME='Karaoke System V2.2';
export function desktopCsp(origin:string|null){return `default-src 'self'; script-src 'self' https://www.youtube.com https://s.ytimg.com; style-src 'self'; connect-src 'self'${origin?` ${origin.replace(/^https:/,'wss:')}`:''}; img-src 'self' data: https://i.ytimg.com https://img.youtube.com https://*.ytimg.com; frame-src https://www.youtube.com; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;}
export async function localAsset(request:Request,directory:string,origin:string|null):Promise<Response>{
  const url=new URL(request.url);if(url.protocol!=='karaoke:'||url.hostname!=='desktop'||url.port||url.username||url.password||url.search||!['GET','HEAD'].includes(request.method))return new Response('Forbidden',{status:403});
  const path=url.pathname;if(path!=='/index.html'&&!/^\/assets\/[A-Za-z0-9_.-]+\.(?:js|css)$/.test(path))return new Response('Not found',{status:404});
  try{
    const base=await realpath(directory),file=await realpath(join(base,path.slice(1))),inside=relative(base,file);if(inside.startsWith('..')||inside.includes(':'))return new Response('Forbidden',{status:403});
    let bytes=await readFile(file);if(path==='/index.html')bytes=Buffer.from(bytes.toString('utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/i,''));
    return new Response(request.method==='HEAD'?null:new Uint8Array(bytes),{headers:{'Content-Type':path.endsWith('.js')?'text/javascript; charset=utf-8':path.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8','Content-Security-Policy':desktopCsp(origin),'Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}});
  }catch{return new Response('Not found',{status:404});}
}
export function trustedDesktopFrame(url:string){try{const parsed=new URL(url);return parsed.protocol==='karaoke:'&&parsed.hostname==='desktop'&&parsed.pathname==='/index.html'&&!parsed.port&&!parsed.username&&!parsed.password&&!parsed.search&&!parsed.hash;}catch{return false;}}
