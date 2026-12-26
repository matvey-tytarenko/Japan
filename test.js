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
import {correction,parse} from './public/feedback.js'
import {messages} from './public/tutor.js'
test('Исправление времени, частиц и форм',()=>{
 for(const [a,b] of [
 ['昨日、映画を見ます。','昨日、映画を見ました。'],
 ['昨日学校に行きません','昨日学校に行きませんでした。'],
 ['寿司を好きです','寿司が好きです。'],
 ['東京を行きます','東京に行きます。'],
 ['楽しいでした','楽しかったです。'],
 ['猫があります','猫がいます。'],
 ['本がいます','本があります。']
 ])assert.equal(correction(a)?.fix,b)
 for(const s of ['昨日映画を見ました。','昨日から働いています。','私は寿司が好きです。'])assert.equal(correction(s),undefined)
})
test('Отделяет ответ от исправления',()=>{
 assert.equal(parse('いいですね。\n寿司が好きですか？','私は寿司が好きです。').fix,'')
 assert.equal(parse('はい。\n私は学生です。','私は学生ですた。').fix,'私は学生です。')
 assert.equal(parse('はい。\nOK','昨日学校に行きます。').fix,'昨日学校に行きました。')
})
test('Диалог сохраняет недавний контекст',()=>{
 const h=Array.from({length:20},(_,i)=>({role:i%2?'assistant':'user',content:String(i)}))
 const context=messages(h,'続けてください')
 assert.equal(context.length,8)
 assert.equal(context[1].content,'14')
 assert.equal(context.at(-1).content,'続けてください')
})
import {handler} from './api/talk.js'
test('Gateway rejects unsigned requests and forged system messages',async()=>{
 const api=handler(()=>{throw Error('unexpected auth')})
 assert.equal((await call(api,{text:'こんにちは'})).code,401)
 assert.equal((await call(api,{initData,text:'こんにちは',history:[{role:'system',content:'x'},{}]})).code,400)
})
test('Gateway fails closed on empty, unknown or excess credit',async t=>{
 const api=handler(async()=>'test')
 const balances=['0','0.001',undefined,'20']
 t.mock.method(globalThis,'fetch',async url=>{
 assert.equal(url,'https://ai-gateway.vercel.sh/v1/credits')
 return {ok:true,json:async()=>({balance:balances.shift()})}
 })
 for(let i=0;i<4;i++)assert.equal((await call(api,{initData,text:'映画'})).code,402)
})
test('Gateway sends dialogue only, handles quota without retry',async t=>{
 const api=handler(async()=>'test')
 let count=0
 const reply={reply:'何を見ましたか？',fix:'昨日映画を見ました。',note:'Прошедшее время.'}
 t.mock.method(globalThis,'fetch',async(url,o)=>{
 if(url.endsWith('/credits'))return {ok:true,json:async()=>({balance:'5'})}
 count++
 const b=JSON.parse(o.body)
 assert.equal(b.model,'google/gemini-2.5-flash-lite')
 assert.ok(!o.body.includes(initData))
 assert.equal(b.messages.at(-1).content,'昨日映画を見ます')
 return count===1?{ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(reply)}}]})}:{ok:false,status:429}
 })
 const body={initData,text:'昨日映画を見ます',model:'other'}
 assert.deepEqual((await call(api,body)).data,reply)
 assert.equal((await call(api,body)).code,429)
 assert.equal(count,2)
})
