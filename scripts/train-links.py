"""Fit an offline URL classifier. No evaluation data is used in training."""
import json
from pathlib import Path
import sys

import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier


def pack(nodes, index=0):
    n = nodes[index]
    if n["is_leaf"]:
        return round(float(n["value"]), 8)
    return [
        int(n["feature_idx"]), float(n["num_threshold"]),
        pack(nodes, n["left"]), pack(nodes, n["right"]),
    ]


def main():
    data = np.loadtxt(Path(sys.argv[1]) / "enhanced.csv", delimiter=",")
    dev = data[:, 0].astype(bool)
    y, x = data[:, 1], data[:, 2:]
    model = HistGradientBoostingClassifier(
        max_iter=180, max_leaf_nodes=16, max_depth=5, min_samples_leaf=90,
        l2_regularization=2, early_stopping=False, random_state=42,
    )
    model.fit(x[~dev], y[~dev])
    scores = model.decision_function(x[dev])
    benign = scores[y[dev] == 0]
    # Keep the added signal conservative. No test examples enter threshold selection.
    cutoff = np.quantile(benign, 0.9993, method="higher")
    for label in (0, 1):
        part = scores[y[dev] == label]
        print("Development", label, len(part), int((part > cutoff).sum()))
    artifact = {
        "lexical": (Path(sys.argv[1]) / "lexical.txt").read_text(),
        "intercept": float(model._baseline_prediction[0, 0]),
        "cutoff": float(cutoff) + 1e-6,
        "rootCutoff": float(cutoff) + 1e-6,
        "trees": [pack(t[0].nodes) for t in model._predictors],
    }
    src = Path(__file__).resolve().parents[1] / "src"
    pairs = json.loads((Path(sys.argv[1]) / "pairs.json").read_text())
    if pairs != json.loads((src / "urlModel.json").read_text())["weights"]:
        raise ValueError("Pair profiles do not match the frozen structural model")
    path = src / "urlLexical.json"
    path.write_text(json.dumps(artifact, separators=(",", ":")) + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
