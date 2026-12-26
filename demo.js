import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
createServer(async(req,res)=>{
 const file=req.url==='/'?'index.html':req.url.slice(1)
 if(!['index.html','app.js','course.js','style.css'].includes(file)){res.writeHead(404);return res.end()}
 res.setHeader('content-type',({'html':'text/html','css':'text/css','js':'text/javascript'})[file.split('.')[1]]+'; charset=utf-8')
 res.end(await readFile('public/'+file))
}).listen(3080,'127.0.0.1',()=>console.log('http://127.0.0.1:3080'))
