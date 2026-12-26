endpoint='/admin/api'
const route=path.split('/')[2]||'agenda',boss='Administrador',labels={agenda:'Agenda',site:'Editar site',servicos:'Serviços',barbeiros:'Barbeiros',unidades:'Unidades',galeria:'Galeria',clientes:'Clientes',relatorios:'Relatórios',configuracoes:'Configurações'}
let all,logged,audio,from=today,to=today,b='',u='',query='',person='',read=0
const tag=(t,v)=>'<option value="'+e(v)+'">'+e(t)+'</option>'
const select=(id,t,rows,val='')=>'<label>'+e(t)+'<select id="'+id+'">'+rows.map(([v,s])=>'<option value="'+e(v)+'" '+(val===v?'selected':'')+'>'+e(s)+'</option>').join('')+'</select></label>'
const field=(id,t,val='',type='text',p='')=>'<label>'+e(t)+'<input id="'+id+'" type="'+type+'" value="'+e(val)+'" '+p+'></label>',num=(id,t,val,min=0,max=999)=>field(id,t,val,'number','required min="'+min+'" max="'+max+'"'),on=(id,t,x)=>'<label><input type="checkbox" id="'+id+'" '+(x?'checked':'')+'> '+t+'</label>'
const val=id=>$(id).value.trim(),digit=id=>+val(id),barbers=()=>names().map(n=>[n,who(n)]),units=()=>data.units.map(v=>[v.id,v.name]),button=(id,t)=>'<button type="button" id="'+id+'">'+t+'</button>'
const target=()=>select('person','Profissional',barbers(),person),listen=()=>{$('person').onchange=()=>{person=val('person');render()}}
const title=(t,id='')=>'<div class="spread"><h2>'+e(t)+'</h2>'+(id?button(id,'+ Adicionar'):'')+'</div>'
const stats=rows=>'<div class="stats">'+rows.map(([k,v])=>'<div><small>'+e(k)+'</small><strong>'+e(v)+'</strong></div>').join('')+'</div>'
const weekdays=v=>v.week||days.map((_,i)=>v.off?.includes(i)?[]:v.hours||[480,1140,1140,1140])
function weekly(v){
 return '<details><summary>Horários por dia e folgas</summary><p>Sem pausa, informe o mesmo horário nos dois campos de pausa.</p>'+weekdays(v).map((h,i)=>'<div class="rule">'+on('day'+i,days[i],h.length)+'<div class="row">'+['Abre','Pausa','Retorno','Fecha'].map((t,k)=>field('w'+i+k,t,clock(h[k]??[480,1140,1140,1140][k]),'time')).join('')+'</div></div>').join('')+'</details>'
}
const mins=x=>{let [h,m]=x.split(':').map(Number);return h*60+m},week=()=>days.map((_,i)=>$('day'+i).checked?[0,1,2,3].map(k=>mins(val('w'+i+k))):[])
function form(t,s,fn){
 popup('<h2>'+e(t)+'</h2><form id="edit">'+s+'<button class="primary">Salvar</button><p id="err" role="alert"></p></form>')
 $('edit').onsubmit=async ev=>{ev.preventDefault();let bt=ev.target.querySelector('.primary');bt.disabled=true;try{await fn();modal.close();await refresh();render();toast('Alterações salvas.')}catch(x){$('err').textContent=x.message;bt.disabled=false}}
}
async function write(op,item,id,extra={}){const x=await api(op,{item,id,rev:data.rev,barber:person,...extra});if(x.rev)data.rev=x.rev;return x}
async function compress(file){
 if(!file||file.size>16000000||!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('Use JPG, PNG ou WebP de até 16 MB.')
 let img=await createImageBitmap(file),c=document.createElement('canvas'),s=Math.min(1,896/Math.max(img.width,img.height));c.width=img.width*s;c.height=img.height*s;c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close()
 for(let q of [.84,.68,.48,.3,.18]){let p=c.toDataURL('image/jpeg',q);if(p.length<190000)return p}throw Error('Tente uma foto menor.')
}
async function upload(f){return (await api('media',{photo:await compress(f)})).src}
const photoInput=(id='file',multi='')=>field(id,'Foto · JPG, PNG ou WebP','','file','accept="image/jpeg,image/png,image/webp" '+multi)
const getSrc=async v=>$('file').files.length?upload($('file').files[0]):$('clear').checked?'':v.src||''
const txt=(obj,fields)=>Object.entries(fields).map(([k,t])=>field('f'+k,t,obj[k]||'')).join('')
const readFields=fields=>Object.fromEntries(Object.keys(fields).map(k=>[k,val('f'+k)]))
function editCatalog(type,v={}){
 const id=v.id,member=type==='member',service=type==='service',fields=member?{name:'Nome',specialty:'Especialidade',bio:'Bio · até 25 palavras',instagram:'Instagram sem @',email:'E-mail de acesso'}:service?{name:'Serviço',desc:'Descrição'}:{name:'Unidade',city:'Cidade',district:'Bairro',address:'Endereço completo',reference:'Referência',phone:'Telefone com DDD',whats:'WhatsApp com DDD',map:'Google Maps · link'}
 const more=member?select('branch','Unidade',units(),v.unit)+num('years','Anos de casa',v.years||0)+field('password','Nova senha · mínimo 12 caracteres','','password','autocomplete="new-password" minlength="12" '+(!id?'required':'')):service?field('price','Preço em reais',v.price??'','number','step="0.01" min="0" required')+num('duration','Duração em minutos',v.duration||30,5,360):''
 form(id?'Editar':'Novo cadastro',txt(v,fields)+more+num('order','Ordem',v.order||0)+on('enabled','Ativo',v.active??true)+photoInput()+on('clear','Remover foto',false)+(service?'':weekly(id?v:{week:data.base})),async()=>{
 let item={...readFields(fields),active:$('enabled').checked,order:digit('order')}
 if(!member)item.src=await getSrc(v)
 if(!service)item.week=week()
 if(member)Object.assign(item,{unit:val('branch'),years:digit('years')})
 if(service)Object.assign(item,{duration:digit('duration'),price:digit('price')})
 if(type==='unit')for(let k of ['phone','whats'])item[k]=item[k].replace(/\D/g,'')
 let img=member&&$('file').files[0]?await compress($('file').files[0]):''
 let x=await write(type,item,id)
 if(member){
 if(val('password'))await api('password',{role:x.id,password:val('password')})
 if(img||$('clear').checked)await api('photo',{barber:x.id,pos:0,photo:img})
 }
 })
}
function catalog(type){
 const service=type==='service',member=type==='member'
 let list=(service?data.by[person].services:member?names().map(n=>({...data.by[n],id:n})):data.units).slice().sort(order)
 $('view').innerHTML=(service?target():'')+title(labels[route],'new')+'<p>Desativar retira o item da agenda pública e mantém o histórico.</p>'+list.map((v,i)=>'<div class="panel spread"><div>'+((member?data.photos[v.id]:v.src)?photo(member?data.photos[v.id]:v.src,v.name):'')+'<h3>'+e(v.name)+'</h3>'+e(service?fmt(v.price)+' · '+v.duration+' min':member?unit(v.unit).name:v.address)+'<br><small>'+(v.active?'Ativo':'Inativo')+' · Ordem '+(v.order||0)+'</small></div><div><button data-edit="'+i+'">Editar</button><button data-toggle="'+i+'">'+(v.active?'Desativar':'Reativar')+'</button></div></div>').join('')
 if(service)listen()
 click('new',()=>editCatalog(type))
 bind('[data-edit]',x=>editCatalog(type,list[x.dataset.edit]))
 bind('[data-toggle]',async x=>{let v=list[x.dataset.toggle];if(!confirm('Alterar disponibilidade de '+v.name+'?'))return;await write(type,{...v,week:weekdays(v),years:v.years||0,order:v.order||0,active:!v.active},v.id);await refresh();render()})
}
function gallery(){
 let list=data.gallery.slice().sort(order)
 $('view').innerHTML=title('Galeria','new')+'<div class="grid">'+list.map((g,i)=>'<article class="panel">'+photo(g.src,g.caption)+'<p>'+e(g.cat)+' · '+e(g.caption)+'</p><button data-img="'+i+'">Editar</button><button data-del="'+i+'">Remover</button></article>').join('')+'</div>'
 function edit(g={}){form('Galeria',(g.id?'':photoInput('file','multiple required'))+select('cat','Categoria',['Cortes','Barbas','Ambiente'].map(c=>[c,c]),g.cat)+field('caption','Legenda',g.caption)+num('order','Ordem',g.order||0),async()=>{let i=0;for(let f of g.id?[null]:$('file').files)await write('gallery6',{src:g.src||await upload(f),cat:val('cat'),caption:val('caption'),order:digit('order')+i++},g.id)})}
 click('new',()=>edit());bind('[data-img]',x=>edit(list[x.dataset.img]));bind('[data-del]',async x=>{if(confirm('Retirar da galeria?')){await write('gallery6',{},list[x.dataset.del].id,{remove:true});await refresh();render()}})
}
function settings(){
 let p=data.by[person],fields={payments:'Pagamentos',email:'E-mail do administrador',contact:'Contato de privacidade',social:'Instagram',greeting:'Mensagem de WhatsApp'}
 $('view').innerHTML=(all?target()+button('rules','Regras e contato'):'')+button('pw','Alterar minha senha')+'<section class="panel"><h3>Bloqueios · '+e(who(person))+'</h3>'+button('add','+ Bloquear horário')+p.blocks.map((x,i)=>'<p>'+day(x.date)+' · '+clock(x.from)+' – '+clock(x.to)+' <button data-rm="'+i+'">Remover</button></p>').join('')+'</section>'
 if(all)listen()
 click('rules',()=>form('Regras da agenda',num('gap','Intervalo em minutos',data.gap,0,120)+num('min','Antecedência em minutos',data.min,0,1440)+num('max','Dias futuros',data.max,1,60)+num('deadline','Cancelamento em minutos',data.deadline,0,10080)+field('holidays','Feriados · AAAA-MM-DD separados por vírgula',data.holidays.join(', '))+txt(data,fields)+'<p>Expediente padrão para novos cadastros</p>'+weekly({week:data.base})+photoInput('hero')+'Foto principal'+photoInput('story')+'Foto institucional<br>',async()=>write('settings',{...readFields(fields),hero:$('hero').files.length?await upload($('hero').files[0]):data.hero,story:$('story').files.length?await upload($('story').files[0]):data.story,gap:digit('gap'),max:digit('max'),min:digit('min'),deadline:digit('deadline'),base:week(),holidays:val('holidays').split(',').map(x=>x.trim()).filter(Boolean)},boss)))
 click('pw',()=>form('Minha senha',field('pass','Nova senha','','password','required minlength="12"'),async()=>{await api('password',{role:logged,password:val('pass')});location.assign('/admin/login')}))
 click('add',()=>form('Bloquear',field('d','Data',today,'date')+field('a','Início','08:00','time')+field('z','Fim','19:00','time'),()=>write('block',{},null,{rev:data.rev,barber:person,date:val('d'),start:mins(val('a')),end:mins(val('z'))})))
 bind('[data-rm]',async x=>{let v=p.blocks[x.dataset.rm];if(confirm('Remover bloqueio?')){await write('block',{},null,{rev:data.rev,barber:person,date:v.date,start:v.from,end:v.to,remove:true});await refresh();render()}})
}
function schedule(){
 let reports=route==='relatorios',clients=route==='clientes'
 $('view').innerHTML='<div class="row">'+(clients?'':field('from','De',from,'date')+field('to','Até',to,'date'))+(all?select('u','Unidade',[['','Todas'],...units()],u)+select('b','Barbeiro',[['','Todos'],...barbers()],b):'')+field('search','Buscar cliente',query)+'</div>'+(clients?'':button('today','Hoje')+button('week','7 dias'))+(reports?button('csv','Exportar CSV'):all&&!clients?button('add','+ Agendar'):'')+'<div id="results"></div>'
 function filter(){if(!clients){from=val('from');to=val('to')}if(all){u=val('u');b=val('b')}query=val('search');results()}
 for(let id of ['from','to','u','b','search'])if($(id))$(id).oninput=filter
 click('today',()=>{from=to=today;schedule()});click('week',()=>{to=dayPlus(from,6);schedule()})
 click('add',()=>manual());results()
}
function results(){
 let list=data.records.filter(r=>(route==='clientes'||r.date>=from&&r.date<=to)&&(!b||r.barber===b)&&(!u||r.unit===u)&&(r.name+' '+r.phone).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>stamp(a.date,a.start)-stamp(b.date,b.start))
 let done=list.filter(r=>r.status==='Concluído'),miss=list.filter(r=>r.status==='Falta').length,total=done.reduce((a,r)=>a+r.price,0)
 let out=stats([['Reservas',list.length],['Concluídos',done.length],['Faltas',miss],['Receita',fmt(total)]])
 if(route==='clientes'){
 let grouped=new Map()
 for(let x of list){if(!grouped.has(x.phone))grouped.set(x.phone,[]);grouped.get(x.phone).push(x)}
 out+=Array.from(grouped,([phone,rows])=>'<details><summary>'+e(rows.at(-1).name)+' · '+phone+' · '+rows.filter(x=>x.status==='Falta').length+' faltas</summary>'+rows.map(x=>'<p>'+day(x.date)+' · '+e(x.service)+' · '+x.status+'</p>').join('')+'</details>').join('')
 out+='<h2>Mensagens recebidas</h2>'+data.messages.map(x=>'<p>'+e(x.name)+' · '+e(x.phone)+' · '+e(x.message)+'</p>').join('')
 }else if(route==='relatorios'){
 let rank=new Map(),first=new Map()
 for(let r of done)rank.set(r.service,(rank.get(r.service)||0)+1)
 for(let r of data.records)if(!first.has(r.phone)||r.date<first.get(r.phone))first.set(r.phone,r.date)
 let minutes=0
 if(from&&to&&dayPlus(from,366)>=to)for(let date=from;date<=to;date=dayPlus(date,1))for(let n of names().filter(x=>(!b||x===b)&&(!u||data.by[x].unit===u)))for(let [a,z] of intervals(data,n,date))minutes+=z-a
 out+=stats([['Taxa de faltas',(100*miss/Math.max(1,done.length+miss)).toFixed(1)+'%'],['Ocupação estimada',minutes?(100*list.filter(x=>['Confirmado','Concluído'].includes(x.status)).reduce((a,x)=>a+x.duration,0)/minutes).toFixed(1)+'%':'—'],['Novos no período',new Set(list.filter(x=>first.get(x.phone)>=from).map(x=>x.phone)).size]])+'<h3>Serviços concluídos</h3>'+[...rank].sort((a,b)=>b[1]-a[1]).map(([s,k])=>'<p>'+e(s)+' · '+k+'</p>').join('')
 out+='<h3>Atividade de hoje</h3>'+data.events.map(x=>'<p>'+e(({view_splash:'Aberturas',view_home:'Visitas à página inicial',begin_booking:'Agendamentos iniciados',select_unidade:'Seleções de unidade',select_service:'Seleções de serviço',select_barber:'Seleções de profissional',select_datetime:'Seleções de horário',complete_booking:'Reservas finalizadas',cancel_booking:'Cancelamentos',click_whatsapp:'Cliques no WhatsApp',click_phone:'Cliques no telefone'})[x.action])+' · '+x.n+'</p>').join('')
 click('csv',()=>{let rows=[['Data','Início','Unidade','Profissional','Serviço','Situação','Receita'],...list.map(r=>[day(r.date),clock(r.start),unit(r.unit).name,who(r.barber),r.service,r.status,(r.status==='Concluído'?r.price:0).toFixed(2).replace('.',',')])],a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\r\n')],{type:'text/csv'}));a.download='SR-'+from+'.csv';a.click()})
 }else out+=list.map((r,i)=>'<article class="panel"><small>'+day(r.date)+' · '+e(unit(r.unit).name)+' · '+e(who(r.barber))+'</small><h3>'+clock(r.start)+' · '+e(r.name)+'</h3><a class="accent" href="'+wa(r.phone)+'">'+e(r.phone)+' ↗</a><p>'+e(r.service)+' · '+fmt(r.price)+' · '+r.status+'<br>'+e(r.note)+'</p>'+(r.status==='Confirmado'?['Concluído','Falta',...(all?['Remarcar','Cancelado']:[])].map(t=>'<button data-id="'+i+'">'+t+'</button>').join(''):'')+'</article>').join('')
 $('results').innerHTML=out+(list.length?'':'<p>Nenhum agendamento encontrado.</p>')
 bind('[data-id]',async x=>{let r=list[+x.dataset.id],status=x.textContent;if(status==='Remarcar')return manual(r);if(confirm('Marcar como '+status+'?')){await api('status',{status,id:r.id,oldStart:r.start,oldDate:r.date});await refresh();results()}})
}
function manual(r){
 form(r?'Remarcar':'Novo agendamento',(r?'':select('prof','Barbeiro',barbers().filter(([n])=>data.by[n].active&&unit(data.by[n].unit).active))+select('service','Serviço',[])+field('clientName','Nome','','text','required')+field('tel','WhatsApp com DDD','','tel','required'))+field('date','Data',r?.date||today,'date')+select('time','Horário',[]),async()=>{
 let n=r?.barber||val('prof'),args={date:val('date'),start:digit('time'),barber:n,unit:data.by[n].unit}
 if(!val('time'))throw Error('Escolha um horário.')
 return r?api('move',{...args,id:r.id,oldStart:r.start,oldDate:r.date}):api('book',{...args,items:[data.by[n].services[digit('service')]],name:val('clientName'),phone:val('tel').replace(/\D/g,''),note:''})
 })
 function slots(){let n=r?.barber||val('prof'),len=r?.duration||data.by[n]?.services[digit('service')]?.duration;$('time').innerHTML=grid(data,n,val('date'),len,data.busy,r).filter(x=>x.free).map(x=>tag(clock(x.m),x.m)).join('')}
 if(!r){$('prof').onchange=()=>{$('service').innerHTML=(data.by[val('prof')]?.services||[]).map((s,i)=>s.active?tag(s.name,i):'').join('');slots()};$('service').onchange=slots;$('prof').onchange()}
 $('date').onchange=slots;slots()
}
app.innerHTML='<main class="staff"><div class="spread">'+logo+'<div><button id="alerts">Avisos</button> <button id="sound">Ativar som</button> <button id="notify">Ativar push</button> <button id="install" hidden>Instalar</button> <button id="exit">Sair</button></div></div><nav id="tabs"></nav><h1 id="title">Carregando…</h1><div id="view"></div></main>'
let installEvent
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;$('install').hidden=false})
$('install').onclick=()=>installEvent?.prompt()
const reg='serviceWorker' in navigator?navigator.serviceWorker.register('/sw.js').catch(()=>null):Promise.resolve(null)
$('notify').onclick=safe(async()=>{
 if(!data.key||!window.Notification||!window.PushManager||!navigator.serviceWorker)throw Error('Instale na tela de início e abra o app em um navegador compatível.')
 if(await Notification.requestPermission()!=='granted'||!await reg)throw Error('Permita notificações nas configurações do aparelho.')
 let manager=(await navigator.serviceWorker.ready).pushManager
 let sub=await manager.getSubscription()||await manager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(data.key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))})
 await api('subscribe',{endpoint:sub.endpoint});toast('Push cadastrado por 30 dias. Reative para renovar.')
})
function chime(){if(!audio)return;let o=audio.createOscillator(),g=audio.createGain();o.frequency.value=780;g.gain.value=.1;g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.45);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.5)}
$('sound').onclick=safe(async()=>{if(audio){await audio.close();audio=null}else{audio=new AudioContext();await audio.resume();chime()}$('sound').textContent=audio?'Silenciar':'Ativar som'})
function render(){
 if(route==='site'&&all){
 const fields={headline:'Título principal',tagline:'Apresentação',controller:'Responsável pelos dados',contact:'Contato de privacidade'}
 $('view').innerHTML='<section class="panel"><h2>Site da barbearia</h2><p>Edite a apresentação e identifique quem atende aos pedidos de privacidade.</p>'+button('changeSite','Editar conteúdo')+'<p><a class="link" href="/home" target="_blank" rel="noopener">Ver página inicial ↗</a></p></section><div class="srLinks">'+['servicos','barbeiros','unidades','galeria','configuracoes'].map(k=>'<a class="panel" href="/admin/'+k+'">'+labels[k]+' ↗</a>').join('')+'</div>'
 click('changeSite',()=>form('Conteúdo e privacidade',txt(data,fields),()=>write('site',readFields(fields))))
 }else if(route==='barbeiros')catalog('member');else if(route==='servicos')catalog('service');else if(route==='unidades')catalog('unit');else if(route==='galeria')gallery();else if(route==='configuracoes')settings();else schedule()
}
async function refresh(){
 let d=await api('state'),first=!data,old=data?.notices[0]?.seq||0
 if(!first&&data.rev!==d.rev){toast('Configuração atualizada. Recarregue a página.');return}
 data=d;logged=d.role;all=logged===boss
 if(first){
 person=names()[0];read=Number(localStorage['readSR'+logged]||0)
 $('title').textContent=labels[route]+' · '+who(logged)
 $('tabs').innerHTML=Object.entries(labels).filter(([k])=>all||['agenda','configuracoes'].includes(k)).map(([k,t])=>'<a class="'+(k===route?'active':'')+'" href="/admin/'+k+'">'+t+'</a>').join('')
 render()
 }else if($('results'))results()
 $('alerts').textContent='Avisos ('+d.notices.filter(v=>v.seq>read).length+')'
 if(!first&&d.notices[0]?.seq>old){chime();toast(d.notices[0].kind+' · '+who(d.notices[0].barber))}
}
click('alerts',()=>{popup('<h2>Avisos</h2>'+data.notices.map(v=>'<p>'+e(v.kind)+' · '+e(who(v.barber))+' · '+day(v.day)+' às '+clock(v.minute)+'</p>').join(''));localStorage['readSR'+logged]=read=data.notices[0]?.seq||0;$('alerts').textContent='Avisos (0)'})
click('exit',async()=>{let sub=await (await reg)?.pushManager?.getSubscription();await api('logout',{endpoint:sub?.endpoint});location.assign('/admin/login')})
refresh().catch(failure);setInterval(()=>refresh().catch(x=>toast(x.message)),5000)
