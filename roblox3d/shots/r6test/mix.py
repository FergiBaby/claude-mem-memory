# Voice-over plus a whoosh on the cut and a deep boom on the shocked face. Writes audio/mix.wav (4 s).
import os
import numpy as np, soundfile as sf

D = os.path.dirname(os.path.abspath(__file__))
vo, SR = sf.read(f"{D}/audio/vo.wav")
N = 4 * SR
out = np.zeros(N); out[:min(N, len(vo))] += vo[:N]
rng = np.random.default_rng(2)
t = np.arange(int(1.2 * SR)) / SR
boom = (np.sin(2 * np.pi * (70 * t - 18 * t * t)) * np.exp(-t / 0.35) + 0.3 * rng.standard_normal(len(t)) * np.exp(-t / 0.04))
w = np.arange(int(0.35 * SR)) / SR
whoosh = np.convolve(rng.standard_normal(len(w)), np.ones(40) / 40, 'same') * np.sin(np.pi * w / 0.35) ** 2
for sig, at, g in [(whoosh, 1.62, 0.5), (boom, 2.9, 0.75)]:
    i = int(at * SR); s = sig[:N - i]; out[i:i + len(s)] += s * g
sf.write(f"{D}/audio/mix.wav", out / max(1, np.abs(out).max() / 0.95), SR)
