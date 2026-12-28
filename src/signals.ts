// Each signal contributes at most once, regardless of repetition.
export const signals = {
  authentication: [
    3,
    'Reported email authentication failure',
    'A pasted mail header reports a failed check. Confirm it in the original mailbox. Forwarding and configuration errors can also cause failures.',
  ],
  multipleSenders: [
    3,
    'Conflicting sender fields',
    'More than one From or Reply-To field appears in the same header block. Check the original message and confirm the intended recipient independently.',
  ],
  beneficiary: [
    5,
    'Changed payment destination',
    'The message refers to new banking or payment instructions. Confirm the change with a known contact before updating a supplier or payroll record.',
  ],
  taskFee: [
    6,
    'Payment to unlock earnings',
    'The offer pairs tasks or earnings with a deposit or top-up. A balance shown in a work app can be fabricated.',
  ],
  upi: [
    3,
    'UPI payment request',
    'This includes a payment instruction. Scanning a code and entering a UPI PIN can authorise a payment. Verify the payee and amount separately.',
  ],
  mismatch: [
    4,
    'Unconfirmed sender domain',
    'The sender or website address differs from the domain you supplied for comparison. Partners and third-party services can use different domains.',
  ],
  destinationMismatch: [
    3,
    'Link outside the expected domain',
    'A link or embedded destination leads to a different domain from the one you supplied. A third-party service may be legitimate. Check with the organization before continuing.',
  ],
  pressurePattern: [
    3,
    'Repeated requests',
    'Several lines contain requests for payment, urgency or secrecy. Repetition can make it harder to step back.',
  ],
  intimacy: [
    4,
    'Personal leverage',
    'A request for intimate content or a threat to publish it can be used for coercion.',
  ],
  isolation: [
    3,
    'Avoiding verification',
    'Avoiding direct contact or moving a conversation off a platform can remove useful safeguards.',
  ],
  regional: [
    5,
    'Potential payment or authority scam',
    'This resembles a QR payment, UPI collection, fake official or digital arrest script. Verify it independently.',
  ],
  classifier: [
    3,
    'Possible phishing language',
    'The experimental English classifier matched a phishing pattern. It can misunderstand ordinary content. Check the sender independently.',
  ],
  listed: [
    8,
    'Domain on a warning list',
    'A domain or its parent appears in the local CERT Polska or PhishDestroy snapshot. Listings can change or be incorrect.',
  ],
  credentials: [
    7,
    'Request for private information',
    'Someone is asking for a password, PIN, verification code or other sensitive information. A shared code can give someone access to an account.',
  ],
  access: [
    6,
    'Remote access request',
    'Installing a remote access tool or sharing a screen can expose private information and account controls.',
  ],
  macros: [
    6,
    'Request to enable active content',
    'A document can run code when macros are enabled. The wording asks you to allow this or turn off a security feature.',
  ],
  disguise: [
    6,
    'Misleading destination',
    'The address includes user information before an @ sign. The actual host comes after it.',
  ],
  impersonation: [
    5,
    'Possible brand impersonation',
    'A familiar brand appears in an unexpected part of the address or with a changed spelling. Check the exact domain independently.',
  ],
  secrecy: [
    4,
    'Pressure to keep quiet',
    'Requests for secrecy can prevent you from checking with someone you trust.',
  ],
  payment: [
    3,
    'Payment request',
    'The message asks you to send money, pay a fee or make a purchase. Verify who will receive it before acting.',
  ],
  unusual: [
    4,
    'Unusual payment method',
    'Gift card codes, cryptocurrency and similar payments can be difficult to recover.',
  ],
  prize: [
    3,
    'Unexpected reward',
    'A prize, job offer or unusually high return can be used to draw you into paying or sharing information.',
  ],
  newNumber: [
    3,
    'Unverified identity',
    'Someone claims to be using a different number or to have lost their phone. This is a common impersonation pattern.',
  ],
  pressure: [
    2,
    'Urgency or threats',
    'A tight deadline, threat or demand for immediate action can push you into skipping verification.',
  ],
  account: [
    2,
    'Account verification request',
    'A request to sign in, update KYC or restore an account could lead to a convincing imitation of a service.',
  ],
  headers: [
    3,
    'Reply address differs',
    'The From and Reply-To addresses use different domains. This can be legitimate, but your reply may go to another organisation.',
  ],
  short: [
    3,
    'Hidden link destination',
    'A shortening service obscures the final website. Aegis does not follow redirects.',
  ],
  redirect: [
    3,
    'Another address inside the link',
    'The link contains another web address and may redirect you away from the first site.',
  ],
  numeric: [
    3,
    'Numeric web address',
    'An IP address makes it difficult to recognise the organisation behind a link.',
  ],
  unicode: [
    2,
    'Internationalised domain',
    'This address uses encoded international characters. They can be legitimate or resemble other letters.',
  ],
  http: [
    2,
    'Unencrypted link',
    'The supplied link starts with HTTP. Do not enter private details on an unencrypted connection.',
  ],
  pagePattern: [
    3,
    'Suspicious page and address pattern',
    'The supplied page structure, wording and address together resemble phishing examples. This is an estimate. Verify the site independently before sharing information.',
  ],
  urlPattern: [
    3,
    'Unusual link structure',
    'The address resembles patterns in reported phishing links. Legitimate links can look similar. Aegis checked the address locally without opening the page.',
  ],
  incentive: [
    3,
    'A benefit framed as secret or guaranteed',
    'The link uses secrecy or a guarantee to promote a benefit. This can be a sales tactic or a scam. Check the offer independently.',
  ],
  lure: [
    3,
    'Sensitive words in the domain',
    'The domain combines words associated with sign-in, payments or account security. Verify the spelling against an independent source.',
  ],
  obscured: [
    2,
    'Disguised text or link',
    'Hidden characters or a deliberately broken link were found. They can also appear in ordinary formatting or shared warnings.',
  ],
  link: [
    1,
    'Request includes a link',
    'The message pairs a request with a web address. Use the official app or a saved bookmark to check the request.',
  ],
} as const
export type Signal = keyof typeof signals

