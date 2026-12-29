"""Revoice existing CC0 contact banks offline. Requires only Python 3."""
import math
import struct
import wave
from pathlib import Path

HERE = Path(__file__).parent
RATE, N = 32000, 4608
# Primary switch, secondary contact, blend, speed, treble damping, case modes
# (frequency in Hz, decay in ms, relative gain). These are sound designs.
PROFILES = {
    "adm-3a": ("aster-73", "ibm-5153", .24, 1.09, .64, [(247, 24, .26), (665, 12, .13)]),
    "dec-vt100": ("terminal-74", "commodore-1702", .42, .94, .46, [(352, 16, .17), (1190, 9, .12)]),
    "mac-128k": ("ibm-5153", "terminal-74", .38, 1.08, .83, [(480, 12, .15), (1780, 8, .13)]),
}


def contacts(name):
    with wave.open(str(HERE / (name + ".wav"))) as bank:
        assert bank.getparams()[:4] == (1, 2, RATE, 20 * N)
        return [struct.unpack(f"<{N}h", bank.readframes(N)) for _ in range(20)]


def strike(a, b, mix, speed, treble, modes):
    def sample(data, t):
        i = int(t)
        if i < 0 or i + 1 >= N:
            return 0
        return data[i] + (data[i + 1] - data[i]) * (t - i)

    # Offset the lighter contact by 1.5 ms. Retain the recorded differences
    # between key groups and releases, including the two stabilizer contacts.
    out = []
    level = 0
    for i in range(N):
        x = sample(a, i * speed) + mix * sample(b, (i - 48) * speed)
        level += treble * (x - level)
        out.append(level)
    for freq, decay, gain in modes:
        r = math.exp(-1000 / (RATE * decay))
        k = 2 * r * math.cos(2 * math.pi * freq / RATE)
        prev = y = 0
        response = []
        for x in out:
            prev, y = y, x + k * y - r * r * prev
            response.append(y)
        scale = gain * max(map(abs, out)) / max(map(abs, response))
        out = [x + scale * y for x, y in zip(out, response)]
    peak = min(24400, max(map(abs, a)))
    scale = peak / max(map(abs, out))
    return [round(x * scale * min(1, (N - 1 - i) / 512)) for i, x in enumerate(out)]


if __name__ == "__main__":
    for model, (primary, secondary, *voice) in PROFILES.items():
        with wave.open(str(HERE / (model + ".wav")), "wb") as target:
            target.setparams((1, 2, RATE, N * 20, "NONE", "not compressed"))
            for a, b in zip(contacts(primary), contacts(secondary)):
                target.writeframes(struct.pack(f"<{N}h", *strike(a, b, *voice)))
