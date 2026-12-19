import { useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  History,
  Trash2,
  MessageSquare,
  Mail,
  Link2,
  Image,
  Mic,
  Video,
  Users,
} from 'lucide-react'
import { labels, kinds, type Report } from './signals.ts'

const icons = {
  Message: MessageSquare,
  Email: Mail,
  Link: Link2,
  Image,
  Voice: Mic,
  Video,
  Interaction: Users,
}
type Props = {
  saved: Report[]
  open: (r: Report) => void
  remove: (r: Report) => void
}

function Rows({ saved, open, remove }: Props) {
  return (
    <>
      {saved.map((r) => {
        const Icon = icons[r.kind]
        return (
          <div className="row summary-item" key={r.date}>
            <button onClick={() => open(r)}>
              <span className="summary-icon">
                <Icon size={18} />
              </span>
              <span className="summary-meta">
                {r.kind}
                <small>
                  {new Date(r.date).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </small>
              </span>
              <b className={r.level}>{labels[r.level][0]}</b>
              <ChevronRight size={16} />
            </button>
            <button
              className="icon-btn"
              title="Delete summary"
              aria-label="Delete summary"
              onClick={() => remove(r)}
            >
              <Trash2 size={16} />
            </button>
          </div>
        )
      })}
    </>
  )
}

export function RecentChecks(props: Props) {
  const [visible, setVisible] = useState(false)
  if (!props.saved.length) return null
  return (
    <section className="panel recent">
      <button className="recent-heading" aria-expanded={visible} onClick={() => setVisible(!visible)}>
        <History size={18} />
        Recent checks
        <ChevronDown size={18} />
      </button>
      {visible && (
        <>
          <p className="fine">Your last three saved summaries. Open History to see all saved checks.</p>
          <Rows {...props} saved={props.saved.slice(0, 3)} />
        </>
      )}
    </section>
  )
}

export function SummaryList(props: Props) {
  const [kind, setKind] = useState('')
  const [level, setLevel] = useState('')
  const [count, setCount] = useState(10)
  const matches = props.saved.filter((r) => (!kind || kind === r.kind) && (!level || level === r.level))
  function reset() {
    setCount(10)
    setKind('')
    setLevel('')
  }
  return (
    <>
      <div className="spread summary-title">
        <h2>Saved checks</h2>
        <span className="fine" role="status">
          {matches.length} of {props.saved.length}
        </span>
      </div>
      <div className="summary-filters">
        <select
          aria-label="Check type"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value)
            setCount(10)
          }}
        >
          <option value="">All types</option>
          {kinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select
          aria-label="Risk level"
          value={level}
          onChange={(e) => {
            setLevel(e.target.value)
            setCount(10)
          }}
        >
          <option value="">All levels</option>
          {Object.entries(labels).map(([key, [label]]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        {(level || kind) && (
          <button className="how" onClick={reset}>
            Reset filters
          </button>
        )}
      </div>
      {matches.length === 0 ? (
        <p className="fine">No summaries match these filters.</p>
      ) : (
        <Rows {...props} saved={matches.slice(0, count)} />
      )}
      {matches.length > count && (
        <button className="secondary more-checks" onClick={() => setCount(count + 10)}>
          Show more checks
        </button>
      )}
      {(kind || level) && (
        <p className="fine">Export history and Delete all apply to every saved summary.</p>
      )}
    </>
  )
}
