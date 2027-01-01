import numpy as np
import wave, os

OUT = "/Users/alshadh/slotwise-new/video/edit/music"
os.makedirs(OUT, exist_ok=True)
SR = 48000

def save_wav(path, data):
    # data shape (N, 2) float in [-1, 1]
    peak = np.max(np.abs(data)) + 1e-9
    if peak > 0.95:
        data = data * (0.95 / peak)
    pcm = (data * 32767).astype(np.int16)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

# 1. Soft UI tap click (~90ms)
def make_click():
    dur = 0.09
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    sig = 0.55 * np.sin(2 * np.pi * (920 * np.exp(-t * 28)) * t) * np.exp(-t * 55)
    sig += 0.25 * np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 110)
    return np.stack([sig, sig], axis=-1)

# 2. Clean soft transition whoosh (~380ms)
def make_whoosh():
    rng = np.random.default_rng(7)
    dur = 0.42
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = rng.normal(0, 1, n)
    # Simple moving-window bandpass sweep via FFT-based envelope shaping
    env = np.sin(np.pi * (t / dur)) ** 1.8
    # Gentle low-passed noise (cumulative smooth)
    k_sizes = [18, 9]
    left = np.convolve(noise, np.ones(k_sizes[0]) / k_sizes[0], mode="same")
    right = np.convolve(np.roll(noise, 11), np.ones(k_sizes[1]) / k_sizes[1], mode="same")
    # Subtract ultra-low
    left = left - np.convolve(left, np.ones(120) / 120, mode="same")
    right = right - np.convolve(right, np.ones(120) / 120, mode="same")
    stereo = np.stack([left * env, right * env], axis=-1) * 0.45
    return stereo

# 3. 105 BPM warm electronic bed (220 seconds, seamless ambient groove)
def make_music(dur=220.0, bpm=105.0):
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    beat = 60.0 / bpm
    bar = beat * 4

    # Chord progression in F minor / Ab major (warm modern tech feel): Fm9 -> DbMaj7 -> AbMaj7 -> Eb6
    chords = [
        [174.61, 207.65, 261.63, 311.13, 392.00],  # Fm9
        [138.59, 174.61, 207.65, 261.63, 311.13],  # DbMaj7
        [207.65, 261.63, 311.13, 392.00],          # AbMaj7
        [155.56, 196.00, 233.33, 311.13],          # Eb
    ]

    pad = np.zeros((n, 2), dtype=np.float32)
    bass = np.zeros(n, dtype=np.float32)
    kick = np.zeros(n, dtype=np.float32)
    hat = np.zeros(n, dtype=np.float32)
    arp = np.zeros((n, 2), dtype=np.float32)

    rng = np.random.default_rng(42)
    num_bars = int(np.ceil(dur / bar))

    for b in range(num_bars):
        chord = chords[b % len(chords)]
        start = int(b * bar * SR)
        end = min(n, int((b + 1) * bar * SR))
        length = end - start
        if length <= 0:
            continue
        tb = np.linspace(0, length / SR, length, endpoint=False)
        env = np.minimum(1.0, tb / 0.25) * np.minimum(1.0, (length / SR - tb) / 0.3)

        # Warm detuned sine pad
        pl = np.zeros(length, dtype=np.float32)
        pr = np.zeros(length, dtype=np.float32)
        for fi, f in enumerate(chord):
            pl += np.sin(2 * np.pi * f * 0.9985 * tb) * (0.045 if fi > 0 else 0.06)
            pr += np.sin(2 * np.pi * f * 1.0015 * tb) * (0.045 if fi > 0 else 0.06)
            # Soft 2nd harmonic
            pl += np.sin(2 * np.pi * f * 2.0 * tb) * 0.008
            pr += np.sin(2 * np.pi * f * 2.0 * tb) * 0.008
        pad[start:end, 0] += pl * env
        pad[start:end, 1] += pr * env

        # Gentle sub-bass on beats 1 and 3
        root = chord[0] / 2.0
        for bo in [0.0, 2.0]:
            bs = start + int(bo * beat * SR)
            be = min(n, bs + int(1.6 * beat * SR))
            if be > bs:
                tt = np.linspace(0, (be - bs) / SR, be - bs, endpoint=False)
                b_env = np.exp(-tt * 2.4) * np.minimum(1.0, tt / 0.015)
                bass[bs:be] += 0.22 * np.sin(2 * np.pi * root * tt) * b_env

        # Soft muted pulse kick on every beat (very tasteful, subtle)
        for bo in range(4):
            ks = start + int(bo * beat * SR)
            ke = min(n, ks + int(0.18 * SR))
            if ke > ks:
                tt = np.linspace(0, (ke - ks) / SR, ke - ks, endpoint=False)
                freq = 115 * np.exp(-tt * 24) + 46
                kick[ks:ke] += 0.16 * np.sin(2 * np.pi * freq * tt) * np.exp(-tt * 18)

        # Delicate off-beat hi-hat shimmer
        for bo in [0.5, 1.5, 2.5, 3.5]:
            hs = start + int(bo * beat * SR)
            he = min(n, hs + int(0.06 * SR))
            if he > hs:
                tt = np.linspace(0, (he - hs) / SR, he - hs, endpoint=False)
                nz = rng.normal(0, 1, he - hs)
                hp = nz - np.convolve(nz, np.ones(8) / 8, mode="same")
                hat[hs:he] += 0.025 * hp * np.exp(-tt * 55)

        # Subtle bell-like eighth-note arpeggio
        arp_notes = [chord[0] * 2, chord[1] * 2, chord[2] * 2, chord[1] * 2, chord[3] * 2 if len(chord) > 3 else chord[0] * 4, chord[2] * 2, chord[1] * 2, chord[0] * 2]
        for idx, af in enumerate(arp_notes):
            as_ = start + int(idx * 0.5 * beat * SR)
            ae = min(n, as_ + int(0.32 * SR))
            if ae > as_:
                tt = np.linspace(0, (ae - as_) / SR, ae - as_, endpoint=False)
                tone = np.sin(2 * np.pi * af * tt) * np.exp(-tt * 9.5) * np.minimum(1.0, tt / 0.008)
                pan = 0.35 if idx % 2 == 0 else 0.65
                arp[as_:ae, 0] += tone * 0.032 * (1 - pan)
                arp[as_:ae, 1] += tone * 0.032 * pan

    mix = np.zeros((n, 2), dtype=np.float32)
    mix[:, 0] = pad[:, 0] + bass + kick + hat + arp[:, 0]
    mix[:, 1] = pad[:, 1] + bass + kick + hat + arp[:, 1]

    # Gentle fade in (2s) and fade out (4s)
    fi = int(2.0 * SR)
    fo = int(4.0 * SR)
    mix[:fi] *= np.linspace(0, 1, fi)[:, None]
    mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
    return mix

save_wav(os.path.join(OUT, "click.wav"), make_click())
save_wav(os.path.join(OUT, "whoosh.wav"), make_whoosh())
save_wav(os.path.join(OUT, "music_105bpm.wav"), make_music(220.0, 105.0))
print("Generated click.wav, whoosh.wav, music_105bpm.wav")
