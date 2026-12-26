import {DatabaseSync} from 'node:sqlite'
export function mock(){
 const db=new DatabaseSync(':memory:')
 const prepare=s=>({bind(...a){return {run:()=>({meta:db.prepare(s).run(...a)}),first:()=>db.prepare(s).get(...a),all:()=>({results:db.prepare(s).all(...a)}),batch:()=>({results:db.prepare(s).all(...a)})}}})
 return {db,prepare,batch:arr=>Promise.resolve(arr.map(st=>({...st.batch(),meta:{changes:db.prepare("select changes() as n").get().n}})))}
}
