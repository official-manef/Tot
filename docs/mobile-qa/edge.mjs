import {chromium} from 'playwright'
const b=await chromium.launch({headless:true})
const p=await b.newPage({locale:'id-ID',timezoneId:'Asia/Jakarta',serviceWorkers:'block'})
p.setDefaultTimeout(12000)
let errors=[]
p.on("pageerror",e=>errors.push(e.message))
p.on("console",m=>{if(m.type()==='error') errors.push(m.text().slice(0,120))})
const wait=ms=>p.waitForTimeout(ms)
import fs from "node:fs"
const out=process.argv[2] || 'captures'
fs.mkdirSync(out,{recursive:true})
const url='https://tot.manef.dev'
await p.context().addCookies([{name:'pp_lang',value:'id',url}])
let w=375
const click=async(sel)=>{await p.locator(sel).first().click();await wait(315)}
const shot=async(id,full=false)=>{
 await p.evaluate(()=>document.fonts.ready);await wait(280)
 let stats=await p.evaluate(()=>{
  const boxes=sel=>[...document.querySelectorAll(sel)].filter(e=>e.offsetWidth>0).map(e=>{
    let {width,height}=e.getBoundingClientRect()
    return [Math.round(width),Math.round(height)]
  })
  return {sw:document.documentElement.scrollWidth,title:boxes('.item .title').slice(0,2),task:boxes('.item').slice(0,2),small:boxes('button,a').filter(([x,y])=>x<32||y<32).length}
 })
 console.log(w,id,JSON.stringify(stats))
 if(stats.sw>w) throw Error('Page wider than viewport: '+id)
 if(id==='06-filled' && stats.title.some(([width,height])=>width<200||height>88)) throw Error('Squeezed task title at '+w)
 await p.screenshot({path:out+'/'+w+'-'+id+'.jpg',quality:82,fullPage:full,animations:'disabled'})
}
async function size(width){w=width;await p.setViewportSize({width,height:width===320?680:width>900?860:822});await wait(160)}
const top=()=>p.evaluate(()=>window.scrollTo(0,0))
try {
 await size(375)
 await p.goto(url+'/app?start=list',{waitUntil:'networkidle'})
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pilih-prioritas:v2')))
 const assert=(x,msg)=>{if(!x)throw Error(msg);console.log("PASS",msg)}
 const bulk=async(value)=>{
 if(!await p.locator("main textarea").count())await click("form.add + .row button")
 await p.locator("main textarea").fill(value)
 await click('main .card.stack button.primary')
 }
 await bulk('2026 Roadmap\n2. Kirim laporan')
 await shot('22-leading-number')
 assert((await state()).items[0].title==='2026 Roadmap','preserve leading year')
 await bulk('{"items":333}')
 assert(await p.locator("main textarea").inputValue()==='{"items":333}'&&(await state()).items.length===2,'invalid JSON retained, no fake task')
 await shot('23-invalid')
 await click('form.add + .row button')
 await click('.dock button')
 await shot('24-quick')
 await click('main .primary')
 await click('.clar')
 await click('.clarify button')
 await shot('25-deferred')
 assert((await state()).stage==='daftar'&&(await state()).xp===6,'defer returns to list without XP')
 await p.locator('button').filter({hasText:'Aktifkan'}).first().click()
 await click('.dock button')
 await click('main .primary')
 await click('.pick')
 await shot('26-review')
 await click('.arena .done .primary')
 await shot('27-quick-result')
 await click('main .primary')
 await click('.plan-actions .primary')
 await click('.step:nth-child(2)')
 assert(await p.locator('.remove:disabled').count()===1,'active timer task protected')
 await shot('28-protected')
 await p.locator('form.add input').fill('X'.repeat(120))
 await click('.add .primary')
 await size(320)
 await shot('29-long',true)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth&&[...document.querySelectorAll('.item .title')].every(x=>x.offsetWidth>=200)),'long title has a usable column')
 await p.reload({waitUntil:'networkidle'})
 assert((await state()).items.length===3&&!!(await state()).run,'timer and tasks persist')
 console.log('complete',errors)
} catch(e){ console.log(String(e).slice(0,400),errors,(await p.locator('body').innerText()).slice(0,550));process.exitCode=1 }finally{await b.close()}