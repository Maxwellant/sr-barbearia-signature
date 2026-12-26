import {createServer} from 'node:http'
import worker from './dist/server/index.js'
import {mock} from './db.mjs'
import {createHash} from 'node:crypto'
const env={DB:mock(),SR_PREVIOUS:JSON.stringify(Object.fromEntries(['Administrador','Liu','Emerson','João'].map(n=>[n,createHash('sha256').update('local-sr-test').digest('hex')])))}
createServer(async(req,res)=>{
 const a=[];for await(const p of req)a.push(p)
 const r=await worker.fetch(new Request('http://localhost'+req.url,{method:req.method,headers:{'Content-Type':'application/json',cookie:req.headers.cookie||''},body:a.length?Buffer.concat(a):undefined}),env,{waitUntil(){}})
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
}).listen(Number(process.argv.includes('--port')?process.argv[process.argv.indexOf('--port')+1]:3000),'127.0.0.1')
