# Falco Lab · Inference systems

[Read the technical note](https://curnow1278.github.io/Falco-Lab/) or open `index.html` locally. Assumes multi-head attention and basic linear algebra.

## 00 — Transformer forward pass

[Review the architecture](https://curnow1278.github.io/Falco-Lab/lesson-00.html) or open `lesson-00.html` locally. Run `python lesson_00.py` with CPU PyTorch to compare three cached decoder steps with complete encoder-decoder passes.

## 01 — Cached decoding under grouped-query attention

With PyTorch 2.8 CPU installed, run `python lesson_01.py`. No model download. The seeded two-layer decoder tests logit equivalence, three deliberate faults, prefix repair and a one-thread timing comparison. These are execution tests, not model-quality or Qwen benchmarks.

`python lesson_01.py --export` replaces the browser snapshot in `measurements.js`. Update the hardware label in `lab.js` if publishing a run from a different processor. The initial introductory example remains in commit `d235464`.
