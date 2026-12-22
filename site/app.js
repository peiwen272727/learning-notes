const $ = s=>document.querySelector(s)
const all = s=>[...document.querySelectorAll(s)]
const root = document.documentElement
const save=(key,value)=>{try{localStorage.setItem(key,value)}catch{}}
$('.theme').onclick=()=>{
  root.dataset.theme=root.dataset.theme==='dark'?'light':'dark'
  save('theme',root.dataset.theme)
}
function view(mode){
  root.classList.toggle('grid',mode==='grid')
  all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===mode)))
}
all('[data-view]').forEach(b=>b.onclick=()=>{view(b.dataset.view);save('view',b.dataset.view)})
try{view(localStorage.view==='grid'?'grid':'list')}catch{}
const links=all('.outline a')
function scrollToc(){
  let current=links[0]
  for(const a of links){
    if(document.getElementById(decodeURIComponent(a.hash.slice(1))).getBoundingClientRect().top<150)current=a
  }
  if(innerHeight+scrollY>=document.body.scrollHeight-2) current=links.at(-1)
  links.forEach(a=>a.classList.toggle('here',a===current))
}
if(links.length){scrollToc();addEventListener('scroll',scrollToc,{passive:true})}

const modal=$('dialog'), input=$('input'), box=$('#results')
let idx,active=0,results=[]
function el(type,text=''){
  const tag=document.createElement(type)
  tag.textContent=text
  return tag
}
function select(i,scroll){
  active=i
  results.forEach((a,j)=>a.classList.toggle('selected',j===active))
  if(scroll)results[i]?.scrollIntoView({block:'nearest'})
}
function update(){
  if(!idx)return
  const terms=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matches=[]
  for(const item of idx){
    const fields=[item.title,item.section,item.text,item.group].map(x=>x.toLowerCase())
    let score=0
    if(!terms.length && item.section) continue
    if(terms.every(t=>{
      const at=fields.findIndex(x=>x.includes(t))
      if(at<0)return false
      score+=[9,7,5,2][at]
      return true
    })) matches.push({...item,score})
  }
  box.replaceChildren()
  box.scrollTop=0
  const rx=terms.length?new RegExp(terms.map(t=>t.replace(/[.*+?^\u0024{}()|[\]\\]/g,'\\$&')).join('|'),'gi'):null
  function snippet(type,text,clip=false){
    const tag=el(type)
    const offset=clip&&rx?Math.max(0,text.search(rx)-24):0
    const end=clip?offset+94:text.length
    if(offset)tag.append('…')
    let last=offset
    if(rx)for(const m of text.slice(offset,end).matchAll(rx)){
      tag.append(text.slice(last,offset+m.index),el('mark',m[0]))
      last=offset+m.index+m[0].length
    }
    tag.append(text.slice(last,end)+(end<text.length?'…':''))
    return tag
  }
  results=matches.sort((a,b)=>b.score-a.score).slice(0,60).map((item,i)=>{
    const a=el('a')
    a.href=item.url
    a.append(snippet('small',item.group+(item.section?' · '+item.section:'')),snippet('strong',item.title),snippet('span',item.text,true))
    a.onpointermove=()=>select(i,false)
    a.onfocus=()=>select(i,false)
    a.onclick=()=>modal.close()
    box.append(a)
    return a
  })
  if(!results.length)box.append(el('p','没有匹配的笔记，试试其他关键词。'))
  select(0,false)
}
async function show(){
  modal.showModal()
  input.focus()
  input.select()
  if(!idx){
    box.replaceChildren(el('p','正在读取搜索索引…'))
    try{
      const res=await fetch('search.json',{cache:'no-cache'})
      if(!res.ok)throw Error()
      idx=await res.json()
    }catch{box.replaceChildren(el('p','索引加载失败，请检查网络后重试。'));return}
  }
  update()
}
$('.find').onclick=show
input.oninput=update
modal.onclick=e=>{if(e.target===modal)modal.close()}
$('form').onsubmit=e=>{e.preventDefault();modal.close()}
input.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='Enter'){e.preventDefault();results[active]?.click()}
  if(['ArrowDown','ArrowUp'].includes(e.key)&&results.length){
    e.preventDefault()
    select((active+(e.key==='ArrowDown'?1:-1)+results.length)%results.length,true)
  }
}
document.addEventListener('keydown',e=>{
  if(modal.open||e.isComposing||e.altKey)return
  if(e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){e.preventDefault();show()}
  else if(!e.ctrlKey&&!e.metaKey&&getSelection().isCollapsed) {
    if(e.key==='ArrowLeft')$('.pager a:first-child')?.click()
    if(e.key==='ArrowRight')$('.pager a:last-child')?.click()
  }
})
