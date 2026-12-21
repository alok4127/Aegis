import { Link2,CircleAlert,CircleHelp,ShieldAlert,ShieldCheck,LifeBuoy,ArrowRight } from 'lucide-react'
import { labels,signals,nextSteps,type Report } from './signals.ts'
import type { Destination } from './engine.ts'
import { Evidence } from './Coverage.tsx'
function DomainReview({ items }: { items: Destination[] }) {
  if (!items.length) return null
  const domains = Array.from(new Map(items.map((d) => [JSON.stringify(d), d])).values())
  const reference = domains[0].reference
  return (
    <div className="domain-review">
      <h3>
        <Link2 size={18} /> Domains checked
      </h3>
      {reference && (
        <p className="reference">
          Compared with <bdi dir="ltr">{reference}</bdi>. A matching domain cannot verify the sender or
          page.
        </p>
      )}
      {domains.map((item, i) => (
        <div key={i} className="domain-row">
          <span className="domain-source">{item.source}</span>
          <div>
            <bdi dir="ltr">{item.domain}</bdi>
            {reference && (
              <small className={item.domain === reference ? '' : 'caution'}>
                {item.domain === reference ? 'Matches reference' : 'Different domain'}
              </small>
            )}
          </div>
          <span className={item.listed ? 'match' : item.warnings.length ? 'caution' : ''}>
            {item.listed
              ? 'Warning list match'
              : item.warnings.length
                ? signals[item.warnings[0]][1]
                : item.listed === null
                  ? 'List unavailable'
                  : 'No list match'}
          </span>
        </div>
      ))}
      <p className="fine">
        Only domains are shown. No page was visited. A missing match cannot establish safety. These
        details are excluded from history.
      </p>
    </div>
  )
}
export function Details({report:r,domains=[],notes=[],languageChecked=false,help}:{report:Report;domains?:Destination[];notes?:string[];languageChecked?:boolean;help?:()=>void}){
  const [first,...steps]=nextSteps(r)
  const Icon=r.level==='low'?ShieldCheck:r.level==='verify'||r.level==='unknown'?CircleHelp:ShieldAlert
  const title=labels[r.level][0]
  const unavailable=notes.filter(note=>/unavailable|unable to|could not|skipped|no decodable|too (short|quiet)/i.test(note))
  const findings=notes.filter(note=>!unavailable.includes(note))
  if((r.links || r.partial) && r.feed!=='available') unavailable.unshift('Domain list '+r.feed+'. Address rules still apply. Check Guard for list details.')
  if(r.partial)unavailable.push('Some addresses could not be checked. The limit is 20 links plus sender domains.')
  return <>
    <div className={'verdict '+r.level}><Icon size={32}/><div><h2>{title}</h2><p>{labels[r.level][1]}</p></div></div>
    <section className="priority"><ArrowRight size={19}/><div><strong>What to do first</strong><p>{first}</p>
      {help&&<button className="how" onClick={help}><LifeBuoy size={16}/>Already acted?</button>}
    </div></section>
    {r.reasons.length>0&&<><h3>Warning signs</h3>
    <div className="reasons">{r.reasons.map(id=><div key={id}><CircleAlert size={18}/><div><strong>{signals[id][1]}</strong><p>{signals[id][2]}</p></div></div>)}</div></>}
    <DomainReview items={domains}/>
    {findings.length>0&&<><h3>Additional findings</h3><ul>{findings.map((n,i)=><li key={i}>{n}</li>)}</ul></>}
    {unavailable.length>0&&<section className="unavailable" role="note"><h3>Checks not completed</h3><ul>{unavailable.map((n,i)=><li key={i}>{n}</li>)}</ul></section>}
    {help&&<Evidence report={r} languageChecked={languageChecked}/>}
    <p className="fine">{r.links>0&&r.links+' '+(r.links===1?'address':'addresses')+' checked. '}Links were not opened. Aegis cannot verify identity or rule out scams.</p>
    {steps.length>0&&<><h3>Next steps</h3><ul>{steps.map(step=><li key={step}>{step}</li>)}</ul></>}
  </>
}
