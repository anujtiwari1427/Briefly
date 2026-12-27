import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
const db = new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0001_market.sql','utf8'))
globalThis.env={DB:{prepare:sql=>({bind:(...args)=>{
 const s=db.prepare(sql)
 return {first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})}
}})}}
const code=stripTypeScriptTypes(readFileSync('app/api/state/route.ts','utf8').replace(/^import .*cloudflare:workers.*$/m,''))
const api=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
async function run(user,body,status=200){
 const method=body?'POST':'GET'
 const r=await api[method](new Request('https://example.org/api/state',{method,headers:{'oai-authenticated-user-id':user,'content-type':'application/json'},body:JSON.stringify(body)}))
 const x=await r.json()
 assert.equal(r.status,status,JSON.stringify({user,body,x}))
 return x.jobs
}
await run('',undefined,401)
for(const name of ['a','b','c','d'])await run(name,{action:'join',name,role:name<'c'?'Client':'Student'})
await run('c',{action:'join',name:'c',role:'Client'},403)
const post={action:'post',title:'Portfolio',desc:'Create a portfolio',cat:0,amount:2000,due:Date.now()+86400000,level:'Intermediate'}
await run('c',post,403)
await run('a',post)
assert.equal((await run('b')).length,0)
const bid={action:'bid',id:1,bid:1500,note:'My proposal'}
await run('c',bid)
await run('c',bid,409)
assert.equal((await run('d'))[0].note,null)
await run('d',{...bid,bid:1000})
const offers=(await run('a'))[0].offers
assert.equal(offers.length,2)
const accept={action:'accept',id:1,ref:offers.find(x=>x.name==='c').ref}
await run('b',accept,409)
await run('a',accept)
assert.equal((await run('d')).length,0)
const deliver={action:'deliver',id:1,delivery:'Ready'}
await run('d',deliver,409)
await run('c',deliver)
await run('a',{action:'approve',id:1})
assert.equal((await run('c'))[0].state,4)
console.log('Passed account, ownership, privacy, bid and delivery checks')
const url='https://example.org/api/state'
for(const origin of ['https://briefly-campus-1427.vercel.app','https://example.invalid']){
 const r=await api.OPTIONS(new Request(url,{method:'OPTIONS',headers:{origin}}))
 assert.equal(r.headers.get('access-control-allow-origin'),origin.endsWith('.vercel.app')?origin:null)
}
