import { writeFileSync } from 'node:fs'
import { cases } from '../tests/cases.ts'
import { analyze } from '../src/engine.ts'

const rows = await Promise.all(
  cases.map(async ([kind, risk, input, languageHint], i) => {
    // Freeze the reputation signal to isolate deterministic rules.
    const report = await analyze(kind, input, async () => false)
    const language =
      languageHint ??
      (/[\u0980-\u09ff]/u.test(input)
        ? 'Bengali'
        : /[\u0a80-\u0aff]/u.test(input)
          ? 'Gujarati'
          : /[\u0b80-\u0bff]/u.test(input)
            ? 'Tamil'
            : /[\u0c00-\u0c7f]/u.test(input)
              ? 'Telugu'
              : /[\u0900-\u097f]/u.test(input)
                ? 'Hindi'
                : /\b(?:bhejo|batao|kal milte|apna)\b/i.test(input)
                  ? 'Hinglish'
                  : 'English and links')
    return {
      language,
      id: i + 1,
      kind,
      risk,
      flag: ['high', 'suspicious'].includes(report.level),
      level: report.level,
    }
  }),
)
const rate = (a: number, b: number) => (b ? ((100 * a) / b).toFixed(1) + '%' : '—')
const table = [
  'Message',
  'Email',
  'Link',
  'Interaction',
  'Overall',
  ...new Set(rows.map((r) => r.language)),
].map((kind) => {
  const group = rows.filter((r) => r.kind === kind || kind === 'Overall' || r.language === kind)
  const tp = group.filter((r) => r.flag && r.risk).length
  const fp = group.filter((r) => r.flag && !r.risk).length
  const positives = group.filter((r) => r.risk).length
  const negatives = group.length - positives
  return [
    kind,
    group.length,
    tp,
    fp,
    positives - tp,
    negatives - fp,
    rate(tp, tp + fp),
    rate(tp, positives),
    rate(fp, negatives),
    rate(positives - tp, positives),
    group.filter((r) => ['verify', 'unknown'].includes(r.level)).length,
  ].join(' | ')
})
const report = [
  '# Aegis Core · synthetic baseline',
  '',
  'This small hand-labelled development set includes regional language examples, benign personal messages, business email and URL patterns. The input and language rows are two views of the same examples. Language groupings are fixture annotations and script heuristics. Each group has limited coverage. These results cannot estimate field performance.',
  '',
  'High risk and Suspicious count as warnings. All other labels count as no warning. The list lookup is stubbed to return no matches so changes to the live domain list cannot alter the baseline.',
  '',
  'Input | Cases | True positives | False positives | Misses | True negatives | Precision | Recall | False positive rate | Miss rate | Verify or unable',
  '--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---:',
  ...table,
  '',
  '## Outcome distribution',
  '',
  'The labels express recommended actions. No calibrated probability is shown. These fractions describe only the synthetic set.',
  '',
  'Output | Examples | Labelled risky | Risky fraction',
  '---|---:|---:|---:',
  ...['high', 'suspicious', 'verify', 'low', 'unknown'].map((level) => {
    const group = rows.filter((r) => r.level === level)
    const risky = group.filter((r) => r.risk).length
    return [level, group.length, risky, rate(risky, group.length)].join(' | ')
  }),
  '',
  '## Errors',
  '',
  ...(rows.some((r) => r.flag !== r.risk) ? [] : ['No misclassifications in this development set.']),
  ...rows
    .filter((r) => r.flag !== r.risk)
    .map(
      (r) =>
        '- Fixture ' +
        r.id +
        ' (' +
        r.kind +
        ') was labelled ' +
        (r.risk ? 'risky' : 'benign') +
        ' and returned ' +
        r.level +
        '.',
    ),
  '',
  'See [the numbered cases in array order](tests/cases.ts). Legitimate payment requests can trigger warnings. Indirect requests, attachment-based attacks and fresh domains with ordinary spelling can evade these rules. Evaluate with independently labelled, consented data before relying on these numbers.',
  '',
].join('\n')
writeFileSync('EVALUATION.md', report)
console.log(report)
