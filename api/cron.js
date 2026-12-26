import {route,env,same,redis,send} from '../lib/core.js'
export default route('GET',async(req,res)=>{
 if(!same(req.headers.authorization,'Bearer '+env('CRON_SECRET')))return res.status(403).end()
 const end=Date.now()+39000
 let sent=0,failed=0
 while(Date.now()<end){
 const ids=await redis('ZRANGEBYSCORE','due','-inf',Date.now(),'LIMIT',0,5)
 if(!ids.length)break
 await Promise.all(ids.map(async id=>{
 // Lease prevents concurrent jobs from sending the same reminder.
 const lease=Date.now()+300000
 const claimed=await redis('EVAL',`local s=redis.call('ZSCORE',KEYS[1],ARGV[1])
 if s and tonumber(s)<=tonumber(ARGV[2]) then return redis.call('ZADD',KEYS[1],'XX','CH',ARGV[3],ARGV[1]) end return 0`,1,'due',id,Date.now(),lease)
 if(!claimed)return
 try{await send(id,'おかえり！ Вернёмся к японскому? Попробуй один диалог. Отключить напоминания /off');sent++}
 catch(e){failed++;if(e.message!=='403')return}
 await redis('EVAL',`if redis.call('ZSCORE',KEYS[1],ARGV[1])==ARGV[2] then return redis.call('ZREM',KEYS[1],ARGV[1]) end return 0`,1,'due',id,String(lease))
 }))
 await new Promise(resolve=>setTimeout(resolve,300))
 }
 res.json({sent,failed})
})
