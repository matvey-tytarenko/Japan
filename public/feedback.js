// Conservative patterns for short standalone sentences, including ASR without punctuation.
export function correction(text){
 const plain=text.trim().replace(/[。.!！]$/,'')
 if(/[。？！?!「」]/.test(plain))return
 const rules=[
 [/^(昨日|きのう|先週|去年)(?!.*(?:明日|今日|から|まで|予定|と思|と言|ので|けど|ています))(.+?)ます$/,'$1$2ました','Для завершённого действия в прошлом замени ます на ました.'],
 [/^(昨日|きのう|先週|去年)(.+?)ません$/,'$1$2ませんでした','Отрицание в прошедшем времени заканчивается на ませんでした.'],
 [/^(.*?)(?:を)(好き|大好き|嫌い)です$/,'$1が$2です','В простой фразе о предпочтениях предмет обычно отмечают частицей が.'],
 [/^(.*?)(学校|会社|駅|日本|東京|京都|家)を(行き|行く|帰り|来ま)(.*)$/,'$1$2に$3$4','Место назначения перед глаголом движения обозначают に или へ.'],
 [/^(.*?)(美味しい|おいしい|楽しい|高い|寒い|暑い|面白い)でした$/,(_,a,b)=>a+b.slice(0,-1)+'かったです','У прилагательного на い прошедшая форма заканчивается на かったです.'],
 [/^(.*?)(猫|犬|友達|先生|子供|人)があり(ます|ました)$/,'$1$2がい$3','Для людей и животных обычно используют います.'],
 [/^(.*?)(本|机|椅子|車|ペン)がい(ます|ました)$/,'$1$2があり$3','Для неодушевлённых предметов используют あります.'],
 [/^(.*?)ですます$/,'$1です','Не нужно ставить です и ます подряд.']
 ]
 for(const [pattern,repl,note] of rules)if(pattern.test(plain))return {fix:plain.replace(pattern,repl)+'。',note}
}
const clean=s=>s.replace(/[\s。、？！?!.,]/g,'')
export function parse(raw,text){
 const [reply='',candidate='']=raw.trim().split(/\n+/).map(s=>s.trim())
 const rule=correction(text)
 if(rule)return {reply,...rule}
 const a=clean(text),b=clean(candidate)
 const plausible=/[ぁ-んァ-ヶ一-龠]/.test(b)&&a!==b&&b!==clean(reply)&&!/[?？]/.test(candidate)&&
 b.length<=a.length+6&&[...a].filter(c=>b.includes(c)).length>=a.length*.65
 return plausible?{reply,fix:candidate,note:'Вариант от Юи. Сравни форму слов и частицы с твоей фразой.'}:{reply,fix:'',note:'Явных ошибок не нашлось. Проверка может быть неполной.'}
}
