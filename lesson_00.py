"""Lesson 00: a complete encoder-decoder forward pass, CPU PyTorch.
Run python lesson_00.py. Random weights test mechanics, not translation quality.
One pre-norm block per stack; unpadded batches, learned positions, no dropout.
"""
import math
import torch
from torch import nn

D, H, VOCAB = 32, 4, 64
DH = D // H


class Attention(nn.Module):
    def __init__(self):
        super().__init__()
        self.q, self.k, self.v, self.out = [nn.Linear(D, D, bias=False) for _ in range(4)]

    def split(self, x):
        b, n, _ = x.shape
        return x.reshape(b, n, H, DH).transpose(1, 2)

    def project_kv(self, source):
        return self.split(self.k(source)), self.split(self.v(source))

    def forward(self, query, kv, causal=False):
        q = self.split(self.q(query))
        k, v = kv
        scores = q @ k.transpose(-2, -1) / math.sqrt(DH)
        if causal:
            # Last T rows of a square causal mask: absolute query i is P+i.
            t, s = scores.shape[-2:]
            scores = scores.masked_fill(torch.ones(t, s, dtype=torch.bool).triu(1+s-t), -torch.inf)
        weights = scores.softmax(dim=-1)
        y = (weights @ v).transpose(1, 2).reshape_as(query)
        return self.out(y), weights


def mlp():
    return nn.Sequential(nn.LayerNorm(D), nn.Linear(D, 4*D), nn.GELU(), nn.Linear(4*D, D))


class Transformer(nn.Module):
    def __init__(self):
        super().__init__()
        self.token, self.pos = nn.Embedding(VOCAB, D), nn.Embedding(128, D)
        self.enc, self.dec, self.cross = Attention(), Attention(), Attention()
        self.en, self.dn, self.cn = [nn.LayerNorm(D) for _ in range(3)]
        self.eff, self.dff = mlp(), mlp()
        self.memory_norm = nn.LayerNorm(D)
        self.head = nn.Sequential(nn.LayerNorm(D), nn.Linear(D, VOCAB))

    def embed(self, ids, start=0):
        return self.token(ids) + self.pos(torch.arange(start, start+ids.size(1)))

    def encode(self, src):
        x = self.embed(src)
        z = self.en(x)
        update, _ = self.enc(z, self.enc.project_kv(z))
        x = x + update
        memory = self.memory_norm(x + self.eff(x))
        return self.cross.project_kv(memory)  # fixed while source is fixed

    def decode(self, ids, memory_kv, past=None):
        p = 0 if past is None else past[0].size(2)
        x = self.embed(ids, p)
        z = self.dn(x)
        kv = self.dec.project_kv(z)
        if past is not None:
            kv = tuple(torch.cat([old, new], dim=2) for old, new in zip(past, kv))
        update, self_weights = self.dec(z, kv, causal=True)
        x = x + update
        update, cross_weights = self.cross(self.cn(x), memory_kv)
        x = x + update
        x = x + self.dff(x)
        return self.head(x), kv, self_weights, cross_weights

    def forward(self, src, tgt):
        return self.decode(tgt, self.encode(src))[0]


@torch.inference_mode()
def run():
    torch.manual_seed(231)
    model = Transformer().eval()
    src = torch.tensor([[7, 8, 9, 10]])
    prompt = torch.tensor([[1, 15, 23]])
    memory = model.encode(src)
    logits, cache, a, c = model.decode(prompt, memory)
    print('Self / cross weights:', tuple(a.shape), tuple(c.shape))
    print('Cross K / self K:', tuple(memory[0].shape), tuple(cache[0].shape))
    assert torch.count_nonzero(a.triu(1)) == 0
    torch.testing.assert_close(c.sum(-1), torch.ones_like(c.sum(-1)))
    prefix = prompt
    for step in range(1, 4):
        token = logits[:, -1].argmax(-1, keepdim=True)
        prefix = torch.cat((prefix, token), dim=1)
        logits, cache, a, c = model.decode(token, memory, cache)
        reference = model(src, prefix)[:, -1:]
        torch.testing.assert_close(logits, reference, atol=1e-5, rtol=1e-5)
        print(f'Step {step}: self {tuple(a.shape)}, cross {tuple(c.shape)}, '
              f'max error {(logits-reference).abs().max().item():.2e}')
    print('PASS: cached logits agree with full encoder-decoder recomputation.')


if __name__ == '__main__':
    run()
