import { useId } from 'react'

export function PageSource({
  source,
  onChange,
  busy,
}: {
  source: string
  onChange: (source: string) => void
  busy: boolean
}) {
  const help = useId()
  return (
    <details className="page-source">
      <summary>Check saved page content{source ? ' (attached)' : ' (optional)'}</summary>
      <p id={help}>
        Paste HTML you already have for this address. Don’t open a suspicious link to collect it. Aegis
        reads up to 262,144 characters locally without loading the page. Remove personal or private
        information first.
      </p>
      <textarea
        aria-label="Saved HTML"
        aria-describedby={help}
        rows={3}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        readOnly={busy}
        value={source}
        maxLength={262144}
        placeholder="Paste saved HTML here"
        onChange={(e) => onChange(e.target.value)}
      />
      {source && (
        <button type="button" className="how" disabled={busy} onClick={() => onChange('')}>
          Remove page content
        </button>
      )}
    </details>
  )
}
