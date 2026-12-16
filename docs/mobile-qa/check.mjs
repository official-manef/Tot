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
try{
 await size(375)
 await p.goto(url+'/',{waitUntil:'networkidle'})
 await shot('01-home',true)
 await click('.hero .primary')
 await p.locator('.add input').waitFor()
 await shot('02-empty')
 await click('.top .ghost')
 await shot('03-settings')
 await p.keyboard.press('Escape')
 await click('.step:nth-child(1)')
 await shot('04-intro')
 await click('.step:nth-child(2)')
 await click('form.add + .row button')
 await shot('05-import')
 await click('form.add + .row button')
 await p.getByText('Pakai contoh',{exact:true}).click()
 await wait(1500)
 for(const width of [320,360,390,430,768,1280,375]){
  await size(width);await top();await shot('06-filled')
 }
 await shot('07-all-items',true)
 await click('.item .title')
 await shot('08-tags')
 await click('.item .title')
 await click('.dock button')
 await shot('09-time')
 await click('main .primary')
 await shot('10-pair')
 await click('.clar')
 await shot('11-clarify',true)
 await click('.clar')
 for(let i=0;i<5;i++){
  await click('.pick')
  if(!i)await shot('12-reward')
  if(await p.locator('.checkpoint,.arena .done').count())break
 }
 await shot('13-checkpoint',true)
 if(await p.locator('.checkpoint').count())await click('.arena .pick,.arena .primary')
 await click('.arena .done .primary,aside.live button')
 await wait(1600)
 await shot('14-results',true)
 for(const width of [320,390,1280,375]){await size(width);await top();await shot('15-ranking')}
 await click('main .primary')
 await shot('16-plan',true)
 await click('.plan-actions .primary')
 await shot('17-timer')
 await click('.runner .primary')
 await shot('18-feel')
 await click('.feel button')
 await shot('19-break',true)
 await p.goto(url+'/cara-kerja',{waitUntil:'networkidle'});await shot('20-math',true)
 await p.goto(url+'/en',{waitUntil:'networkidle'});await shot('21-en',true)
 console.log('complete',errors)
}catch(e){console.log(String(e).slice(0,500),errors,(await p.locator('body').innerText()).slice(0,420));process.exitCode=1}finally{await b.close()}