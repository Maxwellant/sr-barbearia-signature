import {mock} from './db.mjs'
import w from './dist/server/index.js'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const env={DB:mock(),SR_PREVIOUS:JSON.stringify(Object.fromEntries(['Administrador','Liu','Emerson','João'].map(n=>[n,createHash('sha256').update('local').digest('hex')])))}
async function req(path,p,cookie=''){return w.fetch(new Request('https://sr.test'+path,{method:p?'POST':'GET',headers:{'Content-Type':'application/json',cookie},body:p?JSON.stringify({owner:'a'.repeat(40),...p}):undefined}),env,{waitUntil(){}})}
async function send(op,args={},cookie='',status=200){
 const r=await req(cookie?'/admin/api':'/agenda-data',{op,...args},cookie),x=await r.json()
 assert.equal(r.status,status,op+' '+x.error)
 return x
}
let d=await send('state')
assert.equal(d.units.length,1)
let login=async role=>(await req('/admin/api',{op:'login',role,password:'local'})).headers.get('set-cookie')?.split(';')[0]
let boss=await login('Administrador'),liu=await login('Liu');assert(boss&&liu)
assert.equal((await req('/admin')).status,302)
assert.equal((await req('/admin/servicos',null,liu)).status,403)
assert.equal((await req('/admin',null,boss)).status,200)
let date=new Date(Date.now()+3*86400000).toISOString().slice(0,10)
let booking={unit:'sr',date,barber:'João',items:[d.by['João'].services[0]],start:480,name:'Cliente teste',phone:'81999999999',agree:true,note:''}
let results=await Promise.all([1,2].map(()=>req('/agenda-data',{op:'book',...booking})))
assert.deepEqual(results.map(r=>r.status).sort(),[200,400])
await send('book',{...booking,start:510},'',400)
await send('book',{...booking,start:540,unit:'u0'},'',400)
let r=(await send('state')).records[0]
let auth={id:r.id,oldDate:date,oldStart:480}
await send('status',{...auth,status:'Falta'},liu,400)
await send('move',{...auth,date,unit:'sr',barber:'João',start:540})
await send('book',booking)
await send('status',{...auth,oldStart:540,status:'Cancelado'})
await send('book',{...booking,start:540})
assert.equal((await send('state',{},liu)).records.length,0)
let item={...booking.items[0],price:79,order:1}
let args={item,barber:'João',rev:0,id:item.id}
await send('service',args,liu,400)
await send('service',args,boss)
assert.equal((await send('state')).records[0].price,30)
console.log('OK sessões, permissões, reservas simultâneas, grade horária, unidades, remarcação, cancelamento, preços')
const week=Array(7).fill([480,1140,1140,1140])
let rev=1
async function edit(op,item,extra={}){let x=await send(op,{rev,item,...extra},boss);rev=x.rev;return x.id}
for(let i of [0,1]){
 await edit('unit',{name:'Exemplo '+i,active:true,address:'Rua Teste',city:'Teste',whats:'81900000000',week,order:i},{id:'u'+i})
 for(let k=0;k<3;k++){
 const id=await edit('member',{name:'Exemplo '+i+k,unit:'u'+i,week,order:k,years:1,active:true,email:'teste'+i+k+'@example.org'})
 await edit('service',{...item,name:'Serviço '+k},{barber:id})
 }
}
let id=await edit('service',{...item,name:'Serviço extra'},{barber:'Emerson'})
await edit('service',{...item,name:'Serviço extra',active:false},{barber:'Emerson',id})
let state=await send('state')
assert.equal(state.units.length,3);assert.equal(Object.keys(state.by).length,9)
await send('book',{...booking,barber:'Liu',unit:'u0'},'',400)
await send('block',{barber:'Liu',date,start:480,end:600,rev},liu);rev++
await send('book',{...booking,barber:'Liu'},'',400)
await edit('settings',{base:week,holidays:[date],gap:10,min:60,max:60,deadline:240,hero:state.hero,story:state.story},{id:'Administrador'})
await send('book',{...booking,barber:'Emerson'},'',400)
await send('status',{id:r.id,oldDate:date,oldStart:540,status:'Falta'},liu,400)
for(let p of ['/','/home','/agendar','/equipe','/servicos','/contato','/unidades','/galeria','/minha-agenda','/politica-de-privacidade']){
 const result=await req(p),text=await result.text();assert.equal(result.status,200);assert(!text.includes('/admin'));if(p==='/unidades')assert(text.includes('HairSalon'))
}
for(let p of ['agenda','barbeiros','servicos','galeria','unidades','clientes','relatorios','configuracoes']){
 assert.equal((await req('/admin/'+p,null,boss)).status,200)
 assert.equal((await req('/admin/'+p,null,liu)).status,['agenda','configuracoes'].includes(p)?200:403)
}
console.log('OK 3 unidades, 9 profissionais, bloqueios, feriados, serviços, páginas públicas e privadas')
import sharp from 'sharp'
let jpg='data:image/jpeg;base64,'+(await sharp('assets/corte.webp').resize(220,220).jpeg().toBuffer()).toString('base64')
let {src}=await send('media',{photo:jpg},boss)
for(let k=0;k<10;k++)await edit('gallery6',{caption:'Local '+k,cat:'Cortes',src,order:k})
assert.equal((await send('state')).gallery.length,12)
await edit('gallery6',{}, {remove:true,id:(await send('state')).gallery.at(-1).id})
for(let i=0;i<7;i++)await send('book',{...booking,date:new Date(Date.now()+(i+5)*86400000).toISOString().slice(0,10),barber:'Emerson'})
assert.equal((await send('state',{},boss)).records.length,10)
assert.equal(env.DB.db.prepare('SELECT count(*) AS n FROM notificacoes').get().n,10)
await send('event',{action:'begin_booking'})
await send('contact',{name:'Teste',phone:'81900000000',message:'Teste',agree:true})
assert.equal((await send('state',{},boss)).messages.length,1)
assert.equal((await send('state')).messages.length,0)
await send('lookup',{code:r.id.replaceAll('-','').slice(0,12),phone:'81988888888'},'',400)
console.log('OK fotos, 12 itens de galeria, 10 reservas, lembretes, contato e privacidade')
const current=await send('state',{},boss)
const change={rev:current.rev,item:{headline:'Sua hora',tagline:'SR',contact:'Canal da unidade',controller:'SR Barbearia'}}
await send('site',change,liu,400)
await send('site',change,boss)
assert.equal((await send('state')).headline,'Sua hora')
assert.equal((await req('/admin/site')).status,302)
assert.equal((await req('/admin/site',null,liu)).status,403)
assert.equal((await req('/admin/site',null,boss)).status,200)
assert.equal((await send('state',{owner:'b'.repeat(40)})).records.length,0)
console.log('OK edição exclusiva do administrador e isolamento entre navegadores')
