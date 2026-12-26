import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {lessons,check} from './public/course.js'
import {identify} from './lib/core.js'
import webhook from './api/webhook.js'
import state from './api/state.js'
import cron from './api/cron.js'
Object.assign(process.env,{BOT_TOKEN:'fake',WEBHOOK_SECRET:'hook',CRON_SECRET:'cron',APP_URL:'https://example.org',UPSTASH_REDIS_REST_URL:'https://mock',UPSTASH_REDIS_REST_TOKEN:'fake',INACTIVE_HOURS:'24'})
const now=Math.floor(Date.now()/1000)
const user='{"id":123,"first_name":"A=B"}'
const key=createHmac('sha256','WebAppData').update('fake').digest()
const hash=createHmac('sha256',key).update('auth_date='+now+'\nuser='+user).digest('hex')
const initData=new URLSearchParams({user,auth_date:now,hash}).toString()
async function call(fn,body={},headers={},method='POST'){
 const res={code:200,status(c){this.code=c;return this},setHeader(){},end(){},json(x){this.data=x}}
 await fn({method,headers,body},res)
 return res
}
test('18 реплик',()=>{
 assert.equal(lessons.length,6)
 for(const l of lessons){
 assert.equal(l.length,6)
 for(const r of l.slice(3)){
 for(const x of [...r[3].split('|'),r[4]])assert.ok(check(x+'。',r))
 assert.ok(!check('нет',r))
 }
 }
})
test('подпись, срок, подмена и дубликаты',()=>{
 assert.equal(identify(initData,'fake'),123)
 for(const s of [initData.replace('123','124'),initData+'&user=x',''])assert.equal(identify(s,'fake'),undefined)
 for(const t of [now-31,now+3601])assert.equal(identify(initData,'fake',t),undefined)
})
test('доступ закрыт',async()=>{
 assert.equal((await call(webhook)).code,403)
 assert.equal((await call(cron,{}, {},'GET')).code,403)
 assert.equal((await call(cron)).code,405)
 assert.equal((await call(state)).code,401)
 assert.equal((await call(state,{initData,lesson:99})).code,400)
})
test('запросы к Redis и Telegram с имитацией ответов',async t=>{
 const requests=[]
 const results=[['1','0'],['0'],{},['123'],1,{},1,[]]
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
 requests.push(JSON.parse(opts.body))
 return {ok:true,json:async()=>({ok:true,result:results.shift()})}
 })
 const r=await call(state,{initData,id:999,lesson:0})
 assert.deepEqual(r.data,{enabled:true,done:['0']})
 assert.equal(requests[0][3],'u:123')
 assert.equal(requests[0][9]-requests[0][8],86400000)
 await call(webhook,{message:{chat:{type:'private',id:123},from:{id:123},text:'/off'}},{'x-telegram-bot-api-secret-token':'hook'})
 assert.equal(requests[1][7],'0')
 assert.match(requests[2].text,/выключены/)
 assert.deepEqual((await call(cron,{},{authorization:'Bearer cron'},'GET')).data,{sent:1,failed:0})
 assert.equal(requests[5].chat_id,'123')
 assert.equal(results.length,0)
})
