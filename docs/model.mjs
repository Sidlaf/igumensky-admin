export function check(ok,message='Проверьте поля и изображение.'){
 if(!ok)throw new Error(message)
}
export function change(d,q){
 check(['plants','slides'].includes(q.kind))
 const plant=q.kind==='plants', rows=plant?d.plants:d.gallery
 let p=rows.find(x=>x.id===q.id)
 if(q.move){
  check(!plant && p && [1,-1].includes(q.move))
  const indexes=rows.flatMap((x,i)=>x.is_hero||x.banner||x.id===1?[i]:[])
  const a=rows.indexOf(p),j=indexes.indexOf(a),b=indexes[j+q.move]
  check(j>=0 && b!==undefined)
  ;[rows[a],rows[b]]=[rows[b],rows[a]]
  rows.forEach((v,i)=>v.position=i*10)
  return
 }
 if(!p){
  check(q.id===null)
  const id=Math.max(...rows.map(x=>x.id))+1
  p={id,is_published:true,image:'',credit:'',...(plant?
   {slug:'plant-'+id,photo:'',photo_credit:'',months_url:'',months_label:'',source_url:'',source_label:'',references:[],record:'',reference_only:false,featured:false}:
   {plant:null,position:rows.length*10})}
  rows.push(p)
 }
 const field=k=>{
  const value=q.fields[k]??''
  check(typeof value==='string' && value.length<=10000)
  return value.trim()
 }
 if(plant){
  for(const key of 'name latin family summary description feature habitat form size origin traits ecology history category credit'.split(' '))p[key]=field(key)
  check(p.name && p.latin && ['trees','shrubs','herbs','conifers'].includes(p.category))
  p.rare=!!q.fields.rare
  const months=[...new Set(q.months.map(Number))].sort((a,b)=>a-b)
  check(months.every(x=>Number.isInteger(x)&&x>=1&&x<=12))
  if(String(months)!==String(p.months))p.months_label=p.months_url=''
  p.months=months
 }else{
  p.title=field('title'); p.credit=field('credit'); p.is_hero=!!q.fields.active
  check(p.title)
  check(rows.some(x=>x.is_hero),'Оставьте хотя бы один слайд на главной.')
  const title=field('headline'),text=field('text'),button=field('button'),link=field('link')
  check(!link||(/^\/(?!\/)[a-zA-Z0-9_/?=&.#%-]*$/.test(link)&&button),'Укажите ссылку внутри сайта и подпись кнопки.')
  if(title||text||link||p.id!==1)p.banner={title,text,button,link}
  else delete p.banner
 }
 if(q.image){
  check(typeof q.image==='string'&&q.image.startsWith('UklGR')&&/^[a-zA-Z0-9+/]+=*$/.test(q.image))
  check(/^[a-f0-9]{32}$/.test(q.key))
  p.image='./media/editor/'+q.key+'.webp'
  if(plant) p.photo=p.image
 }
 check(p.image,'Загрузите изображение.')
 if(plant && p.photo===p.image)p.photo_credit=p.credit
 return p
}
