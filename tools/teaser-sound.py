import json, sys, wave
import numpy as np
out = sys.argv[1]; R = 48000; d = json.load(open(f'{out}/teaser.json')); cuts, fps = d['cuts'], d['fps']
x = np.fromfile(f'{out}/teaser.f32', np.float32).reshape(-1, 2).astype(float); N = len(x); t = np.arange(N) / R; rng = np.random.default_rng(13)
def low(s, cut):
    f = np.fft.rfftfreq(len(s), 1 / R); return np.fft.irfft(np.fft.rfft(s, axis=0) / ((1 + (f / cut) ** 2) ** 1.5 if s.ndim == 1 else ((1 + (f / cut) ** 2) ** 1.5)[:, None]), len(s), axis=0)
sm = lambda a: np.clip(a, 0, 1) ** 2 * (3 - 2 * np.clip(a, 0, 1))
dry, wet = np.zeros((N, 2)), np.zeros((N, 2))
def put(track, at, s, gain=1.0, pan=0.0):
    i = int(at * R); n = min(len(s), N - i)
    if n > 0: track[i:i + n] += s[:n, None] * gain * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.41
span = lambda s: np.arange(int(s * R)) / R
black, title, end = cuts[2] + 4.05, cuts[3] + .75, N / R
# Inside the drink everything is muffled. The room opens up as the camera leaves it.
under = low(x, 260) * 2.6; k = sm((t - 3.9) / 1.3)[:, None]; pour = under * (1 - k) + x * k
peak = lambda s: np.abs(s).max()
pour *= .42 / np.sqrt((pour[int(4.6 * R):int(6 * R)] ** 2).mean()) * .30
pour[int(cuts[2] * R):int(black * R)] *= 1.9   # the swallows are the loudest thing in the room
dry += pour * np.where((t > black) & (t < title), 0, 1)[:, None] * np.where(t > title, .35, 1)[:, None]
# A heart, close, with the blood in the ears between beats. It stops when you see the glass.
beat = .75
for i in range(5):
    s = span(.5)
    for off, g, hz in ((0, 1, 46), (.23, .66, 53)):
        thud = np.sin(2 * np.pi * (hz * s + 22 * (1 - np.exp(-s * 30)) / 30)) * np.exp(-s * 13) * np.clip(s * 160, 0, 1) + low(rng.standard_normal(len(s)), 170) * np.exp(-s * 26) * 1.5
        put(dry, beat + off, thud, .78 * g); put(wet, beat + off, thud, .15 * g)
    beat += .86
rumble = low(rng.standard_normal(N), 70); rumble /= np.sqrt((rumble ** 2).mean())
bed = .05 * sm(t / 1.2) * (1 - .55 * sm((t - 3.8) / 2)) + .075 * sm((t - cuts[2] - 1.4) / 2.4) * (t > cuts[2])
dry += (rumble * bed * (t < black))[:, None]
# The phone, buzzing on wood.
for at, long in ((.22, .40), (.80, .30)):
    s = span(long); env = np.clip(s * 90, 0, 1) * np.clip((long - s) * 60, 0, 1); buzz = np.sign(np.sin(2 * np.pi * 158 * s)) * .5 + np.sin(2 * np.pi * 79 * s); rattle = rng.standard_normal(len(s)) * (np.sin(2 * np.pi * 158 * s) > .75)
    put(dry, cuts[1] + at, (low(buzz, 700) * .30 + low(rattle, 3500) * .22) * env); put(wet, cuts[1] + at, low(buzz, 500) * env, .12)
# The lamp: a crack each time it catches.
lamp = [r[3] for r in d['log']]
for i in range(1, len(lamp)):
    if abs(lamp[i] - lamp[i - 1]) > .3 and i / fps > 4.5 and not cuts[1] - .05 < i / fps < cuts[2] + .05 and i / fps < black - .05:
        s = span(.09); put(wet, i / fps, low(rng.standard_normal(len(s)), 6000) * np.exp(-s * 70), .30, .4)
# Something rising behind her, cut off with the light.
a = cuts[2] + 1.66; s = span(black - a); q = s / s[-1]
for f, p in ((311.1, -.6), (329.6, .6), (466.2, .2), (493.9, -.2), (155.6, 0)): put(wet, a, np.sin(2 * np.pi * (f * s + 5 * np.sin(s * 3.1 + f) * .06 + f * .012 * s * q)) * q ** 2.2 * np.clip((1 - q) * 400, 0, 1), .050, p)
s = span(.9); air = low(rng.standard_normal(len(s)), 3000); put(wet, black - .9, (air - low(air, 400)) * (s / .9) ** 3, .26)
# Nothing. Then the title.
s = span(3.2)
put(dry, title, np.sin(2 * np.pi * (31 * s + 46 * (1 - np.exp(-s * 13)) / 13)) * np.exp(-s * 1.35) * np.clip(s * 500, 0, 1), .95)
put(wet, title, low(rng.standard_normal(len(s)), 1300) * np.exp(-s * 24), .85)
for f, g in ((73.4, .20), (110, .12), (146.8, .08), (174.6, .07)): put(wet, title, sum(np.sin(2 * np.pi * f * h * s * (1 + .0012 * h)) / h ** 1.4 for h in range(1, 7)) * np.exp(-s * 1.1) * np.clip(s * 300, 0, 1), g)
# A big, empty room.
n = int(2.8 * R); s = np.arange(n) / R; L = 2 ** int(np.ceil(np.log2(N + n)))
for c in range(2):
    ir = low(rng.standard_normal(n), 2600) * np.exp(-s * 2.3) * np.clip(s * 70, 0, 1); ir /= np.sqrt((ir ** 2).sum())
    back = np.fft.irfft(np.fft.rfft(wet[:, c], L) * np.fft.rfft(ir, L), L)[:N]
    back *= np.where((t > black) & (t < title), np.exp(-(t - black) * 9), 1)
    dry[:, c] += wet[:, c] * .7 + back * .6
dry *= (np.clip(t / .05, 0, 1) * np.clip((end - t) / .5, 0, 1))[:, None]
dry = np.tanh(dry * 1.25) * .89
for name, a, b in (('heart', .7, 3.9), ('pour', 4.6, 6.2), ('phone', cuts[1], cuts[2]), ('swallows', cuts[2] + 1, black), ('silence', black + .3, title), ('title', title, title + 1)):
    q = dry[int(a * R):int(b * R)]; print(f'{name:9} rms {20 * np.log10(np.sqrt((q ** 2).mean()) + 1e-9):6.1f} dB  peak {np.abs(q).max():.2f}')
with wave.open(f'{out}/teaser.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((dry * 32767).astype('<i2').tobytes())
