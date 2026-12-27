// Same-origin Google credentials stay in a short-lived, HTTP-only cookie.
// Only the marketplace verifies identity and authorizes account actions.
const backend='https://briefly-campus-1427.myself-0853.chatgpt.site/api/state'
const origin='https://briefly-campus-1427.vercel.app'
const key='__Host-brieflyGoogle'
const cookie=(value,seconds)=>key+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+seconds
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 const post=req.method==='POST'
 if(!post&&req.method!=='GET')return res.status(405).end()
 if(post&&(req.headers.origin!==origin||req.headers['content-type']!=='application/json'))return res.status(403).end()
 const action=post?req.body?.action:''
 if(action==='logout'){
  res.setHeader('Set-Cookie',cookie('',0))
  return res.json({ok:true})
 }
 const config=!post&&req.query.config==='1'
 const login=action==='login'
 const token=login?req.body?.credential:req.cookies[key]
 if(!config&&(typeof token!=='string'||token.length>3800||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token)))return res.status(401).json({error:'Sign in required'})
 const write=post&&!login
 try{
  const upstream=await fetch(backend+(config?'?google=config':''),{
   method:write?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(12000),
   headers:config?{}:{'x-briefly-google':token,'content-type':'application/json'},
   body:write?JSON.stringify(req.body):undefined
  })
  const data=await upstream.json()
  if(login&&upstream.ok&&Array.isArray(data.jobs))res.setHeader('Set-Cookie',cookie(token,3600))
  else if(!config&&upstream.status===401)res.setHeader('Set-Cookie',cookie('',0))
  return res.status(upstream.status).json(data)
 }catch{return res.status(502).json({error:'Marketplace temporarily unavailable.'})}
}
