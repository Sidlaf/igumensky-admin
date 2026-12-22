import {createCipheriv,createDecipheriv,randomBytes,createHash} from 'node:crypto'
import {change,check} from '../../docs/model.mjs'
const UI='https://admin.igumensky.ru', API='https://api.igumensky.ru'
const repo='/repos/Sidlaf/igumensky',callback=API+'/api/callback'
const random=()=>randomBytes(32).toString('base64url')
function seal(data,key){
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv)
 return Buffer.concat([iv,c.update(JSON.stringify(data)),c.final(),c.getAuthTag()]).toString('base64url')
}
function read(req,name,key){
 try{
  const raw=(req.headers.get('cookie')||'').split(/;\s*/).find(x=>x.startsWith('__Host-'+name+'='))
  const b=Buffer.from(raw.split('=')[1],'base64url')
  const c=createDecipheriv('aes-256-gcm',key,b.subarray(0,12))
  c.setAuthTag(b.subarray(-16))
  const v=JSON.parse(Buffer.concat([c.update(b.subarray(12,-16)),c.final()]))
  if(v.name===name&&v.exp>Date.now())return v
 }catch{}
}
export const cookie=(name,data,seconds,key)=>'__Host-'+name+'='+seal({name,...data,exp:Date.now()+seconds*1000},key)+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+seconds
const headers={'Access-Control-Allow-Origin':UI,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
function reply(data,status=200,extra={}){return Response.json(data,{status,headers:{...headers,...extra}})}
const redirect=(location,value)=>new Response(null,{status:303,headers:{...headers,Location:location,'Set-Cookie':value}})
async function github(token,path,method='GET',body){
 const res=await fetch('https://api.github.com'+path,{method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error'})
 if(!res.ok)throw Error('GitHub '+res.status)
 return res.json()
}
export async function catalog(call,q){
 const head=await call(repo+'/git/ref/heads/main')
 const rev=head.object.sha
 if(q && q.rev!==rev)return reply({error:'Версия сайта изменилась. Публикация остановлена.'},409)
 const file=async path=>Buffer.from((await call(repo+'/contents/'+path+'?ref='+rev)).content,'base64').toString()
 const d=JSON.parse(await file('content.json'))
 if(!q)return reply({plants:d.plants,gallery:d.gallery,rev})
 const files=new Map(),oldCount=d.plants.length
 try{
  check(Array.isArray(q.ops)&&q.ops.length&&q.ops.length<=100)
  for(const op of q.ops){
   const p=change(d,op)
   if(op.image){
    const bytes=Buffer.from(op.image,'base64')
    check(bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP')
    files.set(p.image.slice(2),op.image)
   }
  }
 }catch{return reply({error:'Некорректные данные. Проверьте карточки и изображения.'},400)}
 const tree=[{path:'content.json',content:JSON.stringify(d)}]
 const added=d.plants.slice(oldCount).filter(p=>/^plant-\d+$/.test(p.slug))
 if(added.length){
  const html=await file('plants/tree-52/index.html')
  for(const p of added)tree.push({path:'plants/'+p.slug+'/index.html',content:html})
 }
 for(const [path,content] of files){
  if(![...d.plants,...d.gallery].some(p=>p.image==='./'+path))continue
  const blob=await call(repo+'/git/blobs','POST',{encoding:'base64',content})
  tree.push({path,sha:blob.sha})
 }
 const base=await call(repo+'/git/commits/'+rev)
 const next=await call(repo+'/git/trees','POST',{base_tree:base.tree.sha,tree:tree.map(x=>({...x,mode:'100644',type:'blob'}))})
 const commit=await call(repo+'/git/commits','POST',{message:'Обновление каталога и баннеров',tree:next.sha,parents:[rev]})
 await call(repo+'/git/refs/heads/main','PATCH',{sha:commit.sha,force:false})
 return reply({rev:commit.sha,plants:d.plants,gallery:d.gallery})
}
export default async function handler(req){
 const url=new URL(req.url),path=url.pathname
 if(url.origin!==API)return reply({},403)
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 const {GH_CLIENT_ID:client_id,GH_CLIENT_SECRET:client_secret,SESSION_KEY}=process.env
 if(!/^[a-f0-9]{64}$/i.test(SESSION_KEY||''))return reply({error:'Вход пока не настроен.'},503)
 if(['/api/login','/api/callback'].includes(path)&&(!client_id||!client_secret))return reply({error:'Вход через GitHub пока не настроен.'},503)
 const key=Buffer.from(SESSION_KEY,'hex')
 try{
  if(req.method==='GET'&&path==='/api/login'){
   const state=random(),verifier=random()
   const params=new URLSearchParams({client_id,state,redirect_uri:callback,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'})
   return redirect('https://github.com/login/oauth/authorize?'+params,cookie('login',{state,verifier},600,key))
  }
  if(req.method==='GET'&&path==='/api/callback'){
   const login=read(req,'login',key),code=url.searchParams.get('code')
   if(!login||!code||login.state!==url.searchParams.get('state'))return reply({error:'Повторите вход.'},403)
   const result=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json'},body:new URLSearchParams({client_id,client_secret,code,redirect_uri:callback,code_verifier:login.verifier})})
   const {access_token:token}=await result.json()
   if(!token||(await github(token,'/user')).id!==123922821)return reply({error:'Нет доступа.'},403)
   return redirect(UI+'/',cookie('editor',{token},3600,key))
  }
  if(req.method!=='POST'||req.headers.get('origin')!==UI||req.headers.get('content-type')!=='application/json')return reply({},403)
  if(path==='/api/logout')return reply({},200,{'Set-Cookie':cookie('editor',{},0,key)})
  const session=read(req,'editor',key)
  const {ADMIN_LOGIN,ADMIN_PASSWORD_HASH,ADMIN_REPO_TOKEN}=process.env
  const byPassword=session?.method==='password'
  const current=byPassword && ADMIN_LOGIN && ADMIN_PASSWORD_HASH && ADMIN_REPO_TOKEN &&
   session.version===createHash('sha256').update(JSON.stringify([ADMIN_LOGIN,ADMIN_PASSWORD_HASH])).digest('hex')
  const token=byPassword?(current?ADMIN_REPO_TOKEN:null):session?.token
  if(!token)return reply({error:'Выберите способ входа.'},401)
  const call=(...args)=>github(token,...args)
  if(path==='/api/state')return await catalog(call)
  if(path==='/api/publish'){
   if((await call('/user')).id!==123922821)return reply({},403)
   return await catalog(call,await req.json())
  }
  return reply({},404)
 }catch(e){return reply({error:'Проверьте доступ GitHub App и версию сайта. Черновик сохранён.'},e.message==='GitHub 401'?401:502)}
}
export const config={path:'/api/*'}
