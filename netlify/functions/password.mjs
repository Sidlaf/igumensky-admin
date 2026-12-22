import {createHash,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {cookie} from './editor.mjs'
const derive=promisify(scrypt)
const api='https://api.igumensky.ru',home='https://admin.igumensky.ru/'
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://admin.igumensky.ru",'Referrer-Policy':'strict-origin','X-Content-Type-Options':'nosniff'}
function page(status,message=''){
 return new Response('<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Вход · Игуменский парк</title><style>*{box-sizing:border-box}body{margin:0;display:grid;place-items:center;min-height:100dvh;background:#f6f1ec;color:#253227;font:16px/1.5 system-ui}main{background:white;border-radius:28px;width:min(92%,435px);padding:36px}b{color:#ae4869}h1{font-weight:500;letter-spacing:-.04em}input,button{width:100%;font:inherit;padding:12px 16px;margin:6px 0 18px;border:1px solid #dcded5;border-radius:12px}button{background:#354c35;color:white;border:0;border-radius:28px;cursor:pointer}a{color:#354c35}p{color:#a03955}</style><main><b>✿ Игуменский парк</b><h1>Вход в редактор</h1><p role="alert">'+message+'</p>'+
 (status===503?'':'<form method="post" action="/auth/password"><label>Логин<input name="login" required autocomplete="username" maxlength="80" autocapitalize="none"></label><label>Пароль<input type="password" required name="password" autocomplete="current-password" maxlength="256"></label><button>Войти</button></form>')+
 '<a href="'+home+'">Вернуться к выбору способа входа</a></main></html>',{status,headers})
}
export default async function password(req){
 if(new URL(req.url).origin!==api)return new Response(null,{status:403})
 const {ADMIN_LOGIN:login,ADMIN_PASSWORD_HASH:hash,SESSION_KEY,ADMIN_REPO_TOKEN}=process.env
 const ready=login&&/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(hash||'')&&/^[a-f0-9]{64}$/i.test(SESSION_KEY||'')&&ADMIN_REPO_TOKEN
 if(!ready)return page(503,'Вход по паролю ещё не настроен.')
 if(req.method==='GET')return page(200)
 if(req.method!=='POST'||req.headers.get('origin')!==api||req.headers.get('content-type')?.split(';')[0]!=='application/x-www-form-urlencoded')return new Response(null,{status:403})
 const body=await req.text()
 if(body.length>4096)return new Response(null,{status:413})
 const fields=new URLSearchParams(body)
 const [salt,expected]=hash.split(':')
 const actual=await derive(fields.get('password')||'',Buffer.from(salt,'hex'),32,{N:131072,r:8,p:1,maxmem:256*1024*1024})
 if(!timingSafeEqual(actual,Buffer.from(expected,'hex'))||fields.get('login')!==login)return page(401,'Неверный логин или пароль.')
 const version=createHash('sha256').update(JSON.stringify([login,hash])).digest('hex')
 return new Response(null,{status:303,headers:{...headers,Location:home,'Set-Cookie':cookie('editor',{method:'password',version},3600,Buffer.from(SESSION_KEY,'hex'))}})
}
export const config={path:'/auth/password',rateLimit:{windowLimit:10,windowSize:60,aggregateBy:['ip','domain']}}
