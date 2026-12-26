const {chromium}=require('playwright-core')
;(async()=>{
 await import('./demo.js')
 const {lessons}=await import('./public/course.js')
 const b=await chromium.launch({channel:'msedge',headless:true})
 try{
 const p=await b.newPage({viewport:{width:320,height:680}})
 p.setDefaultTimeout(3000)
 await p.route('https://**',r=>r.abort())
 p.on('pageerror',console.error)
 await p.goto('http://127.0.0.1:3080')
 await p.locator('.card').first().click()
 for(const l of lessons){
 for(const r of l.slice(3)){
 await p.fill('#answer','нет')
 await p.click('form button')
 await p.fill('#answer',r[4])
 await p.click('form button')
 if(await p.evaluate(()=>document.documentElement.scrollWidth>320))throw Error('overflow')
 await p.click('#feedback button')
 }
 await p.click('#next')
 }
 await p.click('#home')
 console.log(await p.innerText('article'))
 }finally{await b.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})

