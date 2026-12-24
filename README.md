# Falco Lab · 01 — Where does the first token come from?

Use a terminal in this folder with Python and PyTorch (CPU is enough):

```powershell
python lesson_01.py red
python lesson_01.py blue
```

Before the second run, predict which numbers will change. Will the question mark pay more or less attention to the color word?

## Follow one row through `lesson_01.py`

1. **Tokenization.** `red` has ID 0. That's an address, not a magnitude. Row 0 of `EMBED` is `[1, 0, 0]`. Real tokenizers may split a word into pieces.
2. **Attention.** In `forward`, the final `?` produces a query of 2. The color key is 2; the other keys are 0. So the last row of scores is `[0, 0, 0, 4, 0]`. Softmax turns that into weights summing to 1. The color position gets about 93.2%. The value at that position tells us *which* color it is.
3. **Prediction.** `HEAD` converts the last hidden vector into seven raw scores (logits). A second softmax gives probabilities over *words*, not positions. We pick the highest score. Notice the first generated token comes from the prompt's last row, before the decode call.
4. **Reuse.** Decode feeds the chosen word back in. Only its Q, K and V need computing. Its query still reads all six keys. The script also recomputes all six positions from scratch and checks that both paths give the same logits within numerical tolerance. Causal masking makes reuse possible: the old rows couldn't see the new word, so appending it doesn't change them.

## Try changing one number

Change the `2.` in `WQ` to `0.` and run again. Predict the five attention weights first. Does a uniform distribution over positions also mean a uniform distribution over vocabulary words? Restore `2.` after the experiment.

This is one hand-built attention head, not a pretrained LLM. We left out positional encodings, normalization, feed-forward layers and training to isolate caching. Repeating the color is expected. The check demonstrates correctness, not speed; tiny CPU examples can spend more time managing the cache than they save.
