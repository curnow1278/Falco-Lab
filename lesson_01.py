"""Falco Lab 01: trace one token, then reuse the prompt's keys and values."""
import argparse
import math
import torch

# A tiny word tokenizer. Row numbers are IDs, not measurements of meaning.
VOCAB = ['red', 'blue', 'is', 'the', 'color', 'of', '?']
# Hand-crafted weights instead of training: [red signal, blue signal, question].
EMBED = torch.tensor([[1., 0., 0.], [0., 1., 0.], [0., 0., 0.],
                      [0., 0., 0.], [0., 0., 0.], [0., 0., 0.], [0., 0., 1.]])
WQ = torch.tensor([[0.], [0.], [2.]])  # '?' asks for a color
WK = torch.tensor([[2.], [2.], [0.]])  # either color matches
WV = torch.diag(torch.tensor([1., 1., 0.]))  # carry color information
HEAD = 4 * EMBED.T.clone()
HEAD[:, 6] = 0  # don't predict '?' just because we saw a question


def forward(ids, cache=None):
    x = EMBED[ids]                         # [new tokens, 3]
    q, k, v = x @ WQ, x @ WK, x @ WV
    past = 0
    if cache is not None:
        old_k, old_v = cache
        past = len(old_k)
        k = torch.cat([old_k, k])
        v = torch.cat([old_v, v])

    scores = (q @ k.T) / math.sqrt(q.shape[-1])
    # Each query can see itself and earlier positions, never future tokens.
    future = torch.arange(len(k))[None, :] > past + torch.arange(len(q))[:, None]
    attention = scores.masked_fill(future, -torch.inf).softmax(dim=-1)
    hidden = x + attention @ v             # residual connection
    logits = hidden[-1] @ HEAD             # one score per vocabulary word
    return logits, (k, v), attention


def lesson(color):
    words = ['the', 'color', 'is', color, '?']
    ids = [VOCAB.index(word) for word in words]
    print('Prompt:', ' '.join(words), '\nToken IDs:', ids)
    print('Embedding rows:\n', EMBED[ids])
    logits, cache, attention = forward(ids)
    print('\nPREFILL: processed', len(ids), 'positions')
    print('Where does the final question mark attend?')
    for word, weight in zip(words, attention[-1]):
        print(f'  {word:6} {weight:6.1%}')
    print('\nNext token      logit    probability')
    for word, score, prob in zip(VOCAB, logits, logits.softmax(dim=-1)):
        print(f'  {word:8} {score:9.2f} {prob:12.1%}')
    first = int(logits.argmax())  # greedy selection, not random sampling
    print('First generated token:', VOCAB[first])

    # Feed that one token back in. It can still attend to the entire prompt.
    cached, _, weights = forward([first], cache)
    full, _, _ = forward(ids + [first])  # slow reference, only for this experiment
    torch.testing.assert_close(cached, full)
    print(f'\nDECODE: processed 1 new position, attended to {weights.shape[1]} positions.')
    print('Second token:', VOCAB[int(cached.argmax())])
    print('PASS: cached and full recomputation agree on all next-token scores.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('color', nargs='?', default='red', choices=['red', 'blue'])
    lesson(parser.parse_args().color)
