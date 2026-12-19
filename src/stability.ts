// These categories reflect a detector response, never the truthfulness of a speaker or scene.
export function consistency(values:number[]){
 if(values.length<2||!values.every(Number.isFinite))return 'unknown'
 const categories=new Set(values.map(x=>x>=2?'possible':x<=-2?'weak':'uncertain'))
 return categories.size===1?'consistent':'mixed'
}
