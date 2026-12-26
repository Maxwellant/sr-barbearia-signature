const iso=t=>new Date(t-10800000).toISOString().slice(0,10),stamp=(d,m)=>Date.parse(d+'T00:00:00-03:00')+60000*m
const dayPlus=(d,n)=>iso(stamp(d,n*1440)),clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
function intervals(c,n,d){
 const b=c.by[n],u=c.units.find(x=>x.id===b?.unit),i=new Date(d).getUTCDay()
 if(!b?.active||!u?.active||c.holidays.includes(d)||b.off.includes(i))return []
 const list=h=>h?.length?[[h[0],h[1]],[h[2],h[3]]]:[]
 let x=list(b.week?.[i]??b.hours),y=list(u.week?.[i]??[0,720,720,1440])
 return x.flatMap(([a,z])=>y.map(([m,k])=>[Math.max(a,m),Math.min(z,k)])).filter(([a,z])=>z>a).sort((a,b)=>a[0]-b[0]).reduce((l,r)=>{if(l.length&&l.at(-1)[1]===r[0])l.at(-1)[1]=r[1];else l.push(r);return l},[])
}
function grid(c,n,d,len,busy=[],skip=null,now=Date.now()){
 const b=c.by[n],out=[]
 if(!b||d<iso(now)||d>dayPlus(iso(now),c.max))return out
 let rows=busy.filter(x=>x.date===d&&x.barber===n&&x.status!=='Cancelado'&&!(skip&&skip.date===d&&skip.start===x.start))
 for(let [a,z] of intervals(c,n,d))for(let m=Math.ceil(a/60)*60;m+len<=z;m+=60){
 let end=m+len
 if(stamp(d,m)<now+c.min*60000||b.blocks.some(x=>x.date===d&&x.from<end+c.gap&&x.to>m))continue
 out.push({m,free:!rows.some(r=>r.start<end+c.gap&&m<r.start+r.duration+c.gap)})
 }
 return out
}
