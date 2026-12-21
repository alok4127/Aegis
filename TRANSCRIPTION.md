# Local transcription robustness

The installed English speech recognizer processed the same recordings described in [the speech report](SPEECH-EVALUATION.md) with their reference transcripts. Each recording was also resampled to 8 kHz, quantized to approximately eight bits and repeated back to 16 kHz. This is a controlled reduction in quality. Real phone networks and codecs differ.

Group | Input | Clips | Reference words | Edits | Word error rate | Empty transcripts
---|---|---:|---:|---:|---:|---:
human | original | 12 | 303 | 60 | 19.8% | 0
human | 8 kHz, 8-bit simulation | 12 | 303 | 95 | 31.4% | 0
synthetic | original | 12 | 303 | 39 | 12.9% | 0
synthetic | 8 kHz, 8-bit simulation | 12 | 303 | 130 | 42.9% | 0

Word error rate divides the total word insertions, deletions and substitutions by the number of reference words. Scoring ignores case and punctuation except internal apostrophes. Empty transcripts count as deletions. This small English read-speech sample can overlap with model training. It cannot validate real-world performance, speaker identity or media authenticity. Review amounts, names and requests against the recording before running a text check.

Run npm run evaluate:words with the local server and the speech evaluation cache available. No audio or transcripts are included in this report.
