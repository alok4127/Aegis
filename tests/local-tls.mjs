import {existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
export function tlsFixture(){
 const exe='C:/Program Files/Git/usr/bin/openssl.exe'
 const data=execFileSync(existsSync(exe)?exe:'openssl',['req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost','-addext','basicConstraints=CA:FALSE','-days','1','-keyout','-','-out','-'],{stdio:'pipe',windowsHide:true}).toString()
 const split=data.indexOf('-----BEGIN CERTIFICATE')
 if(split<1)throw Error('Certificate generation failed')
 return {key:data.slice(0,split),cert:data.slice(split)}
}
