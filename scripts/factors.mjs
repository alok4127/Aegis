import { createHmac, randomBytes, createCipheriv, createDecipheriv, timingSafeEqual, hkdfSync, createHash } from 'node:crypto'

const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function base32(seed){
 let result='', buffer=0,bits=0
 for(const b of seed){
  buffer=(buffer<<8)|b
  bits+=8
  while(bits>=5){bits-=5;result+=alphabet[(buffer>>>bits)&31]}
 }
 return result
}
// RFC 6238 with the common six-digit, 30-second SHA-1 authenticator profile.
export function totp(seed, step){
 const counter=Buffer.alloc(8)
 counter.writeBigUInt64BE(BigInt(step))
 const mac=createHmac('sha1',seed).update(counter).digest()
 return String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
}
const key=(auth,id)=>hkdfSync('sha256', Buffer.from(auth,'hex'), Buffer.from(id,'hex'),'Aegis authenticator v1',32)
const digest=s=>createHash('sha256').update(s).digest('hex')
function seal(auth,id,seed){
 const iv=randomBytes(12)
 const cipher=createCipheriv('aes-256-gcm',key(auth,id),iv)
 return Buffer.concat([iv,cipher.update(seed),cipher.final(),cipher.getAuthTag()]).toString('hex')
}
function open(auth,id,box){
 const b=Buffer.from(box,'hex')
 const cipher=createDecipheriv('aes-256-gcm',key(auth,id),b.subarray(0,12))
 cipher.setAuthTag(b.subarray(-16))
 return Buffer.concat([cipher.update(b.subarray(12,-16)),cipher.final()])
}
export function factors(db,clock,limit,check){
 db.exec('CREATE TABLE IF NOT EXISTS factors(id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,box TEXT NOT NULL,recovery TEXT NOT NULL,last INTEGER NOT NULL)')
 const lookup=db.prepare('SELECT * FROM factors WHERE id=?')
 const pending=new Map(), sessions=new Map()
 function purge(now){
  for(const map of [pending,sessions])for(const [k,v] of map)if(v.until<=now)map.delete(k)
 }
 function revoke(id){
  pending.delete(id)
  for(const [k,v] of sessions)if(v.id===id)sessions.delete(k)
 }
 function grant(id){
   const ticket=randomBytes(32).toString('hex')
   sessions.set(digest(ticket),{id,until:clock()+900000})
   return ticket
 }
 function verify(id,seed,code,last){
   limit('otp-'+id,6)
   const current=Math.floor(clock()/30000)
   const step=[current,current-1,current+1].find(n=>n>=0&&n>last&&typeof code==='string'&&/^\d{6}$/.test(code)&&timingSafeEqual(Buffer.from(totp(seed,n)),Buffer.from(code)))
   check(step!==undefined,'Enter a fresh six-digit code. Check your clock or wait for the next code.',401)
   return step
 }
 // The account key is verified by accounts.handle before entering this module.
 // Only the two credential challenges may run without a current factor session.
 function signIn(id,auth,data){
   const row=lookup.get(id)
   if(!row)return {}
   if(!data.code)return {challenge:true}
   const step=verify(id,open(auth,id,row.box),data.code,row.last)
   const updated=db.prepare('UPDATE factors SET last=? WHERE id=? AND last<?').run(step,id,step)
   check(updated.changes===1,'Use a fresh code.',401)
   return {ticket:grant(id)}
 }
 function recover(id,data){
   const row=lookup.get(id)
   limit('recovery-'+id,4)
   check(row&&typeof data.recovery==='string'&&/^[a-f0-9]{32}$/.test(data.recovery)&&timingSafeEqual(Buffer.from(row.recovery),Buffer.from(digest(data.recovery))),'Recovery key rejected.',401)
   db.prepare('DELETE FROM factors WHERE id=?').run(id)
   revoke(id)
   return {}
 }
 function activate(id,auth,data){
   const row=lookup.get(id)
   const item=pending.get(id)
   check(item&&!row,'Start authenticator setup again.',409)
   const step=verify(id,open(auth,id,item.box),data.code,-1)
   db.prepare('INSERT INTO factors VALUES(?,?,?,?)').run(id,item.box,item.hash,step)
   revoke(id)
   return {ticket:grant(id)}
 }
 function disable(id,auth,data){
   const row=lookup.get(id)
    check(row,'Two-step sign-in is already off.',409)
    verify(id,open(auth,id,row.box),data.code,row.last)
    db.prepare('DELETE FROM factors WHERE id=?').run(id)
    revoke(id)
    return {}
 }
 function authorize(action,id,auth,ticket,data){
  const row=lookup.get(id)
  const session=digest(ticket)
  if(row)check(sessions.get(session)?.id===id,'Unlock again with your account key and authenticator.',401)
  if(action==='lock'){
    sessions.delete(session)
    return {}
  }
  if(action==='setup'){
    check(!row,'Two-step sign-in is already active.',409)
    limit('setup-'+id,4)
    const seed=randomBytes(20), recovery=randomBytes(16).toString('hex')
    pending.set(id,{box:seal(auth,id,seed),hash:digest(recovery),until:clock()+300000})
    return {seed:base32(seed),recovery}
  }
  if(action==='activate')return activate(id,auth,data)
  if(action==='disable')return disable(id,auth,data)
  if(action==='endsessions'){
    check(row,'Two-step sign-in is off.',409)
    revoke(id)
    return {ticket:grant(id)}
  }
  return null
 }
 function rotate(id,auth,next){
  const row=lookup.get(id)
  if(row)db.prepare('UPDATE factors SET box=? WHERE id=?').run(seal(next,id,open(auth,id,row.box)),id)
  revoke(id)
  return row?{ticket:grant(id)}:{}
 }
 return {enabled:id=>!!lookup.get(id),purge,signIn,recover,authorize,revoke,rotate}
}
