import pageModel from '../src/pageModel.json' with { type: 'json' }
import { pageFeatures } from '../src/pageFeatures.ts'
import { pageDecision } from '../src/pageRisk.ts'
import { getDomain } from 'tldts'
import { analyze } from '../src/engine.ts'
import { labels, signals, nextSteps, type Report } from '../src/signals.ts'
import { feedStatus } from '../src/reputation.ts'
const get = (id: string) => document.getElementById(id)!
const permissions: chrome.permissions.Permissions = { permissions: ['webNavigation', 'notifications'] }
const toggle = get('toggle') as HTMLInputElement
const connections=get('connections') as HTMLInputElement
const access:chrome.permissions.Permissions={permissions:['webRequest'],origins:['https://*/*','http://*/*']}
connections.onchange=async()=>{
  try{
    if(connections.checked) await chrome.permissions.request(access)
    else await chrome.permissions.remove(access)
  }finally{await status();await run(false)}
}
async function status() {
  toggle.checked = await chrome.permissions.contains(permissions)
  get('advanced').hidden=!toggle.checked
  connections.checked=toggle.checked && await chrome.permissions.contains(access)
  get('connectionStatus').textContent=connections.checked?'Enabled for new visits. Certificate details depend on browser support.':'Off'
  get('state').textContent = toggle.checked ? 'Automatic checks enabled' : 'Manual checks only'
}
toggle.onchange = async () => {
  try {
    if (toggle.checked) await chrome.permissions.request(permissions)
    else {await chrome.permissions.remove(access);await chrome.permissions.remove(permissions);await run(false)}
  } finally {
    await status()
  }
}
async function run(queued: boolean) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const key = 'result' + tab.id
  const saved = (await chrome.storage.session.get(key))[key] as
    { report: Report | null; expires: number } | undefined
  await chrome.storage.session.remove(key)
  const pending = queued && saved && saved.expires > Date.now()
  const routeKey = 'route' + tab.id
  const info = (await chrome.storage.session.get(routeKey))[routeKey] as
    { documentId: string; expires: number; earlier: Report | null; server: boolean; redirect:boolean; hops:number;tls?:{state:string;count:number;fingerprint:string} } | undefined
  const route = get('redirect')
  const tls=get('tls')
  tls.hidden=true
  tls.textContent=''
  if(!pending&&tab.url?.startsWith('https:')&&await chrome.permissions.contains(access)){
    tls.hidden=false
    tls.textContent='No recent certificate data available. Your browser may withhold it. Check the site information in the address bar.'
  }
  route.hidden = true
  let earlier: Report | null = null
  if (!pending && info && tab.id && chrome.webNavigation) {
    const frame = await chrome.webNavigation.getFrame({ tabId: tab.id, frameId: 0 }).catch(() => null)
    if (info.expires > Date.now() && info.documentId === frame?.documentId) {
      earlier = info.earlier
      route.hidden = !info.redirect
      if(info.tls && await chrome.permissions.contains(access)){
        const {state,count,fingerprint}=info.tls
        tls.hidden=false
        tls.className=state==='secure'?'':'suspicious'
        tls.textContent=(state==='secure'?'Browser reports an encrypted connection. A certificate cannot establish that a site is honest.':state==='broken'?'Broken connection security. Avoid entering private information.':'Connection security unconfirmed. Avoid entering private information.')+(count?' Certificates observed · '+count:'')+(fingerprint?' · First SHA-256 fingerprint '+fingerprint:'')
      }
      route.textContent =
        (info.server ? 'Server' : 'Page') +
        ' redirect observed. ' +
        (info.hops ? info.hops+' redirect response(s) checked. ' : '') +
        (earlier ? 'An earlier address triggered a warning. ' : '') +
        'Check the destination separately. Redirects can be legitimate.'
    } else await chrome.storage.session.remove(routeKey)
  }
  const report = pending
    ? saved.report
    : tab.url && /^https?:/.test(tab.url)
      ? await analyze('Link', tab.url).catch(() => null)
      : null
  get('source').textContent = pending
    ? 'Selected item'
    : route.hidden
      ? 'Current website'
      : 'Final website'
  const strongest=earlier && report?.level!=='high'?earlier:report
  get('risk').textContent=strongest?labels[strongest.level][0]:'Unable to check this address'
  get('risk').className=strongest?.level||''
  get('reasons').replaceChildren()
  if (earlier)
    for (const reason of earlier.reasons) {
      const li = document.createElement('li')
      li.textContent = 'Earlier address · ' + signals[reason][1]
      get('reasons').append(li)
    }
  if (report) {
    for (const reason of report.reasons) {
      const li = document.createElement('li')
      li.textContent = signals[reason][1]
      get('reasons').append(li)
    }
    get('advice').textContent = labels[(strongest||report).level][1] + ' ' + nextSteps(strongest||report)[0]
  } else get('advice').textContent = 'Open a regular HTTP or HTTPS page, or select a shorter text.'
  get('list').textContent = 'CERT Polska + PhishDestroy lists ' + feedStatus() + ' · Checks run locally.'
  await chrome.action.setBadgeText({
    tabId: tab.id,
    text: earlier || (report && ['high', 'suspicious'].includes(report.level)) ? '!' : '',
  })
}
get('refresh').onclick = () => void run(false)
void status()
void run(true)

