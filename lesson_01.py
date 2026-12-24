"""Falco Lab 01. PyTorch >=2.1 CPU. Run: python lesson_01.py [--export]
Random weights isolate execution correctness, not language quality.
"""
import json
import sys
from pathlib import Path
import torch
from torch import nn
from torch.nn import functional as F
from torch.utils.benchmark import Timer

D, HQ, HK, VOCAB = 128, 8, 2, 256
DH = D // HQ


def rope(x, start):
    # Adjacent-pair convention. Rotate at absolute positions, not chunk indices.
    freq = 10000.0 ** (-torch.arange(0, DH, 2, device=x.device).float() / DH)
    pos = torch.arange(start, start + x.size(2), device=x.device)
    phase = torch.outer(pos, freq)
    a, b = x[..., ::2], x[..., 1::2]
    c, s = phase.cos(), phase.sin()
    return torch.stack((a*c - b*s, a*s + b*c), -1).flatten(-2)


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.norm = nn.LayerNorm(D)
        self.qkv = nn.Linear(D, (HQ + 2*HK)*DH, bias=False)
        self.out = nn.Linear(D, D, bias=False)
        self.ff = nn.Sequential(nn.LayerNorm(D), nn.Linear(D, 4*D),
                                nn.GELU(), nn.Linear(4*D, D))

    def forward(self, x, past=None, fault=None):
        B, T, _ = x.shape
        P = 0 if past is None else past[0].size(2)
        packed = self.qkv(self.norm(x)).view(B, T, HQ + 2*HK, DH)
        q, k, v = packed.transpose(1, 2).split([HQ, HK, HK], dim=1)
        start = 0 if fault == 'position' else P
        q, k = rope(q, start), rope(k, start)
        if past is not None:
            k = torch.cat((past[0], k), dim=2)
            v = torch.cat((past[1], v), dim=2)
        # Compact storage: do not retain a view of the packed QKV allocation.
        cache = (k, v.clone() if past is None else v)
        row = torch.arange(T, device=x.device)[:, None]
        col = torch.arange(P+T, device=x.device)[None, :]
        allowed = col <= P + row  # SDPA: True means visible
        # Explicit expansion for portability, NOT an optimized GQA kernel.
        keys, values = [z.repeat_interleave(HQ // HK, dim=1) for z in cache]
        if fault == 'mask':
            y = F.scaled_dot_product_attention(q, keys, values, is_causal=True)
        else:
            y = F.scaled_dot_product_attention(q, keys, values, attn_mask=allowed)
        x = x + self.out(y.transpose(1, 2).reshape(B, T, D))
        return x + self.ff(x), cache


class Decoder(nn.Module):
    def __init__(self):
        super().__init__()
        self.embed = nn.Embedding(VOCAB, D)
        self.blocks = nn.ModuleList([Block(), Block()])
        self.head = nn.Sequential(nn.LayerNorm(D), nn.Linear(D, VOCAB))

    def forward(self, ids, past=None, fault=None, last_only=False):
        x, state = self.embed(ids), []
        for i, block in enumerate(self.blocks):
            x, kv = block(x, None if past is None else past[i], fault)
            state.append(kv)
        return self.head(x[:, -1:] if last_only else x), state


@torch.inference_mode()
def run():
    torch.manual_seed(231)
    torch.set_num_threads(1)
    model = Decoder().eval()
    ids = torch.randint(VOCAB, (2, 37))
    reference, _ = model(ids)
    errors = {}
    for chunks in ([36, 1], [11, 7, 19], [1]*37):
        state, rows = None, []
        for chunk in ids.split(chunks, dim=1):
            logits, state = model(chunk, state)
            rows.append(logits)
        actual = torch.cat(rows, dim=1)
        torch.testing.assert_close(actual, reference, atol=1e-5, rtol=1e-5)
        errors[str(chunks) if len(chunks)<4 else '37 single steps'] = (actual-reference).abs().max().item()
    _, prefix = model(ids[:, :36])
    for fault in ('mask', 'position'):
        broken, _ = model(ids[:, -1:], prefix, fault)
        errors[fault] = (broken-reference[:, -1:]).abs().max().item()
        assert errors[fault] > 1e-3, 'negative control did not detect ' + fault
    # Editing an earlier token: reuse only the unchanged prefix.
    edited = ids.clone()
    edited[:, 12] = (edited[:, 12]+1) % VOCAB
    target, _ = model(edited)
    _, valid = model(ids[:, :12])
    repaired, _ = model(edited[:, 12:], valid)
    torch.testing.assert_close(repaired, target[:, 12:], atol=1e-5, rtol=1e-5)
    stale, _ = model(edited[:, -1:], prefix)
    errors['stale'] = (stale-target[:, -1:]).abs().max().item()
    assert errors['stale'] > 1e-4
    print('max absolute logit error:', errors)
    times = []
    for p in (32, 128, 512, 1024):
        seq = torch.randint(VOCAB, (1, p+1))
        _, cache = model(seq[:, :p])
        last = seq[:, -1:]
        timings = []
        for stmt in ('model(seq, last_only=True)', 'model(last, cache, last_only=True)'):
            m = Timer(stmt, globals=locals(), num_threads=1).blocked_autorange(min_run_time=1.0)
            timings.append([round(m.median*1e6, 2), round(m.iqr*1e6, 2)])
        times.append([p, *timings])
        print('prefix, full and cached [median, IQR] us:', times[-1])
    if '--export' in sys.argv:
        data = dict(torch=str(torch.__version__), errors=errors, times=times)
        Path(__file__).with_name('measurements.js').write_text('const measurements = '+json.dumps(data)+';\n')


if __name__ == '__main__':
    run()
