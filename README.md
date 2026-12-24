# Falco Lab · Inference systems

[Read the technical note](https://curnow1278.github.io/Falco-Lab/) or open `index.html` locally. Assumes multi-head attention and basic linear algebra.

## Private glossary

The lesson sidebar sends authenticated requests to a separate Cloudflare Pages API backed by D1. Entries are shared across paired devices, not public or committed to Git. The pairing code grants read, submit and delete access. Use only on trusted devices. Browser storage is shared with other sites on the same origin. Disconnect on shared machines. Questions and their lesson number go to the configured model provider via Pi; avoid confidential inputs. Each new entry or manual retry can incur inference costs.

Run `node glossary/runner.mjs` on the paired Windows computer (or double-click `Start Glossary.cmd`). Keep one runner active. It polls every 12 seconds while idle. Offline submissions queue until it returns. Pi runs `openai/gpt-6.2-sol` at high thinking with no tools, extensions, project context, or sessions. The API stores questions and generated answers until deletion. No model credentials go into site code.

For a separate installation, use an independent D1 database initialized with `glossary/schema.sql`, update the binding, origin and endpoint references, and configure separate random Pages secrets `READER_KEY` and `BRIDGE_KEY`. Store the corresponding local files outside the repository in `~/.falco-lab/pairing-code.txt` and `~/.falco-lab/runner.key` respectively. Redeploy the Pages API from `glossary/` with `wrangler pages deploy public --branch main`. The API is not automatically updated by GitHub Pages.

## 00 — Transformer forward pass

[Review the architecture](https://curnow1278.github.io/Falco-Lab/lesson-00.html) or open `lesson-00.html` locally. Run `python lesson_00.py` with CPU PyTorch to compare three cached decoder steps with complete encoder-decoder passes.

## 01 — Cached decoding under grouped-query attention

With PyTorch 2.8 CPU installed, run `python lesson_01.py`. No model download. The seeded two-layer decoder tests logit equivalence, three deliberate faults, prefix repair and a one-thread timing comparison. These are execution tests, not model-quality or Qwen benchmarks.

`python lesson_01.py --export` replaces the browser snapshot in `measurements.js`. Update the hardware label in `lab.js` if publishing a run from a different processor. The initial introductory example remains in commit `d235464`.
