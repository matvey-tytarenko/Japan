import {env,telegram} from './lib/core.js'
try{
 const url=new URL(env('APP_URL'))
 if(url.protocol!=='https:'||url.origin!==env('APP_URL')||!/^[-a-zA-Z0-9_]{32,256}$/.test(env('WEBHOOK_SECRET')))throw Error()
 await telegram('setMyCommands',{commands:['start','on','off'].map((command,i)=>({command,description:['Практика и прогресс','Включить напоминания','Отключить напоминания'][i]}))})
 await telegram('setChatMenuButton',{menu_button:{type:'web_app',text:'Практика',web_app:{url:url.origin}}})
 const hook=url.origin+'/api/webhook'
 await telegram('setWebhook',{url:hook,secret_token:env('WEBHOOK_SECRET'),allowed_updates:['message']})
 if((await telegram('getWebhookInfo',{})).url!==hook)throw Error()
 console.log('Готово',hook)
}catch{console.error('Проверьте .env, сеть и права бота');process.exitCode=1}
