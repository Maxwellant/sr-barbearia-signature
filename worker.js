const team=['João','Liu','Emerson'], admin='Administrador'
const defaults={hours:[480,720,780,1140],services:[['Corte masculino',30,30],['Barba',25,30],['Corte + barba',50,60],['Sobrancelha',10,15]].map(([name,price,duration])=>({name,price,duration}))}
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('')
const check=(ok,msg='Confira os dados informados.')=>{if(!ok)throw new RangeError(msg)}
const enc=new TextEncoder(), bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)), b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')
const validDate=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)
const publicKey=j=>b64(new Uint8Array([4,...bytes(j.x),...bytes(j.y)]))
async function derive(p,salt){
 const k=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits'])
 return b64(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},k,256))
}
function validPhoto(p){
 if(typeof p!=='string'||!/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(p)||p.length>190000)return false
 try{
 let a=bytes(p.slice(23)),ok=false
 if(a[0]!==255||a[1]!==216||a.at(-2)!==255||a.at(-1)!==217)return false
 for(let i=2;i<a.length-2;){
 if(a[i++]!==255)return false
 let t=a[i++],n=a[i]*256+a[i+1]
 if(n<2||i+n>=a.length)return false
 if(t===192){let w=a[i+5]*256+a[i+6],h=a[i+3]*256+a[i+4];ok=w>0&&h>0&&w<=900&&h<=900}
 if(t===218)return ok&&a.length>i+n+2
 if(![192,196,219,221,224].includes(t))return false
 i+=n
 }
 }catch{}return false
}
const hosts=['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','push.services.mozilla.com']
function pushURL(s){try{let u=new URL(s);return s.length<2048&&u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&hosts.includes(u.hostname)}catch{return false}}
async function push(sql,barber,j,origin){
 if(!j)return
 let list=(await sql('SELECT * FROM devices WHERE role IN (?,?) AND until_ms>?',admin,barber,Date.now()).all()).results
 await Promise.allSettled(list.map(async({endpoint})=>{
 if(!pushURL(endpoint))return
 let jwt=b64(enc.encode('{"typ":"JWT","alg":"ES256"}'))+'.'+b64(enc.encode(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+3600,sub:origin})))
 let key=await crypto.subtle.importKey('jwk',j,{name:'ECDSA',namedCurve:'P-256'},false,['sign'])
 let sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc.encode(jwt))
 let r=await fetch(endpoint,{method:'POST',redirect:'error',headers:{TTL:'1800',Urgency:'high',Authorization:'vapid t='+jwt+'.'+b64(sig)+', k='+publicKey(j)}})
 if([404,410].includes(r.status))await sql('DELETE FROM devices WHERE endpoint=?',endpoint).run()
 }))
}
// One shop per D1 binding. Never accept the binding or tenant from client input.
let ready,lastCleanup
async function api(env,q,ip,ctx,origin){
 const db=env.DB, sql=(s,...a)=>db.prepare(s).bind(...a)
 if(!ready)ready=db.batch([
 sql('CREATE TABLE IF NOT EXISTS portraits(barber TEXT PRIMARY KEY,photo TEXT)'),
 sql('CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, cfg TEXT NOT NULL)'),
 sql('CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, role TEXT, expires INTEGER)'),
 sql('CREATE TABLE IF NOT EXISTS bookings(id TEXT PRIMARY KEY, owner TEXT, barber TEXT, date TEXT, start INTEGER, duration INTEGER, name TEXT, phone TEXT, service TEXT, price REAL, status TEXT)'),
 sql('CREATE INDEX IF NOT EXISTS schedule ON bookings(date,barber)'),
 sql('INSERT OR IGNORE INTO settings VALUES(1,?)',JSON.stringify(defaults)),
 sql('CREATE TABLE IF NOT EXISTS passwords(role TEXT PRIMARY KEY,salt TEXT,hash TEXT)'),
 sql('CREATE TABLE IF NOT EXISTS attempts(k TEXT PRIMARY KEY,n INTEGER,expiry INTEGER)'),
 sql('CREATE TABLE IF NOT EXISTS gallery(barber TEXT,pos INTEGER,photo TEXT,PRIMARY KEY(barber,pos))'),
 sql('CREATE TABLE IF NOT EXISTS devices(endpoint TEXT PRIMARY KEY,role TEXT,until_ms INTEGER)'),
 sql('CREATE TABLE IF NOT EXISTS notices(seq INTEGER PRIMARY KEY, barber TEXT, kind TEXT, day TEXT, minute INTEGER, created INTEGER)'),
 sql("CREATE UNIQUE INDEX IF NOT EXISTS sr_slot ON bookings(barber,date,start) WHERE status='Confirmado'"),
 sql("CREATE UNIQUE INDEX IF NOT EXISTS sr_code ON bookings(substr(replace(id,'-',''),1,12))"),
 sql('CREATE TABLE IF NOT EXISTS details(id TEXT PRIMARY KEY,unit TEXT,address TEXT,note TEXT,created INTEGER,updated INTEGER)'),
 sql('CREATE TABLE IF NOT EXISTS notificacoes(id TEXT PRIMARY KEY,due INTEGER,status TEXT)'),
 sql('CREATE TABLE IF NOT EXISTS contacts(id TEXT PRIMARY KEY,name TEXT,phone TEXT,message TEXT,created INTEGER)'),
 sql('CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY,data TEXT)'),
 sql('CREATE TABLE IF NOT EXISTS events(day TEXT,action TEXT,n INTEGER,PRIMARY KEY(day,action))'),
 ...['INSERT','UPDATE OF date,start'].map((e,i)=>sql('CREATE TRIGGER IF NOT EXISTS gap6_'+i+' BEFORE '+e+" ON bookings WHEN EXISTS(SELECT 1 FROM bookings,settings WHERE bookings.id<>NEW.id AND date=NEW.date AND barber=NEW.barber AND status!='Cancelado' AND start<NEW.start+NEW.duration+coalesce(json_extract(cfg,'$.gap'),10) AND start+duration+coalesce(json_extract(cfg,'$.gap'),10)>NEW.start) BEGIN SELECT RAISE(ABORT,'slot_taken'); END")),
 sql("CREATE TRIGGER IF NOT EXISTS changed6 AFTER UPDATE OF date,start,status ON bookings BEGIN UPDATE details SET updated=unixepoch() WHERE id=NEW.id; UPDATE notificacoes SET due=unixepoch(NEW.date)+NEW.start*60+10800-86400,status=CASE WHEN NEW.status='Confirmado' THEN 'pendente' ELSE 'cancelado' END WHERE id=NEW.id; END"),
 ...['INSERT','UPDATE OF date,start,status'].map((event,i)=>sql('CREATE TRIGGER IF NOT EXISTS prevent_overlap'+i+' BEFORE '+event+" ON bookings WHEN NEW.status='Confirmado' AND EXISTS(SELECT 1 FROM bookings WHERE id<>NEW.id AND date=NEW.date AND barber=NEW.barber AND status!='Cancelado' AND start<NEW.start+NEW.duration AND start+duration>NEW.start) BEGIN SELECT RAISE(ABORT,'slot_taken'); END")),
 ...['INSERT','UPDATE OF date,start','UPDATE OF status'].map((event,i)=>sql('CREATE TRIGGER IF NOT EXISTS notify_sr'+i+' AFTER '+event+' ON bookings '+(i===2?"WHEN NEW.status='Cancelado' ":"")+"BEGIN INSERT INTO notices(barber,kind,day,minute,created) VALUES(NEW.barber,'"+['Nova reserva','Reagendamento','Cancelamento'][i]+"',NEW.date,NEW.start,unixepoch()); END"))
 ]).then(async()=>{
 if(!env.SR_ROTATION)return
 const {id,entries}=JSON.parse(env.SR_ROTATION)
 const pending='NOT EXISTS(SELECT 1 FROM sr_rotation WHERE id=?)'
 await sql('CREATE TABLE IF NOT EXISTS sr_rotation(id TEXT PRIMARY KEY)').run()
 if(await sql('SELECT id FROM sr_rotation WHERE id=?',id).first())return
 const roles=[admin,...team]
 if(!roles.every(role=>entries[role]?.salt&&entries[role]?.hash))throw Error('Invalid rotation')
 await db.batch([
 ...roles.map(role=>sql('INSERT OR REPLACE INTO passwords(role,salt,hash) SELECT ?,?,? WHERE '+pending,role,entries[role].salt,entries[role].hash,id)),
 sql('DELETE FROM sessions WHERE '+pending,id),
 sql('DELETE FROM devices WHERE '+pending,id),
 sql('INSERT OR IGNORE INTO sr_rotation VALUES(?)',id)])
 }).catch(e=>{ready=null;throw e})
 await ready
 const {op,owner,token,barber,date,start,name,phone}=q
 const now=Date.now(),today=iso(now),j=env.SR_PUSH?JSON.parse(env.SR_PUSH):null
 if(lastCleanup!==today){
 await db.batch([sql("UPDATE details SET note='' WHERE note<>'' AND id IN (SELECT id FROM bookings WHERE date<date('now','-24 months'))"),sql("UPDATE bookings SET phone='',owner='',name='Cliente anonimizado' WHERE date<date('now','-24 months') AND (phone<>'' OR owner<>'' OR name<>'Cliente anonimizado')"),sql("DELETE FROM contacts WHERE created<unixepoch('now','-24 months')*1000"),sql('DELETE FROM devices WHERE until_ms<?',now),sql('DELETE FROM sessions WHERE expires<=?',now),sql('DELETE FROM attempts WHERE expiry<?',now),sql("DELETE FROM notices WHERE day<date('now','-90 days')"),sql("DELETE FROM notificacoes WHERE due<unixepoch('now','-90 days')")])
 lastCleanup=today
 }
 const raw=await sql('SELECT cfg FROM settings WHERE id=1').first()
 let cfg=raw.cfg,config=JSON.parse(cfg)
 if(!config.units){
 let by=config.by||Object.fromEntries(team.map(n=>[n,{hours:config.hours,services:config.services.map((s,i)=>({...s,id:String(i),active:true})),off:[],blocks:[]}]))
 for(let n in by)Object.assign(by[n],{name:n,active:true,unit:'sr',prices:false})
 let units=[{id:'sr',name:'SR Santa Rosa',city:'Caruaru',district:'Santa Rosa',phone:'81991074686',whats:'81991074686',address:'R. Santa Rosa, 464 - Santa Rosa, Caruaru - PE, 55040-120',week:Array(7).fill([480,1140,1140,1140]),active:true},...['Santa Cruz do Capibaribe','Caruaru Universitário','Caruaru Indianópolis'].map((name,i)=>({id:'u'+i,name,city:i?'Caruaru':'Santa Cruz do Capibaribe',district:i?name.split(' ')[1]:'',active:false}))]
 config={by,units,hero:'/assets/corte.webp',story:'/assets/sala.webp',rev:0,min:60,max:60,deadline:240,gap:10,holidays:[],payments:'',gallery:[{id:'a',src:'/assets/corte.webp',cat:'Cortes',caption:'Acabamento na SR'},{id:'b',src:'/assets/sala.webp',cat:'Ambiente',caption:'Atendimento na barbearia'}]}
 const legacy=(await sql('SELECT barber,pos,photo FROM gallery WHERE photo<>?', '').all()).results
 const photos=[]
 for(let pic of legacy){
 const id=crypto.randomUUID()
 photos.push(sql('INSERT OR IGNORE INTO media VALUES(?,?)',id,pic.photo))
 config.gallery.push({id,src:'/foto/'+id,cat:'Cortes',caption:'Portfólio de '+pic.barber,order:pic.pos,barber:pic.barber})
 }
 let updated=JSON.stringify(config)
 await db.batch([...photos,sql("INSERT OR IGNORE INTO details SELECT id,'sr','','',unixepoch(),unixepoch() FROM bookings"),sql('UPDATE settings SET cfg=? WHERE id=1 AND cfg=?',updated,cfg)])
 cfg=(await sql('SELECT cfg FROM settings WHERE id=1').first()).cfg;config=JSON.parse(cfg)
 }
 if(op==='catalogUnits')return {units:config.units.filter(x=>x.active)}
 const members=Object.keys(config.by),profile=Object.hasOwn(config.by,barber)?config.by[barber]:null
 const localTeam=[admin,...members]
 async function limit(key,n){
 const k=await digest(key+Math.floor(now/600000))
 let a=await db.batch([sql('DELETE FROM attempts WHERE expiry<?',now),sql('INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n',k,now+600000)])
 check(a[1].results[0].n<=n,'Muitas tentativas. Aguarde até 10 minutos.')
 }
 if(op==='login'){
 const login=String(q.role).trim().toLowerCase()
 q.role=localTeam.find(n=>[n,n===admin?config.email:config.by[n].email].some(a=>a&&a.toLowerCase()===login))
 await limit('login'+ip,16)
 check(q.role&&(q.role===admin||config.by[q.role].active)&&typeof q.password==='string'&&q.password.length<=128,'E-mail ou senha incorreta.')
 await limit('login'+ip+q.role,8)
 const old=await sql('SELECT * FROM passwords WHERE role=?',q.role).first()
 check(old?await derive(q.password,old.salt)===old.hash:await digest(q.password)===JSON.parse(env.SR_PREVIOUS||'{}')[q.role],'E-mail ou senha incorreta.')
 if(!old){
 let salt=crypto.randomUUID()
 await sql('INSERT OR IGNORE INTO passwords VALUES(?,?,?)',q.role,salt,await derive(q.password,salt)).run()
 }
 const t=crypto.randomUUID()
 await db.batch([sql('DELETE FROM sessions WHERE expires<=?',Date.now()),sql('INSERT INTO sessions VALUES(?,?,?)',await digest(t),q.role,Date.now()+43200000)])
 return {token:t}
 }
 const hash=token?await digest(token):null
 if(op==='logout'){
 if(q.endpoint&&hash)await sql('DELETE FROM devices WHERE endpoint=? AND role=(SELECT role FROM sessions WHERE token=?)',q.endpoint,hash).run()
 await sql('DELETE FROM sessions WHERE token=?',hash).run();return {}}
 const role=hash?(await sql('SELECT role FROM sessions WHERE token=? AND expires>?',hash,Date.now()).first())?.role:null
 check(!token||role,'Sessão encerrada. Entre novamente.')
 const all=role===admin
 check(!role||all||config.by[role]?.active,'Sessão encerrada.')
 if(op==='gate')return {role}
 const can=profile&&(all||role===barber)
 const str=(a,n=100)=>{check(typeof a==='string'&&a.length<=n,'Verifique o tamanho dos campos.');return a.trim()}
 const int=(a,min,max)=>{check(Number.isInteger(a)&&a>=min&&a<=max,'Número fora dos limites.');return a}
 const week=a=>{check(Array.isArray(a)&&a.length===7&&a.every(h=>Array.isArray(h)&&(!h.length||h.length===4&&h.every(x=>Number.isInteger(x)&&x>=0&&x<=1440)&&h[0]<h[1]&&h[1]<=h[2]&&h[2]<=h[3])),'Revise os horários de cada dia.');return a}
 const fields=(v,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,str(v[k]||'',240)]))
 const media=s=>{check(!s||/^\/foto\/[a-f0-9-]{36}$/.test(s));return s||''}
 const mail=a=>{check(!a||/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a)&&!localTeam.some(n=>n!==q.id&&(n===admin?config.email:config.by[n].email)?.toLowerCase()===a.toLowerCase()),'Confira o e-mail ou use outro.')}
 const unit=id=>config.units.find(x=>x.id===id)
 const okphone=p=>typeof p==='string'&&/^(55)?[1-9]\d9\d{8}$/.test(p)
 async function save(){
 check(q.rev===config.rev,'Dados atualizados por outra pessoa. Recarregue.')
 config.rev++
 check(JSON.stringify(config).length<350000)
 check((await sql('UPDATE settings SET cfg=? WHERE id=1 AND cfg=?',JSON.stringify(config),cfg).run()).meta.changes,'Recarregue para atualizar.')
 return {rev:config.rev}
 }
 if(op==='event'){
 check(['view_splash','view_home','begin_booking','select_unidade','select_service','select_barber','select_datetime','complete_booking','cancel_booking','click_whatsapp','click_phone'].includes(q.action))
 await sql('INSERT INTO events VALUES(?,?,1) ON CONFLICT(day,action) DO UPDATE SET n=n+1',today,q.action).run();return {}
 }
 if(op==='contact'){
 await limit('contact'+ip,5)
 check(!q.website&&okphone(phone)&&str(name,80).length>=2&&str(q.message,600)&&q.agree)
 await sql('INSERT INTO contacts VALUES(?,?,?,?,?)',crypto.randomUUID(),name,phone,q.message,now).run();return {}
 }
 if(op==='media'){
 check(all&&validPhoto(q.photo),'Envie uma foto JPG válida.')
 let id=crypto.randomUUID();await sql('INSERT INTO media VALUES(?,?)',id,q.photo).run();return {src:'/foto/'+id}
 }
 if(op==='block'){
 check(can&&validDate(date))
 if(q.remove)profile.blocks=profile.blocks.filter(v=>!(v.date===date&&v.from===start&&v.to===q.end))
 else{int(start,0,1439);int(q.end,start+1,1440);check(profile.blocks.length<500);profile.blocks.push({date,from:start,to:q.end})}
 return save()
 }
 if(['site','unit','member','settings','gallery6','service'].includes(op)){
 check(all,'Acesso restrito.')
 const v=q.item,id=q.id||crypto.randomUUID()
 if(op==='site'){Object.assign(config,fields(v,'headline tagline controller contact'));check(config.contact.length>=3&&config.controller.length>=2,'Preencha o responsável e o canal de privacidade.')}else if(op==='unit'){
 let u=unit(id);check(u||!q.id)
 let obj={id,...fields(v,'name city district address phone whats map reference'),src:media(v.src),active:!!v.active,week:week(v.week),order:int(v.order,0,999)}
 check(obj.name&&(!obj.whats||okphone(obj.whats))&&(!obj.phone||/^(55)?\d{10,11}$/.test(obj.phone))&&(!obj.map||/^https:\/\/(maps\.app\.goo\.gl|maps\.google\.com|www\.google\.com|goo\.gl)\//.test(obj.map)),'Confira nome, telefone e link do Google Maps.')
 if(obj.active&&id!=='sr')check(obj.address&&obj.city&&obj.whats,'Informe cidade, endereço e WhatsApp antes de ativar.')
 if(u)Object.assign(u,obj);else config.units.push(obj)
 }else if(op==='member'){
 check(!q.id||members.includes(id))
 let m={...fields(v,'name specialty bio instagram email'),active:!!v.active,unit:v.unit,order:int(v.order,0,999),week:week(v.week),off:[],years:int(v.years,0,100)}
 check(m.name&&unit(m.unit)&&m.bio.split(/\s+/).length<=25&&/^[\w.]*$/.test(m.instagram),'Revise a unidade, o Instagram e a bio de até 25 palavras.')
 mail(m.email)
 if(!q.id){check(m.email,'Informe o e-mail de acesso.');config.by[id]={services:[],hours:defaults.hours,blocks:[]}}
 Object.assign(config.by[id],m)
 }else if(op==='settings'){
 let x=fields(v,'payments contact email social greeting')
 for(const attr of ["hero","story"])if(v[attr]!==config[attr])config[attr]=media(v[attr])
 mail(x.email);check(Array.isArray(v.holidays)&&v.holidays.every(validDate))
 Object.assign(config,x,{gap:int(v.gap,0,120),min:int(v.min,0,1440),max:int(v.max,1,60),deadline:int(v.deadline,0,10080),holidays:v.holidays,base:week(v.base)})
 }else if(op==='gallery6'){
 if(q.remove)config.gallery=config.gallery.filter(x=>x.id!==q.id)
 else{
 check(['Cortes','Barbas','Ambiente'].includes(v.cat)&&v.src)
 const g=config.gallery.find(x=>x.id===id)
 const obj={id,src:g?.src===v.src?v.src:media(v.src),caption:str(v.caption,120),cat:v.cat,order:int(v.order,0,999)}
 if(g)Object.assign(g,obj);else config.gallery.push(obj)
 }
 }else{
 check(can&&typeof v.active==='boolean')
 let old=profile.services.find(x=>x.id===q.id)
 check(old||!q.id)
 let item={id,name:str(v.name,80),desc:str(v.desc||'',200),duration:int(v.duration,5,360),price:int(Math.round(v.price*100),0,10000000)/100,active:v.active,order:int(v.order,0,999),src:media(v.src)}
 check(item.name&&typeof v.price==='number')
 if(old)Object.assign(old,item);else profile.services.push(item)
 }
 return {...await save(),id}
 }
 if(op==='password'){
 check(role&&(all||role===q.role)&&localTeam.includes(q.role)&&typeof q.password==='string'&&q.password.length>=12&&q.password.length<=128)
 const salt=crypto.randomUUID()
 await db.batch([sql('INSERT OR REPLACE INTO passwords VALUES(?,?,?)',q.role,salt,await derive(q.password,salt)),sql('DELETE FROM sessions WHERE role=?',q.role),sql('DELETE FROM devices WHERE role=?',q.role)])
 return {}
 }
 if(op==='subscribe'){
 check(role&&j&&pushURL(q.endpoint))
 await sql('INSERT OR REPLACE INTO devices VALUES(?,?,?)',q.endpoint,role,now+2592000000).run();return {}
 }
 if(op==='photo'){
 check(all&&can&&Number.isInteger(q.pos)&&q.pos>=0&&q.pos<=6&&(q.photo===''||validPhoto(q.photo)),'Imagem inválida ou sem permissão.')
 if(!q.pos)await sql('INSERT OR REPLACE INTO portraits VALUES(?,?)',barber,q.photo).run()
 else await (q.photo?sql('INSERT OR REPLACE INTO gallery VALUES(?,?,?)',barber,q.pos,q.photo):sql('DELETE FROM gallery WHERE barber=? AND pos=?',barber,q.pos)).run()
 return {}
 }
 if(op==='gallery'){check(all);
 check(profile)
 return {pics:(await sql('SELECT pos,photo FROM gallery WHERE barber=? ORDER BY pos',barber).all()).results}
 }
 const instant=(d,m)=>Date.parse(d+'T00:00:00-03:00')+m*60000
 const clean=p=>p.length>11?p.slice(2):p
 const phoneOK=typeof phone==='string'&&/^(55)?[0-9]{10,11}$/.test(phone)
 let r
 if(['lookup','move','status'].includes(op)){
 if(!role)await limit('lookup'+ip,35)
 if(op==='lookup'&&q.code){
 check(phoneOK&&typeof q.code==='string'&&/^[A-F0-9]{12}$/i.test(q.code),'Confira o celular e o código.')
 r=await sql("SELECT * FROM bookings WHERE substr(replace(id,'-',''),1,12)=? AND phone IN (?,?)",q.code.toLowerCase(),clean(phone),'55'+clean(phone)).first()
 }else{
 check(typeof q.id==='string'&&q.id.length===36)
 r=await sql('SELECT * FROM bookings WHERE id=?',q.id).first()
 }
 check(r&&(role?all||role===r.barber:r.owner===owner||q.link===r.id||op==='lookup'&&q.code),'Reserva não encontrada.')
 if(op==='lookup')return {record:{...await sql('SELECT unit,address FROM details WHERE id=?',r.id).first(),id:r.id,date:r.date,start:r.start,duration:r.duration,barber:r.barber,service:r.service,price:r.price,status:r.status}}
 check(r.status==='Confirmado'&&r.date===q.oldDate&&r.start===q.oldStart,'Reserva alterada. Consulte novamente.')
 check(role||instant(r.date,r.start)>=now+config.deadline*60000,'Prazo encerrado. Fale com a equipe.')
 }
 function notify(n){
 ctx.waitUntil(push(sql,n,j,origin).catch(()=>{}))
 // Optional official Cloud API. Configure only approved template and opted-in team numbers.
 if(env.SR_WA_CONFIG&&env.SR_WA_TOKEN)ctx.waitUntil(whatsapp(env,n,op,r,date,start).catch(()=>{}))
 return {}
 }
 if(op==='status'){
 check((!role||all)&&q.status==='Cancelado'||role&&['Concluído','Falta'].includes(q.status))
 check((await sql("UPDATE bookings SET status=? WHERE id=? AND status='Confirmado' AND date=? AND start=? AND EXISTS(SELECT 1 FROM settings WHERE cfg=?)",q.status,r.id,r.date,r.start,cfg).run()).meta.changes,'Atualize a agenda.')
 return q.status==='Cancelado'?notify(r.barber):{}
 }
 if(op==='book'||op==='move'){
 check(profile&&profile.active&&unit(profile.unit)?.active&&q.unit===profile.unit&&validDate(date)&&Number.isInteger(start),'Confira a unidade, profissional e data.')
 check(!role||all,'Acesso restrito.')
 if(r)check((await sql('SELECT unit FROM details WHERE id=?',r.id).first())?.unit===profile.unit,'Entre em contato com a unidade.')
 let s=r
 if(!r){
 const parts=q.items??[q.item]
 check(Array.isArray(parts)&&parts.length>0&&parts.length<=50)
 const list=parts.map(item=>profile.services.find(x=>x.active&&x.name===item?.name&&x.price===item.price&&x.duration===item.duration))
 check(list.every(Boolean)&&new Set(list).size===list.length,'Confira os serviços e valores disponíveis.')
 s={name:list.map(x=>x.name).join(' + '),duration:list.reduce((a,x)=>a+x.duration,0),price:Math.round(list.reduce((a,x)=>a+x.price,0)*100)/100}
 }
 check(s&&(!r||r.barber===barber&&(date!==r.date||start!==r.start)),'Verifique o serviço e escolha outro horário.')
 check(grid(config,barber,date,s.duration,[],null,now).some(x=>x.m===start),'Horário indisponível ou fora do prazo.')
 const id=r?.id||crypto.randomUUID()
 let stmt
 if(r)stmt=sql("UPDATE bookings SET date=?,start=? WHERE id=? AND status='Confirmado' AND date=? AND start=? AND EXISTS(SELECT 1 FROM settings WHERE cfg=?)",date,start,r.id,r.date,r.start,cfg)
 else{
 check((role||q.agree===true)&&str(name,80).length>=2&&okphone(phone)&&typeof q.note==='string'&&q.note.length<=300,'Verifique o nome, o WhatsApp e o aceite.')
 await limit('book'+ip,all?150:25)
 stmt=sql("INSERT INTO bookings SELECT ?,?,?,?,?,?,?,?,?,?,'Confirmado' WHERE EXISTS(SELECT 1 FROM settings WHERE cfg=?) AND (SELECT count(*) FROM bookings WHERE owner=? AND date>=? AND status='Confirmado')<10",id,all?crypto.randomUUID():owner,barber,date,start,s.duration,name.trim(),phone,s.name,s.price,cfg,owner,today)
 }
 try{
 let commands=[stmt]
 if(!r)commands.push(sql('INSERT INTO details SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM bookings WHERE id=?)',id,profile.unit,unit(profile.unit).address||'',q.note,Math.floor(now/1000),Math.floor(now/1000),id),sql("INSERT INTO notificacoes SELECT ?,?,'pendente' WHERE EXISTS(SELECT 1 FROM bookings WHERE id=?)",id,(stamp(date,start)-86400000)/1000,id))
 check((await db.batch(commands))[0].meta.changes,'Atualize a agenda ou confira suas reservas ativas.')
 }catch(e){if(/slot_taken|UNIQUE constraint/.test(String(e)))throw new RangeError('Este horário acabou de ser reservado. Escolha outro.');throw e}
 notify(barber);return {id}
 }
 check(op==='state')
 const records=(await sql("SELECT b.id,b.barber,b.date,b.start,b.duration,b.name,b.service,b.price,b.status,d.unit,d.address"+(role?",b.phone,d.note":"")+" FROM bookings b LEFT JOIN details d ON b.id=d.id WHERE "+(all?'1':role?'b.barber=?':'b.owner=?')+' ORDER BY b.rowid DESC',...(all?[]:[role||owner])).all()).results
 const busy=(await sql("SELECT date,start,duration,barber FROM bookings WHERE date>=? AND status!='Cancelado'",today).all()).results
 const photos=Object.fromEntries((await sql('SELECT * FROM portraits').all()).results.map(x=>[x.barber,x.photo]))
 const notices=role?(await sql('SELECT * FROM notices WHERE '+(all?'1':'barber=?')+' ORDER BY seq DESC LIMIT 100',...(all?[]:[role])).all()).results:[]
 if(!all){
 delete config.email
 config.units=config.units.filter(u=>u.active)
 for(let [n,b] of Object.entries(config.by)){
 if((role&&n!==role)||(!role&&(!b.active||!unit(b.unit)))){delete config.by[n];delete photos[n];continue}
 delete b.email;b.services=b.services.filter(s=>s.active)
 }
 }
 const messages=all?(await sql('SELECT * FROM contacts ORDER BY created DESC LIMIT 100').all()).results:[]
 const events=all?(await sql('SELECT action,n FROM events WHERE day=?',today).all()).results:[]
 return {...config,events,photos,records,busy:role&&!all?busy.filter(b=>b.barber===role):busy,role,notices,key:role&&j?publicKey(j):null,messages}
}
const pages={'/':'Abertura','/home':'Barbearia desde 2017','/servicos':'Serviços e preços','/equipe':'Nossa equipe','/galeria':'Galeria','/unidades':'Unidades','/agendar':'Agendar horário','/minha-agenda':'Minha agenda','/contato':'Contato e dúvidas','/politica-de-privacidade':'Privacidade'}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
export default {async fetch(req,env,ctx){
 const {pathname,origin}=new URL(req.url),path=pathname.replace(/\/$/,'')||'/',priv=path==='/admin'||path.startsWith('/admin/')
 function out(body,type='text/plain',status=200,headers={}){return new Response(body,{status,headers:{'Cache-Control':'no-store','Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",'Referrer-Policy':'no-referrer',...(priv?{'X-Robots-Tag':'noindex, nofollow'}:{}),...headers}})}
 const json=(v,s=200,h)=>out(JSON.stringify(v),'application/json',s,h)
 const file=(a,t)=>new Response(a,{headers:{'Content-Type':t,'Cache-Control':'public,max-age=86400'}})
 if(path==='/sw.js')return out(sw,'text/javascript')
 if(path==='/app.webmanifest')return out(manifest,'application/manifest+json')
 if(path==='/icon192.png')return file(bytes(small),'image/png')
 if(path==='/icon.png'||path==='/icon512.png')return file(bytes(icon),'image/png')
 if(path.startsWith('/assets/')&&Object.hasOwn(assets,path.slice(8)))return file(bytes(assets[path.slice(8)]),path.endsWith('woff')?'font/woff':path.endsWith('.jpg')?'image/jpeg':'image/webp')
 if(path.startsWith('/foto/')){
 const p=await env.DB.prepare('SELECT data FROM media WHERE id=?').bind(path.slice(6)).first()
 return p?file(bytes(p.data.split(',')[1]),'image/jpeg'):out('',undefined,404)
 }
 if(path==='/robots.txt')return out('User-agent: *\nDisallow: /admin\nSitemap: '+origin+'/sitemap.xml')
 if(path==='/sitemap.xml')return out('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+Object.keys(pages).map(p=>'<url><loc>'+origin+p+'</loc></url>').join('')+'</urlset>','application/xml')
 const token=priv?req.headers.get('cookie')?.match(/(?:^|; *)sr6=([a-f0-9-]+)/)?.[1]:null,ip=req.headers.get('cf-connecting-ip')||'local'
 const call=q=>api(env,{...q,token},ip,ctx,origin)
 try{
 if(req.method==='POST'&&(path==='/agenda-data'||path==='/admin/api')){
 check(req.headers.get('content-type')==='application/json'&&(!req.headers.has('origin')||req.headers.get('origin')===origin))
 let raw=await req.text();check(raw.length<200000)
 let q=JSON.parse(raw)
 check(/^[0-9a-f]{40}$/.test(q.owner))
 if(!priv)check(['state','event','contact','lookup','book','move','status','gallery'].includes(q.op))
 if(priv&&q.op!=='login'&&!token)return json({error:'Sessão encerrada.'},401)
 if(priv&&q.op==='login'&&token)try{if((await call({op:'gate'})).role)return json({ok:true})}catch{}
 let result=await call(q)
 if(['login','logout'].includes(q.op))return json({ok:true},200,{'Set-Cookie':'sr6='+(result.token||'')+'; Path=/admin; Max-Age='+(result.token?43200:0)+'; Secure; HttpOnly; SameSite=Strict'})
 return json(result)
 }
 if(req.method!=='GET'&&req.method!=='HEAD')return out('Método inválido',undefined,405)
 let title=pages[path],content=client,ld='',desc=''
 if(priv){
 let role=null
 if(token)try{role=(await call({op:'gate'})).role}catch{}
 if(!role&&path!=='/admin/login')return out('',undefined,302,{Location:'/admin/login','Set-Cookie':'sr6=; Path=/admin; Max-Age=0; Secure; HttpOnly; SameSite=Strict'})
 if(role&&path==='/admin/login')return out('',undefined,302,{Location:'/admin'})
 if(role&&role!==admin&&!['/admin','/admin/agenda','/admin/configuracoes'].includes(path))return out('Acesso restrito',undefined,403)
 title='Equipe';content=role?panel:loginJS
 }else if(path==='/unidades'||path.startsWith('/unidades/')){
 const u=(await call({op:'catalogUnits'})).units.filter(x=>path==='/unidades'||x.id===path.slice(10))
 if(path!=='/unidades'&&u.length)title='Barbearia em '+u[0].name
 ld='<script type="application/ld+json">'+JSON.stringify(u.map(x=>({'@context':'https://schema.org','@type':'HairSalon',name:x.name,address:x.address||undefined,telephone:x.phone||undefined,url:origin+'/unidades/'+x.id,openingHours:x.week?.flatMap((h,i)=>h.length?['Su Mo Tu We Th Fr Sa'.split(' ')[i]+' '+clock(h[0])+'-'+clock(h[3])]:[])}))).replaceAll('<','\\u003c')+'</script>'
 }
 if(!title)return out('Página não encontrada',undefined,404)
 desc=title+' na SR Barbearia. Consulte serviços, profissionais e horários disponíveis.'
 return out(shell.replace('TITLE',esc(title)+' | SR Barbearia').replace('DESCRIPTION',esc(desc)).replace('ORIGIN',origin).replace('STYLES',()=>css).replace('SCHEMA',()=>ld).replace('SCRIPT',()=>common+'\n'+content),'text/html')
 }catch(e){const bad=e instanceof SyntaxError||e instanceof TypeError||e instanceof RangeError;return json({error:e instanceof RangeError?e.message:bad?'Dados inválidos.':'Agenda indisponível. Tente novamente.'},bad?400:503)}
}}
async function whatsapp(env,n,op,old,date,start){
 const {version,sender,template,recipients}=JSON.parse(env.SR_WA_CONFIG)
 const to=recipients?.[n]
 if(!/^v[0-9]+[.][0-9]+$/.test(version)||!/^\d+$/.test(sender)||!/^55\d{10,11}$/.test(to)||!template)return
 let day=op==='status'?old.date:date,minute=op==='status'?old.start:start
 const parameters=[op==='book'?'Nova reserva':op==='move'?'Reagendamento':'Cancelamento',day.split('-').reverse().join('/'),String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0')].map(text=>({type:'text',text}))
 const res=await fetch('https://graph.facebook.com/'+version+'/'+sender+'/messages',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+env.SR_WA_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to,type:'template',template:{name:template,language:{code:'pt_BR'},components:[{type:'body',parameters}]}})})
 if(!res.ok)console.warn('WhatsApp API',res.status)
}
