"""Sample the no-DNS archive in file order. Only emit inert JSON to a pipe."""
import json
import sys

import pyarrow.parquet as pq

if sys.stdout.isatty():
    raise SystemExit("Pipe output to the offline evaluation script")

offset = 0
for batch in pq.ParquetFile(sys.argv[1]).iter_batches(batch_size=65536, columns=["url", "label"]):
    for row in batch.take(list(range(-offset % 127, len(batch), 127))).to_pylist():
        if row["label"] in ("benign", "phishing") and row["url"]:
            print(json.dumps([row["url"], int(row["label"] == "phishing")]))
    offset += len(batch)
