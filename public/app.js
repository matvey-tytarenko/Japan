import {lessons,check} from './course.js'
import {openTalk} from './talk.js'
let leaveTalk
const $=id=>document.getElementById(id)
const tg=window.Telegram?.WebApp, initData=tg?.initData
const view=$('view'),status=$('status'),toggle=$('toggle')
tg?.ready()
let state={enabled:false,done:[]}, queue=Promise.resolve(),recognition
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
function sync(change={}){
 if(!initData){
 toggle.disabled=true
 status.textContent='Демо без Telegram · прогресс до закрытия страницы, напоминания недоступны.'
 if(change.lesson!==undefined&&!state.done.includes(String(change.lesson)))state.done.push(String(change.lesson))
 return Promise.resolve()
 }
 toggle.disabled=true
 queue=queue.then(async()=>{
 try{
 const r=await fetch('/api/state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData,...change})})
 if(!r.ok)throw Error()
 state=await r.json()
 status.textContent='Прогресс сохранён'
 }catch{
 status.textContent='Не удалось сохранить. Проверь сеть и открой приложение заново.'
 if(Object.keys(change).length){
 const retry=document.createElement('button')
 retry.textContent='Повторить сохранение'
 retry.onclick=()=>sync(change).then(home)
 status.append(retry)
 }
 }
 toggle.checked=state.enabled
 toggle.disabled=false
 })
 return queue
}
toggle.onchange=()=>sync({enabled:toggle.checked})
function stop(){
 recognition?.abort()
 recognition=null
 window.speechSynthesis?.cancel()
}
function home(){
 leaveTalk?.()
 leaveTalk=null
 stop()
 const n=state.done.length
 view.innerHTML=`<article><small>日本語　/　Начальный уровень</small><h1>Говорим по-японски</h1>Пройдено ситуаций · ${n} из ${lessons.length}<progress value="${n}" max="${lessons.length}"></progress></article>`+
 '<button id="talk" class="line"><span>話</span><strong>Свободный разговор<small>Юи · голос и разбор ошибок</small></strong>→</button>'+
 lessons.map(([title,j],i)=>`<button class="card line"><span>${j}</span><strong>${title}</strong>${state.done.includes(String(i))?'✓':'→'}</button>`).join('')
 $('talk').onclick=()=>{stop();sync();leaveTalk=openTalk(view,sync)}
 view.querySelectorAll('.card').forEach((el,i)=>el.onclick=()=>{sync();practice(i)})
}
$('home').onclick=home
function say(text){
 const note=$('voice')
 note.textContent=''
 try{
 const u=new SpeechSynthesisUtterance(text)
 u.lang='ja-JP';u.rate=.85
 u.onerror=()=>note.textContent='Проверь японский голос в настройках устройства.'
 speechSynthesis.cancel()
 speechSynthesis.speak(u)
 }catch{note.textContent='Озвучка здесь недоступна.'}
}
function practice(i,k=0,score=0){
 stop()
 const [title,,rule,...rows]=lessons[i],row=rows[k]
 if(!row){
 sync({lesson:i})
 view.innerHTML=`<article><small>お疲れさま！</small><h1>${title} · готово</h1>С первого раза без подсказки — ${score} из ${rows.length}</article><button class="go" id="next">Следующая ситуация</button> <button id="again">Повторить</button>`
 $('next').onclick=()=>practice((i+1)%lessons.length)
 $('again').onclick=()=>practice(i)
 return
 }
 const [jp,ru,task,answers,latin,hint]=row,model=answers.split('|')[0]
 let assisted=false
 view.innerHTML=`<article><small>Реплика ${k+1} / ${rows.length}</small><h1>${title}</h1>${rule}</article>
 <section><h2 lang="ja">${jp}</h2><p>${ru}</p><button id="listen">▶ Слушать</button></section>
 <p>${task}</p><form><input id="answer" placeholder="日本語 или romaji" aria-label="Ответ" required autocomplete="off"><button class="go">Проверить</button></form>
 <button id="mic">🎙 Сказать</button><p id="voice" role="status"></p>
 <details><summary>Подсказка и произношение</summary><p>${model} · ${latin}</p><button id="example">▶ Образец</button></details>
 <section id="feedback" aria-live="polite" hidden></section>`
 $('listen').onclick=()=>say(jp)
 $('example').onclick=()=>say(model)
 view.querySelector('summary').onclick=()=>assisted=true
 const input=$('answer'),mic=$('mic'),note=$('voice'),feedback=$('feedback')
 mic.hidden=!Speech
 mic.onclick=()=>{
 try{
 const r=recognition=new Speech()
 r.lang='ja-JP'
 mic.disabled=true
 note.textContent='Слушаю…'
 r.onresult=e=>{input.value=e.results[0][0].transcript;note.textContent='Проверь распознанный текст.'}
 r.onerror=()=>note.textContent='Микрофон недоступен или речь не распознана. Введи ответ вручную.'
 r.onend=()=>mic.disabled=false
 r.start()
 }catch{mic.disabled=false;note.textContent='Введи ответ вручную.'}
 }
 view.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 if(input.disabled)return
 const ok=check(input.value,row)
 feedback.hidden=false
 feedback.textContent=(ok?'Верно! ':'Такого варианта пока нет в уроке. Сравни и попробуй ещё раз.\n')+hint+'\n'+model+' · '+latin+'\n'
 if(!ok){assisted=true;return}
 sync()
 input.disabled=true;mic.hidden=true
 view.querySelector('form button').hidden=true
 const next=document.createElement('button')
 next.className='go';next.textContent=k===rows.length-1?'Завершить':'Дальше →'
 next.onclick=()=>practice(i,k+1,score+Number(!assisted))
 feedback.append(next)
 next.focus()
 }
}
sync().then(home)
