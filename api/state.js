import {route,identify,env,touch} from '../lib/core.js'
import {lessons} from '../public/course.js'
export default route('POST',async(req,res)=>{
 const {initData,enabled,lesson}=req.body||{}
 const id=identify(initData,env('BOT_TOKEN'))
 if(!id)return res.status(401).end()
 if((enabled!==undefined&&typeof enabled!=='boolean')||(lesson!==undefined&&(!Number.isInteger(lesson)||!lessons[lesson])))return res.status(400).end()
 res.json(await touch(id,enabled===undefined?'':enabled?'1':'0',lesson===undefined?'':String(lesson)))
})
