import assert from 'node:assert/strict'
import {test} from 'node:test'
import {randomBytes} from 'node:crypto'
import http from 'node:http'
import {once} from 'node:events'
import {accounts} from '../scripts/accounts.mjs'
import {totp} from '../scripts/factors.mjs'
export function codeFor(secret,time=Date.now()){
  const bits=[...secret].map(c=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0')).join('')
  return totp(Buffer.from(bits.match(/.{8}/g).map(s=>parseInt(s,2))),Math.floor(time/30000))
}
test('TOTP matches RFC 6238 SHA1 test vectors reduced to six digits',()=>{
 const seed=Buffer.from('12345678901234567890')
 assert.equal(totp(seed,1),'287082')
 assert.equal(totp(seed,Math.floor(1111111109/30)),'081804')
})
test('Two-step gate protects data, rotates credentials, expires sessions and rejects reuse',async t=>{
 let now=Date.now()
 const server=http.createServer()
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const origin='http://127.0.0.1:'+server.address().port
 const store=accounts({path:':memory:',origin,clock:()=>now,env:{}})
 server.on('request',store.api)
 t.after(()=>{server.close();store.close()})
 let auth=randomBytes(32).toString('hex')
 async function call(action,data={},ticket='',status=200){
   const r=await fetch(origin+'/api/'+action,{method:'POST',headers:{origin,'content-type':'application/json','x-aegis':'1',authorization:'Bearer '+auth+(ticket?'.'+ticket:'')},body:JSON.stringify(data)})
   const body=await r.json()
   assert.equal(r.status,status,action+' '+(body.error||''))
   return body
 }
 await call('register')
 const expired=await call('setup')
 now+=301000
 await call('activate',{code:codeFor(expired.seed,now)},'',409)
 const {seed,recovery}=await call('setup')
 const current=()=>({code:codeFor(seed,now)})
 await call('activate',{code:'invalid'},'',401)
 const {ticket}=await call('activate',current())
 assert.ok(ticket)
 assert.deepEqual(await call('signin'),{challenge:true})
 for(const action of ['pull','status','rotate','push','delete','plan','setup','disable','endsessions']) await call(action,{},'',401)
 await call('signin',current(),'',401)
 now+=30000
 const second=await call('signin',current())
 assert.equal((await call('status',{},ticket)).mfa,true)
 const third=await call('endsessions',{},second.ticket)
 await call('status',{},ticket,401)
 const next=randomBytes(32).toString('hex')
 const rotated=await call('rotate',{rev:0,next,box:null},third.ticket)
 await call('status',{},third.ticket,401)
 auth=next
 await call('status',{},third.ticket,401)
 await call('status',{},rotated.ticket)
 now+=901000
 await call('status',{},rotated.ticket,401)
 const fourth=await call('signin',current())
 await call('lock',{},fourth.ticket)
 await call('pull',{},fourth.ticket,401)
 await call('recover',{recovery:'0'.repeat(32)},'',401)
 assert.equal((await call('recover',{recovery})).mfa,false)
 await call('recover',{recovery},'',401)
 const again=await call('setup')
 const fresh=await call('activate',{code:codeFor(again.seed,now)})
 now+=60000
 assert.equal((await call('disable',{code:codeFor(again.seed,now)},fresh.ticket)).mfa,false)
 await call('pull')
})