export const labels = {
  high: ['High risk', 'Stop here. Avoid replying, opening links or sending anything.'],
  suspicious: ['Suspicious', 'Pause and verify the request before taking any action.'],
  verify: ['Inconclusive', 'There is too little evidence to trust the source. Check it independently.'],
  low: [
    'No warning signs detected',
    'These checks found no major warning signs. This does not guarantee safety.',
  ],
  unknown: [
    'Unable to verify',
    'There is too little readable context to assess the request. Verify it through another channel.',
  ],
} as const
export type Level = keyof typeof labels
export const kinds = ['Message', 'Email', 'Link', 'Image', 'Voice', 'Video', 'Interaction'] as const
export type Kind = (typeof kinds)[number]
export type Report = {
  kind: Kind
  level: Level
  reasons: Signal[]
  links: number
  partial: boolean
  feed: 'available' | 'expired' | 'unavailable'
  date: number
}
export function nextSteps({ reasons: r, level }: Report) {
  const steps = []
  if (r.includes('authentication') || r.includes('multipleSenders'))
    steps.push(
      'Avoid replying. Check the sender and authentication details in the original mailbox, then use a contact you already trust.',
    )
  if (r.includes('beneficiary'))
    steps.push(
      'Pause the transfer. Call the supplier or payroll team using the number already on file and follow your approval process.',
    )
  if (r.includes('taskFee'))
    steps.push(
      'Stop sending money to unlock work or withdraw earnings. Verify the employer through an independent channel.',
    )
  if (
    r.some((id) =>
      [
        'listed',
        'disguise',
        'impersonation',
        'redirect',
        'destinationMismatch',
        'incentive',
        'urlPattern',
        'pagePattern',
      ].includes(id),
    )
  )
    steps.push('Leave the link unopened. Use the organisation’s app or a web address you already know.')
  if (r.includes('intimacy'))
    steps.push(
      'Stop sharing personal material. Preserve messages privately and seek help from someone you trust. Report threats through the platform or local authorities.',
    )
  if (r.includes('regional') || r.includes('upi'))
    steps.push(
      'Pause the transaction. Open your payment app independently to review what you would authorise. Confirm any official claim through a published contact.',
    )
  if (r.includes('isolation') || r.includes('mismatch'))
    steps.push(
      'Verify the claimed identity through an independently sourced number or an established account.',
    )
  if (r.includes('credentials') || r.includes('account'))
    steps.push(
      'Keep passwords, PINs and one-time codes private. Check your account through the official app.',
    )
  if (r.includes('access'))
    steps.push(
      'Decline screen sharing and remote access. Contact support using the details in the official app.',
    )
  if (r.includes('macros'))
    steps.push(
      'Leave macros and active content disabled. Contact the sender separately to confirm the document and its purpose.',
    )
  if (r.some((id) => ['payment', 'unusual', 'prize'].includes(id)))
    steps.push(
      'Hold off on payments. Confirm the recipient and amount independently, even if the sender sounds familiar.',
    )
  if (r.includes('newNumber') || r.includes('secrecy'))
    steps.push('Call the person on a number you already had or speak to them in person.')
  if (!steps.length || level === 'unknown')
    steps.push(
      'Verify important requests using a contact you already trust. Avoid using contact details from the message.',
    )
  if (steps.length < 3)
    steps.push(
      'Open the service through a saved bookmark or its official app. A familiar logo or padlock alone cannot confirm identity.',
    )
  return steps
}
