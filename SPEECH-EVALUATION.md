# Speech model evaluation

Local run on 2026-12-17. The first 12 recordings in file order from the public [LibriSpeech subset](https://huggingface.co/datasets/hf-internal-testing/librispeech_asr_dummy/tree/5be91486e11a2d616f4ec5db8d3fd248585ac07a/clean) and 12 Windows speech synthesis versions of the same utterances. The browser runs the shipped WavLM worker on up to four four-second samples per clip. Scores at least 2 indicate a possible generation signal. Scores at most −2 indicate no strong signal. Exclusions cover clips under two seconds or without an audible sample.

Input | Total | Possible generation | No strong signal | Inconclusive | Excluded
---|---:|---:|---:|---:|---:
human | 12 | 2 | 7 | 3 | 0
synthetic | 12 | 12 | 0 | 0 | 0

For human recordings a positive is a false warning. For synthesized recordings a negative is a missed signal. Do not interpret an inconclusive result as a negative. This narrow diagnostic uses one speech collection and one synthesizer. It cannot establish accuracy on cloned voices, phone audio, fraud, other languages or unseen generators. No thresholds were fitted to these clips.

Source recordings by V. Panayotov, G. Chen, D. Povey and S. Khudanpur, [LibriSpeech ASR corpus](https://www.openslr.org/12/), via Hugging Face, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Audio was resampled for local inference. Synthetic controls used the associated transcripts. No evaluation audio is in the release.
