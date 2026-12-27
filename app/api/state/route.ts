import {createRemoteJWKSet,jwtVerify} from 'jose'
import {env} from 'cloudflare:workers'
export const dynamic='force-dynamic'
const reply=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const valid=(s:any,n:number)=>typeof s==='string'&&s.trim()&&s.length<=n
const price=(v:any)=>Number.isSafeInteger(v)&&v>0&&v<=10000000
const web='https://briefly-campus-1427.vercel.app'
function cors(r:Request,response:Response){
 response.headers.set('Vary','Origin')
 if(r.headers.get('origin')===web){
  response.headers.set('Access-Control-Allow-Origin',web)
  response.headers.set('Access-Control-Allow-Credentials','true')
  response.headers.set('Access-Control-Allow-Methods','GET, POST, OPTIONS')
  response.headers.set('Access-Control-Allow-Headers','Content-Type')
 }
 return response
}
export async function OPTIONS(r:Request){return cors(r,new Response(null,{status:204}))}
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
async function googleSubject(token:string,clientId:string){
 if(!clientId||!token||token.length>6500)return null
 try{
  const {payload}=await jwtVerify(token,keys,{
   audience:clientId,issuer:['https://accounts.google.com','accounts.google.com'],
   algorithms:['RS256'],requiredClaims:['exp','iat','sub'],maxTokenAge:'1h',clockTolerance:5
  })
  if(payload.azp&&payload.azp!==clientId)return null
  return payload.sub&&payload.sub.length<=255?payload.sub:null
 }catch{return null}
}
async function handle(r:Request){
 const sql=(s:string,...params:any[])=>env.DB.prepare(s).bind(...params)
 const clientId=env.GOOGLE_CLIENT_ID||''
 if(r.method==='GET'&&new URL(r.url).searchParams.get('google')==='config')return reply({clientId})
 let uid=r.headers.get('oai-authenticated-user-id')
 const token=r.headers.get('x-briefly-google')
 if(token!==null){
  const sub=await googleSubject(token,clientId)
  if(!sub)return reply({error:'Sign in with Google again.'},401)
  const link:any=await sql('SELECT member FROM google_links WHERE subject=?',sub).first()
  uid=link?.member||'google:'+sub
 }
 if(!uid)return reply({error:'Sign in required'},401)
 const me:any=await sql('SELECT name,role FROM members WHERE uid=?',uid).first()
 const client=me?.role==='Client'
 if(r.method==='GET'){
  if(!me)return reply({me:null,jobs:[]})
  const {results}:any=await sql(`SELECT j.id,j.title,j.cat,j.amount,j.due,j.time,j.description AS "desc",j.level,m.name AS author,
  (SELECT count(*) FROM offers WHERE job=j.id) AS count,
  EXISTS(SELECT 1 FROM bookmarks WHERE job=j.id AND student=?) AS saved,
  CASE WHEN j.stage>0 THEN j.stage WHEN o.price IS NOT NULL THEN 1 ELSE 0 END AS state,
  o.price AS bid,o.note,w.name AS worker,j.delivery
  FROM jobs j JOIN members m ON j.owner=m.uid LEFT JOIN members w ON j.winner=w.uid
  LEFT JOIN offers o ON o.job=j.id AND o.student=${client?'j.winner':'?'}
  WHERE ${client?'j.owner=?':'(j.stage=0 AND (j.due>unixepoch()*1000 OR o.price IS NOT NULL)) OR j.winner=?'} ORDER BY j.time DESC`,uid,...(client?[uid]:[uid,uid])).all()
  if(client){
   const offers=await sql('SELECT o.job,o.rowid AS ref,o.price,o.note,m.name FROM offers o JOIN jobs j ON o.job=j.id JOIN members m ON m.uid=o.student WHERE j.owner=? AND j.stage=0',uid).all()
   for(const j of results){j.offers=offers.results.filter((x:any)=>x.job===j.id);if(j.offers.length)j.state=1}
  }
  if(!token)me.linked=!!await sql('SELECT 1 FROM google_links WHERE member=?',uid).first()
  return reply({me,jobs:results})
 }
 if(r.headers.get('content-type')!=='application/json'||(r.headers.get('sec-fetch-site')==='cross-site'&&r.headers.get('origin')!==web))return reply({},403)
 const body=await r.text()
 if(body.length>12000)return reply({},413)
 const f=JSON.parse(body),id=f.id,now=Date.now()
 if(f.action==='linkGoogle'){
  if(!me||token!==null||r.headers.get('origin')!==web||typeof f.credential!=='string')return reply({},403)
  const subject=await googleSubject(f.credential,clientId)
  if(!subject)return reply({error:'Google verification failed.'},403)
  const linked=await sql('INSERT OR IGNORE INTO google_links(subject,member) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM members WHERE uid=?)',subject,uid,'google:'+subject).run()
  return linked.meta.changes?reply({ok:true}):reply({error:'One of these accounts already has a Google profile.'},409)
 }
 let query
 if(!me){
  if(f.action==='join'&&['Client','Student'].includes(f.role)&&valid(f.name,50))query=sql('INSERT OR IGNORE INTO members VALUES(?,?,?)',uid,f.name.trim(),f.role)
 }else if(client){
  if(f.action==='post'&&valid(f.title,90)&&valid(f.desc,2000)&&Number.isInteger(f.cat)&&f.cat>=0&&f.cat<6&&price(f.amount)&&Number.isSafeInteger(f.due)&&f.due>now&&f.due<now+3650*86400000&&['Beginner','Intermediate','Advanced'].includes(f.level))
   query=sql('INSERT INTO jobs(owner,title,cat,amount,due,time,description,level) VALUES(?,?,?,?,?,?,?,?)',uid,f.title.trim(),f.cat,f.amount,f.due,now,f.desc.trim(),f.level)
  if(f.action==='accept')query=sql('UPDATE jobs SET winner=(SELECT student FROM offers WHERE job=? AND rowid=?),stage=2 WHERE id=? AND owner=? AND stage=0 AND due>? AND EXISTS(SELECT 1 FROM offers WHERE job=? AND rowid=?)',id,f.ref,id,uid,now,id,f.ref)
  if(f.action==='approve')query=sql('UPDATE jobs SET stage=4 WHERE id=? AND owner=? AND stage=3',id,uid)
  if(f.action==='revise')query=sql('UPDATE jobs SET stage=2,delivery=NULL WHERE id=? AND owner=? AND stage=3',id,uid)
  if(f.action==='close')query=sql('UPDATE jobs SET stage=5 WHERE id=? AND owner=? AND stage=0',id,uid)
 }else{
  if(f.action==='bid'&&price(f.bid)&&valid(f.note,1500))query=sql('INSERT OR IGNORE INTO offers(job,student,price,note) SELECT id,?,?,? FROM jobs WHERE id=? AND stage=0 AND due>? AND amount>=?',uid,f.bid,f.note.trim(),id,now,f.bid)
  if(f.action==='withdraw')query=sql('DELETE FROM offers WHERE student=? AND job=? AND EXISTS(SELECT 1 FROM jobs WHERE id=? AND stage=0)',uid,id,id)
  if(f.action==='deliver'&&valid(f.delivery,3000))query=sql('UPDATE jobs SET stage=3,delivery=? WHERE id=? AND winner=? AND stage=2',f.delivery.trim(),id,uid)
  if(f.action==='save')query=sql('INSERT OR IGNORE INTO bookmarks SELECT id,? FROM jobs WHERE id=? AND (stage=0 OR winner=?)',uid,id,uid)
  if(f.action==='remove')query=sql('DELETE FROM bookmarks WHERE job=? AND student=?',id,uid)
 }
 if(!query)return reply({error:'Check your role and form details.'},403)
 const result=await query.run()
 return result.meta.changes?reply({ok:true}):reply({error:'This assignment changed or expired. Please refresh.'},409)
}
export async function GET(r:Request){return cors(r,await handle(r))}
export async function POST(r:Request){try{return cors(r,await handle(r))}catch{return reply({error:'Request failed. Check the details and retry.'},400)}}
