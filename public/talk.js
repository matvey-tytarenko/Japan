import {prepare,answer} from './tutor.js'
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
const greeting='こんにちは！ユイです。今日は何をしましたか？'
export function openTalk(view,sync){
 const initData=window.Telegram?.WebApp?.initData
 let cloud=false
 const $=id=>view.querySelector('#'+id)
 const history=[]
 let mic,job,closed=false,voice=0
 view.innerHTML=`<article><small>会話　/　Свободная практика</small><h1>Поговорим с Юи</h1>
 <p>Выбирай любую тему. Юи ответит на японском и предложит исправления. ИИ может ошибаться.</p></article>
 <div id="intro"><section><h2>В облаке · без скачивания</h2>
 <p>Vercel AI Gateway и Google получат текст фразы и до шести предыдущих реплик. Не сообщай личные данные. Действует общая бесплатная квота.</p>
 <button class="go" id="cloud">Начать в облаке</button>
 <small id="telegramHint" hidden>Открой «Практику» в Telegram через @jjapan_learning_bot.</small></section>
 <section><h2>ИИ на твоём устройстве</h2>
 <p>Qwen 1.5B · первая загрузка ≈ 1,1 ГБ. Лучше по Wi-Fi. Нужно несколько ГБ свободной памяти. Браузер может удалить кеш модели.</p>
 <p>Текст беседы остаётся здесь. Голосовой ввод может отправлять звук сервису распознавания браузера. Проверяется текст, а не произношение.</p>
 <button class="go" id="startTalk">Запустить локально</button> <progress hidden id="load" max="100"></progress></section></div>
 <small id="mode"></small>
 <div id="chat" hidden><div class="line"><label><input id="sound" type="checkbox" checked> Озвучка</label><button id="reset">Новая беседа</button></div>
 <div id="thread"></div>
 <div class="composer"><form><input id="phrase" placeholder="Напиши по-японски" aria-label="Реплика" required autocomplete="off"><button class="go" id="send">Отправить</button></form>
 <div id="hands"><button id="speak">🎙 Говорить</button> <label><input id="auto" type="checkbox"> Диалог без рук</label></div>
 <small id="fallback">Если микрофон недоступен, используй диктовку японской клавиатуры или открой сайт в Chrome или Edge.</small></div></div>
 <div class="line"><p id="info" role="status"></p><button id="cancel" hidden>Стоп</button></div>`
 const info=$('info'),input=$('phrase'),auto=$('auto'),sound=$('sound'),through=$('thread'),cancel=$('cancel')
 const status=s=>info.textContent=s
 function busy(b){
 input.disabled=$('send').disabled=$('reset').disabled=b
 $('speak').disabled=b
 cancel.hidden=!b
 }
 function silence(){
 voice++
 window.speechSynthesis?.cancel()
 }
 function halt(){
 auto.checked=false
 const r=mic
 mic=null
 r?.abort()
 silence()
 job?.abort()
 if(!job)busy(false)
 status('Остановлено')
 }
 function listen(){
 if(closed||job||mic||!Speech)return
 silence()
 try{
 const r=mic=new Speech()
 r.lang='ja-JP'
 r.continuous=false
 busy(true)
 status('Слушаю…')
 r.onresult=e=>{
 if(mic!==r)return
 mic=null
 busy(false)
 input.value=e.results[0][0].transcript
 if(auto.checked)submit()
 else status('Проверь распознанную фразу и отправь.')
 }
 r.onerror=r.onend=()=>{
 if(mic!==r)return
 mic=null
 busy(false)
 auto.checked=false
 status('Речь не распознана. Проверь разрешение на микрофон или используй диктовку клавиатуры.')
 }
 r.start()
 }catch{halt();status('Микрофон недоступен. Попробуй диктовку клавиатуры.')}
 }
 function play(text,resume=false){
 silence()
 const id=voice
 try{
 const u=new SpeechSynthesisUtterance(text)
 u.lang='ja-JP';u.rate=.88
 const ja=speechSynthesis.getVoices().find(v=>v.lang.startsWith('ja'))
 if(ja)u.voice=ja
 u.onend=()=>{if(id===voice){cancel.hidden=true;if(resume&&auto.checked)listen()}}
 u.onerror=()=>{if(id===voice){halt();status('Установи японский голос в настройках устройства.')}}
 cancel.hidden=false
 speechSynthesis.speak(u)
 }catch{halt();status('Озвучка недоступна на этом устройстве.')}
 }
 function bubble(text,mine=false){
 const el=document.createElement('section')
 el.className=mine?'mine':'yui'
 const p=document.createElement('p')
 p.lang='ja';p.textContent=text
 el.append(p);through.append(el)
 el.scrollIntoView({block:'nearest'})
 return el
 }
 function finish(el,{reply,fix,note}){
 el.firstChild.textContent=reply
 const listenTo=(s,title)=>{
 const b=document.createElement('button')
 b.textContent=title
 b.onclick=()=>{if(!job&&!mic){auto.checked=false;play(s)}}
 el.append(b)
 }
 listenTo(reply,'▶ Юи')
 if(fix||note){
 const p=document.createElement('p')
 p.className='review'
 p.textContent=(fix?'Можно сказать так\n'+fix+'\n':'')+note
 el.append(p)
 if(fix)listenTo(fix,'▶ Исправление')
 }
 }
 function reset(){
 halt()
 history.length=0
 through.replaceChildren()
 input.value=''
 finish(bubble(greeting),{reply:greeting})
 status('Привет! Я Юи. Что ты сегодня делал?')
 }
 async function submit(){
 const text=input.value.trim()
 if(!text||job||mic||closed)return
 silence()
 const c=job=new AbortController()
 const own=bubble(text,true),other=bubble('…')
 input.value=''
 busy(true)
 status('Юи обдумывает ответ…')
 sync()
 try{
 const a=cloud?await remote(text,c.signal):await answer(history,text,c.signal,s=>{if(!c.signal.aborted)other.firstChild.textContent=s})
 if(closed)return
 if(c.signal.aborted||!a.reply)throw Error()
 history.push({role:'user',content:text},{role:'assistant',content:a.reply})
 if(history.length>6)history.splice(0,2)
 finish(other,a)
 status('')
 busy(false)
 $('phrase').scrollIntoView({block:'nearest'})
 if(sound.checked)play(a.reply,true)
 }catch(error){
 if(closed)return
 own.remove();other.remove()
 input.value=text
 auto.checked=false
 busy(false)
 status(c.signal.aborted?'Ответ остановлен.':error.userMessage||'Не удалось ответить. Попробуй короче или начни новую беседу.')
 }finally{job=null}
 }
 async function remote(text,signal){
 const r=await fetch('/api/talk',{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({initData,text,history})})
 if(r.ok)return r.json()
 const messages={400:'Сократи фразу до 500 символов.',401:'Открой приложение заново в Telegram.',402:'Бесплатный кредит недоступен. Можно продолжить в локальном режиме через «Все уроки».',429:'Слишком много запросов. Подожди немного.'}
 throw Object.assign(Error(),{userMessage:messages[r.status]||'Облако временно недоступно. Через «Все уроки» можно выбрать локальный режим.'})
 }
 $('cloud').hidden=!initData
 $('telegramHint').hidden=!!initData
 function begin(){
 $('intro').hidden=true
 $('chat').hidden=false
 $('mode').textContent=cloud?'Облако · Vercel AI Gateway':'На устройстве · Qwen'
 job=null
 reset()
 if(sound.checked)play(greeting)
 }
 $('cloud').onclick=()=>{if(!job&&initData){cloud=true;begin()}}
 $('startTalk').onclick=async()=>{
 if(job)return
 const c=job=new AbortController()
 $('startTalk').disabled=true
 cancel.hidden=false
 $('load').hidden=false
 status('Подготовка модели…')
 try{
 await prepare(n=>{if(!c.signal.aborted){$('load').value=n;status(n>=100?'Запускаю модель…':'Загрузка · '+n+'%')}},c.signal)
 if(closed||c.signal.aborted)throw Error()
 begin()
 }catch{
 if(closed)return
 $('startTalk').disabled=false
 $('load').hidden=true
 status(c.signal.aborted?'Загрузка остановлена.':'Проверь сеть, свободную память и доступ к Hugging Face. Попробуй открыть в Edge или Chrome вне Telegram.')
 }finally{if(job){job=null;cancel.hidden=true}}
 }
 $('hands').hidden=!Speech
 $('speak').onclick=listen
 auto.onchange=()=>{if(auto.checked){sound.checked=true;listen()}else halt()}
 sound.onchange=()=>{if(!sound.checked){auto.checked=false;silence();if(!job&&!mic)cancel.hidden=true}}
 $('reset').onclick=reset
 $('chat').querySelector('form').onsubmit=e=>{e.preventDefault();submit()}
 cancel.onclick=halt
 const pause=()=>{if(document.hidden&&(mic||auto.checked))halt()}
 document.addEventListener('visibilitychange',pause)
 return ()=>{closed=true;halt();document.removeEventListener('visibilitychange',pause)}
}
