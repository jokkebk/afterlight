# Afterlight character matrices

The app generates fixed-pitch outlines in memory at startup. Each glyph uses the same 600-unit advance in a 1000-unit em. The CRT renderer then fits the terminal grid to the tube. This keeps cursor motion, selection and copy operations in xterm. It also lets a magnified view use the actual glyph edges. Unicode outside these small repertoires uses xterm’s line drawing or the system fallback. Direct text always uses Menlo.

## Sources and interpretation

* **DEC VT100** uses the project’s original 5 × 7 letterforms in a 10-pixel raster. The stock app ships these glyphs with the modeled VT100 desk.
* **Macintosh 128K** uses the 9-pixel bitmap strike of the Monaco installed on this Mac. The desktop host reads the Unicode mapping and bitmap records from the fixed system font location, then passes the selected rows in memory. The app contains no copy of Monaco. The browser studio and Macs without a compatible strike request local Monaco, then Menlo. The system version can differ from the 1984 release.
* **ADM-3A** uses a hand-drawn 5 × 7 interpretation of the 95-character option in the [Lear Siegler maintenance manual](https://bitsavers.trailing-edge.com/pdf/learSiegler/ADM_3/DP3050683F_ADM_3A_3A%2B_Dumb_Terminal_Maintenance_Manual_Jun83.pdf#page=16). Aster 73 uses a rounded-dot version with tighter line spacing.
* **IBM 5153** takes an 8 × 8 PC alphabet from [Daniel Hepper’s font8x8](https://github.com/dhepper/font8x8/blob/master/font8x8_basic.h), credited to Marcel Sondaar and IBM, marked public domain. The bits in each row are reversed to put the left edge first. Terminal 74 uses a narrower setting of that alphabet.
* **Commodore 1702** uses upper and lower case from [zeiche/c64font](https://github.com/zeiche/c64font), released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The 125-unit blocks are reduced to eight row bytes per character. Missing ASCII punctuation comes from the PC set to keep shell syntax legible.

The IBM and Commodore monitors could display many different sources. The paired computer alphabets, the two fictional desks and the extra Nordic letters on the non-Macintosh desks are design choices. All picture settings are visual estimates.
