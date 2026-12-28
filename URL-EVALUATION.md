# Offline URL evaluation

Aegis now checks the structure of links that its existing checks would leave below the warning threshold. It learned numerical patterns from example URLs. A pattern match can raise a result to **Suspicious**. It cannot clear a warning, turn an inconclusive result into a safety guarantee, or escalate an existing warning to **High risk**. The model runs on the device. It uses only the submitted address, contacts no destinations and retains no submitted text.

## Results on domains outside the training and development sets

Compared with commit `3589ceb` on the same 85,293 URLs. The positive class is phishing. High risk and Suspicious count as warnings. Inconclusive counts as a miss for a phishing URL and as an unflagged result for a legitimate one.

| Local lists | Version | Phishing warned / 56,520 | Missed | Recall | Legitimate warned / 28,773 | False positive rate |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Disabled | Previous | 6,452 | 50,068 | 11.42% | 20 | 0.070% |
| Disabled | Updated | 21,404 | 35,116 | 37.87% | 83 | 0.288% |
| Bundled | Previous | 7,065 | 49,455 | 12.50% | 29 | 0.101% |
| Bundled | Updated | 21,721 | 34,799 | 38.43% | 92 | 0.320% |

With the bundled snapshot the change detected 14,656 additional phishing URLs and flagged 63 additional legitimate URLs. **Most phishing addresses in this set still did not trigger a warning.** An ordinary-looking address can serve harmful content. Legitimate services can use unusual domains and paths. Confirm important requests through an independent channel even if a URL has no warning.

These are retrospective results on a phishing-heavy sample. The bundled lists are dated 2026-12-27 and can include reports made after collection. The comparison without lists separates the model's contribution from that time difference. Neither run estimates the likelihood that a particular visitor will encounter a scam. Aegis does not infer the present status of these archived pages.

## Data and exclusions

Source [PhreshPhish by Dalton et al.](https://huggingface.co/datasets/phreshphish/phreshphish/tree/eca603e0ecd4f698f8d4d226c088659e72681239) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [model attribution](MODEL-NOTICES.md). Only the URL and class columns were used. This custom domain-separated URL evaluation differs from the authors' HTML benchmark.

- The 498,255 training records yielded 403,206 fitting URLs and 90,843 development URLs after excluding 4,191 unsupported inputs and 15 duplicate addresses. The split assigns entire registered domains using a deterministic hash. The domain parser includes private suffixes. A domain from either partition is excluded from the final test.
- Of 168,060 test records, 81,054 shared a training or development domain. Another 1,552 were unsupported, one was a duplicate and 160 were rejected by the input parser (158 phishing, two legitimate). The table only measures links accepted by both versions.
- The model uses lengths, character distributions and aggregate character-pair statistics. Random-looking and hyphenated hostnames can produce false alarms. Training includes deterministic path masking on a subset of both classes. The protocol, optional www prefix, port, query and fragment are excluded from learned features after routine links triggered excessive alerts during development. Existing transport and nested-URL rules still operate independently.
- The threshold was chosen from the 99.8th percentile of scores on legitimate development addresses before testing. It is a decision threshold, not a calibrated probability. Development results and the [synthetic regression set](EVALUATION.md) are separate from the results above.

## Reproduce locally

Use a private directory **outside this repository**. Keep input URLs as inert text. Do not browse them, run downloaded code or publish raw files. For each corresponding Parquet shard of the pinned dataset, write a UTF-8 file named `train-NNN.ndjson` or `test-NNN.ndjson` in source row order. Each line is a JSON pair of the URL string and integer class (1 for phish, 0 for benign). Use all 56 training and 21 test shards.

Run `node scripts/measure-links.mjs DATA_DIR test` with Node 24. Add `--lists` to use an available bundled snapshot. This option fails when the snapshot has expired. For the previous version use the same runner and feature helper with the engine and signals from `3589ceb`. The script logs aggregate counts only.

To retrain in a disposable checkout run `node scripts/measure-links.mjs DATA_DIR train` and then `python scripts/train-links.py DATA_DIR` with Python 3.12, NumPy 2.5.5 and scikit-learn 1.10.0. The training command replaces `src/urlModel.json`. It does not consume test rows. Review `node scripts/measure-links.mjs DATA_DIR dev`, run the regression suite, and use a fresh independent set for future tuning. The shipped app needs no Python runtime or external model service.
