// Fixed-width 96-bit entries, sorted in byte order by the web build.
export type Packed = {path:string;digest:string;count:number}
export function indexOfDomains(bytes: Uint8Array) {
  if (!bytes.length || bytes.length % 12) throw Error('Incomplete domain index')
  const size=bytes.length/12
  return {size,has(key:string) {
    const target=atob(key)
    if (target.length !== 12) return false
    let lo=0,hi=size
    while(lo<hi){
      const mid=(lo+hi)>>>1
      let diff=0
      for(let i=0;i<12 && !diff;i++)diff=bytes[mid*12+i]-target.charCodeAt(i)
      if(!diff)return true
      if(diff<0)lo=mid+1
      else hi=mid
    }
    return false
  }}
}
export async function loadIndex({path,digest,count}:Packed){
  const verify=async (response:Response)=>{
    if(!response.ok)throw Error('Domain index missing')
    const bytes=await response.arrayBuffer()
    if(bytes.byteLength!==count*12)throw Error('Incomplete domain index')
    const hash=await crypto.subtle.digest('SHA-256', bytes)
    if(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')!==digest)
      throw Error('Domain index failed verification')
    return {bytes,index:indexOfDomains(new Uint8Array(bytes))}
  }
  let cache: Cache|undefined
  try{
    cache=await caches.open('aegis-domain-index-v1')
    const saved=await cache.match(path)
    if(saved)return (await verify(saved)).index
  }catch{/* A fresh copy must pass the same check. */}
  const {index,bytes}=await verify(await fetch(path,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000)}))
  if(cache){
    try{
      await cache.put(path,new Response(bytes))
      for(const key of await cache.keys())if(new URL(key.url).pathname!==path)await cache.delete(key)
    }catch{/* Quota or private mode. The verified in-memory list is still usable. */}
  }
  return index
}
