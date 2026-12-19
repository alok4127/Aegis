import { useState } from 'react'
import { GraduationCap, ArrowRight, RotateCcw } from 'lucide-react'
const scenarios = [
  [
    'Supplier invoice',
    'Your usual supplier emails a new bank account for today’s payment. The email looks familiar. What do you do?',
    'Call the number on the original contract',
    'Reply to the email for confirmation',
    0,
    'Someone controlling the mailbox could answer your reply. Verify changes through an independent channel.',
  ],
  [
    'A clean link check',
    'Aegis found no known threats in a link asking you to sign in. What does that tell you?',
    'The sender has been verified',
    'The checks found no known match',
    1,
    'A new site may be missing from warning lists. Open the service through a saved bookmark.',
  ],
  [
    'A familiar voice',
    'A voice note from a new number asks for a transfer. The model found no strong generation signal. What next?',
    'Transfer a small amount to check',
    'Call the person on their saved number',
    1,
    'A voice model cannot verify a person. Confirm the request independently.',
  ],
  [
    'Urgent support',
    'Someone claiming to be IT requests a one-time code during an unexpected call. What next?',
    'End the call and use the staff directory',
    'Read out the code before it expires',
    0,
    'Use your usual support channel. Keep codes private even if the caller knows your name.',
  ],
  [
    'Unexpected warning',
    'Aegis marks a message from a colleague suspicious. What does that establish?',
    'A warning needs independent review',
    'The colleague is a scammer',
    0,
    'A warning concerns the request. Verify it before acting and avoid making accusations.',
  ],
] as const
export function Practice() {
  const [answers, setAnswers] = useState<number[]>([])
  const [step, setStep] = useState(-1)
  const [help, setHelp] = useState('')
  const [trust, setTrust] = useState('')
  const [consent, setConsent] = useState(false)
  const current = scenarios[step]
  const answered = answers.length > step
  const outcomes = answers.map((choice, index) => choice === scenarios[index][4])
  function reset() {
    setStep(-1)
    setAnswers([])
    setTrust('')
    setHelp('')
    setConsent(false)
  }
  function download() {
    if (!consent || answers.length !== scenarios.length) return
    const link = document.createElement('a')
    const data = {
      exercise: 'practice-1',
      correct: outcomes,
      helpfulness: help || null,
      trust: trust || null,
    }
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    link.download = 'aegis-practice.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
  }
  return (
    <div className="panel results practice">
      <h2>
        <GraduationCap size={22} /> Safety practice
      </h2>
      {step < 0 ? (
        <>
          <p>
            Practice five everyday decisions, including a supplier payment and a request from IT. Use
            this alone or in a staff awareness session. Your answers stay in this tab.
          </p>
          <button className="secondary" onClick={() => setStep(0)}>
            Start exercise <ArrowRight size={16} />
          </button>
        </>
      ) : (
        <>
          <div aria-live="polite">
            {current ? (
              <>
                <p className="step">
                  {step + 1} of {scenarios.length} · {current[0]}
                </p>
                <progress
                  value={answers.length}
                  max={scenarios.length}
                  aria-label="Scenarios answered"
                />
                <p>{current[1]}</p>
                {[current[2], current[3]].map((label, i) => (
                  <button
                    key={label}
                    className="choice"
                    aria-pressed={answers[step] === i}
                    disabled={answered}
                    onClick={() => setAnswers([...answers, i])}
                  >
                    {label}
                  </button>
                ))}
                {answered && (
                  <>
                    <p>
                      <strong>
                        {outcomes[step]
                          ? 'Good choice.'
                          : 'A safer choice is to ' +
                            current[2 + Number(current[4])].toString().toLowerCase() +
                            '.'}
                      </strong>{' '}
                      {current[5]}
                    </p>
                    <button className="secondary" onClick={() => setStep(step + 1)}>
                      {step === scenarios.length - 1 ? 'See results' : 'Next scenario'}{' '}
                      <ArrowRight size={16} />
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <h3>
                  {outcomes.filter(Boolean).length} of {scenarios.length} safer choices
                </h3>
                <p>Keep a trusted contact detail handy before an urgent request arrives.</p>
                <label>
                  How helpful were the explanations?
                  <select value={help} onChange={(e) => setHelp(e.target.value)}>
                    <option value="">Skip</option>
                    <option>Helpful</option>
                    <option>Mixed</option>
                    <option>Unhelpful</option>
                  </select>
                </label>
                <label>
                  How much would you rely on a clean result?
                  <select value={trust} onChange={(e) => setTrust(e.target.value)}>
                    <option value="">Skip</option>
                    <option>Only with independent checks</option>
                    <option>On its own</option>
                    <option>Unsure</option>
                  </select>
                </label>
                <label className="agree">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  Include my five right or wrong results and optional ratings in a local file. Nothing is
                  sent.
                </label>
                <button className="secondary" disabled={!consent} onClick={download}>
                  Download practice results
                </button>
              </>
            )}
          </div>
          <button className="how" onClick={reset}>
            <RotateCcw size={16} /> End and clear
          </button>
        </>
      )}
    </div>
  )
}
