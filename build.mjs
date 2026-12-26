import {mkdirSync} from 'node:fs'
mkdirSync('dist/server',{recursive:true})
import {readFileSync as read,writeFileSync as write,readdirSync} from 'node:fs'
const get=f=>read(f,'utf8'),assets=Object.fromEntries(readdirSync('assets').map(n=>[n,read('assets/'+n).toString('base64')]))
const manifest=JSON.stringify({name:'SR Barbearia',short_name:'SR',start_url:'/home',display:'standalone',background_color:'#0A0A0A',theme_color:'#0A0A0A',icons:[192,512].map(n=>({src:'/icon'+n+'.png',type:'image/png',sizes:n+'x'+n}))})
const obj={loginJS:get('login.js'),assets,sw:get('sw.js'),manifest,icon:read('icon.png').toString('base64'),small:read('icon192.png').toString('base64'),css:get('style.css'),common:get('shared.js')+get('common.js'),client:get('client.js'),panel:get('panel.js'),shell:get('shell.html')}
write('dist/server/index.js',Object.entries(obj).map(([k,v])=>'const '+k+'='+JSON.stringify(v)+'\n').join('')+get('shared.js')+get('worker.js'))
