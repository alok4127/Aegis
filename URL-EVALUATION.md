# Earlier URL detection on independent links

See the [updated page and URL evaluation](PAGE-EVALUATION.md) for the newer snapshot and content model.

**The 95% recall target was not met.** On the previously unseen sample, Aegis warned on 964 of 4,663 phishing URLs. It left 3,699 without a warning. Of 3,095 legitimate addresses, 27 produced a warning. An inconclusive result cannot establish that a link is safe.

## Matched comparison

Each row compares commit `5ff9bd5` and the updated detector on exactly the same accepted URLs. Both used the same local snapshot dated 2026-12-27. High risk and Suspicious count as warnings. All other outcomes count as no warning. The archived pages were never fetched. Labels describe the time of collection. The snapshot postdates the datasets, so these are retrospective results.

| Dataset and role | Phishing links flagged, before → after | Recall | Legitimate links flagged, before → after | False positive rate |
| --- | ---: | ---: | ---: | ---: |
| PhreshPhish, original regression test | 21,721 → 30,149 of 56,520 | 38.43% → 53.34% | 92 → 62 of 28,773 | 0.320% → 0.215% |
| PhiUSIIL, external development check | 22,942 → 26,555 of 83,607 | 27.44% → 31.76% | 247 → 218 of 120,246 | 0.205% → 0.181% |
| Hannousse and Yahiouche, final blind test | 881 → 964 of 4,663 | 18.89% → 20.67% | 58 → 27 of 3,095 | 1.874% → 0.872% |

The rates describe three different mixes of sites and time periods. They should not be pooled into a claim about live traffic. Fewer false alarms overall does not mean every individual address kept its previous classification.

## What changed

Aegis combines existing structural features with learned weights for overlapping sequences of three to five characters. The client handles hostnames and paths separately, ignores query and fragment contents in the learned features, and retains the existing checks for disguised destinations, domain-list matches and redirects. The learned signal operates only below the existing warning threshold. It cannot downgrade those warnings. Unknown suffixes retain the previous structure-only check. Weights are numeric, with no test address lookup or site-specific exceptions.

The fitting pipeline uses three folds grouped by registered domain for the character encoder. Each training row gets predictions from an encoder that did not fit that domain. A final encoder uses all fitting domains. The second stage fits decision trees to these numerical features. Only the PhreshPhish training partition was used to fit the model. The development partition consists of separate domains from that same training corpus.

The first candidate raised false alarms on PhiUSIIL from 247 to 716. All legitimate URLs there were homepages. The updated model uses a separate, stricter threshold for bare addresses calibrated on the homepages of 23,275 distinct legitimate development hosts. Both thresholds use the 99.93rd percentile of their respective legitimate development scores. We treated PhiUSIIL as development evidence from that point onward. The final model and thresholds were fixed before evaluating the third source.

For context, setting the new tree score threshold for 95% recall on the development split alone flagged 3,811 of 54,262 legitimate examples. That threshold was rejected. URLs alone can be uninformative about the content being served, particularly on compromised legitimate sites.

## Data and exclusions

1. [PhreshPhish, Dalton et al.](https://huggingface.co/datasets/phreshphish/phreshphish/tree/eca603e0ecd4f698f8d4d226c088659e72681239) supplied the training data and original regression set. For the original domain split, exclusions and label mapping see the [previous report](https://github.com/alok4127/Aegis/blob/5ff9bd503db4eb161a0b1d252fbfa8f1e5ac99bf/URL-EVALUATION.md) and [attribution](MODEL-NOTICES.md).
2. [PhiUSIIL, Prasad and Chandra](https://archive.ics.uci.edu/dataset/967/phiusiil%2Bphishing%2Burl%2Bwebsite%2Bdataset) supplied 235,795 rows. We excluded 31,136 URLs from domains in the earlier corpus, 762 duplicates and 44 parser rejections. Source label 0 means phishing. Archive SHA-256 `0a639fd03aea6308c5b1c10c92aa23c2ce1505447a9137271865cd0badc9a59a`.
3. [Web page phishing detection, Hannousse and Yahiouche, version 3](https://data.mendeley.com/datasets/c2gw7fy2j4/3) supplied 11,430 rows from the [CSV mirror](https://github.com/mashmail/phishing-detection-ml/tree/main/data/raw). We excluded 3,656 URLs sharing domains with either previous corpus, eight duplicates and eight parser rejections. Source status phishing means positive. CSV SHA-256 `2297a707f98def73445d4a2882dbadd6f490b9c82743ee284b8d013836fcf22f`.

## Reproduce offline

Use a private directory outside the repository. Keep each URL as inert text. Prepare each PhreshPhish shard as `train-NNN.ndjson` or `test-NNN.ndjson` in source row order. Convert the two external files separately to `uci.ndjson` and `blind.ndjson`. Each line is a JSON array containing the URL string and an integer (1 for phishing and 0 for benign). Keep raw data out of Git. No app credentials, site navigation or API calls are needed.

With Node 24 and installed dependencies, run the following commands. The last positional file excludes previously observed domains. Include private suffixes when resolving registered domains. The bundled snapshot must still be current for list-enabled measurements.

```sh
node scripts/measure-links.mjs DATA_DIR test --lists
node scripts/measure-external.mjs DATA_DIR uci.ndjson
node scripts/measure-external.mjs DATA_DIR blind.ndjson uci.ndjson
```

For the previous release run the same external harness against `5ff9bd5`. For comparisons without lists omit `--lists` on the first command and add `--offline-rules` to the other two. Never change the system clock to revive expired data.

To reproduce training in a disposable checkout, use Python 3.12, NumPy 2.5.5 and scikit-learn 1.10.0. Run `node scripts/measure-links.mjs DATA_DIR train`, `python scripts/train-links.py DATA_DIR`, then `node scripts/calibrate-roots.mjs DATA_DIR`. These replace `src/urlLexical.json` and keep the original structural model intact. Verify with the development split and regression suite. Future tuning requires a new independent test set.