// This function runs in an isolated extension world. Return flags only.
export function inspectForms() {
  const fields = document.querySelectorAll<HTMLInputElement>(
    'input[type="password" i],input[autocomplete~="cc-number" i],input[autocomplete~="cc-csc" i],input[autocomplete~="one-time-code" i]',
  )
  let insecure = false,
    external = false,
    query = false,
    unknown = fields.length > 100
  for (let i = 0; i < Math.min(fields.length, 100); i++) {
    const form = fields[i].form
    if (location.protocol !== 'https:') insecure = true
    if (!form) {
      unknown = true
      continue
    }
    try {
      const target = new URL(form.action || location.href, document.baseURI)
      if (target.protocol !== 'https:') insecure = true
      if (target.origin !== location.origin) external = true
      if (form.method === 'get') query = true
    } catch {
      unknown = true
    }
  }
  return { found: fields.length > 0, insecure, external, query, unknown }
}
const permission: chrome.permissions.Permissions = { permissions: ['scripting'] }
const revoke = get('revoke')
const output = get('forms')
async function permissionState() {
  revoke.hidden = !(await chrome.permissions.contains(permission))
}
void permissionState()
revoke.onclick = async () => {
  await chrome.permissions.remove(permission)
  output.textContent = ''
  get('page-result').textContent = ''
  await permissionState()
}
get('inspect').onclick = async () => {
  try {
    if (!(await chrome.permissions.request(permission))) {
      output.textContent = 'Permission declined. No inspection ran.'
      return
    }
    await permissionState()
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab.id || !/^https?:/.test(tab.url || '')) throw Error()
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: inspectForms,
    })
    if (!result) throw Error()
    const { insecure, external, query, unknown, found } = result
    output.className = insecure || query ? 'high' : external ? 'suspicious' : ''
    output.textContent = [
      !found
        ? 'No supported field found.'
        : insecure || query
          ? 'Stop before entering any information.'
          : 'Sensitive fields detected.',
      insecure ? 'The page or form destination lacks HTTPS.' : '',
      query ? 'A form may place details in the address.' : '',
      external ? 'A form points to a different origin. Verify the provider independently.' : '',
      unknown ? 'Some destinations could not be reviewed.' : '',
      'Scripted submissions may differ. This cannot confirm safety.',
    ]
      .filter(Boolean)
      .join(' ')
  } catch {
    output.textContent = 'Inspection unavailable. Open Guard on a regular website and try again.'
  }
}
get('inspect-page').onclick = async () => {
  const result = get('page-result')
  result.className = ''
  result.textContent = 'Checking this page…'
  try {
    if (!(await chrome.permissions.request(permission))) {
      result.textContent = 'Permission declined. No inspection ran.'
      return
    }
    await permissionState()
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab.id || !tab.url || tab.url.length > 10000 || !/^https?:/.test(tab.url)) throw Error()
    const url = new URL(tab.url)
    const domain = getDomain(url.hostname, {allowPrivateDomains:true})
    if (!domain) throw Error()
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: pageFeatures,
      args: [null, domain, pageModel.terms],
    })
    const current = await chrome.tabs.get(tab.id)
    if (!current.active || tab.url !== current.url || !frame.result) throw Error()
    const warning = pageDecision(url, frame.result)
    if (warning === null) throw Error()
    result.className = warning ? 'suspicious' : ''
    result.textContent = warning
      ? 'Suspicious page and address pattern. Stop before entering personal information.'
      : 'Page check inconclusive. Keep any address or form warnings in mind. This cannot confirm safety.'
  } catch {
    result.textContent = 'Unable to inspect this page. Existing address warnings still apply.'
  }
}
