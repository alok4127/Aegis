export const directory = [
  ['HDFC Bank', 'hdfc.bank.in'],
  ['ICICI Bank', 'icici.bank.in'],
  ['Reserve Bank of India', 'rbi.org.in'],
  ['National Payments Corporation of India', 'npci.org.in'],
  ['Apple', 'apple.com'],
  ['Google', 'google.com'],
  ['Microsoft', 'microsoft.com'],
  ['PayPal', 'paypal.com'],
] as const

// Pasted metadata is only a claim. Never convert a pasted "pass" into proof of identity.
export function inspectHeaders(body: string) {
  const block = body.split(/\r?\n[ \t]*\r?\n/, 1)[0].replace(/\r?\n[ \t]+/g, ' ')
  const results = block.match(/^authentication-results:[^\r\n]*/gim) ?? []
  const failures = ['dmarc', 'spf', 'dkim'].filter((method) =>
    results.some((row) => new RegExp('\\b' + method + '\\s*=\\s*(?:fail|softfail)\\b', 'i').test(row)),
  )
  const duplicate =
    (block.match(/^from:/gim)?.length ?? 0) > 1 || (block.match(/^reply-to:/gim)?.length ?? 0) > 1
  const notes = []
  if (duplicate)
    notes.push('There are competing sender or reply headers. Check the original email in your mail app.')
  if (failures.length)
    notes.push(
      'Pasted header reports failure for ' +
        failures.map((s) => s.toUpperCase()).join(', ') +
        '. Forwarding can affect these results. Check the original in your mail app.',
    )
  else if (results.length)
    notes.push(
      'Pasted authentication results can be edited. Verify them in your mail app. Aegis cannot authenticate this email.',
    )
  else notes.push('No Authentication-Results header found. Email authentication remains unknown.')
  return { block, failures, duplicate, notes }
}
