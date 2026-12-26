const model='https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf'
let engine,loading
export async function prepare(progress,signal){
 if(engine)return
 if(loading)throw Error('busy')
 loading=true
 let llm
 try{
 const {Wllama}=await import('./engine.js')
 llm=new Wllama({'multi-thread/wllama.wasm':new URL('./parallel.wasm',import.meta.url).href,'single-thread/wllama.wasm':new URL('./wllama.wasm',import.meta.url).href},{suppressNativeLog:true,allowOffline:true})
 await llm.loadModelFromUrl(model,{n_ctx:2048,n_threads:Math.min(6,Math.max(1,(navigator.hardwareConcurrency||2)-1)),n_batch:128,abortSignal:signal,progressCallback:({loaded,total})=>progress(Math.round(100*loaded/(total||1117320736)))})
 engine=llm
 }catch(e){try{await llm?.exit()}catch{}throw e}
 finally{loading=false}
}


import {correction,parse} from './feedback.js'
const system='あなたは友達のユイです。相手の話に日本語で自然に答え、短い質問を一つしてください。やさしい日本語で二文以内。'
export function messages(history,text){
 return [{role:'system',content:system},...history.slice(-6).map(m=>({...m,content:m.content.slice(0,120)})),{role:'user',content:correction(text)?.fix||text}]
}
export function shorten(s){
 return s.trim().match(/^[^？?\n]*?[？?]|^.*?[。！].*?[。！]/)?.[0]||s.trim().split('\n')[0]
}
export async function answer(history,text,signal,progress){
 const raw=await engine.createChatCompletion(messages(history,text),{nPredict:50,useCache:true,abortSignal:signal,sampling:{temp:0.55,top_p:0.88,penalty_repeat:1.10},onNewToken:(_t,_p,s,control)=>{
 const part=shorten(s)
 progress(part)
 if(/[？?]/.test(part)||/[。！].*[。！]/.test(part)||part.length>=68)control.abortSignal()
 }})
 const reply=shorten(raw)
 if(correction(text)||signal.aborted)return parse(reply,text)
 const fix=await engine.createChatCompletion([{role:'system',content:'日本語の文法を校正してください。正しい場合はOKだけ、間違いがあれば意味を変えずに修正した文だけを出力。説明禁止。'},{role:'user',content:text}],{nPredict:Math.min(64,text.length+10),abortSignal:signal,sampling:{temp:0.1},onNewToken:(_t,_p,s,control)=>{if(/OK|[。\n]/.test(s))control.abortSignal()}})
 return parse(reply+'\n'+fix,text)
}
