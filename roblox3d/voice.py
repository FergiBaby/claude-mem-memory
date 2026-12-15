# Voices every line of a shot with each character's own voice, pitched up like the reference channels, and times every word.
# Run with the kit's Python:  ~/claude-animation-skills/kit/.venv/bin/python -I voice.py shots/<name>
# Reads <shot>/lines.json: [{"who": "sis", "text": "...", "at": 0.25, "gap": 0.3}]  ("at" = earliest start, "gap" = pause before; both optional)
# Writes <shot>/audio/vo.wav and <shot>/audio/words.json: [{"w", "s", "e", "who"}] in shot time.
import json, os, subprocess, sys, tempfile, shutil
import numpy as np, soundfile as sf

KIT = os.path.expanduser("~/claude-animation-skills/kit")
sys.path.insert(0, KIT)
from kokoro_onnx import Kokoro, EspeakConfig
import espeakng_loader, words as wordtimer

ROOT = os.path.dirname(os.path.abspath(__file__))
shot = sys.argv[1]
cast = json.load(open(os.path.join(ROOT, "voices.json")))
lines = json.load(open(os.path.join(shot, "lines.json")))

data = espeakng_loader.get_data_path()
if len(data) > 100:  # espeak-ng fails on long data paths
    short = os.path.join(tempfile.gettempdir(), "kokoro-espeak-ng-data")
    if not os.path.exists(os.path.join(short, "phontab")):
        shutil.copytree(data, short, dirs_exist_ok=True)
    data = short
k = Kokoro(f"{KIT}/models/kokoro-v1.0.onnx", f"{KIT}/models/voices-v1.0.bin",
           espeak_config=EspeakConfig(lib_path=espeakng_loader.get_library_path(), data_path=data))

os.makedirs(os.path.join(shot, "audio"), exist_ok=True)
SR, clips, allwords, t = 24000, [], [], 0.0
for i, ln in enumerate(lines):
    v = cast[ln["who"]]
    s, sr = k.create(ln["text"], voice=v["voice"], speed=v.get("speed", 1.1), lang="en-us")
    idx = np.where(np.abs(s) > 0.01)[0]
    s = s[max(0, idx[0] - int(0.02 * sr)): idx[-1] + int(0.06 * sr)]
    raw, hi = (os.path.join(shot, "audio", f"line{i:02d}{x}.wav") for x in ("_raw", ""))
    sf.write(raw, s, sr)
    # raise the pitch without changing speed (a younger, higher voice)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", raw, "-af",
                    f"rubberband=pitch={v.get('pitch', 1.3)}:formant=shifted,volume=1.4", "-ar", str(SR), hi], check=True)
    os.remove(raw)
    a, _ = sf.read(hi)
    start = max(t + ln.get("gap", 0), ln.get("at", 0))   # "gap" = extra pause before the line
    ws = wordtimer.timings(hi, ln["text"])
    allwords += [{**w, "s": round(w["s"] + start, 3), "e": round(w["e"] + start, 3), "who": ln["who"], "line": i} for w in ws]
    clips.append((start, a))
    t = start + len(a) / SR + 0.15

out = np.zeros(int((t + 0.2) * SR))
for start, a in clips:
    out[int(start * SR): int(start * SR) + len(a)] += a
sf.write(os.path.join(shot, "audio", "vo.wav"), np.clip(out, -1, 1), SR)
json.dump(allwords, open(os.path.join(shot, "audio", "words.json"), "w"), indent=0)
for w in allwords:
    print(f"{w['who']:>4} {w['s']:5.2f} {w['w']}")
assert allwords and all(a["s"] <= b["s"] for a, b in zip(allwords, allwords[1:])), "word times must run in order"
