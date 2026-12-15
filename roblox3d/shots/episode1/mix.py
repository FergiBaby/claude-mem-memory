# Makes the episode's music and sound effects from scratch (no downloads) and mixes them under the voices.
# Run after voice.py:  ~/claude-animation-skills/kit/.venv/bin/python -I shots/episode1/mix.py
# Writes shots/episode1/audio/mix.wav. Cue times come from the voice-over's word times, so they follow the story.
import json, os
import numpy as np, soundfile as sf

D = os.path.dirname(os.path.abspath(__file__))
words = json.load(open(f"{D}/audio/words.json"))
vo, SR = sf.read(f"{D}/audio/vo.wav")
END = words[-1]["e"]
N = int((END + 2.5) * SR)
out = np.zeros(N)
vo = np.pad(vo, (0, N - len(vo)))
rng = np.random.default_rng(4)


def at(line, k=0):
    return [w for w in words if w["line"] == line][k]["s"] - 0.12


def add(sig, t, gain):
    i = int(t * SR); sig = sig[: max(0, N - i)]
    out[i:i + len(sig)] += sig * gain


def env(n, a=0.01, r=0.3):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / r)


def tone(f, dur, r=0.3, shape="sine"):
    t = np.arange(int(dur * SR)) / SR
    w = np.sin(2 * np.pi * f * t) if shape == "sine" else (2 * ((f * t) % 1) - 1)
    return w * env(len(t), 0.005, r)


# Day: a light plucky tune (C - Am - F - G arpeggios) until night falls
night = at(7)
chords = [[261.6, 329.6, 392.0], [220.0, 261.6, 329.6], [174.6, 220.0, 261.6], [196.0, 246.9, 293.7]]
step, i, t = 0.19, 0, 0.0
while t < night - 0.3:
    c = chords[(i // 8) % 4]
    add(tone(c[i % 3] * (2 if i % 8 >= 4 else 1), 0.4, 0.18), t, 0.10)
    if i % 4 == 0:
        add(tone(c[0] / 2, 0.6, 0.35), t, 0.12)
    i += 1; t += step
# Whoosh on every cut
cuts = [at(l) for l in range(1, 16)] + [at(3, 4)]
for c in cuts:
    n = int(0.3 * SR); nz = rng.standard_normal(n)
    nz = np.convolve(nz, np.ones(30) / 30, "same") * np.sin(np.linspace(0, np.pi, n)) ** 2
    add(nz, c - 0.08, 0.25)
# Night: a low uneasy hum that swells towards the end
t = np.arange(N) / SR
drone = (np.sin(2 * np.pi * 55 * t) + 0.6 * np.sin(2 * np.pi * 58.3 * t) + 0.3 * np.sin(2 * np.pi * 110.5 * t)) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.25 * t))
ramp = np.clip((t - night) / 2, 0, 1) * (0.6 + 0.4 * np.clip((t - at(12)) / 4, 0, 1))
out += drone * ramp * 0.09
# Heartbeat from the light under the door until the reveal
beat = tone(60, 0.25, 0.08) + 0.5 * tone(45, 0.25, 0.1)
hb, rate = at(9), 0.9
while hb < at(14):
    add(beat, hb, 0.5); add(beat, hb + 0.22, 0.35)
    rate = max(0.55, rate - 0.03); hb += rate
# Door creak: a slow wobbling scrape as the door opens
n = int(1.4 * SR); tt = np.arange(n) / SR
f = 180 + 60 * np.sin(2 * np.pi * 3 * tt) + 40 * tt
creak = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (0.3 + 0.7 * rng.random(n) ** 4)
creak = np.convolve(creak, np.ones(8) / 8, "same") * np.sin(np.linspace(0, np.pi, n))
add(creak, at(12) + 0.05, 0.09)
# Boom on "behind", and a final sting under "Part 2?"
behind = [w for w in words if w["line"] == 14][5]["s"]
boom = tone(48, 1.6, 0.6) + 0.4 * tone(36, 1.6, 0.8)
add(boom, behind, 0.8)
sting = sum(tone(f, 1.8, 0.7, "saw") for f in (146.8, 155.6, 207.7)) / 3
add(np.convolve(sting, np.ones(12) / 12, "same"), END + 0.6, 0.18)
add(boom, END + 0.6, 0.6)

mix = vo * 1.0 + out
mix /= max(1.0, np.abs(mix).max() / 0.97)
sf.write(f"{D}/audio/mix.wav", mix, SR)
print(f"mix.wav: {len(mix) / SR:.2f}s, cuts at", [round(c, 2) for c in sorted(cuts)])
assert len(mix) / SR > END
