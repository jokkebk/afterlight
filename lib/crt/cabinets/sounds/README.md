# Afterlight keyboard sounds

These are sound designs for the seven desk models. The source recordings were released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The keyboard and monitor names identify the intended pairings. The results are artistic interpretations.

| Desk | Character | Main recordings |
| --- | --- | --- |
| Terminal 74 | Short, dry plastic tap | Cherry KC 1000 and Unicomp |
| Aster 73 | Damped attack and a low wooden resonance | Technics and Cherry |
| Commodore 1702 | Rounded, hollow key travel | HHKB Topre and Cherry |
| IBM 5153 | Bright click and a short spring ring | Model F XT and Unicomp |
| ADM-3A | Deep contact with a sharper release and a long case decay | Aster and IBM banks |
| DEC VT100 | Muted impact with a higher hollow knock | Terminal and Commodore banks |
| Macintosh 128K | Short bright strike with a light return | IBM and Terminal banks |

Run `python3 classics.py` here to derive the three period voices from the four shipped banks. [The offline mix](classics.py) combines two attacks, filters the treble and excites two decaying resonances per case. The period voices are interpretations of switch and enclosure sounds. No original ADM, DEC or Apple switch recordings were used.

Each local WAV is a mono bank of 20 contacts, 32 kHz, 16-bit, 144 ms per contact. Slots 0–5 are ordinary strikes, 6–9 are releases, 10–12 and 13–14 are Space, 15–17 and 18–19 are Return. The stabilizers on the large keys add a delayed second contact from the Technics recording. The sounds include filtered transients, short resonances and quiet room reflections.

[Web Audio playback](../keyboard-audio.mjs) avoids adjacent repeats within each group. Pitch varies by up to about 2.7% in either direction and gain by about 9%. Wider modifiers sound slightly lower. Left, centre and right groups have subtle stereo placement. The first quarter-peak crossing is aligned to the first millisecond of each contact at decode time, with a 0.5 ms fade at the cut. Downstrokes play immediately. The minimum separation between strike and release varies from 30 to 38 ms. Longer holds follow the actual key-up. The desk prepares its audio context before typing and requests a 1 ms buffer. The browser and audio device determine the actual latency. Muting or hiding the keyboard disconnects the output and suspends the context. No keystroke history, microphone or remote sound service is involved.

## Sources and optional rebuild

The app ships with the finished WAVs. To reproduce them, place these five source files in a separate working directory. The numbers in the cutting table refer to the public high-quality MP3 previews and to individual files in the ZIP.

| File | Credit and source | SHA-256 prefix |
| --- | --- | --- |
| `keyboard.zip` | [Unicae Games, Keyboard Soundpack #1](https://opengameart.org/content/keyboard-soundpack-1-typing-and-single-keystrokes) · [archive](https://opengameart.org/sites/default/files/unicae_games_keyboard_soundpack_1_0.zip) | `935eae2fa5c3742e` |
| `500430.mp3` | [Fractal_, IBM Model F keyboard typing](https://freesound.org/people/Fractal_/sounds/500430/) · [audio](https://cdn.freesound.org/previews/500/500430_5800121-hq.mp3) | `4424c4d296071220` |
| `489423.mp3` | [SamsterBirdies, Typing on a keyboard](https://freesound.org/people/SamsterBirdies/sounds/489423/) · [audio](https://cdn.freesound.org/previews/489/489423_5487341-hq.mp3) | `5dc0c6d263caa55e` |
| `665075.mp3` | [zrrion, Unidentified Technics keyboard](https://freesound.org/people/zrrion/sounds/665075/) · [audio](https://cdn.freesound.org/previews/665/665075_2686637-hq.mp3) | `0f70bd54f17941ee` |
| `546033.mp3` | [grcekh, HHKB Topre](https://freesound.org/people/grcekh/sounds/546033/) · [audio](https://cdn.freesound.org/previews/546/546033_12206738-hq.mp3) | `a4cffe3b457f69b6` |

With FFmpeg on PATH, run `uv run /path/to/crt/tools/build-key-sounds.py` from that directory. The [builder](../../../../tools/build-key-sounds.py) writes into this folder. The 17 December 2026 build used FFmpeg 9.1, Python 3.13, NumPy 2.5.5 and SciPy 1.18.1. A decoder change can affect timing or sample values.
