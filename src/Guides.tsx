import { useState } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  Download,
  Copy,
  KeyRound,
  Link2,
  Wallet,
  Monitor,
  ShieldCheck,
  LockKeyhole,
  ScanLine,
  CircleHelp,
} from 'lucide-react'
import { feedDate, feedStatus } from './reputation.ts'
import type { Report } from './signals.ts'

export const official = 'https://cybercrime.gov.in/'
const recovery = 'https://consumer.ftc.gov/articles/what-do-if-you-were-scammed'
const cert = 'https://cert.pl/en/warning-list/'
export function External({ label, url }: { label: string; url: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer noopener">
      {label} <ArrowUpRight size={15} />
    </a>
  )
}
export function Privacy() {
  return (
    <div className="prose">
      <h3>What stays on this device</h3>
      <p>
        The main check runs in your browser. Aegis doesn’t visit submitted links, watch other apps or use
        analytics. Paste reads text from your clipboard only when you ask.
      </p>
      <p>
        In the full PC app, choosing Check certificate locally sends the hostname and public certificate
        to the Aegis server on this computer for a one-time comparison. It does not send the rest of the
        URL or save the certificate.
      </p>
      <h3>What gets saved</h3>
      <p>
        A successful check clears your input. Cancelling keeps your draft so you can retry. Clear, changing pages and closing this page also
        discard the draft. The recording player and English transcription run on this device. Transcripts
        are excluded from summaries and profiles. Your system clipboard and other apps are outside
        Aegis’s control. If the installed app cannot intercept a system share, the browser may send it to the app server, which rejects the request.
      </p>
      <p>
        The web app caches its own interface. In Guard, you can save or remove the extra offline model
        files. Shared items wait in memory for up to 45 seconds. Optional trust profiles use a separate
        passphrase and can be deleted in History. Your theme preference and summaries you explicitly save
        are kept in this browser. Summaries include the time, type, risk level and categories of warning
        signs. Anyone with access to this browser profile could see them. Delete them in History.
      </p>
      <h3>Optional accounts</h3>
      <p>
        In the full web app, manual sync stores an encrypted copy of saved summaries on the account
        server. The server sees a sign-in token, account ID, encrypted size and revision, plus circle
        memberships and reminders if you join. Reminders expire after 24 hours. Clear the server copy
        separately from local history. Deleting your server account leaves local data intact. Payment
        details go directly to Stripe only if you continue to its site. Optional pattern and team reports
        link fixed labels to your account for up to 30 days. Withdraw them in Account. Replace your key
        there to revoke future server access from other browsers.
      </p>
      <h3>Before you check</h3>
      <p>
        Remove names, passwords, account numbers and actual codes. Selecting Run check starts a local
        analysis. Family advice opens a preview. Only choose a recipient if you want to share those
        steps. Opening an external help link takes you to that organisation’s website, with no check
        attached.
      </p>
    </div>
  )
}
export function How() {
  return (
    <div className="prose">
      <h3>
        <LockKeyhole /> 1. Choose what to check
      </h3>
      <p>
        Choose text, media or an identity check. Remove private details first. For email, include From
        and Reply-To lines if available.
      </p>
      <h3>
        <ScanLine /> 2. Run a local check
      </h3>
      <p>
        Aegis uses English and selected Hindi and Hinglish patterns, address structure and a local copy
        of the <External label="CERT Polska warning list" url={cert} /> and the{' '}
        <External label="PhishDestroy active list" url="https://github.com/phishdestroy/destroylist" />.
        It checks up to 20 links including embedded destinations, plus sender domains in email headers.
        No links are opened. A few requests for money and private codes are also recognized in Bengali,
        Marathi, Gujarati, Tamil and Telugu. Language coverage is limited. Deeper media checks can verify
        embedded Content Credentials locally. They cannot verify a signer's identity or what actually
        happened.
      </p>
      <p className="note">
        Domain list {feedStatus()}{' '}
        {feedDate &&
          ' · Snapshot from ' +
            new Date(feedDate).toLocaleDateString(undefined, { dateStyle: 'medium' })}
        . Snapshots expire after seven days. New and unreported links may be missing.
      </p>
      <h3>
        <ShieldCheck /> 3. Review the signs
      </h3>
      <p>
        Stronger clues, or several clues together, raise the risk level. Aegis can miss scams or flag
        legitimate requests. When a recording is selected, choose Transcribe English to review spoken
        words before checking them. Transcripts can be inaccurate. Correct any errors first. Optional
        local models run on your device. A photo crop, three sampled video frames or a few audio windows
        cannot establish authenticity. Aegis cannot verify a sender, prove AI authorship or guarantee a
        site is safe.
      </p>
    </div>
  )
}
const emergencies = [
  {
    title: 'I was threatened or pressured to share intimate content',
    icon: ShieldCheck,
    steps: [
      'Stop replying and avoid sending money or more personal material. If you are in immediate danger, contact local emergency services.',
      'Keep a private record of dates, usernames, demands and message links. Avoid downloading or forwarding intimate media.',
      'Tell a trusted person. Report the account through the platform and contact your local cybercrime unit.',
    ],
  },
  {
    title: 'I sent money or shared card details',
    icon: Wallet,
    steps: [
      'Contact your bank or payment provider immediately through its official app or the number on your card. Report fraud and ask about stopping or reversing the transfer and blocking exposed cards.',
      'Report the incident promptly through the official channel for your region below. Keep the complaint reference private.',
      'Save receipts, transaction IDs and messages privately. Monitor statements and dispute further unauthorised charges.',
    ],
  },
  {
    title: 'I shared a password or code',
    icon: KeyRound,
    steps: [
      'For banking or payment codes, contact your provider immediately through a verified channel. Ask them to secure your account.',
      'From a trusted device, go directly to the official app or site. Change the affected password and any reused passwords. If locked out, use official account recovery.',
      'Sign out other sessions, check recovery details and enable two-factor authentication. Review recent activity.',
    ],
  },
  {
    title: 'I opened a suspicious link',
    icon: Link2,
    steps: [
      'Close the page. Avoid entering details, accepting notifications or opening downloads.',
      'If you downloaded a file or suspect malware, update your security software and run a scan. Follow the device steps below if you installed anything.',
      'If you also shared a code, password or payment, follow the relevant steps above right away.',
    ],
  },
  {
    title: 'I installed software or gave remote access',
    icon: Monitor,
    steps: [
      'End the session and disconnect the affected device from the network. Use a different trusted device to contact your bank if financial data was exposed.',
      'Get help from trusted technical support to remove unwanted software and scan the device. For a work device, contact your IT team.',
      'Use a clean device to change exposed passwords and sign out other sessions. Review financial activity.',
    ],
  },
]
const lessons = [
  [
    'UPI refunds and fake officials',
    'Never enter a UPI PIN to receive a refund. If a caller claims to be an official and demands payment or secrecy, disconnect and verify through an independently sourced channel.',
  ],
  [
    'Bank alerts and verification codes',
    'Never read a one-time code to someone who contacts you. Open the bank app directly or call the number on your card to verify any alert.',
  ],
  [
    'Impersonation and urgent requests',
    'A familiar name, photo or voice can be copied. If someone needs money urgently, call them on a number you saved earlier and check with another trusted person.',
  ],
  [
    'Delivery fees and suspicious links',
    'Look up the order in the store or courier app. Short links and misspelled domains can hide the actual destination. HTTPS alone does not verify a seller.',
  ],
  [
    'Prizes, investments and job offers',
    'Pause if someone asks for a fee before releasing winnings or work. Be wary of guaranteed returns and pressure to pay with gift cards or cryptocurrency.',
  ],
  [
    'Relationships and requests for secrecy',
    'Talk to someone you trust before sending money or intimate content. If threatened, save the evidence privately and seek help through the platform or local authorities.',
  ],
]
export function TextActions({ text, name, label }: { text: string; name: string; label: string }) {
  const [status, setStatus] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied. This text is now on your clipboard.')
    } catch {
      setStatus('Clipboard unavailable. Select the text below to copy it.')
    }
  }
  function download() {
    const a = document.createElement('a')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    a.href = url
    a.download = 'aegis-' + name + '.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <>
      <div className="choices">
        <button className="secondary" onClick={copy}>
          <Copy size={16} />
          Copy {label}
        </button>
        <button className="secondary" onClick={download}>
          <Download size={16} />
          Download {label}
        </button>
        {typeof navigator.share === 'function' && (
          <button
            className="secondary"
            onClick={() => void navigator.share({ title: 'Aegis', text }).catch(() => {})}
          >
            Choose recipient
          </button>
        )}
      </div>
      {!!status && (
        <p role="status" className="fine">
          {status}
        </p>
      )}
      {status.startsWith('Clipboard unavailable') && (
        <textarea
          className="copy-fallback"
          readOnly
          aria-label="Text to copy"
          onFocus={(e) => e.currentTarget.select()}
          value={text}
        />
      )}
    </>
  )
}
const regions = [
  {
    name: 'India',
    label: 'cybercrime.gov.in',
    url: official,
    detail: 'For financial fraud, call 1930 promptly and report through the national portal.',
  },
  {
    name: 'United States',
    label: 'ReportFraud.ftc.gov',
    url: 'https://reportfraud.ftc.gov/',
    detail:
      'Report a scam to the Federal Trade Commission. Contact your financial provider directly for payment disputes.',
  },
  {
    name: 'England, Wales or Northern Ireland',
    label: 'Report Fraud',
    url: 'https://www.reportfraud.police.uk/',
    detail: 'Use the official Report Fraud service for fraud or cybercrime.',
  },
  {
    name: 'Scotland',
    label: 'Police Scotland reporting guidance',
    url: 'https://stopthinkfraud.campaign.gov.uk/reporting-fraud/',
    detail: 'Report fraud to Police Scotland using the guidance below.',
  },
  {
    name: 'Australia',
    label: 'ReportCyber',
    url: 'https://www.cyber.gov.au/submit-a-report?report_type=individual',
    detail: 'Follow the Australian Cyber Security Centre’s guidance for individuals.',
  },
  {
    name: 'Other region',
    label: '',
    url: '',
    detail:
      'Contact local police or your national fraud reporting service through a verified government directory.',
  },
]
function incident(r?: Report) {
  if (!r) return null
  const has = (...items: Report['reasons']) => items.some((i) => r.reasons.includes(i))
  if (has('intimacy')) return 0
  if (has('access')) return 4
  if (has('credentials', 'account')) return 2
  if (has('payment', 'upi', 'beneficiary', 'unusual', 'regional', 'taskFee')) return 1
  if (r.links) return 3
  return null
}
export function Guide({ emergency = false, report }: { emergency?: boolean; report?: Report }) {
  const suggested = incident(report)
  const [open, setOpen] = useState<number | null>(suggested)
  const [region, setRegion] = useState(0)
  const place = regions[region]
  const [completed, setCompleted] = useState<string[]>([])
  const [exportPlan, setExportPlan] = useState(false)
  const entries = emergency
    ? emergencies
    : lessons.map(([title, detail]) => ({ title, steps: [detail], icon: CircleHelp }))
  const plan =
    open === null
      ? ''
      : [
          'Aegis recovery checklist',
          entries[open].title,
          '',
          ...entries[open].steps.map(
            (step, i) => (completed.includes(step) ? '[x] ' : '[ ] ') + (i + 1) + '. ' + step,
          ),
          '',
          place.name + ' · ' + place.detail,
          place.url,
        ].join('\n')
  return (
    <div className="prose">
      <p>
        {emergency
          ? 'Stop contact with the sender. Choose what happened to see the next steps.'
          : 'Learn how to check common requests independently.'}
      </p>
      {emergency && (
        <div className="region">
          <label>
            Reporting region
            <select value={region} onChange={(e) => setRegion(Number(e.target.value))}>
              {regions.map((r, i) => (
                <option key={r.name} value={i}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <p>
            {region === 0 ? (
              <>
                For financial fraud in India, call <a href="tel:1930">1930</a> promptly and report
                at{' '}
              </>
            ) : (
              place.detail + ' '
            )}
            {place.url && <External label={place.label} url={place.url} />}
          </p>
          {suggested !== null && (
            <p className="fine">
              We opened a checklist based on the warning signs. Use only the steps that fit what actually
              happened.
            </p>
          )}
        </div>
      )}
      {entries.map(({ title, icon: Icon, steps }, i) => (
        <div className="accordion" key={title}>
          <button
            aria-expanded={open === i}
            onClick={() => {
              setOpen(open === i ? null : i)
              setExportPlan(false)
            }}
          >
            <Icon size={20} />
            {title}
            <ChevronDown className="chevron" size={17} />
          </button>
          {open === i &&
            (emergency ? (
              <ol>
                {steps.map((step) => (
                  <li key={step}>
                    <label className="task">
                      <input
                        type="checkbox"
                        checked={completed.includes(step)}
                        onChange={(e) =>
                          setCompleted(
                            e.target.checked
                              ? [...completed, step]
                              : completed.filter((v) => v !== step),
                          )
                        }
                      />
                      {step}
                    </label>
                  </li>
                ))}
              </ol>
            ) : (
              <p>{steps[0]}</p>
            ))}
        </div>
      ))}
      {emergency && (
        <div className="helpbox">
          {open !== null && (
            <p role="status">
              {entries[open].steps.filter((s) => completed.includes(s)).length} of{' '}
              {entries[open].steps.length} steps completed. Progress clears on close.
            </p>
          )}
          {open !== null && (
            <div className="checklist">
              <button
                className="how"
                aria-expanded={exportPlan}
                onClick={() => setExportPlan(!exportPlan)}
              >
                {exportPlan ? 'Close preview' : 'Keep a copy of these steps'}
                <ChevronDown size={15} />
              </button>
              {exportPlan && (
                <>
                  <p>Includes the incident category and your progress. Keep this copy private.</p>
                  <pre>{plan}</pre>
                  <TextActions text={plan} name="recovery" label="steps" />
                </>
              )}
            </div>
          )}
        </div>
      )}
      <p className="more">
        <External url={recovery} label="Recovery guidance from the FTC" />
      </p>
    </div>
  )
}
