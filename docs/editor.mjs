import {change,check} from './model.mjs'
const demo=location.hostname==='127.0.0.1'
const host='https://api.igumensky.ru/api/',site=demo?'/demo':'https://igumensky.ru'
const box=document.querySelector('#login')
const key='parkDraft'
let base,ops=[],busy=false
function picture(path){
 if(!path)return './mark.svg'
 const op=ops.find(x=>x.key&&path==='./media/editor/'+x.key+'.webp')
 return op?'data:image/webp;base64,'+op.image:site+path.slice(1)
}
async function request(path,data={}){
 if(demo){
  check(path==='state','Тестовый режим. Публикация отключена.')
  const d=await (await fetch('/demo/content.json')).json()
  return {rev:'demo',plants:d.plants,gallery:d.gallery}
 }
 const response=await fetch(host+path,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(response.status===401){box.hidden=false;document.body.classList.add('locked')}
 const v=await response.json()
 check(response.ok,v.error||'Нет доступа')
 return v
}
async function api(url,data={}){
 check(!busy,'Дождитесь окончания публикации.')
 if(url==='state'){
  base=await request('state')
  const saved=JSON.parse(sessionStorage.getItem(key)||'null')
  if(saved&&saved.rev!==base.rev){
   if(!confirm('Сайт обновился. Удалить устаревший черновик этой вкладки и открыть актуальную версию?'))throw Error('Черновик сохранён, публикация заблокирована.')
   sessionStorage.removeItem(key)
  }else if(saved)ops=saved.ops
 }else if(url==='save'){
  if(data.image)data.key=crypto.randomUUID().replaceAll('-','')
  const copy=structuredClone(state)
  change(copy,data)
  const saved=JSON.stringify({rev:base.rev,ops:[...ops,data]})
  check(new Blob([saved]).size<3700000 && ops.length<100,'Слишком большой черновик. Уменьшите фото или опубликуйте уже сохранённые правки.')
  sessionStorage.setItem(key,saved)
  ops.push(data)
 }else if(url==='publish'){
  busy=true
  document.querySelector('main').inert=true
  try{
   base=await request('publish',{rev:base.rev,ops})
   sessionStorage.removeItem(key);ops=[]
  }finally{busy=false;document.querySelector('main').inert=false}
 }
 state=structuredClone(base)
 for(const op of ops)change(state,op)
 state.pending=!!ops.length
 render()
 document.body.classList.remove('locked')
 box.hidden=true
}
function start(){
 $('#enter').onclick=()=>{if(demo)api('state').catch(e=>$('#message').textContent=e.message);else location.assign(host+'login')}
 $('#logout').onclick=async()=>{
  if(ops.length&&!confirm('При выходе черновик этой вкладки будет удалён. Продолжить?'))return
  try{if(!demo)await request('logout');sessionStorage.removeItem(key);location.reload()}catch(e){notice(e.message)}
 }
 $('#reset').onclick=()=>{if(confirm('Отменить все правки этой вкладки?')){ops=[];sessionStorage.removeItem(key);state=structuredClone(base);render()}}
 if(demo){
  $('#enter').textContent='Открыть демоверсию'
  $('#message').textContent='Локальный просмотр без входа. Публикация отключена.'
  $('#publish').title='В демоверсии отправка на GitHub отключена'
 }else if(location.origin==='https://admin.igumensky.ru'){
  const password=document.createElement('a')
  password.className='btn solid'
  password.href='https://api.igumensky.ru/auth/password'
  password.textContent='Войти по логину и паролю'
  password.style.marginBottom='0'
  $('#enter').before(password)
  $('#enter').classList.remove('solid')
  $('#enter').style.marginTop='12px'
  api('state').catch(e=>$('#message').textContent=e instanceof TypeError?'Сервис входа пока недоступен.':e.message)
 }else{
  $('#message').textContent='Предпросмотр интерфейса. Вход будет доступен после подключения admin.igumensky.ru.'
  $('#enter').disabled=true
 }
}


const $=s=>document.querySelector(s),dlg=$('dialog'),form=$('form'),search=$('input'),cats={trees:'Деревья',shrubs:'Кустарники',conifers:'Хвойные',herbs:'Травы и цветы'},months='Янв Фев Мар Апр Май Июн Июл Авг Сен Окт Ноя Дек'.split(' ')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const icon=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
const eye=icon('M2 12Q12 -3 22 12Q12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'),pen=icon('M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4')

$('#publish').insertAdjacentHTML('afterbegin',icon('M12 16V3m-6 6 6-6 6 6M4 15v6h16v-6'))
$('.search').insertAdjacentHTML('afterbegin',icon('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6'))
let state,plants=true,filter='',items=[],timer
function notice(s){clearTimeout(timer);$('#notice').hidden=false;$('#notice').textContent=s;timer=setTimeout(()=>$('#notice').hidden=true,5000)}
function render(){
 items=plants?state.plants.slice().sort((a,b)=>a.name.localeCompare(b.name,'ru')):state.gallery.filter(x=>x.is_hero||x.banner||x.id===1)
 $('#plants').className=plants?'on':'';$('#slides').className=plants?'':'on'
 $('#reset').hidden=!state.pending;$('#publish').disabled=demo||!state.pending
 $('#status').className='hint'+(state.pending?' dirty':'')
 $('#status').textContent=(demo?'Демоверсия':'Sidlaf')+(state.pending?' · Черновик в этой вкладке':' · Нет изменений')
 $('h1').innerHTML=(plants?'Растения':'Баннеры')+' <small>'+items.length+'</small>'
 $('#add').innerHTML=icon('M12 4v16M4 12h16')+(plants?'Добавить растение':'Добавить баннер')
 $('.tools').style.display=plants?'flex':'none'
 $('.filters').innerHTML=Object.entries({'':'Все',...cats}).map(([k,v])=>'<button data-cat="'+k+'" class="'+(k===filter?'on':'')+'">'+v+'</button>').join('')
 const result=items.filter(p=>!plants||(!filter||p.category===filter)&&(p.name+' '+p.latin).toLowerCase().includes(search.value.trim().toLowerCase()))
 $('#list').className=plants?'panel':'cards'
 $('#list').innerHTML=(plants?'<div class="item labels"><span>Растение</span><span>Категория</span><span>Цветение</span><span></span></div>':'')+result.map((p,i)=>{
 let edit='<button class="icon" aria-label="Изменить" data-edit="'+p.id+'">'+pen+'</button>',img='<img loading="lazy" src="'+esc(picture(p.image))+'" alt="">'
 if(plants)return '<div class="item"><button class="name" data-edit="'+p.id+'">'+img+'<span>'+esc(p.name)+'<em>'+esc(p.latin)+'</em></span></button><div><span class="tag '+p.category+'">'+cats[p.category]+'</span></div><span>'+(p.months.map(m=>months[m-1]).join(', ')||'<small>Не указано</small>')+'</span><div class="actions"><button class="icon" data-preview="'+p.id+'" aria-label="Просмотр">'+eye+'</button>'+edit+'</div></div>'
 let b=p.banner||{}
 return '<article class="card"><div class="cover '+(p.is_hero?'':'off')+'">'+img+'<strong>'+esc(b.title||p.title)+'</strong><span>'+esc(b.text)+'</span></div><div class="row"><span>'+(i+1)+' · '+(p.is_hero?'На главной':'Скрыт')+'</span><div class="actions"><button class="icon" data-move="-1" data-id="'+p.id+'" '+(!i?'disabled':'')+' aria-label="Раньше">↑</button><button class="icon" data-move="1" data-id="'+p.id+'" '+(i===items.length-1?'disabled':'')+' aria-label="Позже">↓</button>'+edit+'</div></div></article>'
 }).join('')+(result.length?'':'<p style="padding:20px">Растения не найдены</p>')
}

function edit(p={}){
 const b=p.banner||{}
 const field=(k,title,area=false,req=false,v=p[k])=>'<label class="'+(area?'wide':'')+'">'+title+(area?'<textarea name="'+k+'">'+esc(v)+'</textarea>':'<input '+(req?'required':'')+' name="'+k+'" value="'+esc(v)+'">')+'</label>'
 const check=(k,t,v)=>'<label class="wide"><input type="checkbox" name="'+k+'" '+(v?'checked':'')+'> '+t+'</label>'
 $('h2').textContent=plants?(p.name||'Новое растение'):(p.title||'Новый баннер')
 let media='<div class="wide row"><img id="pic" src="'+esc(picture(p.image))+'" alt=""><label style="flex:1">Изображение<input type="file" accept="image/png,image/jpeg,image/webp" '+(!p.id?'required':'')+'><small>Фото в формате JPG, PNG или WebP · до 2400 пикселей после обработки</small></label></div>'+field('credit','Автор изображения',true)
 form.innerHTML=(plants?field('name','Название',false,true)+field('latin','Латинское название',false,true)+'<label>Категория<select name="category">'+Object.entries(cats).map(([k,t])=>'<option value="'+k+'" '+(p.category===k?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'+field('family','Семейство')+field('summary','Краткое описание',true)+media+'<div class="wide">Цветение<div class="months">'+months.map((t,i)=>'<label><input name="month" type="checkbox" value="'+(i+1)+'" '+(p.months?.includes(i+1)?'checked':'')+'>'+t+'</label>').join('')+'</div></div>'+check('rare','Красная книга',p.rare)+'<details><summary>Подробная информация</summary>'+Object.entries({description:'Описание',form:'Жизненная форма',size:'Размер',origin:'Происхождение',feature:'Особенности',traits:'Как узнать',habitat:'Местообитание',ecology:'Экология',history:'История'}).map(([k,v])=>field(k,v,true)).join('')+'</details>':
 field('title','Название в галерее',false,true)+field('headline','Заголовок на слайде',false,false,b.title)+field('text','Текст',true,false,b.text)+field('button','Текст кнопки',false,false,b.button??'Подробнее')+field('link','Ссылка на сайте, например /plants',false,false,b.link)+check('active','Показывать на главной',p.is_hero??true)+(p.id===1?'<small class="wide">При замене обложки анимация цветка отключится.</small>':'')+media)+'<small class="wide">Черновик доступен до закрытия вкладки.</small><div class="wide" id="err" role="alert"></div><footer><button type="button" class="btn" id="cancel">Отмена</button><button class="btn solid">Сохранить</button></footer>'
 const file=$('input[type=file]')
 file.onchange=()=>{if(file.files[0])$('#pic').src=URL.createObjectURL(file.files[0])}
 $('#cancel').onclick=()=>dlg.close()
 form.onsubmit=async e=>{
 e.preventDefault();const btn=e.submitter;btn.disabled=true
 try{
 let image=null
 if(file.files[0]){
 const im=await createImageBitmap(file.files[0]),c=document.createElement('canvas'),s=Math.min(1,2400/Math.max(im.width,im.height))
 c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height)
 image=c.toDataURL('image/webp',.94).split(',')[1];im.close()
 }
 const f=new FormData(form)
 await api('save',{id:p.id??null,kind:plants?'plants':'slides',fields:Object.fromEntries(f),months:f.getAll('month'),image})
 dlg.close();notice('Сохранено в этой вкладке')
 }catch(ex){$('#err').textContent=ex.message}finally{btn.disabled=false}
 }
 dlg.showModal();dlg.scrollTop=0
}
$('#close').onclick=()=>dlg.close()
$('#add').onclick=()=>edit()
$('#plants').onclick=()=>{plants=true;render()}
$('#slides').onclick=()=>{plants=false;render()}
search.oninput=render
$('.filters').onclick=e=>{if(e.target.dataset.cat!==undefined){filter=e.target.dataset.cat;render()}}
$('#list').onclick=e=>{
 const el=e.target.closest('button');if(!el)return
 if(el.dataset.preview)preview(items.find(x=>x.id===+el.dataset.preview));if(el.dataset.edit)edit(items.find(x=>x.id===+el.dataset.edit))
 if(el.dataset.move)api('save',{kind:'slides',id:+el.dataset.id,move:+el.dataset.move}).catch(e=>notice(e.message))
}
$('#publish').onclick=async()=>{
 if(!confirm('Опубликовать все сохранённые изменения на igumensky.ru через GitHub (Sidlaf/igumensky, main)?'))return
 $('#publish').disabled=true;$('#status').textContent='Отправляем изменения на GitHub…'
 try{await api('publish');notice('Отправлено на GitHub. Дождитесь обновления Pages.')}
 catch(e){render();notice(e.message)}
}

function preview(p){$('h2').textContent=p.name;form.innerHTML='<img class="wide" style="width:100%;max-height:380px;object-fit:contain" src="'+esc(picture(p.image))+'"><em class="wide">'+esc(p.latin)+'</em>'+[p.summary,p.description,p.traits,p.ecology,p.history].filter(Boolean).map(s=>'<p class="wide">'+esc(s)+'</p>').join('');dlg.showModal()}
start()
