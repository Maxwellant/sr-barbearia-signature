const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const links={'servicos':'Serviços','equipe':'Equipe','unidades':'Unidades','galeria':'Galeria','contato':'Contato','minha-agenda':'Minha agenda'}
const link=(p,t,cls='btn')=>'<a class="'+cls+'" href="'+e(p)+'">'+e(t)+'</a>',bookLink=(q='',t='Agendar horário')=>link('/agendar'+q,t)
const nav=Object.entries(links).map(([k,t],i)=>'<a style="animation-delay:'+i*60+'ms" href="/'+k+'">'+t+'</a>').join('')
const label=t=>'<div class="label">'+e(t)+'</div>',head=(a,b)=>label('SR Barbearia · desde 2017')+'<h1>'+a+' <em>'+b+'</em></h1>'
const phone=n=>n?.replace(/^(?:55)?(\d\d)(\d{4,5})(\d{4})$/,'($1) $2-$3')
const go=p=>location.replace(p)
function track(action){fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({owner:'0'.repeat(40),op:'event',action}),keepalive:true}).catch(()=>{})}
document.addEventListener('click',ev=>{const x=ev.target.closest('a,button');if(!x)return
 const a=x.href||''
 if(x.id==='whats'||a.startsWith('https://wa.me/'))track('click_whatsapp')
 if(a.startsWith('tel:'))track('click_phone')
 for(const [attr,event] of Object.entries({u:'select_unidade',s:'select_service',n:'select_barber',m:'select_datetime'}))if(x.hasAttribute('data-'+attr))track(event)
})
async function boot(){
 if(path==='/'){
 if(reduced||sessionStorage.srIntro)return go('/home')
 sessionStorage.srIntro='1';track('view_splash')
 app.innerHTML='<div class="splash">'+logo+'<div><small>SR BARBEARIA · DESDE 2017</small><h1>O corte é o detalhe.</h1><p>O resto é o seu tempo.</p></div><aside>01 / 04</aside><a id="skip" href="/home">Pular ↗</a></div>'
 setTimeout(()=>go('/home'),3000);return
 }
 data=await api('state');data.units.sort(order);data.gallery.sort(order)
 const u=data.units,first=u[0]||{},home=path==='/home',contacts=u.filter(v=>v.whats)
 document.body.classList.toggle('cover',home)
 app.innerHTML='<header id="header"><div class="wrap spread"><a href="/home">'+logo+'</a><nav id="nav">'+nav+'</nav>'+bookLink()+'<button id="menu" aria-expanded="false" aria-label="Menu" aria-controls="nav">☰</button></div></header><div id="heroRoot"></div><main id="body"></main><footer><div class="spread">'+logo+link('/politica-de-privacidade','Política de privacidade')+'</div><div class="row">'+nav+'</div>'+u.map(v=>'<p>'+e(v.name)+' · '+e(v.address)+' '+(v.phone?link('tel:+55'+v.phone,phone(v.phone),'link'):'')+'</p>').join('')+'</footer>'+(contacts.length&&!['/agendar','/minha-agenda'].includes(path)?'<button id="whats" class="floating" aria-label="WhatsApp">WhatsApp ↗</button>':'')
 const body=$('body')
 click('menu',()=>{let open=$('header').classList.toggle('open');$('menu').setAttribute('aria-expanded',open);$('menu').textContent=open?'×':'☰';if(open)$('nav').firstElementChild.focus()})
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&$('header').classList.contains('open')){$('menu').click();$('menu').focus()}})
 click('whats',()=>contacts.length===1?location.assign(wa(contacts[0].whats,data.greeting)):popup(contacts.map(v=>link(wa(v.whats,data.greeting),v.name)).join(' ')))
 const servicesList=(limit=1000)=>services(names()).slice(0,limit).map((s,i)=>'<article class="service"><small>'+String(i+1).padStart(2,'0')+' /</small><div class="info"><h3>'+e(s.name)+'</h3><p>'+e(s.desc)+'</p><small>'+s.duration+' min</small></div><span class="dur">'+s.duration+' min</span><strong>'+fmt(s.price)+'</strong>'+link('/agendar?servico='+encodeURIComponent(s.id),'Agendar','link')+'</article>').join('')||'<p>Nenhum serviço disponível no momento.</p>'
 const person=n=>{const b=data.by[n];return '<article class="two story">'+photo(data.photos[n],b.name)+'<div>'+label(unit(b.unit).name)+'<h2>'+e(b.name)+'</h2><p>'+e(b.specialty||'Barbeiro')+(b.years?' · '+b.years+' anos de casa':'')+'</p><p>'+e(b.bio)+'</p>'+(b.instagram?link('https://instagram.com/'+b.instagram,'@'+b.instagram,'link')+'<br>':'')+bookLink('?barbeiro='+encodeURIComponent(n),'Agendar com '+b.name)+'</div></article>'}
 function address(v,full=true){
 const query=encodeURIComponent(v.address||'')
 return '<article class="panel">'+(v.src?photo(v.src,v.name):'')+label(v.city||'SR')+'<h3>'+e(v.name)+'</h3><p>'+e(v.address)+'<br>'+e(v.reference)+'</p><div class="row">'+(v.phone?link('tel:+55'+v.phone,phone(v.phone),'link'):'')+(v.whats?link(wa(v.whats,data.greeting),'WhatsApp','link'):'')+(query?link(v.map||'https://www.google.com/maps/search/?api=1&query='+query,'Ver no mapa','link'):'')+'</div>'+(full?'<details><summary>Horários da semana</summary>'+hours(v)+'</details>':'')+bookLink('?unidade='+v.id,'Agendar nesta unidade')+'</article>'
 }
 const map=()=>''; body.addEventListener('click',ev=>{if(ev.target.id==='forgetDevice'){localStorage.removeItem('srOwner');localStorage.removeItem('srLast');location.replace('/home')}})
 if(home){track('view_home');
 body.style.paddingTop='0'
 $('heroRoot').innerHTML='<div class="hero"><img fetchpriority="high" id="hero" width="1050" height="1400" alt="Corte na SR Barbearia" src="'+e(data.hero)+'"><div class="wrap">'+label('Barbearia premium · '+(u.length>1?u.length+' unidades':first.city||'SR'))+'<h1>'+(data.headline?e(data.headline):'Seu corte.<br><em>Na sua hora.</em>')+'</h1><p>'+(data.tagline?e(data.tagline):'Corte, barba e acabamento em '+e(first.city||'Caruaru')+'. Escolha seu profissional e veja os horários livres.')+'</p><div class="actions">'+bookLink()+link('/servicos','Serviços e preços','btn outline')+'</div></div><div class="wrap spread footline"><span>SR / Desde 2017</span><span>'+e(first.district)+'</span><a href="#sobre">Explorar ↓</a></div></div>'
 const stats=[[new Date().getFullYear()-2017,'Anos de casa'],[names().length,'Profissionais'],[services(names()).length,'Serviços'],[u.length,'Unidade'+(u.length===1?'':'s')]]
 body.innerHTML='<div class="stats">'+stats.map(([n,t])=>'<div><strong data-num="'+n+'">'+n+'</strong>'+t+'</div>').join('')+'</div><section class="two block" id="sobre">'+photo(data.story,'Atendimento na SR Barbearia')+'<div>'+label('Nossa história')+'<h2>O cuidado <em>é pessoal.</em></h2><p>A SR Barbearia nasceu em 2017 com uma missão simples. Trazer o melhor da barbearia masculina do Nordeste para o seu dia a dia. Da conversa antes do corte ao último detalhe do acabamento, o estilo é seu.</p>'+[['Barbeiros experientes','Escolha quem cuida do seu estilo.'],['Agendamento online','Reserve e remarque pelo celular.'],['Ambiente premium','Um tempo para você, da cadeira ao espelho.'],[first.name||'Nossa casa',first.address||'Consulte nossas unidades.']].map(([a,b])=>'<div class="rule"><b>'+e(a)+'</b> · '+e(b)+'</div>').join('')+'</div></section><section class="block"><h2>Serviços <em>& preços</em></h2>'+servicesList(6)+link('/servicos','Ver todos','link')+'</section><section class="block two"><h2>A experiência <em>SR.</em></h2><div>'+['Escolha seu serviço','Encontre seu barbeiro','Reserve um horário livre','Chegue no horário marcado'].map((s,i)=>'<div class="rule">0'+(i+1)+' / '+s+'</div>').join('')+'</div></section><section class="block"><h2>Nossa <em>equipe</em></h2><div class="grid">'+names().slice(0,3).map(n=>'<article class="card">'+(data.photos[n]?photo(data.photos[n],who(n)):'')+'<h3>'+e(who(n))+'</h3>'+link('/agendar?barbeiro='+encodeURIComponent(n),'Agendar','link')+'</article>').join('')+'</div></section><section class="block"><h2>Onde <em>estamos</em></h2>'+u.map(v=>address(v,false)).join('')+'</section>'
 body.insertAdjacentHTML('afterend','<div class="strip"><div class="wrap spread"><h2>Seu próximo corte.</h2>'+bookLink()+'</div></div>')
 if(!reduced){let t=performance.now();function count(now){let f=Math.min(1,(now-t)/1200);document.querySelectorAll('[data-num]').forEach(x=>x.textContent=Math.round(f*x.dataset.num));if(f<1)requestAnimationFrame(count)}requestAnimationFrame(count)}
 }else if(path==='/servicos')body.innerHTML=head('Serviços','& preços')+servicesList()+'<p>Formas de pagamento · '+e(data.payments||'Consulte a unidade')+'</p>'
 else if(path==='/equipe')body.innerHTML=head('Nossa','equipe')+(u.map(v=>'<div class="carousel">'+names().filter(n=>data.by[n].unit===v.id).map(person).join('')+'</div>').join('')||'Equipe indisponível.')
 else if(path.startsWith('/unidades'))body.innerHTML=head('Onde','estamos')+(u.filter(v=>path==='/unidades'||v.id===path.slice(10)).map(v=>'<section class="two block">'+address(v)+map(v)+'</section>').join('')||'Nenhuma unidade disponível.')
 else if(path==='/contato'){
 body.innerHTML=head('Fale','com a SR')+'<div class="two"><div>'+u.map(v=>address(v)+map(v)).join('')+'</div><form id="contact" class="panel"><h2>Mensagem</h2>'+inputs(true)+'<input hidden name="website" autocomplete="off"><button class="primary">Enviar mensagem</button></form></div><section class="block"><h2>Perguntas frequentes</h2>'+[['Preciso agendar?','Sim. Reserve antes de vir para garantir seu horário.'],['Como posso pagar?',data.payments||'Confirme as opções com a unidade.'],['Onde fica a SR?',u.map(v=>v.address).join(' · ')],['Atendem crianças?','Consulte a unidade sobre idade mínima e acompanhamento.'],['Quanto tempo dura o corte?','Confira a duração de cada opção em Serviços.'],['Posso remarcar?',rule()],['Há encaixes?','Consulte as vagas do dia em Agendar horário.']].map(([a,b])=>'<details><summary>'+e(a)+'</summary>'+e(b)+'</details>').join('')+'</section>'
 $('contact').onsubmit=safe(async ev=>{let f=ev.target;await api('contact',{...values(f),message:f.note.value,website:f.website.value});f.innerHTML='<h2>Mensagem recebida.</h2>'})
 }else if(path==='/politica-de-privacidade')body.innerHTML=head('Sua','privacidade')+'<article class="srPrivacy"><h2>Quem cuida dos dados</h2><p>'+e(data.controller||'SR Barbearia')+'. Para solicitar acesso, correção, informação sobre compartilhamento ou exclusão, use '+e(data.contact||'o canal da unidade na página de contato')+'. Podemos confirmar sua identidade antes de responder.</p><h2>Agendamento e contato</h2><p>Usamos nome, WhatsApp, serviço, profissional, data e horário para organizar a reserva e prestar o atendimento solicitado. A observação é opcional. Mensagens servem para responder ao seu pedido. Não informe dados de saúde, documentos ou senhas.</p><h2>Quem tem acesso</h2><p>A administração e o profissional responsável acessam dados conforme suas funções. A Cloudflare hospeda o sistema e pode processar dados fora do Brasil. Ao abrir links para WhatsApp, Instagram ou Google Maps, aplicam-se as políticas desses serviços.</p><h2>Armazenamento</h2><p>Na primeira utilização diária, o sistema remove nome, telefone, identificador do navegador e observações das reservas com mais de 24 meses e apaga mensagens desse período. O histórico de serviços permanece sem esses campos. Registros técnicos de notificações são removidos após 90 dias.</p><p>O navegador guarda uma chave para consultar reservas. Em dispositivos compartilhados, encerre o acesso abaixo. Guarde o código da reserva antes de sair.</p><button class="btn" id="forgetDevice">Esquecer este navegador</button><p>Você pode recorrer à Autoridade Nacional de Proteção de Dados se não obtiver resposta satisfatória.</p>'+link('/contato','Entrar em contato')+'</article>'
 else if(path==='/galeria')gallery()
 else if(path==='/agendar')booking()
 else manage()
 window.onscroll=()=>{$('header').classList.toggle('solid',scrollY>80);if(home&&!reduced)$('hero').style.transform='translateY('+Math.min(scrollY*.12,innerHeight*.1)+'px)'}
 if(!reduced){let ob=new IntersectionObserver(a=>a.forEach(x=>{if(x.isIntersecting){x.target.classList.add('reveal');ob.unobserve(x.target)}}));document.querySelectorAll('.block,.service,.story').forEach(x=>ob.observe(x))}
}
function gallery(){
 let rows=[],i=0
 $('body').innerHTML=head('Galeria','SR')+'<div class="row">'+['Todos','Cortes','Barbas','Ambiente'].map(t=>'<button data-cat="'+t+'">'+t+'</button>').join('')+'</div><div id="tiles" class="mosaic"></div>'
 function view(k){i=(k+rows.length)%rows.length;let r=rows[i];popup(photo(r.src,r.caption||r.cat)+'<p>'+e(r.caption)+'</p><div class="spread"><button id="prev">←</button>'+(i+1)+' / '+rows.length+'<button id="next">→</button></div>');click('prev',()=>view(i-1));click('next',()=>view(i+1))}
 modal.onkeydown=ev=>{if(ev.key==='ArrowRight')view(i+1);if(ev.key==='ArrowLeft')view(i-1)}
 bind('[data-cat]',b=>{document.querySelectorAll('[data-cat]').forEach(x=>x.classList.toggle('active',x===b));rows=data.gallery.filter(x=>b.dataset.cat==='Todos'||x.cat===b.dataset.cat);$('tiles').innerHTML=rows.map((r,i)=>'<button data-img="'+i+'">'+photo(r.src,r.caption||r.cat)+'</button>').join('')||'<p>Sem fotos nesta categoria.</p>';bind('[data-img]',b=>view(+b.dataset.img))})
 document.querySelector('[data-cat]').click()
}
const rule=()=>'Cancele ou remarque com pelo menos '+(data.deadline%60?data.deadline+' minutos':data.deadline/60+' horas')+' de antecedência.'
function inputs(contact=false){return '<label>Nome<input name="client" autocomplete="name" required minlength="2" maxlength="80"></label><label>WhatsApp com DDD<input name="phone" type="tel" placeholder="(81) 90000-0000" required maxlength="16"></label><label>'+(contact?'Mensagem':'Observação opcional')+'<small>Não inclua documentos, informações de saúde ou outros dados sensíveis.</small><textarea name="note" maxlength="'+(contact?600:300)+'" '+(contact?'required':'')+'></textarea></label><label><input type="checkbox" name="agree" required> Li a <a class="link" target="_blank" href="/politica-de-privacidade">política de privacidade</a>.</label><small>'+(contact?'Usamos seus dados para responder à mensagem.':'Usamos seu nome e WhatsApp para confirmar e lembrar deste agendamento.')+'</small><p></p>'}
document.addEventListener('input',ev=>{let b=ev.target;if(b.name==='phone'){let s=b.value.replace(/\D/g,'').slice(0,11);b.value=s.replace(/^(\d{2})(\d)/,'($1) $2').replace(/(\d{5})(\d)/,'$1-$2')}})
const values=f=>({name:f.elements.client.value.trim(),phone:f.phone.value.replace(/\D/g,''),note:f.note.value,agree:f.agree.checked})
function booking(){
 track('begin_booking')
 let u=params.get('unidade'),n=params.get('barbeiro'),d='',m=null,selected=[],page=0,any='',saving=false
 if(!names().includes(n))n=''
 if(n)u=data.by[n].unit
 if(!unit(u).id)u=data.units.length===1?data.units[0].id:''
 let step=u?1:0
 const staff=()=>names().filter(x=>data.by[x].unit===u),available=()=>staff().filter(x=>selected.every(s=>data.by[x].services.some(v=>key(v)===key(s)))),len=()=>selected.reduce((a,s)=>a+s.duration,0),cost=()=>fmt(selected.reduce((a,s)=>a+s.price,0))
 const pre=services(n?[n]:staff()).find(s=>s.id===params.get('servico'))
 if(pre)selected=[pre]
 function times(date){
 let map=new Map()
 for(let x of n?[n]:available())for(let t of grid(data,x,date,len(),data.busy))if(!map.get(t.m)?.free)map.set(t.m,{...t,x})
 return [...map.values()].sort((a,b)=>a.m-b.m)
 }
 const steps=['Unidade','Serviço','Profissional','Horário','Seus dados']
 function draw(k,focus=true){
 step=k
 const list=services(staff()),ns=available()
 let html='',disabled=false
 if(k===0)html=data.units.map(v=>'<button class="choice" data-u="'+e(v.id)+'"><span>'+e(v.name)+'<small>'+e(v.address)+'</small></span>↗</button>').join('')||'Nenhuma unidade disponível.'
 if(k===1){
 html=list.map((s,i)=>'<button class="choice" aria-pressed="'+selected.some(x=>key(s)===key(x))+'" data-s="'+i+'"><span>'+e(s.name)+'<small>'+s.duration+' min</small></span>'+fmt(s.price)+'</button>').join('')||'Nenhum serviço disponível no momento.'
 if(selected.length&&!ns.length)html+='<p>Nenhum profissional oferece essa combinação.</p>'
 disabled=!selected.length||!ns.length
 }
 if(k===2)html='<button class="choice" data-n="">Qualquer profissional ↗</button>'+ns.map(x=>'<button class="choice" data-n="'+e(x)+'">'+photo(data.photos[x],who(x))+'<span>'+e(who(x))+'</span>↗</button>').join('')
 if(k===3){
 let dates=Array.from({length:7},(_,i)=>dayPlus(today,i+page)).filter(x=>x<=dayPlus(today,data.max)),opts=dates.map(date=>times(date))
 if(!dates.includes(d))d=dates.find((v,i)=>opts[i].some(t=>t.free))||''
 const slots=opts[dates.indexOf(d)]||[]
 html='<div class="spread"><button id="prev" '+(!page?'disabled':'')+' aria-label="Semana anterior">←</button><small>Horário de Brasília</small><button id="next" '+(page+7>data.max?'disabled':'')+' aria-label="Próxima semana">→</button></div><div class="calendar">'+dates.map((v,i)=>'<button data-date="'+v+'" '+(!opts[i].some(t=>t.free)?'disabled':'')+' aria-pressed="'+(d===v)+'"><small>'+days[new Date(v).getUTCDay()]+'</small>'+day(v).slice(0,5)+'</button>').join('')+'</div><div class="slots">'+slots.map(t=>'<button data-m="'+t.m+'" data-b="'+e(t.x)+'" '+(!t.free?'disabled':'')+' aria-pressed="'+(m===t.m)+'">'+clock(t.m)+'</button>').join('')+'</div><p>'+(slots.some(t=>t.free)?'Horários de hora em hora.':'Sem vagas. Escolha outra data ou profissional.')+'</p>'
 disabled=m===null||!slots.some(t=>t.m===m&&t.free)
 }
 let recap=e(unit(u).name)+' · '+e(selected.map(s=>s.name).join(' + '))+' · '+len()+' min · '+cost()
 if(k===4)html='<p>'+recap+'<br>'+e(who(any))+' · '+day(d)+' às '+clock(m)+'<br>'+e(unit(u).address)+'</p><small>'+rule()+'</small><form id="confirm">'+inputs()+'<button class="primary">Confirmar agendamento</button></form>'
 $('body').innerHTML='<div class="book">'+label('Reserva digital · '+(k+1)+' de 5')+'<h1 tabindex="-1" id="title">'+steps[k]+'.</h1><div class="panel"><div class="steps">'+steps.map((s,i)=>'<button aria-label="'+e(s)+'" data-step="'+i+'" '+(i<=k?'class="done"':'disabled')+'>0'+(i+1)+' <span>'+s+'</span></button>').join('')+'</div>'+html+(k>0&&k<4?'<p>'+(selected.length?recap:e(unit(u).name))+'</p>':'')+'<div class="spread actions">'+(k?'<button id="back">Voltar</button>':'')+([1,3].includes(k)?'<button id="continue" class="primary" '+(disabled?'disabled':'')+'>Continuar ↗</button>':'')+'</div><p aria-live="polite" id="msg"></p></div>'+link('/minha-agenda','Gerenciar minha reserva','link')+'</div>'
 if(focus){$('title').focus({preventScroll:true});window.scrollTo(0,0)}
 bind('[data-step]',b=>draw(+b.dataset.step));click('back',()=>draw(k-1));click('continue',()=>draw(k+1))
 bind('[data-u]',b=>{u=b.dataset.u;n='';selected=[];m=null;draw(1)})
 bind('[data-s]',b=>{let s=list[+b.dataset.s];selected=selected.includes(s)?selected.filter(a=>a!==s):[...selected,s];m=null;draw(1,false);document.querySelectorAll('[data-s]')[+b.dataset.s].focus()})
 bind('[data-n]',b=>{n=b.dataset.n;m=null;draw(3)})
 bind('[data-date]',b=>{d=b.dataset.date;m=null;draw(3,false);document.querySelector('[data-date="'+d+'"]').focus()})
 bind('[data-m]',b=>{m=+b.dataset.m;any=b.dataset.b;draw(3,false);$('continue').focus()})
 for(let id of ['prev','next'])click(id,()=>{page+=id==='prev'?-7:7;m=null;draw(3,false)})
 if(k===4)$('confirm').onsubmit=safe(async ev=>{
 if(saving)return
 const f=ev.target,info=values(f);saving=true;f.querySelector('button').disabled=true
 try{
 let {id}=await api('book',{...info,items:selected,barber:any,unit:u,date:d,start:m})
 track('complete_booking')
 location.assign('/minha-agenda#r='+id)
 }catch(err){$('msg').textContent=err.message;f.querySelector('button').disabled=false;data=await api('state');if(!available().includes(any)){selected=[];n='';draw(1);toast(err.message)}else{m=null;draw(3);toast(err.message)}}finally{saving=false}
 })
 }
 draw(step,false)
 setInterval(async()=>{
 if(step!==3||document.hidden||saving)return
 try{let fresh=await api('state')
 if(step===3&&JSON.stringify(data.busy)!==JSON.stringify(fresh.busy)){data.busy=fresh.busy;m=null;draw(3,false)}
 }catch{toast('Sem conexão. Tentando novamente…')}
 },8000)
}
const code=r=>r.id.replaceAll('-','').slice(0,12).toUpperCase()
async function manage(){
 let ext
 $('body').innerHTML='<div class="book">'+head('Minha','agenda')+'<div id="result" aria-live="polite"></div><form class="panel" id="lookup"><h3>Consultar reserva</h3><label>WhatsApp com DDD<input type="tel" name="phone" required></label><label>Código da reserva<input name="code" maxlength="12" required></label><button class="primary">Consultar</button></form><p>'+rule()+'</p><div id="mine"></div></div>'
 const draw=()=>{
 $('result').innerHTML='';$('mine').innerHTML=''
 for(let r of [...(ext?[ext]:[]),...data.records.filter(x=>x.id!==ext?.id)]){
 let u=unit(r.unit||data.by[r.barber]?.unit),info=r.service+' · '+who(r.barber)+' · '+day(r.date)+' às '+clock(r.start),a=document.createElement('article')
 a.className='panel';a.innerHTML=label(r.status)+'<h2>'+e(info)+'</h2><p>'+fmt(r.price)+' · '+r.duration+' min<br>'+e(u.name)+' · '+e(r.address||u.address)+'</p><p>Código <strong>'+code(r)+'</strong></p>'
 ;(r===ext?$('result'):$('mine')).append(a)
 if(r.status!=='Confirmado')continue
 const row=document.createElement('div');row.className='row';a.append(row)
 function action(t,fn){let b=document.createElement('button');b.textContent=t;b.onclick=safe(fn);row.append(b)}
 action('Adicionar ao calendário',()=>{let dt=m=>new Date(stamp(r.date,m)).toISOString().replace(/[-:]|\.000/g,''),x=document.createElement('a');x.href=URL.createObjectURL(new Blob([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//SR//Agenda//PT','BEGIN:VEVENT','UID:'+r.id+'@sr','DTSTAMP:'+dt(r.start),'DTSTART:'+dt(r.start),'DTEND:'+dt(r.start+r.duration),'SUMMARY:SR Barbearia','LOCATION:'+(u.address||'').replace(/[\r\n]/g,' '),'END:VEVENT','END:VCALENDAR'].join('\r\n')],{type:'text/calendar'}));x.download='SR.ics';x.click()})
 if(u.whats)row.insertAdjacentHTML('beforeend',link(wa(u.whats,'Confirmo meu horário na SR. '+info),'Enviar confirmação no WhatsApp','link'))
 action('Copiar link privado',async()=>{await navigator.clipboard.writeText(location.origin+'/minha-agenda#r='+r.id);toast('Link copiado. Guarde em segurança.')})
 const auth={id:r.id,link:r.id,oldDate:r.date,oldStart:r.start}
 async function change(op,extra){await api(op,{...auth,...extra});if(op==='status')track('cancel_booking');data=await api('state');ext=(await api('lookup',auth)).record;draw();toast(op==='status'?'Reserva cancelada.':'Reserva remarcada.')}
 action('Cancelar',()=>{if(confirm('Cancelar '+info+'?'))return change('status',{status:'Cancelado'})})
 action('Remarcar',async()=>{data=await api('state');popup('<h2>Remarcar</h2><label>Nova data<input type="date" min="'+today+'" max="'+dayPlus(today,data.max)+'" value="'+r.date+'" id="newDay"></label><div class="slots" id="newTimes"></div><p id="error"></p>');$('newDay').onchange=()=>{let date=$('newDay').value;$('newTimes').innerHTML=grid(data,r.barber,date,r.duration,data.busy,r).filter(t=>t.free&&(date!==r.date||t.m!==r.start)).map(t=>'<button data-time="'+t.m+'">'+clock(t.m)+'</button>').join('')||'Sem vagas.';bind('[data-time]',async b=>{if(confirm('Remarcar para '+day(date)+' às '+b.textContent+'?')){try{await change('move',{barber:r.barber,unit:u.id,date,start:+b.dataset.time});modal.close()}catch(x){$('error').textContent=x.message}}})};$('newDay').onchange()})
 }
 }
 $('lookup').onsubmit=safe(async ev=>{let f=ev.target;ext=(await api('lookup',{phone:f.phone.value.replace(/\D/g,''),code:f.code.value.trim()})).record;draw();window.scrollTo(0,0)})
 draw()
 if(location.hash.startsWith('#r=')){let id=location.hash.slice(3);history.replaceState(null,'',path);try{ext=(await api('lookup',{id,link:id})).record;draw()}catch(x){toast(x.message)}}
}
if(path==='/agendar'&&location.hash.startsWith('#r='))go('/minha-agenda'+location.hash);else boot().catch(failure)
