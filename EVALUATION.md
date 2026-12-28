# Aegis Core · synthetic baseline

This small hand-labelled development set includes regional language examples, benign personal messages, business email and URL patterns. The input and language rows are two views of the same examples. Language groupings are fixture annotations and script heuristics. Each group has limited coverage. These results cannot estimate field performance.

High risk and Suspicious count as warnings. All other labels count as no warning. The list lookup is stubbed to return no matches so changes to the live domain list cannot alter the baseline.

Input | Cases | True positives | False positives | Misses | True negatives | Precision | Recall | False positive rate | Miss rate | Verify or unable
--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---:
Message | 68 | 34 | 0 | 0 | 34 | 100.0% | 100.0% | 0.0% | 0.0% | 19
Email | 18 | 9 | 0 | 0 | 9 | 100.0% | 100.0% | 0.0% | 0.0% | 4
Link | 20 | 10 | 0 | 0 | 10 | 100.0% | 100.0% | 0.0% | 0.0% | 10
Interaction | 12 | 6 | 0 | 0 | 6 | 100.0% | 100.0% | 0.0% | 0.0% | 6
Overall | 118 | 59 | 0 | 0 | 59 | 100.0% | 100.0% | 0.0% | 0.0% | 39
English and links | 87 | 44 | 0 | 0 | 43 | 100.0% | 100.0% | 0.0% | 0.0% | 24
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
high | 39 | 39 | 100.0%
suspicious | 20 | 20 | 100.0%
verify | 26 | 0 | 0.0%
low | 20 | 0 | 0.0%
unknown | 13 | 0 | 0.0%

## Errors

No misclassifications in this development set.

See [the numbered cases in array order](tests/cases.ts). Legitimate payment requests can trigger warnings. Indirect requests, attachment-based attacks and fresh domains with ordinary spelling can evade these rules. Evaluate with independently labelled, consented data before relying on these numbers.
