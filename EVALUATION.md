# Aegis Core · synthetic baseline

This small hand-labelled development set includes regional language examples, benign personal messages, business email and URL patterns. The input and language rows are two views of the same examples. Language groupings are fixture annotations and script heuristics. Each group has limited coverage. These results cannot estimate field performance.

High risk and Suspicious count as warnings. All other labels count as no warning. The list lookup is stubbed to return no matches so changes to the live domain list cannot alter the baseline.

Input | Cases | True positives | False positives | Misses | True negatives | Precision | Recall | False positive rate | Miss rate | Verify or unable
--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---:
Message | 60 | 30 | 0 | 0 | 30 | 100.0% | 100.0% | 0.0% | 0.0% | 19
Email | 18 | 9 | 0 | 0 | 9 | 100.0% | 100.0% | 0.0% | 0.0% | 4
Link | 20 | 9 | 0 | 1 | 10 | 100.0% | 90.0% | 0.0% | 10.0% | 11
Interaction | 12 | 6 | 0 | 0 | 6 | 100.0% | 100.0% | 0.0% | 0.0% | 6
Overall | 110 | 54 | 0 | 1 | 55 | 100.0% | 98.2% | 0.0% | 1.8% | 40
English and links | 79 | 39 | 0 | 1 | 39 | 100.0% | 97.5% | 0.0% | 2.5% | 25
Hindi | 7 | 3 | 0 | 0 | 4 | 100.0% | 100.0% | 0.0% | 0.0% | 4
Hinglish | 4 | 2 | 0 | 0 | 2 | 100.0% | 100.0% | 0.0% | 0.0% | 1
Bengali | 4 | 2 | 0 | 0 | 2 | 100.0% | 100.0% | 0.0% | 0.0% | 2
Marathi | 4 | 2 | 0 | 0 | 2 | 100.0% | 100.0% | 0.0% | 0.0% | 2
Gujarati | 4 | 2 | 0 | 0 | 2 | 100.0% | 100.0% | 0.0% | 0.0% | 2
Tamil | 4 | 2 | 0 | 0 | 2 | 100.0% | 100.0% | 0.0% | 0.0% | 2
Telugu | 4 | 2 | 0 | 0 | 2 | 100.0% | 100.0% | 0.0% | 0.0% | 2

## Outcome distribution

The labels express recommended actions. No calibrated probability is shown. These fractions describe only the synthetic set.

Output | Examples | Labelled risky | Risky fraction
---|---:|---:|---:
high | 35 | 35 | 100.0%
suspicious | 19 | 19 | 100.0%
verify | 27 | 1 | 3.7%
low | 16 | 0 | 0.0%
unknown | 13 | 0 | 0.0%

## Errors

- Fixture 39 (Link) was labelled risky and returned verify.

See [the numbered cases in array order](tests/cases.ts). Legitimate payment requests can trigger warnings. Indirect requests, attachment-based attacks and fresh domains with ordinary spelling can evade these rules. Evaluate with independently labelled, consented data before relying on these numbers.
