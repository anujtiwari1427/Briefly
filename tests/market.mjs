import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
const db = new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0001_market.sql','utf8'))
db.exec(readFileSync('drizzle/0002_google.sql','utf8'))
db.exec(readFileSync('drizzle/0003_email.sql','utf8'))
globalThis.env={DB:{prepare:sql=>({bind:(...args)=>{
 const s=db.prepare(sql)
 return {first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})}
}})}}
const code=stripTypeScriptTypes(readFileSync('app/api/state/route.ts','utf8').replace(/^import .*cloudflare:workers.*$/m,''))
const api=await import('data:text/javascript;base64,'+Buffer.from(code.replace("'jose'",JSON.stringify(import.meta.resolve('jose')))).toString('base64'))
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

// Exercise verification against a temporary local key, without Google credentials.
import {generateKeyPair,exportJWK,SignJWT} from 'jose'
const {privateKey,publicKey}=await generateKeyPair('RS256')
const jwk={...await exportJWK(publicKey),kid:'test',alg:'RS256'}
globalThis.fetch=async()=>Response.json({keys:[jwk]})
env.GOOGLE_CLIENT_ID='test.apps.googleusercontent.com'
const origin='https://briefly-campus-1427.vercel.app'
const credential=(aud,exp='5m')=>new SignJWT({})
 .setProtectedHeader({alg:'RS256',kid:'test'}).setIssuer('https://accounts.google.com')
 .setAudience(aud).setSubject('unit-test-user').setIssuedAt().setExpirationTime(exp).sign(privateKey)
const lookup=token=>api.GET(new Request(url,{headers:{'x-briefly-google':token}}))
assert.equal((await lookup('bad')).status,401)
assert.equal((await lookup(await credential('different-client'))).status,401)
assert.equal((await lookup(await credential(env.GOOGLE_CLIENT_ID,'-5m'))).status,401)
const token=await credential(env.GOOGLE_CLIENT_ID)
assert.equal((await (await lookup(token)).json()).me,null)
const link=uid=>api.POST(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json','oai-authenticated-user-id':uid},body:JSON.stringify({action:'linkGoogle',credential:token})}))
assert.equal((await link('c')).status,200)
assert.equal((await link('d')).status,409)
assert.equal((await (await lookup(token)).json()).me.name,'c')
console.log('Passed Google token and profile linking tests')

const issuer='https://briefly-test.clerk.accounts.dev'
env.CLERK_PUBLISHABLE_KEY='pk_test_'+btoa('briefly-test.clerk.accounts.dev$')
const mailToken=(azp=origin,sts='active',exp='60s')=>new SignJWT({azp,sts,sid:'sess_test'})
 .setProtectedHeader({alg:'RS256',kid:'test'}).setIssuer(issuer)
 .setSubject('user_example').setIssuedAt().setNotBefore('0s').setExpirationTime(exp).sign(privateKey)
const byEmail=value=>api.GET(new Request(url,{headers:{'x-briefly-email':value}}))
assert.equal((await byEmail('bad')).status,401)
assert.equal((await byEmail(await mailToken('https://wrong.example'))).status,401)
assert.equal((await byEmail(await mailToken(origin,'pending'))).status,401)
assert.equal((await byEmail(await mailToken(origin,'active','-1m'))).status,401)
const session=await mailToken()
assert.equal((await (await byEmail(session)).json()).me,null)
const addEmail=uid=>api.POST(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json','oai-authenticated-user-id':uid},body:JSON.stringify({action:'linkEmail',credential:session})}))
assert.equal((await addEmail('a')).status,200)
assert.equal((await addEmail('b')).status,409)
assert.equal((await (await byEmail(session)).json()).me.name,'a')
console.log('Passed email session and account isolation tests')
