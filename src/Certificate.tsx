import {useState,useEffect,useRef} from 'react'
import {FileCheck2} from 'lucide-react'
type Info={matches:boolean;ca:boolean;when:'future'|'expired'|'current';from:string;to:string;fingerprint:string}
function domain(value:string){
 try{
 const u=new URL(value.includes('://')?value:'https://'+value)
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return ''
 return u.hostname.replace(/^\[|\]$/g,'')
 }catch{return ''}
}
export function Certificate({address}:{address:string}){
 const host=domain(address.trim())
 const [report,setReport]=useState<Info>()
 const [error,setError]=useState('')
 const [file,setFile]=useState<File>()
 const [busy,setBusy]=useState(false)
 const controller=useRef<AbortController|null>(null)
 useEffect(()=>{setReport(undefined);setError('');setBusy(false);return ()=>controller.current?.abort()},[host,file])
 if(location.hostname!=='127.0.0.1'||location.protocol!=='http:'||import.meta.env.DEV)return null
 async function inspect(){
  if(!file||!host||busy)return
  const job=new AbortController()
  controller.current=job
  setBusy(true);setReport(undefined);setError('')
  try{
   if(file.size<64||file.size>32768||!/(\.pem|\.crt|\.cer|\.der)$/i.test(file.name))throw Error()
   const bytes=new Uint8Array(await file.arrayBuffer())
   let encoded=''
   if(bytes[0]===48&&bytes[4]===48&&bytes[1]===130&&bytes[2]*256+bytes[3]===bytes.length-4)encoded=btoa(String.fromCharCode(...bytes))
   else{
    const pem=new TextDecoder().decode(bytes).trim().match(/^-----BEGIN CERTIFICATE-----\s+([A-Za-z0-9+/=\s]+)-----END CERTIFICATE-----$/)
    if(!pem)throw Error()
    encoded=pem[1].replace(/\s/g,'')
   }
   const response=await fetch('/api/certificate',{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.any([job.signal,AbortSignal.timeout(5000)]),headers:{'Content-Type':'application/json','X-Aegis':'1'},body:JSON.stringify({host,encoded})})
   if(!response.ok)throw Error()
   const data=await response.json()
   if(!job.signal.aborted)setReport(data)
  }catch{if(!job.signal.aborted)setError('Use one public X.509 certificate, up to 32 KB. Check that the local server is running.')}
  finally{if(!job.signal.aborted)setBusy(false)}
 }
 return <details className="directory">
 <summary><FileCheck2 size={16}/> Inspect a certificate <small>Optional</small></summary>
 <p>Use an existing public website certificate exported by your browser. Never upload a private key or open a suspicious link to obtain a certificate.</p>
 <label>Public certificate<input type="file" accept=".cer,.crt,.pem,.der" disabled={busy} onChange={e=>setFile(e.target.files?.[0])}/></label>
 <p style={{overflowWrap:'anywhere'}}>{host?'Check '+host+' against this file.':'Enter a website in the link field below.'} This sends the hostname and public certificate to Aegis on this PC for one check. No website is contacted. Nothing is saved.</p>
 <button type="button" className="secondary" style={{marginTop:12}} disabled={busy||!host||!file} onClick={inspect}>Check certificate locally</button>
 {error&&<p role="alert" className="error">{error}</p>}
 {report&&<div role="status" style={{overflowWrap:'anywhere'}}>
 <p><strong>{report.ca?'Certificate authority file. Choose the website certificate.':!report.matches?'Hostname mismatch. Pause before entering information.':report.when==='expired'?'Certificate has expired.':report.when==='future'?'Certificate is not yet valid.':'Hostname and dates match.'}</strong></p>
 <p>{report.matches?'Name matches':'Name does not match'} · {report.when==='current'?'Within validity period':report.when==='expired'?'Expired':'Not yet valid'} · {report.from.slice(0,10)} to {report.to.slice(0,10)} UTC</p>
 <p>SHA-256 · {report.fingerprint}</p>
 <p>The check cannot establish trust in the issuer, revocation status, the certificate currently served or the honesty of the site.</p>
 </div>}
 </details>
}
