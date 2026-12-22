const fs = require('node:fs'), path = require('node:path').posix
const { marked } = require('marked')
const read = name => fs.readFileSync(name,'utf8').replace(/\r/g,'')
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const plain = html => html.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim()
const pad = n => String(n).padStart(2,'0')
const repo = 'https://github.com/peiwen272727/learning-notes'
const icons = {
  next:'M4 12h16m-7-7 7 7-7 7',prev:'M20 12H4m7-7-7 7 7 7',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 6 6',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  moon:'M21 14A10 10 0 0 1 10 3a9.4 9.4 0 1 0 11 11Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  list:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  close:'M5 5l14 14M5 19 19 5',
  git:'M9 22v-4q0-1 .5-1.6C6 16 3 15 3 10q0-2 1.5-3.5C4 5 4 4 4.5 2.5 6 2.5 7 3 9 4q3-1 6 0 3-1.6 4.5-1.5.5 2 0 4Q21 8 21 10q0 5-6.5 6.4Q15 17 15 18v4M9 20c-4 1-4-3-6-3'
}
const ic = name => `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`
const paths = {'README.md':'./','UPDATES.md':'updates.html'}
const notes = fs.globSync('topics/*/*.md').map(raw=>{
  const src=raw.replaceAll('\\','/'), md=read(src)
  const title=md.match(/^# (.+)/)?.[1] || path.basename(src,'.md')
  const info=md.match(/<!-- topic: (.+?) \| (\d+) -->/)
  const body=md.replace(/^# .*\n/,'').replace(/<!-- topic: .*?-->/,'').split(/(?:\n---\s*)?<!-- nav:begin -->/)[0].trim()
  const desc=plain(marked.parse(body.split(/\n\n/)[0])).slice(0,160)
  const url=src.replace('topics/','').replace('/','--').replace(/\.md$/,'.html')
  if (!/^[a-z0-9-]+\.html$/.test(url)||Object.values(paths).includes(url)) throw Error(src)
  paths[src]=url
  return {title,src,body,desc,url,group:info?.[1]||src.split('/')[1],order:Number(info?.[2]||999)}
}).sort((a,b)=>a.group.localeCompare(b.group,'zh')||a.order-b.order||a.src.localeCompare(b.src))
if (!notes.length) throw Error('No chapters')
const log={title:'更新记录',group:'学习笔记',url:paths['UPDATES.md'],src:'UPDATES.md',body:read('UPDATES.md').replace(/^# .*\s+\[返回总目录\].*$/m,'')}
const groups=Object.entries(Object.groupBy(notes,n=>n.group))
const search=[]
for (const n of [...notes,log]){
  let html=marked.parse(n.body).replace(/href="([^"]+\.md)(#[^"]*)?"/g,(m,s,frag='')=>{
    if (/^https?:/.test(s)) return m
    const target=paths[path.normalize(path.join(path.dirname(n.src),s))]
    if (!target) throw Error('Missing link: '+s)
    return `href="${target}${frag}"`
  }).replace(/src="(?!https?:)([^"]+)"/g,(_,src)=>`src="${repo}/raw/main/${path.normalize(path.join(path.dirname(n.src),src))}"`)
  n.toc=[]
  const used=new Set()
  html=html.replace(/<h([2-4])>(.*?)<\/h\1>/g,(_,level,heading)=>{
    const label=plain(heading)
    const base=label.toLowerCase().replace(/[^\p{L}\p{M}\p{N} _-]/gu,'').replaceAll(' ','-')||'section'
    let id=base, i=0
    while(used.has(id)) id=base+'-'+ ++i
    used.add(id)
    n.toc.push({label,id,level})
    return `<h${level} id="${id}">${heading}</h${level}>`
  })
  n.html=html.replace(/<table>/g,'<div class="table"><table>').replace(/<\/table>/g,'</table></div>')
  n.minutes=Math.max(1,Math.ceil((plain(html).match(/[\p{Script=Han}]|[a-zA-Z0-9]+/gu)||[]).length/320))
  // The update log can start directly with a heading (no introductory paragraph).
  const byId = new Map(n.toc.map(entry=>[entry.id,entry]))
  const chunks = html.split(/(?=<h[2-4] id=")/)
  if (/^<h[2-4] id="/.test(html)) chunks.unshift('')
  chunks.forEach(chunk=>{
    const item=byId.get(chunk.match(/^<h[2-4] id="([^"]+)"/)?.[1])
    search.push({title:n.title,group:n.group,section:item?.label||'',url:n.url+(item?'#'+item.id:''),text:plain(chunk.replace(/^<h[2-4].*?<\/h[2-4]>/,''))})
  })
  for (const {id,label} of n.toc){
    if(!search.some(hit=>hit.url===n.url+'#'+id && hit.section===label))
      throw Error('Missing section in search: '+n.src+' / '+label)
  }
}
fs.mkdirSync('_site',{recursive:true})
const write=(file,txt)=>fs.writeFileSync('_site/'+file,txt+'\n')
for(const name of ['style.css','app.js','mark.svg','arm.svg'])write(name,read('site/'+name))
write('search.json',JSON.stringify(search))
function page(file,title,body){
  const update=file===log.url
  write(file,`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title?esc(title)+' · ':''}前沿学习笔记</title>
<link rel="icon" href="mark.svg"><link rel="stylesheet" href="style.css">
<script>try{if(localStorage.theme==='dark')document.documentElement.dataset.theme='dark'}catch{}</script>
<script defer src="app.js"></script></head><body>
<header><div class="wrap bar">
<a class="brand" href="./"><img src="mark.svg" width="34" height="34" alt="">前沿学习笔记</a>
<nav><a class="${update?'':'on'}" href="./">笔记目录</a><a class="${update?'on':''}" href="updates.html">更新记录</a></nav>
<div class="tools"><button class="find" aria-label="搜索笔记">${ic('search')}<span>搜索笔记</span><kbd>/</kbd></button>
<button class="theme" aria-label="切换明暗模式" title="切换明暗模式">${ic('moon')}${ic('sun')}</button>
<a class="github" href="${repo}" aria-label="GitHub 仓库" title="GitHub 仓库">${ic('git')}</a></div></div></header>
<main class="wrap">${body}</main>
<footer class="wrap"><span>前沿学习笔记</span><a href="${repo}">GitHub ↗</a></footer>
<dialog aria-label="搜索笔记"><form method="dialog">${ic('search')}<input type="search" aria-label="搜索关键词" placeholder="输入关键词，搜索标题与正文" autofocus><button aria-label="关闭搜索">${ic('close')}</button></form><div id="results" aria-live="polite"></div></dialog>
</body></html>`)
}
const stat=n=>`<span class="stat">${ic('clock')}${n.minutes} 分钟</span>`
const tabs=groups.length<2?'':`<div class="groups">${groups.map(([name],i)=>`<a href="#group-${i}">${esc(name)}</a>`).join('')}</div>`
page('index.html','',tabs+groups.map(([name,group],i)=>{
  const robot=name==='具身智能'
  return `<section id="group-${i}" class="series">
  <div class="hero ${robot?'robot':''}"><div class="eyebrow">专题 ${pad(i+1)}　/　${esc(group[0].src.split('/')[1].toUpperCase().replaceAll('-',' '))}</div>
  <h1>${esc(name)}</h1><div class="meta"><span>${ic('book')}${group.length} 篇笔记</span><i></i><span>${ic('clock')}约 ${group.reduce((sum,n)=>sum+n.minutes,0)} 分钟</span></div>
  <a class="start" href="${group[0].url}">开始阅读 ${ic('next')}</a></div>
  <div class="heading"><h2>章节目录</h2><div class="switch"><button data-view="list" aria-label="列表视图" title="列表视图" aria-pressed="true">${ic('list')}</button><button data-view="grid" aria-label="网格视图" title="网格视图" aria-pressed="false">${ic('grid')}</button></div></div>
  <div class="cards">${group.map((n,j)=>`<a class="row" href="${n.url}"><b>${pad(j+1)}</b><div><h3>${esc(n.title)}</h3><p>${esc(n.desc)}</p></div>${stat(n)}${ic('next')}</a>`).join('')}</div></section>`
}).join(''))
for(const [i,n] of [...notes,log].entries()){
  const isLog=n===log
  const group=notes.filter(x=>x.group===n.group)
  const pager=(dest,back)=>`<a href="${dest?.url||'./'}"><small>${back?ic('prev'):''}${dest?back?'上一篇':'下一篇':'返回目录'}${back?'':ic('next')}</small>${esc(dest?.title||'前沿学习笔记')}</a>`
  const left=`<aside class="side"><a class="back" href="./">${ic('prev')} 全部笔记</a>${groups.map(([name,list])=>`<h3>${esc(name)}</h3>${list.map((x,j)=>`<a class="${n===x?'current':''}" href="${x.url}"><b>${pad(j+1)}</b>${esc(x.title)}</a>`).join('')}`).join('')}</aside>`
  page(n.url,n.title,`<div class="reader">${left}<article>
  <div class="crumb">${isLog?'学习笔记':`<a href="./">${esc(n.group)}</a>　/　第 ${pad(group.indexOf(n)+1)} 篇　 · 　${stat(n)}`}</div>
  <h1>${esc(n.title)}</h1><details class="mobiletoc"><summary>本页目录</summary>${n.toc.map(x=>`<a href="#${x.id}">${esc(x.label)}</a>`).join('')}</details><div class="md">${n.html}</div>
  ${isLog?'':`<div class="pager">${pager(notes[i-1],true)}${pager(notes[i+1],false)}</div>`}</article>
  <aside class="outline"><h3>本页目录</h3>${n.toc.map(x=>`<a href="#${x.id}" style="padding-left:${(x.level-2)*10+13}px">${esc(x.label)}</a>`).join('')}</aside></div>`)
}
console.log(notes.length+' chapters, '+search.length+' searchable sections')
