"""Scores the film: a low pad, a heartbeat, a music box, and a deep hit on every cut. Then the pour on top."""
import json, sys, wave
import numpy as np
out = sys.argv[1]; R = 48000
info = json.load(open(f'{out}/cuts.json')); N = int(info['long'] * R); t = np.arange(N) / R; rng = np.random.default_rng(3)
dry, wet = np.zeros((N, 2)), np.zeros((N, 2))
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
def put(track, at, sound, pan=0.0, gain=1.0):
    i = int(at * R); n = min(len(sound), N - i)
    if n > 0: track[i:i + n] += sound[:n, None] * gain * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)])
def low(x, cut):  # gentle low-pass, done on the spectrum
    f = np.fft.rfftfreq(len(x), 1 / R); return np.fft.irfft(np.fft.rfft(x) / (1 + (f / cut) ** 2) ** 1.5, len(x))
cuts, end = info['cuts'], info['long']

# Pad: detuned saws through a dark filter. D minor, B flat, G minor, A, and home.
chords = [(0, [38, 45, 53, 57]), (cuts[2], [34, 46, 50, 53]), (cuts[4], [31, 43, 50, 58]), (cuts[6], [33, 45, 52, 57]), (cuts[7], [34, 46, 53, 58]), (cuts[8], [38, 45, 53, 62])]
for k, (at, notes) in enumerate(chords):
    to = (chords[k + 1][0] if k + 1 < len(chords) else end) + .6; n = int((to - at) * R); s = np.arange(n) / R
    env = np.clip(s / .7, 0, 1) * np.clip((to - at - s) / .7, 0, 1)
    for j, note in enumerate(notes):
        for d in (-.06, .05): put(wet, at, low(sum(np.sin(2 * np.pi * hz(note + d) * h * s + rng.uniform(0, 6)) / h for h in range(1, 9)), 420) * env, (j - 1.5) * .35 + d * 3, .034)
# Hits.
for k, at in enumerate(cuts):
    s = np.arange(int(1.8 * R)) / R
    boom = np.sin(2 * np.pi * (38 * s + 34 * (1 - np.exp(-s * 16)) / 16)) * np.exp(-s * 2.6) * np.clip(s * 400, 0, 1)
    knock = low(rng.standard_normal(len(s)), 900) * np.exp(-s * 38)
    big = 1 if k in (0, 2, 8) else .62
    put(dry, at, boom, 0, .50 * big); put(wet, at, knock + boom * .2, 0, .32 * big)
# A breath in before the title and before the end.
for at in (cuts[1], cuts[8]):
    n = int(1.1 * R); s = np.arange(n) / n; put(wet, at - 1.1, (lambda x: x - low(x, 500))(low(rng.standard_normal(n), 3800)) * s ** 3 * np.clip((1 - s) * 30, 0, 1), 0, .22)
# Heart.
for at in np.arange(.75, end - 2.4, 1.5):
    s = np.arange(int(.4 * R)) / R; thud = np.sin(2 * np.pi * 47 * s) * np.exp(-s * 19) * np.clip(s * 200, 0, 1)
    put(dry, at, thud, 0, .30); put(dry, at + .21, thud, 0, .19)
# Music box: comes in with the title.
tune = [(0, 74), (1, 77), (2, 81), (3, 80), (4, 77), (6, 74), (7, 73), (8, 74), (9, 77), (10, 82), (11, 81), (12, 79), (13, 77), (14, 76), (15, 73), (16, 74), (18, 77), (19, 81), (20, 86), (22, 81), (24, 74)]
for beat, note in tune:
    at = cuts[1] + .75 + beat * .75
    if at > end - 1: break
    s = np.arange(int(2.4 * R)) / R; f = hz(note)
    put(wet, at + rng.uniform(0, .012), (np.sin(2 * np.pi * f * s) * np.exp(-s * 2.6) + .32 * np.sin(2 * np.pi * f * 3.98 * s) * np.exp(-s * 9) + .12 * np.sin(2 * np.pi * f * 9.1 * s) * np.exp(-s * 26)) * np.clip(s * 900, 0, 1), rng.uniform(-.5, .5), .085)
# The room it all happens in.
n = int(2.6 * R); s = np.arange(n) / R; L = 2 ** int(np.ceil(np.log2(N + n)))
for c in range(2):
    ir = low(rng.standard_normal(n), 3200) * np.exp(-s * 2.7) * np.clip(s * 90, 0, 1); ir /= np.sqrt((ir ** 2).sum())
    dry[:, c] += wet[:, c] * .75 + np.fft.irfft(np.fft.rfft(wet[:, c], L) * np.fft.rfft(ir, L), L)[:N] * .55
foley = np.fromfile(f'{out}/foley.f32', np.float32).reshape(-1, 2)[:N].astype(float)
rms = lambda x: float(np.sqrt((x ** 2).mean()))
print('music', round(rms(dry), 4), 'pour', round(rms(foley), 4))
x = dry * .8 + foley * (rms(dry) / rms(foley)) * 1.0
x *= (np.clip(t / .01, 0, 1) * np.clip((end - t) / .9, 0, 1))[:, None]; x = np.tanh(x / np.abs(x).max() * 1.5) * .8
with wave.open(f'{out}/mix.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((x * 32767).astype('<i2').tobytes())
