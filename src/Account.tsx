import { useEffect, useRef, useState } from 'react'
import {
  Cloud,
  LockKeyhole,
  Users,
  CreditCard,
  RefreshCw,
  KeyRound,
  ShieldCheck,
  LogOut,
  Trash2,
} from 'lucide-react'
import {
  call,
  cards,
  channels,
  categories,
  derive,
  generate,
  merge,
  seal,
  unseal,
  type Status,
  type Plan,
} from './account.ts'
import type { Report } from './signals.ts'
type Props = { saved: Report[]; save: (rows: Report[]) => boolean; parse: (text: string) => Report[] }
type Session = Awaited<ReturnType<typeof derive>> & Status
const short = (id: string) => id.slice(0, 8).toUpperCase()
const hosted = location.protocol === 'https:'
export function Account({ saved, save, parse }: Props) {
  const [session, setSession] = useState<Session | null>(null)
  const [secret, setSecret] = useState('')
  const [registration, setRegistration] = useState('')
  const [draft, setDraft] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [invite, setInvite] = useState('')
  const [code, setCode] = useState('')
  const [card, setCard] = useState<keyof typeof cards>('callback')
  const [plan, setPlan] = useState<Plan>()
  const [category, setCategory] = useState('')
  const [topic, setTopic] = useState('')
  const [channel, setChannel] = useState('')
  const [preview, setPreview] = useState<{
    rev: number
    rows: Report[]
    remote: number
    local: string
  } | null>(null)
  const epoch = useRef(0)
  const [challenge,setChallenge]=useState(false)
  const [recover,setRecover]=useState(false)
  const [otp,setOtp]=useState('')
  const [setup,setSetup]=useState<{seed:string;recovery:string}|null>(null)
  const [secured,setSecured]=useState(false)
  const resetFactor=()=>{setSetup(null);setOtp('');setChallenge(false);setRecover(false);setSecured(false)}
  const auth=session?session.auth+(session.mfa&&session.ticket?'.'+session.ticket:''):''
  useEffect(()=>{
    if(!auth.includes('.'))return
    return ()=>{void call('lock',auth).catch(()=>{})}
  },[auth])
  const factorInput=<label>{recover?'Recovery key':'Authenticator code'}
   <input type="password" inputMode={recover?'text':'numeric'} value={otp} autoComplete="off" maxLength={recover?32:6} onChange={e=>setOtp(e.target.value.trim())}/>
  </label>
  function lock() {
    epoch.current++
    resetFactor()
    setChannel('')
    setCategory('')
    setSession(null)
    setTopic('')
    setSecret('')
    setRegistration('')
    setDraft('')
    setConfirmed(false)
    setCode('')
    setInvite('')
    setPreview(null)
    setNote('')
    setError('')
    setBusy(false)
    setPlan(undefined)
  }
  useEffect(() => {
    const timer = window.setTimeout(lock, 15 * 60000)
    window.addEventListener('pagehide', lock)
    return () => {
      epoch.current++
      window.clearTimeout(timer)
      window.removeEventListener('pagehide', lock)
    }
  }, [session?.id])
  async function run(job: (valid: () => boolean) => Promise<void>) {
    if (busy) return
    const current = epoch.current
    const valid = () => epoch.current === current
    setBusy(true)
    setNote('')
    setError('')
    try {
      await job(valid)
    } catch (e) {
      if (valid()) setError(e instanceof Error ? e.message : 'Operation failed. Please refresh.')
    } finally {
      if (valid()) setBusy(false)
    }
  }
  function signUp(create: boolean) {
    void run(async (valid) => {
      const keys = await derive((create ? draft : secret).trim().toLowerCase())
      if (!valid()) return
      const status = await call<Status & {challenge?:boolean}>(
        create ? 'register' : recover?'recover':'signin',
        keys.auth,
        create ? { registration } : recover?{recovery:otp.toLowerCase()}:challenge?{code:otp}:{},
      )
      if (!valid()) return
      if(status.challenge){setChallenge(true);return}
      if(recover)setNote('Recovery key used. Two-step sign-in is off. Set up your authenticator again.')
      resetFactor()
      setSession({ ...keys, ...status })
      setSecret('')
      setRegistration('')
      setDraft('')
      setConfirmed(false)
    })
  }
  const banner = (
    <>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {note && (
        <p className="success-msg" role="status">
          {note}
        </p>
      )}
    </>
  )
  const title = (
    <>
      <h1>Account & family</h1>
      <p>
        {hosted
          ? 'Connected to ' + location.host + '. Only use a server you trust.'
          : 'Local server on this PC. Accounts work across browsers on this computer. Remote access is off.'}
      </p>
    </>
  )
  if (!session)
    return (
      <section className="subpage account">
        {title}
        <div className="panel results intro-account">
          <div className="guard-icon">
            <LockKeyhole size={26} />
          </div>
          <div>
            <h3>What an account shares</h3>
            <p>
              No account is needed for checks. You choose when to sync encrypted summaries.
              The server can see your account ID, circle membership and shared reminder categories.
              Original submissions and private profiles stay on this device.
            </p>
          </div>
        </div>
        <fieldset className="panel results" disabled={busy}>
          {draft ? (
            <>
              <h2>Save your private key</h2>
              <p>
                This key unlocks your account and encrypted summaries. Store it in a password manager.
                Anyone with it can act as you. There is no key recovery.
              </p>
              <label>
                New account key
                <input
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={draft}
                  readOnly
                  onFocus={(e) => e.currentTarget.select()}
                />
              </label>
              {hosted && (
                <label>
                  Server registration code
                  <input
                    type="password"
                    autoComplete="off"
                    value={registration}
                    onChange={(e) => setRegistration(e.target.value)}
                  />
                </label>
              )}
              <label className="consent">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                I saved my private key and agree to create an account on this server.
              </label>
              <div className="resultActions">
                <button className="primary" disabled={!confirmed} onClick={() => signUp(true)}>
                  Create account
                </button>
                <button className="how" onClick={lock}>
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <>
              <h2>Access your account</h2>
              <label>
                Private account key
                <input
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="64-character key"
                  maxLength={64}
                  value={secret}
                  onChange={(e) => {resetFactor();setSecret(e.target.value)}}
                />
              </label>
              {challenge&&<>
                <p>{recover?'Using your one-time recovery key turns off two-step sign-in and ends other sessions.':'Enter a fresh code from your authenticator app.'}</p>
                {factorInput}
                <button className="how" onClick={()=>{setRecover(!recover);setOtp('');setError('')}}>{recover?'Use authenticator':'Use recovery key'}</button>
              </>}
              <div className="resultActions">
                <button className="primary" disabled={!secret.trim()||(challenge&&otp.length!==(recover?32:6))} onClick={() => signUp(false)}>
                  {recover?'Recover and disable two-step sign-in':'Unlock account'}
                </button>
                <button
                  className="secondary"
                  onClick={() => {
                    setError('')
                    setSecret('')
                    resetFactor()
                    setDraft(generate())
                  }}
                >
                  <KeyRound size={16} />
                  New account
                </button>
              </div>
            </>
          )}
          {banner}
        </fieldset>
        <p className="fine">
          Access ends when you leave this page or after 15 minutes. Account keys are held in memory. The
          server receives a separate sign-in token, encrypted history if you sync, and group activity if
          you participate.
        </p>
      </section>
    )
  const { id, group, key } = session
  function manageFactor(action:'setup'|'activate'|'disable'|'endsessions'){
    void run(async(valid)=>{
      if(action==='setup'){
        const enrollment=await call<{seed:string;recovery:string}>(action,auth)
        if(valid()){resetFactor();setSetup(enrollment)}
        return
      }
      const next=await call<Status>(action,auth,action==='endsessions'?{}:{code:otp})
      if(!valid())return
      setSession({...session!,...next,ticket:next.ticket})
      resetFactor()
      setNote(action==='activate'?'Two-step sign-in enabled. Use a new code next time.':action==='endsessions'?'Other authenticator sessions ended.':'Two-step sign-in turned off.')
    })
  }
  function replaceKey() {
    if (!draft || !confirmed) return
    void run(async (valid) => {
      const keys = await derive(draft)
      const { box, rev } = await call<{ box: string | null; rev: number }>('pull', auth)
      const replacement = box
        ? await seal(parse(await unseal(box, key, id, rev)), keys.key, id, rev + 1)
        : null
      if (!valid()) return
      const status = await call<Status>('rotate', auth, { next: keys.auth, rev, box: replacement })
      if (!valid()) return
      setSession({ ...keys, ...status })
      resetFactor()
      setPreview(null)
      setConfirmed(false)
      setDraft('')
      setNote('Key replaced. Previous keys can no longer access this account.')
    })
  }
  function exportAccount() {
    void run(async (valid) => {
      const info = await call<Status>('status', auth)
      const { box, rev } = await call<{ box: string | null; rev: number }>('pull', auth)
      if (info.rev !== rev) throw Error('History changed. Please export again.')
      const summaries = box ? parse(await unseal(box, key, id, rev)) : []
      if (!valid()) return
      const copy = {
        id,
        rev,
        summaries,
        twoStepSignIn:info.mfa,
        pattern: info.pattern,
        circle: info.group
          ? {
              organizer: info.group.owner === id,
              work: info.group.work,
              report: info.group.ownReport,
              reminders: info.group.notices
                .filter((n) => n.author === id)
                .map(({ card, expires }) => ({ card, expires })),
            }
          : null,
      }
      const link = document.createElement('a')
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json' }),
      )
      link.download = 'aegis-account.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 5000)
    })
  }
  const owner = group?.owner === id
  function change(action: string, body = {}, success = 'Updated.') {
    void run(async (valid) => {
      const result = await call<Status>(action, auth, body)
      if (!valid()) return
      setSession({ ...session!, ...result })
      setNote(success)
      setCode('')
      setPreview(null)
      if (action === 'pattern' || action === 'unreport') {
        setCategory('')
        setChannel('')
      }
      if (action !== 'notice') setInvite('')
    })
  }
  function review() {
    void run(async (valid) => {
      const { box, rev } = await call<{ box: string | null; rev: number }>('pull', auth)
      const remote = box ? parse(await unseal(box, key, id, rev)) : []
      const rows = merge(saved, remote)
      if (!valid()) return
      setSession({ ...session!, rev, saved: !!box })
      setPreview({ rev, rows, remote: remote.length, local: JSON.stringify(saved) })
    })
  }
  function sync() {
    if (!preview) return
    void run(async (valid) => {
      if (JSON.stringify(saved) !== preview.local) throw Error('Local history changed. Review again.')
      const box = await seal(preview.rows, key, id, preview.rev + 1)
      if (!valid()) return
      const next = await call<Status>('push', auth, { rev: preview.rev, box })
      if (!valid()) return
      setSession({ ...session!, ...next })
      setPreview(null)
      if (!save(preview.rows))
        throw Error('Server updated. Local storage changed or is unavailable. Review again.')
      setNote('Encrypted history synced. ' + preview.rows.length + ' summaries on each side.')
    })
  }
  function inviteAction(action: string) {
    void run(async (valid) => {
      const response = await call<{ code: string }>(action, auth)
      if (valid()) {
        setInvite(response.code || '')
        setNote(
          response.code
            ? 'Invitation created. Any earlier invitation is invalid.'
            : 'Invitation revoked.',
        )
      }
    })
  }
  function billing(action: string) {
    void run(async (valid) => {
      if (action === 'plan') {
        const info = await call<Plan>(action, auth)
        if (valid()) setPlan(info)
        return
      }
      const { url } = await call<{ url: string }>(action, auth)
      if (
        !valid() ||
        !['https://checkout.stripe.com', 'https://billing.stripe.com'].includes(new URL(url).origin)
      )
        return
      location.assign(url)
    })
  }
  return (
    <section className="subpage account">
      {title}
      <div className="session-bar">
        <span>
          <ShieldCheck size={18} />
          Member {short(id)}
        </span>
        <button
          className="how"
          disabled={busy}
          onClick={() => change('status', {}, 'Account refreshed.')}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
        <button className="how" onClick={lock}>
          <LogOut size={15} />
          Lock account
        </button>
      </div>
      {banner}
      <fieldset className="panel results" disabled={busy}>
        <h3><ShieldCheck size={20}/> Two-step sign-in · {session.mfa?'On':'Off'}</h3>
        {session.mfa?<><p>Other browsers need your account key and a new code. Sessions last up to 15 minutes.</p>
          <button className="secondary" onClick={()=>manageFactor('endsessions')}>End other sessions</button>
          <details><summary>Turn off two-step sign-in</summary>
          <p>Enter a new code to remove this protection.</p>{factorInput}
          <button className="how urgent" disabled={otp.length!==6} onClick={()=>manageFactor('disable')}>Remove authenticator</button></details>
        </>:setup?<><p>In your authenticator, add a time-based account named Aegis using this setup key. Finish within five minutes.</p>
          <label>Authenticator setup key<input readOnly autoComplete="off" value={setup.seed} onFocus={e=>e.currentTarget.select()}/></label>
          <label>One-time recovery key<input readOnly autoComplete="off" value={setup.recovery} onFocus={e=>e.currentTarget.select()}/></label>
          <p>Keep the recovery key separate from the account key. Both are needed if you lose your authenticator. There is no reset without them.</p>
          <label className="consent"><input type="checkbox" checked={secured} onChange={e=>setSecured(e.target.checked)}/>I saved my recovery key separately.</label>
          {factorInput}
          <div className="resultActions"><button className="primary" disabled={!secured||otp.length!==6} onClick={()=>manageFactor('activate')}>Enable two-step sign-in</button>
          <button className="how" onClick={resetFactor}>Cancel setup</button></div>
        </>:<><p>Require an authenticator app alongside your account key. The server stores an encrypted setup secret and a recovery key digest.</p>
          <button className="secondary" onClick={()=>manageFactor('setup')}>Set up authenticator</button></>}
      </fieldset>
      <fieldset className="panel results" disabled={busy}>
        <h3>
          <Cloud size={20} />
          Encrypted history
        </h3>
        <p>
          {saved.length} saved here · {session.saved ? 'Encrypted copy available' : 'No server copy'}
        </p>
        <p>
          Review and merge saved summaries manually. Sync can bring back checks deleted on only one
          device. To remove both copies, clear the server copy and delete the corresponding local history
          on each device.
        </p>
        {preview ? (
          <div className="review-box">
            <strong>Review sync</strong>
            <p>
              {preview.remote} on server · {preview.rows.length - saved.length} added here ·{' '}
              {preview.rows.length - preview.remote} added to server
            </p>
            <p>
              Only dates, categories and findings go into the encrypted copy. This action updates both
              copies.
            </p>
            <div className="resultActions">
              <button className="secondary" disabled={!preview.rows.length} onClick={sync}>
                Sync {preview.rows.length} {preview.rows.length === 1 ? 'summary' : 'summaries'}
              </button>
              <button className="how" onClick={() => setPreview(null)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="resultActions">
            <button className="secondary" onClick={review}>
              Review sync
            </button>
            {session.saved && (
              <button
                className="how urgent"
                onClick={() => {
                  if (
                    confirm(
                      'Remove only this account’s server copy? Local history will stay on each device.',
                    )
                  )
                    change('clear', { rev: session.rev }, 'Server copy removed.')
                }}
              >
                Clear server copy
              </button>
            )}
          </div>
        )}
      </fieldset>
      <fieldset className="panel results" disabled={busy}>
        <h3>
          <Users size={20} />
          {group?.work ? 'Work circle' : group ? 'Family circle' : 'Family or work circle'}
        </h3>
        <p>
          Members see short member IDs and the last ten reminders for up to 24 hours. They cannot view
          your history, profiles or activity outside the circle. The server can read reminders.
        </p>
        {!group ? (
          <>
            <div className="resultActions">
              <button className="secondary" onClick={() => change('create', {}, 'Circle created.')}>
                Create circle
              </button>
              <button
                className="secondary"
                onClick={() => change('create', { work: true }, 'Work circle created.')}
              >
                Create work circle
              </button>
            </div>
            <label>
              One-time invitation
              <input
                autoComplete="off"
                type="text"
                spellCheck={false}
                maxLength={32}
                value={code}
                placeholder="Code from your organizer"
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <button
              className="secondary join"
              disabled={code.trim().length !== 32}
              onClick={() => change('join', { code: code.trim() }, 'You joined the circle.')}
            >
              Join circle
            </button>
          </>
        ) : (
          <>
            {group.work && (
              <div className="review-box">
                <h4>Team trends</h4>
                <p>
                  Optional. Send one incident category for up to 30 days. The server sees your member ID.
                  The organizer sees counts for categories reported by at least three members. Small
                  groups may infer who reported. A new report replaces the previous one.
                </p>
                {owner &&
                  (!group.totals.length ? (
                    <p>No categories have reached three reports.</p>
                  ) : (
                    <ul>
                      {group.totals.map((t) => (
                        <li key={t.category}>
                          {categories[t.category]} · {t.total} reports
                        </li>
                      ))}
                    </ul>
                  ))}
                {group.ownReport && (
                  <p>
                    Your report · {categories[group.ownReport.category]}{' '}
                    <button
                      className="how"
                      onClick={() => change('unteamreport', {}, 'Team report withdrawn.')}
                    >
                      Withdraw team report
                    </button>
                  </p>
                )}
                <label>
                  Incident category
                  <select value={topic} onChange={(e) => setTopic(e.target.value)}>
                    <option value="">Choose a category</option>
                    {Object.entries(categories).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="secondary join"
                  disabled={!topic}
                  onClick={() => {
                    change('teamreport', { owner: group.owner, category: topic }, 'Team report saved.')
                    setTopic('')
                  }}
                >
                  Share with team
                </button>
                <p>
                  Open Safety guide for the staff awareness exercise. Use Email to compare an incoming
                  sender with your organization’s known domain.
                </p>
              </div>
            )}
            <div className="memberlist">
              {group.members.map((member) => (
                <div key={member} className="spread">
                  <span>
                    {short(member)}
                    {member === id ? ' · You' : ''}
                    {member === group.owner ? ' · Organizer' : ''}
                  </span>
                  {owner && member !== id && (
                    <button
                      className="how urgent"
                      onClick={() => {
                        if (confirm('Remove this member and their reminders?'))
                          change('remove', { member })
                      }}
                    >
                      Remove member
                    </button>
                  )}
                </div>
              ))}
            </div>
            {owner && (
              <>
                <div className="resultActions">
                  <button
                    className="secondary"
                    disabled={group.members.length >= 8}
                    onClick={() => inviteAction('invite')}
                  >
                    Create invitation
                  </button>
                  <button className="how" onClick={() => inviteAction('revoke')}>
                    Revoke invitation
                  </button>
                </div>
                {invite && (
                  <label>
                    Invitation code
                    <input
                      readOnly
                      autoComplete="off"
                      type="text"
                      value={invite}
                      onFocus={(e) => e.currentTarget.select()}
                    />
                    <small>
                      Give this code privately to one person on the same server. Expires after 15
                      minutes.
                    </small>
                  </label>
                )}
              </>
            )}
            <label>
              Choose a reminder
              <select value={card} onChange={(e) => setCard(e.target.value as keyof typeof cards)}>
                {Object.keys(cards).map((value, i) => (
                  <option value={value} key={value}>
                    {
                      [
                        'Unexpected calls',
                        'Passwords and codes',
                        'Payment requests',
                        'Remote access',
                        'Job offers',
                      ][i]
                    }
                  </option>
                ))}
              </select>
            </label>
            <div className="review-box">
              <p>{cards[card]}</p>
              <button
                className="secondary join"
                onClick={() =>
                  change('notice', { owner: group.owner, card }, 'Reminder shared with this circle.')
                }
              >
                Share with circle
              </button>
            </div>
            <h4>Circle reminders</h4>
            {!group.notices.length && <p>No reminders yet. Refresh to check for updates.</p>}
            {group.notices.map((n, i) => (
              <div key={i} className="circle-note">
                <small>
                  {short(n.author)} · Expires {new Date(n.expires).toLocaleString()}
                </small>
                <p>{cards[n.card]}</p>
              </div>
            ))}
            <div className="resultActions">
              {group.notices.some((n) => n.author === id) && (
                <button className="how" onClick={() => change('withdraw')}>
                  Withdraw my reminders
                </button>
              )}
              <button
                className="how urgent"
                onClick={() => {
                  if (
                    confirm(
                      owner
                        ? 'Close the group and remove all reminders and membership records?'
                        : 'Leave this group and remove your reminders?',
                    )
                  )
                    change(owner ? 'close' : 'leave')
                }}
              >
                {owner ? 'Close circle' : 'Leave circle'}
              </button>
            </div>
          </>
        )}
      </fieldset>
      <fieldset className="panel results" disabled={busy}>
        <h3>
          <ShieldCheck size={20} />
          Report a scam pattern
        </h3>
        <p>
          Optional. Share two labels for review by the server operator. The server links them to your
          account for up to 30 days. Each new report replaces your previous one. Your circle cannot see
          it. No message, link or identity is included.
        </p>
        {session.pattern && (
          <div className="review-box">
            <p>
              {channels[session.pattern.channel]} · {categories[session.pattern.category]} · Expires{' '}
              {new Date(session.pattern.expires).toLocaleDateString()}
            </p>
            <button className="how" onClick={() => change('unreport', {}, 'Pattern withdrawn.')}>
              Withdraw report
            </button>
          </div>
        )}
        <label>
          Where did it happen?
          <select value={channel} onChange={(e) => setChannel(e.target.value)}>
            <option value="">Choose a channel</option>
            {Object.entries(channels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          What happened?
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Choose a pattern</option>
            {Object.entries(categories).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <button
          className="secondary join"
          disabled={!category || !channel}
          onClick={() => change('pattern', { channel, category }, 'Pattern recorded for review.')}
        >
          Share these two labels
        </button>
      </fieldset>
      <fieldset className="panel results" disabled={busy}>
        <h3>
          <CreditCard size={20} />
          Subscription
        </h3>
        <p>
          All checks and emergency guidance are free. A supporter subscription adds no detection
          guarantees.
        </p>
        {session.billing === 'disabled' ? (
          <p>Payments are disabled on this server.</p>
        ) : (
          <>
            <p>
              Stripe handles payment and account management.{' '}
              {session.billing === 'test'
                ? 'Test mode. Use test details only.'
                : 'Live billing. Review the recurring price before checkout.'}
            </p>
            <button className="secondary join" onClick={() => billing('plan')}>
              Check subscription
            </button>
            {plan && (
              <div className="review-box">
                <strong>
                  {new Intl.NumberFormat(undefined, {
                    style: 'currency',
                    currency: plan.currency,
                  }).format(plan.amount / 100)}{' '}
                  per {plan.period}
                </strong>
                <p>
                  Subscription status · {plan.status}.{' '}
                  {plan.cancelling
                    ? 'Cancellation scheduled.'
                    : 'Renews automatically until cancelled in the billing portal.'}
                </p>
                <div className="resultActions">
                  {plan.status === 'none' && (
                    <button className="secondary" onClick={() => billing('checkout')}>
                      Continue to Stripe
                    </button>
                  )}
                  {plan.customer && (
                    <button className="secondary" onClick={() => billing('portal')}>
                      Manage subscription
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </fieldset>
      <fieldset className="panel results" disabled={busy}>
        <h3>
          <KeyRound size={20} />
          Account access and data
        </h3>
        <p>
          Download an unencrypted copy of your account ID, synced summaries, pattern report and your
          visible circle reminders. Keep this file private.
        </p>
        <button className="secondary" onClick={exportAccount}>
          Export account data
        </button>
        <p>
          Replace your key to revoke access from other browsers and re-encrypt server history. This
          leaves existing local copies and downloads intact.
        </p>
        {draft ? (
          <div className="review-box">
            <label>
              Replacement key
              <input
                type="text"
                readOnly
                autoComplete="off"
                value={draft}
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
            <p>
              Store the new key securely. If the connection fails during replacement, try the new key
              first, then the previous one.
            </p>
            <label className="consent">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              I saved the replacement key.
            </label>
            <div className="resultActions">
              <button className="secondary" disabled={!confirmed} onClick={replaceKey}>
                Revoke old key
              </button>
              <button
                className="how"
                onClick={() => {
                  setDraft('')
                  setConfirmed(false)
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button className="secondary" onClick={() => setDraft(generate())}>
            Replace account key
          </button>
        )}
      </fieldset>
      <button
        className="how urgent delete-account"
        disabled={busy}
        onClick={() => {
          if (
            confirm(
              'Permanently delete your server account, server history, membership, reminders and any circle you own? Local data stays here. If linked, the Stripe customer is deleted after active plans end.',
            )
          )
            void run(async (valid) => {
              await call('delete', auth, { id })
              if (valid()) {
                lock()
                setNote('Server account deleted. Local history was preserved.')
              }
            })
        }}
      >
        <Trash2 size={15} />
        Delete server account
      </button>
    </section>
  )
}
