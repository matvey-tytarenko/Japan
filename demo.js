import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
createServer(async(req,res)=>{
 const file=req.url==='/'?'index.html':req.url.slice(1)
 if(!['index.html','app.js','course.js','style.css','engine.js','tutor.js','talk.js','wllama.wasm','feedback.js','parallel.wasm'].includes(file)){res.writeHead(404);return res.end()}
 res.setHeader('Cross-Origin-Opener-Policy','same-origin')
 res.setHeader('Cross-Origin-Embedder-Policy','credentialless')
 res.setHeader('content-type',({'html':'text/html','css':'text/css','js':'text/javascript','wasm':'application/wasm'})[file.split('.')[1]]+'; charset=utf-8')
 res.end(await readFile('public/'+file))
}).listen(3080,'127.0.0.1',()=>console.log('http://127.0.0.1:3080'))
