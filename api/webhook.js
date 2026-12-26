import {route,env,same,touch,send} from '../lib/core.js'
export default route('POST',async(req,res)=>{
 if(!same(req.headers['x-telegram-bot-api-secret-token'],env('WEBHOOK_SECRET')))return res.status(403).end()
 const m=req.body?.message
 if(m?.chat?.type==='private'&&m.from?.id===m.chat.id&&m.chat.id>0){
 const cmd=m.text?.split(/[@\s]/)[0]
 const s=await touch(m.chat.id,cmd==='/off'?'0':cmd==='/on'?'1':'')
 try{await send(m.chat.id,'こんにちは！ Потренируем японский в коротких диалогах.\nПройдено ситуаций — '+s.done.length+'\n'+(s.enabled?'Напоминания включены. Отключить /off':'Напоминания выключены. Включить /on'))}catch(e){if(e.message!=='403')throw e}
 }
 res.json({ok:true})
})
