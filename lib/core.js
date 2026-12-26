import {createHmac,timingSafeEqual} from 'node:crypto'
export function env(k){
 const v=process.env[k]
 if(!v) throw Error(k)
 return v
}
export function same(a,b){
 return !!b && typeof a==='string' && Buffer.byteLength(a)===Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a),Buffer.from(b))
}
export function identify(raw,token,now=Date.now()/1000){
 if(typeof raw!=='string'||raw.length>16384)return
 const q=new URLSearchParams(raw), hash=q.get('hash')
 if(new Set(q.keys()).size!==q.size)return
 q.delete('hash')
 q.sort()
 const key=createHmac('sha256','WebAppData').update(token).digest()
 const sig=createHmac('sha256',key).update([...q].map(x=>x.join('=')).join('\n')).digest('hex')
 const age=now-Number(q.get('auth_date'))
 if(!same(hash,sig)||!(age>=-30&&age<=3600))return
 try{
 const id=JSON.parse(q.get('user')).id
 if(Number.isSafeInteger(id)&&id>0)return id
 }catch{}
}
export function route(method,fn){
 return async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(req.method!==method)return res.status(405).end()
 try{await fn(req,res)}catch{res.status(503).json({error:'service unavailable'})}
 }
}
export async function redis(...cmd){
 const r=await fetch(env('UPSTASH_REDIS_REST_URL'),{method:'POST',headers:{Authorization:'Bearer '+env('UPSTASH_REDIS_REST_TOKEN'),'Content-Type':'application/json'},body:JSON.stringify(cmd),signal:AbortSignal.timeout(5000)})
 const data=await r.json()
 if(!r.ok||data.error)throw Error('redis')
 return data.result
}
export async function telegram(method,body){
 const r=await fetch('https://api.telegram.org/bot'+env('BOT_TOKEN')+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(6000)})
 const data=await r.json()
 if(!data.ok)throw Error(String(data.error_code))
 return data.result
}
export function send(id,text){
 return telegram('sendMessage',{chat_id:id,text,reply_markup:{inline_keyboard:[[{text:'Начать практику →',web_app:{url:env('APP_URL')}}]]}})
}
export async function touch(id,setting='',lesson=''){
 const hours=Number(process.env.INACTIVE_HOURS||24)
 if(!(hours>0&&Number.isFinite(hours)))throw Error('hours')
 const now=Date.now()
 const [on,...done]=await redis('EVAL',`
 local u=KEYS[1]
 if ARGV[2]~='' then redis.call('HSET',u,'on',ARGV[2]) end
 redis.call('HSET',u,'active',ARGV[3])
 local on=redis.call('HGET',u,'on') or '1'
 if on=='1' then redis.call('ZADD',KEYS[2],ARGV[4],ARGV[1])
 else redis.call('ZREM',KEYS[2],ARGV[1]) end
 if ARGV[5]~='' then redis.call('SADD',KEYS[3],ARGV[5]) end
 local result=redis.call('SMEMBERS',KEYS[3])
 table.insert(result,1,on)
 return result`,3,'u:'+id,'due','done:'+id,String(id),setting,now,now+hours*3600000,lesson)
 return {enabled:on==='1',done}
}
