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
 await p.route('**/engine.js',r=>r.fulfill({contentType:'text/javascript',body:`
 export class Wllama {
  async loadModelFromUrl(){}
  async createChatCompletion(){return 'どんな映画でしたか？'}
 }`}))
 await p.addInitScript(()=>{
  window.SpeechRecognition=class {
   start(){
    window.listens=(window.listens||0)+1
    if(window.listens===1)setTimeout(()=>this.onresult({results:[[{transcript:'昨日映画を見ます'}]]}),20)
   }
   abort(){}
  }
  window.speechSynthesis.speak=u=>setTimeout(()=>u.onend(),10)
 })
 await p.reload()
 await p.click('#talk')
 await p.click('#startTalk')
 await p.check('#auto')
 await p.waitForFunction(()=>window.listens===2)
 if(!(await p.innerText('#thread')).includes('昨日映画を見ました。'))throw Error('missing feedback')
 await p.click('#cancel')
 await p.click('#reset')
 await p.click('#home')
 await p.waitForSelector('.card')
 console.log('Voice loop, feedback, stop and reset OK (mock)')
 }finally{await b.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})

