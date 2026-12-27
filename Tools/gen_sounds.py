#!/usr/bin/env python3
"""Generate a clean-room MIT procedural WAV sound pack for PetCursor.
Pure Python standard library (zero external dependencies).
Output: Resources/Sounds/*.wav (22050 Hz, 16-bit mono PCM).
"""
import math
import os
import random
import struct
import wave

SR = 22050
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "Resources", "Sounds")


class Biquad:
    """Simple RBJ biquad filter for warm formant and noise shaping."""
    def __init__(self):
        self.b0 = 1.0; self.b1 = 0.0; self.b2 = 0.0
        self.a1 = 0.0; self.a2 = 0.0
        self.x1 = 0.0; self.x2 = 0.0
        self.y1 = 0.0; self.y2 = 0.0

    def set_bandpass(self, freq, q):
        freq = max(30.0, min(SR * 0.46, freq))
        w0 = 2.0 * math.pi * freq / SR
        alpha = math.sin(w0) / (2.0 * max(0.1, q))
        cw = math.cos(w0)
        a0 = 1.0 + alpha
        self.b0 = alpha / a0
        self.b1 = 0.0
        self.b2 = -alpha / a0
        self.a1 = (-2.0 * cw) / a0
        self.a2 = (1.0 - alpha) / a0

    def set_lowpass(self, freq, q=0.707):
        freq = max(30.0, min(SR * 0.46, freq))
        w0 = 2.0 * math.pi * freq / SR
        alpha = math.sin(w0) / (2.0 * max(0.1, q))
        cw = math.cos(w0)
        a0 = 1.0 + alpha
        self.b0 = ((1.0 - cw) * 0.5) / a0
        self.b1 = (1.0 - cw) / a0
        self.b2 = ((1.0 - cw) * 0.5) / a0
        self.a1 = (-2.0 * cw) / a0
        self.a2 = (1.0 - alpha) / a0

    def step(self, x):
        y = self.b0 * x + self.b1 * self.x1 + self.b2 * self.x2 - self.a1 * self.y1 - self.a2 * self.y2
        self.x2 = self.x1; self.x1 = x
        self.y2 = self.y1; self.y1 = y
        return y


def write_wav(name, samples, peak=0.82):
    os.makedirs(OUT_DIR, exist_ok=True)
    mx = max((abs(s) for s in samples), default=1.0)
    scale = (peak / mx) if mx > 1e-6 else 1.0
    path = os.path.join(OUT_DIR, name)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        buf = bytearray()
        for s in samples:
            v = max(-1.0, min(1.0, s * scale))
            buf.extend(struct.pack("<h", int(v * 32767.0)))
        wf.writeframes(buf)
    return path


def lerp(a, b, t):
    return a + (b - a) * t


def env_ad(t, dur, att, dec_pow=1.8):
    if t < att:
        return math.sin(0.5 * math.pi * t / max(1e-4, att))
    u = (t - att) / max(1e-4, dur - att)
    return max(0.0, 1.0 - u) ** dec_pow


def glottal_wave(phase):
    """Warm band-limited-ish harmonic pulse (softer than raw sawtooth)."""
    return (
        0.55 * math.sin(phase)
        + 0.30 * math.sin(2.0 * phase)
        + 0.16 * math.sin(3.0 * phase)
        + 0.09 * math.sin(4.0 * phase)
        + 0.04 * math.sin(5.0 * phase)
    )


