import { analyze } from '../src/engine.ts'
import { labels, type Report } from '../src/signals.ts'
const api = chrome
const latest = new Map<number, string>()
const first = new Map<number, { time: number; report: Promise<Report | null> }>()
// Only main-frame responses. No request bodies, cookies, page contents or stored URLs.
const filter: chrome.webRequest.RequestFilter = { urls: ['https://*/*','http://*/*'], types:['main_frame'] }
const transport = new Map<number, {
  request: string
  hops: Promise<Report|null>[]
  tls?: {state:string; count:number; fingerprint:string}
}>()
function headers(d: chrome.webRequest.OnHeadersReceivedDetails): undefined {
  if(d.tabId<0) return
  const old=transport.get(d.tabId)
  const item: NonNullable<typeof old> = old?.request===d.requestId ? old : {request:d.requestId,hops:[]}
  const info=d.securityInfo
  const chain=info?.certificates??[]
  item.tls = info ? {state:info.state,count:chain.length,fingerprint:chain[0]?.fingerprint?.sha256??''} : undefined
  transport.set(d.tabId,item)
  setTimeout(()=>{if(transport.get(d.tabId)===item) transport.delete(d.tabId)},30000)
}
function hop(d: chrome.webRequest.OnBeforeRedirectDetails) {
  // onBeforeRedirect can be available even when certificate events are withheld.
  const old=transport.get(d.tabId)
  const item:NonNullable<typeof old>=old?.request===d.requestId?old:{request:d.requestId,hops:[]}
  transport.set(d.tabId,item)
  setTimeout(()=>{if(transport.get(d.tabId)===item)transport.delete(d.tabId)},30000)
  if(item.hops.length<20) item.hops.push(analyze('Link',d.url).catch(()=>null))
}
function begin(d: chrome.webNavigation.WebNavigationBaseCallbackDetails) {
  if (d.frameId !== 0 || d.tabId < 0) return
  transport.delete(d.tabId)
  first.delete(d.tabId)
  if (!/^https?:/.test(d.url)) return
  // Keep only an analysis result while the navigation completes.
  const item = { time: Date.now(), report: analyze('Link', d.url).catch(() => null) }
  first.set(d.tabId, item)
  setTimeout(() => {
    if (first.get(d.tabId) === item) first.delete(d.tabId)
  }, 30000)
}
async function show(id: number, r: Report, notify: boolean) {
  const warn = ['high', 'suspicious'].includes(r.level)
  await api.action.setBadgeText({ tabId: id, text: warn ? '!' : '' })
  if (!warn) return
  await api.action.setBadgeBackgroundColor({
    tabId: id,
    color: r.level === 'high' ? '#c4364b' : '#a85b08',
  })
  if (notify && api.notifications)
    await api.notifications.create({
      type: 'basic',
      title: 'Aegis · ' + labels[r.level][0],
      message: 'Pause before sharing information. Open Guard for the warning signs.',
      iconUrl: 'icon.png',
    })
}
async function visit(d: chrome.webNavigation.WebNavigationTransitionCallbackDetails) {
  if (d.frameId !== 0 || d.tabId < 0) return
  const details=transport.get(d.tabId)
  transport.delete(d.tabId)
  const start = first.get(d.tabId)
  first.delete(d.tabId)
  latest.set(d.tabId, d.documentId)
  const key = 'route' + d.tabId
  await api.storage.session.remove(key)
  if (!/^https?:/.test(d.url)) return
  const r = await analyze('Link', d.url)
  const server = d.transitionQualifiers.includes('server_redirect')
  const redirect = server || d.transitionQualifiers.includes('client_redirect')
  const previous = server && start && Date.now() - start.time < 30000 ? await start.report : null
  const allowed=details && await api.permissions.contains({permissions:['webRequest'],origins:filter.urls})
  const hops=allowed && server ? await Promise.all(details.hops) : []
  const tls=allowed?details.tls:undefined
  const reports=[previous,...hops]
  const earlier=reports.find(r=>r?.level==='high')??reports.find(r=>r?.level==='suspicious')??null
  if (
    latest.get(d.tabId) !== d.documentId ||
    !(await api.permissions.contains({ permissions: ['webNavigation'] }))
  )
    return
  if (redirect || tls) {
    await api.storage.session.set({
      [key]: { documentId: d.documentId, expires: Date.now() + 60000, earlier, server, redirect, tls, hops:hops.filter(Boolean).length },
    })
  }
  setTimeout(()=>{if(latest.get(d.tabId)===d.documentId)void api.storage.session.remove(key)},60000)
  await show(d.tabId, earlier && r.level !== 'high' ? earlier : r, true)
}
function observe(d: chrome.webNavigation.WebNavigationTransitionCallbackDetails) {
  void visit(d).catch(() => {})
}
function attach() {
  if (api.webRequest && api.webNavigation && !api.webRequest.onHeadersReceived.hasListener(headers)){
    try {
      api.webRequest.onHeadersReceived.addListener(headers,filter,['securityInfo'])
    } catch {
      api.webRequest.onHeadersReceived.addListener(headers,filter)
    }
    api.webRequest.onBeforeRedirect.addListener(hop,filter)
  }
  if (api.webNavigation && !api.webNavigation.onBeforeNavigate.hasListener(begin))
    api.webNavigation.onBeforeNavigate.addListener(begin)
  if (api.webNavigation && !api.webNavigation.onCommitted.hasListener(observe))
    api.webNavigation.onCommitted.addListener(observe)
}
attach()
api.permissions.onAdded.addListener(attach)
api.permissions.onRemoved.addListener(({ permissions,origins }) => {
  if(permissions?.some(p=>['webRequest','webNavigation'].includes(p))||origins?.length){
    api.webRequest?.onHeadersReceived.removeListener(headers)
    api.webRequest?.onBeforeRedirect.removeListener(hop)
    transport.clear()
    void api.storage.session.get(null).then(items=>api.storage.session.remove(Object.keys(items).filter(k=>k.startsWith('route'))))
  }
  if (!permissions?.includes('webNavigation')) return
  latest.clear()
  first.clear()
  api.webNavigation?.onBeforeNavigate.removeListener(begin)
  api.webNavigation?.onCommitted.removeListener(observe)
  void api.storage.session
    .get(null)
    .then((items) => api.storage.session.remove(Object.keys(items).filter((k) => k.startsWith('route'))))
})
api.tabs.onRemoved.addListener((id) => {
  transport.delete(id)
  latest.delete(id)
  first.delete(id)
})
api.runtime.onInstalled.addListener(() => {
  api.contextMenus.create({ id: 'check', title: 'Check with Aegis', contexts: ['selection', 'link'] })
})
api.contextMenus.onClicked.addListener(async (info, tab) => {
  const raw = info.selectionText || info.linkUrl
  if (!raw || !tab?.id) return
  const report = await analyze(info.selectionText ? 'Message' : 'Link', raw).catch(() => null)
  await api.storage.session.set({ ['result' + tab.id]: { report, expires: Date.now() + 60000 } })
  await api.action.setBadgeText({ tabId: tab.id, text: '?' })
  try {
    await api.action.openPopup()
  } catch {
    /* toolbar button remains available */
  }
})
api.tabs.onRemoved.addListener((id) => {
  void api.storage.session.remove(['result' + id, 'route' + id])
})
