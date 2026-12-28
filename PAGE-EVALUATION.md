# Aegis page and URL evaluation

**The 95% target remains unmet.** This is a retrospective test against archived labels. Aegis never contacted the destinations. An inconclusive result cannot establish safety.

| Input | Phishing warnings before → after | Detection rate | Legitimate warnings before → after | False positive rate |
| --- | ---: | ---: | ---: | ---: |
| Saved HTML and address, PhreshPhish | 7,741 → 9,425 of 14,358 | 53.91% → 65.64% | 10 → 10 of 7,311 | 0.137% |
| Address only, independent DeepURLBench sample | 20,973 → 20,972 of 50,257 | 41.732% → 41.730% | 2,650 → 2,650 of 81,378 | 3.256% |

Each row compares the same accepted addresses. High risk and Suspicious count as detections. All other outcomes count as unflagged. These samples have different years, sources and difficulty. Do not pool them or interpret the percentages as expected performance in live traffic.

## What changed

The baseline is [3e2d53b](https://github.com/alok4127/Aegis/tree/3e2d53b353f284e6520771b97b9b25f562b168ea) with its December 27 snapshot. The December 28 refresh contains 249,052 distinct domain hashes from CERT Polska and PhishDestroy. It had no effect on the page sample by itself. On bare links one historical phishing warning disappeared. These feeds track changing threats, and both postdate the archived examples.

When the user supplies HTML, one model combines the original URL score, page structure, text patterns, form attributes and link destinations. This replaces the primary URL-only model vote for usable pages. Existing rule, list and embedded-link warnings still apply. The model uses numeric weights without per-site exceptions. Unknown domains or unsupported content fall back to the link check. Input is bounded to 262,144 UTF-16 code units and 15,000 markup tokens. It is a static approximation. Guard’s one-click inspection uses a filtered representation of the current top-level document. The HTML test does not measure live Guard performance.

Across 21,669 page pairs the scanner could use content for 21,612. All 57 fallbacks remained in the denominator. Page analysis added 1,928 correct warnings and lost 244. It missed 4,933 phishing examples. Five new false alarms replaced five previous false alarms. Stable aggregate counts do not guarantee unchanged results for individual sites, other populations or later feeds.

## Training and calibration

[PhreshPhish](https://huggingface.co/datasets/phreshphish/phreshphish/tree/eca603e0ecd4f698f8d4d226c088659e72681239) provided archived HTML, URL and label columns. See [attribution and changes](MODEL-NOTICES.md). Ten training shards supplied 66,272 fitting examples and 14,826 development examples split by the same registered-domain hash as the [URL model](URL-EVALUATION.md). The page learner uses boosted trees and a sparse logistic classifier. Hashed terms and markup sequences are quantized for offline use. The combined score weights were selected on development data, with the warning threshold at the 99.95th percentile of legitimate development scores.

On development data the model alone detected 83.52% with 4 false positives among 8,873 legitimate examples. Lowering the threshold to reach 95% produced 96 false positives. That threshold was rejected. The combined model was fixed before measuring the held-out pages.

## Test selection

- The six PhreshPhish test shards had 42,806 rows. We excluded 20,700 rows on domains present in the original training split, 396 unsupported rows and 41 rejected by the checker. The HTML was held out. These addresses were part of the earlier URL regression corpus, so they are not a fresh URL-only benchmark.
- [DeepURLBench](https://huggingface.co/datasets/DeepInstinct/DeepURLBench/tree/945f24e377db6a605e6a43a18e479451d9c1e61d) provided a separate URL-only evaluation. Starting at zero, we sampled every 127th row of the no-DNS file in original order and kept phishing and benign labels. Of 152,701 rows, 21,009 overlapped earlier registered domains and 57 were rejected. No domains in the accepted sample occurred in either PhreshPhish split or the earlier PhiUSIIL and Hannousse evaluations. No conflicting duplicate labels were observed. DeepURLBench was used only for evaluation.
- Private suffixes are included in domain resolution. These exclusions concern model development and prior evaluations. Reputation lists may deliberately contain some of these domains.

## Reproduction

Keep data outside Git. Use the pinned dataset revisions above, verify archive checksums and treat every URL and HTML sample as inert text. Never render, execute or navigate to a sample. The Python tools use Python 3.12, PyArrow 27.0.0, NumPy 2.5.5, SciPy 1.18.1 and scikit-learn 1.10.0. Use Node 24 with the project dependencies installed.

In a disposable checkout, place the named Parquet shards under PAGES. Prepare the original split files in DATA and the two prior external corpora as described in [URL evaluation](URL-EVALUATION.md). Save the baseline commit's src/feed.json as previous.json. Run training only when replacing the local page model. Use a shell with byte-preserving pipes.

```sh
python scripts/read-pages.py PAGES train-000 train-001 train-008 train-012 train-020 train-024 train-036 train-040 train-048 train-053
python scripts/train-pages.py PAGES
python scripts/read-pages.py PAGES --test test-000 test-002 test-005 test-010 test-016 test-018 | node scripts/measure-pages.mjs DATA previous.json pages
python scripts/sample-links.py PAGES/urls_without_dns.parquet | node scripts/measure-pages.mjs DATA previous.json links uci.ndjson blind.ndjson
```

The benchmark requires a current bundled snapshot and does not extend its expiry. Later snapshots can change results. Keep future tuning separate from these test sets.