def fade_edges(samples, ms=8):
    n = min(len(samples) // 3, int(SR * ms / 1000.0))
    for i in range(n):
        w = 0.5 - 0.5 * math.cos(math.pi * i / max(1, n))
        samples[i] *= w
        samples[-1 - i] *= w
    return samples


def make_bark(seed, dur, f0_start, f0_peak, f0_end, form1, form2, breath=0.22):
    rng = random.Random(seed)
    n = int(SR * dur)
    f1 = Biquad(); f2 = Biquad(); nf = Biquad(); lp = Biquad()
    lp.set_lowpass(2400, 0.8)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        u = i / max(1, n - 1)
        if u < 0.25:
            f0 = lerp(f0_start, f0_peak, u / 0.25)
        else:
            f0 = lerp(f0_peak, f0_end, ((u - 0.25) / 0.75) ** 0.85)
        f0 *= 1.0 + 0.025 * math.sin(2 * math.pi * 16.0 * t)
        ph += 2.0 * math.pi * f0 / SR
        src = glottal_wave(ph) + (rng.uniform(-1, 1) * breath * (1.2 - u))
        if i % 16 == 0:
            f1.set_bandpass(lerp(form1[0], form1[1], u), 2.4)
            f2.set_bandpass(lerp(form2[0], form2[1], u), 3.0)
            nf.set_bandpass(lerp(1300, 750, u), 1.4)
        onset_puff = rng.uniform(-1, 1) * math.exp(-t * 28.0) * 0.45
        y = 0.65 * f1.step(src) + 0.45 * f2.step(src) + 0.25 * nf.step(onset_puff)
        e = env_ad(t, dur, 0.014, 1.45)
        out.append(lp.step(y) * e)
    return fade_edges(out, 6)


def make_boof(seed, dur, f_hi, f_lo):
    rng = random.Random(seed)
    n = int(SR * dur)
    lp = Biquad(); bp = Biquad()
    lp.set_lowpass(520, 1.1)
    bp.set_bandpass(280, 1.6)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        u = i / max(1, n - 1)
        f0 = lerp(f_hi, f_lo, u ** 0.7)
        ph += 2.0 * math.pi * f0 / SR
        puff = rng.uniform(-1, 1) * (0.45 + 0.4 * (1 - u))
        sig = 0.65 * math.sin(ph) + 0.25 * math.sin(2 * ph) + puff * 0.35
        e = math.sin(math.pi * u) ** 1.3
        out.append((lp.step(sig) * 0.8 + bp.step(puff) * 0.35) * e)
    return fade_edges(out, 10)


def make_meow(seed, dur, f_start, f_peak, f_end, form_a, form_b, vib=0.018):
    rng = random.Random(seed)
    n = int(SR * dur)
    f1 = Biquad(); f2 = Biquad(); lp = Biquad()
    lp.set_lowpass(3200, 0.75)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        u = i / max(1, n - 1)
        if u < 0.32:
            f0 = lerp(f_start, f_peak, math.sin(0.5 * math.pi * u / 0.32))
        else:
            f0 = lerp(f_peak, f_end, ((u - 0.32) / 0.68) ** 1.15)
        f0 *= 1.0 + vib * math.sin(2.0 * math.pi * 6.2 * t)
        ph += 2.0 * math.pi * f0 / SR
        # Smooth "m-e-o-w" formant sweep
        if u < 0.25:
            k = u / 0.25
            fa = lerp(form_a[0], form_a[1], k)
            fb = lerp(form_b[0], form_b[1], k)
        else:
            k = (u - 0.25) / 0.75
            fa = lerp(form_a[1], form_a[2], k)
            fb = lerp(form_b[1], form_b[2], k)
        if i % 16 == 0:
            f1.set_bandpass(fa, 3.6)
            f2.set_bandpass(fb, 4.2)
        src = glottal_wave(ph) + rng.uniform(-1, 1) * 0.05
        e = math.sin(math.pi * u) ** 0.85
        if u < 0.12:
            e *= (u / 0.12) ** 0.5
        out.append(lp.step(0.68 * f1.step(src) + 0.42 * f2.step(src)) * e)
    return fade_edges(out, 10)


def make_squeak(seed, dur, f0, f1_hz):
    rng = random.Random(seed)
    n = int(SR * dur)
    lp = Biquad(); lp.set_lowpass(4200, 0.9)
    out = []
    ph = 0.0
    for i in range(n):
        u = i / max(1, n - 1)
        f = lerp(f0, f1_hz, math.sin(math.pi * u))
        ph += 2.0 * math.pi * f / SR
        s = math.sin(ph) * 0.78 + math.sin(2 * ph) * 0.16 + rng.uniform(-1, 1) * 0.05
        e = math.sin(math.pi * u) ** 1.15
        out.append(lp.step(s) * e)
    return fade_edges(out, 6)


def make_purr(seed, dur=2.2):
    rng = random.Random(seed)
    n = int(SR * dur)
    lp = Biquad(); lp.set_lowpass(210, 1.4)
    bp = Biquad(); bp.set_bandpass(95, 2.0)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        # Seamless loopable cycle frequencies (integer multiples of 1/dur)
        ph += 2.0 * math.pi * 26.0 / SR
        breath = 0.55 + 0.45 * math.sin(2.0 * math.pi * (1.0 / dur) * t)
        rumble = (0.55 + 0.45 * math.sin(ph)) * (0.7 + 0.3 * math.sin(2.0 * math.pi * 52.0 * t))
        noise = rng.uniform(-1, 1)
        y = (0.65 * lp.step(noise * rumble) + 0.55 * bp.step(noise * 0.8) * rumble) * breath
        out.append(y)
    return fade_edges(out, 40)


def make_pant(seed, dur=1.44):
    rng = random.Random(seed)
    n = int(SR * dur)
    bp = Biquad(); lp = Biquad(); lp.set_lowpass(2600, 0.7)
    out = []
    rate = 4.0 / dur  # 4 gentle pants per loop
    for i in range(n):
        t = i / SR
        cyc = (t * rate) % 1.0
        e = math.sin(math.pi * cyc) ** 2.2
        if i % 32 == 0:
            bp.set_bandpass(lerp(950, 1380, cyc), 2.1)
        noise = rng.uniform(-1, 1)
        out.append(lp.step(bp.step(noise)) * e)
    return fade_edges(out, 25)


def make_sleep(seed, dur=2.6, dog=False):
    rng = random.Random(seed)
    n = int(SR * dur)
    bp = Biquad(); lp = Biquad()
    lp.set_lowpass(620 if dog else 900, 0.9)
    out = []
    for i in range(n):
        t = i / SR
        u = t / dur
        if u < 0.42:
            k = u / 0.42
            e = math.sin(math.pi * k) ** 1.6
            fc = (280 + 110 * k) if dog else (520 + 160 * k)
        elif u < 0.86:
            k = (u - 0.42) / 0.44
            e = 0.72 * (math.sin(math.pi * k) ** 1.8)
            fc = (220 + 80 * (1 - k)) if dog else (420 + 120 * (1 - k))
        else:
            e = 0.0; fc = 300
        if i % 32 == 0:
            bp.set_bandpass(fc, 2.2 if dog else 1.8)
        y = bp.step(rng.uniform(-1, 1))
        if dog and u < 0.42:
            y += 0.16 * math.sin(2.0 * math.pi * 68.0 * t)
        out.append(lp.step(y) * e)
    return fade_edges(out, 45)


def make_pat(seed, double=False):
    rng = random.Random(seed)
    dur = 0.21 if double else 0.10
    n = int(SR * dur)
    lp = Biquad(); lp.set_lowpass(950, 1.0)
    out = [0.0] * n
    hits = [0.0, 0.095] if double else [0.0]
    for h_i, start in enumerate(hits):
        s0 = int(start * SR)
        gain = 0.85 if h_i == 1 else 1.0
        ph = 0.0
        for i in range(min(n - s0, int(0.08 * SR))):
            t = i / SR
            f = lerp(220, 92, t / 0.08)
            ph += 2.0 * math.pi * f / SR
            thump = math.sin(ph) * math.exp(-t * 48.0)
            brush = rng.uniform(-1, 1) * math.exp(-t * 85.0) * 0.25
            out[s0 + i] += lp.step(thump + brush) * gain
    return fade_edges(out, 4)


def make_drop(seed):
    rng = random.Random(seed)
    dur = 0.22
    n = int(SR * dur)
    lp = Biquad(); lp.set_lowpass(720, 1.0)
    out = [0.0] * n
    for start, amp, fhi in [(0.0, 1.0, 190), (0.095, 0.42, 165)]:
        s0 = int(start * SR)
        ph = 0.0
        for i in range(min(n - s0, int(0.11 * SR))):
            t = i / SR
            ph += 2.0 * math.pi * lerp(fhi, 65, t / 0.11) / SR
            s = math.sin(ph) * math.exp(-t * 32.0) + rng.uniform(-1, 1) * math.exp(-t * 70.0) * 0.18
            out[s0 + i] += lp.step(s) * amp
    return fade_edges(out, 5)


def make_roll(seed):
    rng = random.Random(seed)
    dur = 0.56
    n = int(SR * dur)
    bp = Biquad(); lp = Biquad(); lp.set_lowpass(1800, 0.8)
    out = []
    for i in range(n):
        u = i / max(1, n - 1)
        if i % 32 == 0:
            bp.set_bandpass(lerp(320, 880, math.sin(math.pi * u)), 1.9)
        sw = bp.step(rng.uniform(-1, 1))
        wob = 0.72 + 0.28 * math.sin(2.0 * math.pi * 7.5 * (i / SR))
        out.append(lp.step(sw) * wob * (math.sin(math.pi * u) ** 1.1))
    return fade_edges(out, 12)


def make_fall(seed):
    rng = random.Random(seed)
    dur = 0.85
    n = int(SR * dur)
    lp = Biquad(); lp.set_lowpass(2400, 0.9)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        if t < 0.62:
            u = t / 0.62
            f = lerp(740, 175, u ** 1.25) * (1.0 + 0.09 * math.sin(2 * math.pi * 11.0 * t))
            ph += 2.0 * math.pi * f / SR
            s = (0.72 * math.sin(ph) + 0.22 * math.sin(2 * ph)) * (1.0 - 0.35 * u)
        else:
            u = (t - 0.62) / 0.23
            f = lerp(155, 58, u)
            ph += 2.0 * math.pi * f / SR
            s = (math.sin(ph) * math.exp(-u * 6.5) + rng.uniform(-1, 1) * math.exp(-u * 12.0) * 0.28)
        out.append(lp.step(s))
    return fade_edges(out, 8)


def make_rub(seed):
    rng = random.Random(seed)
    dur = 0.26
    n = int(SR * dur)
    bp = Biquad(); lp = Biquad(); lp.set_lowpass(2800, 0.7)
    out = []
    for i in range(n):
        u = i / max(1, n - 1)
        if i % 32 == 0:
            bp.set_bandpass(lerp(900, 1750, math.sin(math.pi * u)), 1.6)
        out.append(lp.step(bp.step(rng.uniform(-1, 1))) * (math.sin(math.pi * u) ** 1.5))
    return fade_edges(out, 10)


def main():
    files = {
        # Dogs
        "bark1.wav": make_bark(101, 0.22, 270, 440, 210, (540, 390), (1250, 880), 0.20),
        "bark2.wav": make_bark(102, 0.20, 310, 490, 240, (610, 430), (1380, 960), 0.18),
        "bark3.wav": make_bark(103, 0.26, 245, 395, 185, (490, 350), (1160, 820), 0.24),
        "boof1.wav": make_boof(104, 0.24, 165, 86),
        "boof2.wav": make_boof(105, 0.27, 148, 76),
        "pant.wav": make_pant(106, 1.44),
        "dogsleep.wav": make_sleep(107, 2.6, dog=True),
        # Cats
        "meow1.wav": make_meow(201, 0.56, 460, 720, 430, (680, 1080, 460), (1680, 2240, 1120)),
        "meow2.wav": make_meow(202, 0.48, 520, 790, 490, (740, 1160, 520), (1820, 2380, 1220)),
        "meow3.wav": make_meow(203, 0.62, 420, 670, 390, (640, 990, 430), (1560, 2100, 1060)),
        "meow4.wav": make_meow(204, 0.44, 560, 840, 580, (780, 1240, 610), (1880, 2460, 1340), 0.022),
        "mew1.wav": make_meow(205, 0.30, 640, 960, 700, (860, 1340, 760), (2050, 2600, 1620), 0.012),
        "mew2.wav": make_meow(206, 0.33, 690, 1020, 660, (920, 1420, 700), (2120, 2680, 1480), 0.014),
        "purr.wav": make_purr(207, 2.2),
        "sleep.wav": make_sleep(208, 2.6, dog=False),
        # Small pets (hamster / rabbit)
        "squeak1.wav": make_squeak(301, 0.16, 1350, 2150),
        "squeak2.wav": make_squeak(302, 0.19, 1580, 2480),
        # Foley & interactions
        "pat.wav": make_pat(401, double=False),
        "pats.wav": make_pat(402, double=True),
        "drop.wav": make_drop(403),
        "roll.wav": make_roll(404),
        "fall.wav": make_fall(405),
        "rub.wav": make_rub(406),
    }
    total = 0
    for name, samples in files.items():
        p = write_wav(name, samples)
        sz = os.path.getsize(p)
        total += sz
    print(f"Generated {len(files)} WAV files in {OUT_DIR} ({total/1024:.1f} KB total)")


if __name__ == "__main__":
    main()
