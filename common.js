const $=s=>document.getElementById(s),app=$('app'),modal=$('modal'),path=location.pathname.replace(/\/$/,'')||'/',params=new URLSearchParams(location.search),today=iso(Date.now()),owner=localStorage.srOwner||=Array.from(crypto.getRandomValues(new Uint8Array(20)),v=>v.toString(16).padStart(2,'0')).join('')
let data,endpoint='/agenda-data',timer
const e=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),fmt=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),day=d=>d.split('-').reverse().join('/'),days=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'],order=(a,b)=>(a.order||0)-(b.order||0),names=()=>Object.keys(data.by).sort((a,b)=>order(data.by[a],data.by[b])),unit=id=>data.units.find(u=>u.id===id)||{},who=n=>data.by[n]?.name||n
function toast(t){clearTimeout(timer);$('toast').textContent=t;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,5200)}
async function api(op,args={}){
 let r
 try{r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({owner,op,...args})})}catch{throw Error('Sem conexão. Tente novamente.')}
 if(r.status===401)location.reload()
 let x=await r.json();if(x.error){if(x.error.includes('Sessão encerrada'))location.reload();throw Error(x.error)}return x
}
const safe=fn=>async ev=>{ev?.preventDefault?.();try{await fn(ev)}catch(x){toast(x.message)}}
const click=(id,fn)=>{if($(id))$(id).onclick=safe(fn)},bind=(sel,fn)=>document.querySelectorAll(sel).forEach(b=>b.onclick=safe(()=>fn(b)))
const logo='<img class="logo" width="78" height="54" alt="SR Barbearia" src="/assets/marca-sr.jpg">',photo=(src,alt)=>src?'<img loading="lazy" width="760" height="860" src="'+e(src)+'" alt="'+e(alt)+'">':'<span class="initial">'+e(alt[0])+'</span>'
const wa=(n,msg='')=>'https://wa.me/'+(n.length>11?'':'55')+n+'?text='+encodeURIComponent(msg)
const services=ns=>[...new Map(ns.flatMap(n=>data.by[n].services.filter(s=>s.active)).sort(order).map(s=>[key(s),s])).values()],key=s=>JSON.stringify([s.name,s.price,s.duration])
function hours(u){return (u.week||[]).map((h,i)=>'<p class="'+(i===new Date(today).getUTCDay()?'accent':'')+'">'+days[i]+' · '+(!h.length?'Fechado':clock(h[0])+' – '+clock(h[1])+(h[2]<h[3]?' / '+clock(h[2])+' – '+clock(h[3]):''))+'</p>').join('')}
function failure(){app.innerHTML='<main><h1>Não foi possível carregar.</h1><button id="retry">Tentar novamente</button></main>';click('retry',()=>location.reload())}
function popup(html){modal.innerHTML='<button class="close" aria-label="Fechar" id="close">×</button>'+html;click('close',()=>modal.close());modal.showModal()}
