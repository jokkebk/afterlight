# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy", "scipy"]
# ///
"""Bake four mono 32 kHz banks. Source times and lengths are milliseconds."""

from functools import cache
from io import BytesIO
from pathlib import Path
from subprocess import check_output
from zipfile import ZipFile

import numpy as np
from scipy import signal as sig
from scipy.io.wavfile import read, write

RATE = 32000
LENGTH = RATE * 144 // 1000
OUT = Path(__file__).resolve().parents[1] / "lib/crt/cabinets/sounds"


@cache
def source(name):
    if isinstance(name, int):
        with ZipFile("keyboard.zip") as archive:
            raw = archive.read(f"Single Keys/keypress-{name:03d}.wav")
        rate, data = read(BytesIO(raw))
        return sig.resample_poly(data.astype(float) / 32768, RATE, rate)
    out = check_output(
        ["ffmpeg", "-v", "error", "-i", name + ".mp3", "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"]
    )
    return np.frombuffer(out, "<f4")


def filter_audio(x, edges):
    return sig.sosfilt(sig.butter(2, edges, fs=RATE, btype="bandpass", output="sos"), x)


def unit(x):
    return x / (np.linalg.norm(x) ** 0.76 * np.max(abs(x)) ** 0.24)


def cut(name, start, duration, rate=1, delay=0):
    x = source(name)[start * 32 : (start + duration) * 32]
    x = filter_audio(x, [95, 13200])
    x[:45] *= np.linspace(0, 1, 45)
    fade = min(len(x) // 3, 760)
    x[-fade:] *= np.linspace(1, 0, fade) ** 2
    x = sig.resample_poly(x, 100, round(100 * rate))
    return unit(np.pad(x, (round(delay * 32), LENGTH))[:LENGTH])


# Six strikes, four returns, then three strikes and two returns for each wide key.
T = "665075"
H = "546033"
IBM = "500430"
U = "489423"
# fmt: off
cherry = [
    (1, 31, 86), (5, 18, 87), (6, 3, 69), (7, 1, 64), (11, 40, 78), (17, 4, 80),
    (5, 120, 67), (8, 110, 80), (11, 117, 77), (18, 111, 70),
    (9, 40, 85), (12, 12, 88), (20, 9, 92), (9, 129, 81), (12, 110, 93),
    (3, 6, 65), (14, 6, 65), (27, 40, 73), (3, 68, 70), (27, 111, 72),
]
technics = [
    18491, 30686, 15584, 47176, 1025, 5578,
    21236, 21833, 35444, 865,
    30899, 8041, 24666, 24450, 30226,
    18936, 36806, 36600, 25626, 21435,
]
topre = [
    19121, 165230, 5170, 176068, 138651, 125217,
    19654, 141517, 111817, 3891,
    76487, 45076, 182514, 100690, 85481,
    144922, 57494, 65495, 132431, 194354,
]
ibm = [
    (IBM, 307), (IBM, 6711), (IBM, 9425), (IBM, 11671), (IBM, 13356), (IBM, 6933),
    (IBM, 9503), (IBM, 7023), (IBM, 10531), (IBM, 77),
    (IBM, 8168), (IBM, 3482), (IBM, 2336), (IBM, 8290), (IBM, 13435),
    (IBM, 14275), (IBM, 13066), (IBM, 1867), (IBM, 14371), (IBM, 2927),
]
unicomp = [
    54487, 25856, 43191, 11222, 134203, 83015,
    91840, 100343, 102858, 60949,
    70967, 25952, 115205, 71689, 73208,
    136035, 136138, 4448, 72566, 47633,
]
# fmt: on


# Excite short, damped case modes with the recorded attack.
def body(x, modes):
    t = np.arange(LENGTH) / RATE
    impulse = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / tau) * gain for f, tau, gain in modes)
    return unit(sig.fftconvolve(x, impulse)[:LENGTH])


def take(model, j):
    up = j in (6, 7, 8, 9, 13, 14, 18, 19)
    space = 10 <= j < 15
    enter = j >= 15
    rate = 0.744 if space else 0.965 if enter else 1
    if up:
        rate *= 1.05
    if model == "terminal-74":
        x = cut(*cherry[j], rate) + 0.26 * cut(U, unicomp[j], 53, 0.97 * rate, 3)
        tone = [(335, 0.012, 1), (704, 0.009, 0.74), (1140, 0.006, 0.42)]
    elif model == "aster-73":
        x = cut(T, technics[j], 63, 0.835 * rate) + 0.21 * cut(*cherry[j], 0.78 * rate, 2)
        tone = [(191, 0.018, 1), (372, 0.014, 0.77), (556, 0.01, 0.5)]
    elif model == "commodore-1702":
        x = cut(H, topre[j], 60, (0.91 if space else 1.045) * rate) + 0.31 * cut(*cherry[j], 1.09 * rate, 3)
        x = filter_audio(x, [145, 4150 if space else 5800])
        tone = [(413, 0.014, 1), (862, 0.008, 0.42), (1538, 0.008, 0.61)]
    elif model == "ibm-5153":
        x = cut(*ibm[j], 59, rate) + 0.54 * cut(U, unicomp[j], 48, rate, 1)
        tone = [(331, 0.019, 0.85), (2014, 0.026, 0.23), (3310, 0.051, 0.23)]
    else:
        raise ValueError(model)
    x = unit(x)
    x += body(x, tone) * (0.14 if up else 0.26)
    if enter or space:
        # A second contact at the stabilizer, and the long key's larger cavity.
        x += cut(T, [10054, 17006, 1872][j % 3], 43, rate, [5, 8, 11][j % 3]) * (0.46 if space else 0.23)
        f = 217 if space else 594
        x += (0.35 if space else 0.20) * body(x, [(f, 0.020, 0.88), (1.72 * f, 0.013, 1)])
    # Quiet early reflections from a desk and a small room.
    t = np.arange(LENGTH) / RATE
    air = np.random.default_rng(74).normal(size=LENGTH) * np.exp(-t / 0.023)
    air[:192] = 0
    air = filter_audio(air, [290, 3750])
    x += 0.13 * unit(sig.fftconvolve(x, air)[:LENGTH])
    x = filter_audio(x, [104, 12200])
    y = unit(x) * (2.18 if space else 2.03 if enter else 1.8) * (0.57 if up else 1)
    y[-640:] *= np.linspace(1, 0, 640) ** 2
    return 0.91 * np.tanh(y)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for model in ["terminal-74", "aster-73", "commodore-1702", "ibm-5153"]:
        bank = np.array([take(model, j) for j in range(20)])
        print(model, "peak", round(abs(bank).max(), 2))
        write(OUT / (model + ".wav"), RATE, (bank.flatten() * 32767).astype("<i2"))
